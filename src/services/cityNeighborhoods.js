import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Serviço Universal de Busca de Bairros por Cidade/UF:
 * 1. Consulta o catálogo persistente no Supabase (`city_neighborhoods`).
 * 2. Usa cache local v3 (24h) para respostas instantâneas.
 * 3. Consulta Overpass (OpenStreetMap) com espelhos redundantes, filtrado por UF
 *    (ISO3166-2) e município oficial (admin_level=8, com fallback administrativo),
 *    com deduplicação normalizada (sem acento/case/prefixo "Bairro ") e limpeza de ruído.
 * 4. Fallback Nominatim validando município correspondente.
 * 5. Salva automaticamente no Supabase para reutilização entre todas as lojas da cidade.
 */

const CACHE_PREFIX = "delivery_nh_cache_v3_";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const normalizeText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");

const normalizeDedupeKey = (value) =>
  normalizeText(value).replace(/^(bairro|b\.)\s+/i, "");

const hasAccents = (value) => /[\u00C0-\u017F]/.test(String(value || ""));

const JUNK_PATTERNS = [
  /sem nome/i,
  /^zona rural$/i,
  /^area rural$/i,
  /^área rural$/i,
  /^centro historico$/i,
  /^\d+$/,
];

/**
 * Limpa, filtra ruídos e remove duplicatas ignorando acentos, caixa e prefixo "Bairro ".
 */
export function sanitizeNeighborhoodList(rawNames = []) {
  const byKey = new Map();

  for (const raw of rawNames) {
    const clean = String(raw || "").trim().replace(/\s+/g, " ");
    if (clean.length < 2) continue;

    const norm = normalizeText(clean);
    if (JUNK_PATTERNS.some((re) => re.test(norm) || re.test(clean))) continue;

    const key = normalizeDedupeKey(clean);
    if (!key || key.length < 2) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, clean);
    } else {
      const existingHasPrefix = /^bairro\s+/i.test(existing);
      const currentHasPrefix = /^bairro\s+/i.test(clean);
      if (existingHasPrefix && !currentHasPrefix) {
        byKey.set(key, clean);
      } else if (existingHasPrefix === currentHasPrefix && !hasAccents(existing) && hasAccents(clean)) {
        byKey.set(key, clean);
      }
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

const readLocalCache = (cacheKey) => {
  try {
    const cached = localStorage.getItem(cacheKey);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    if (
      Date.now() - parsed.timestamp < CACHE_TTL_MS &&
      Array.isArray(parsed.neighborhoods) &&
      parsed.neighborhoods.length > 0
    ) {
      return parsed.neighborhoods;
    }
  } catch {}
  return null;
};

const writeLocalCache = (cacheKey, neighborhoods) => {
  try {
    localStorage.setItem(
      cacheKey,
      JSON.stringify({ timestamp: Date.now(), neighborhoods })
    );
  } catch {}
};

const persistToSupabaseCatalog = async (cityKey, stateUf, cityName, neighborhoods, source) => {
  if (!isSupabaseConfigured() || !supabase || !neighborhoods?.length) return;
  try {
    await supabase.rpc("save_city_neighborhoods", {
      p_city_key: cityKey,
      p_state_uf: stateUf,
      p_city_name: cityName,
      p_neighborhoods: neighborhoods,
      p_source: source,
    });
  } catch {}
};

const escapeOverpassRegex = (str) =>
  String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildOverpassQuery = (cleanCity, uf, strictAdminLevel8 = true) => {
  const escaped = escapeOverpassRegex(cleanCity);
  const adminFilter = strictAdminLevel8
    ? `["boundary"="administrative"]["admin_level"="8"]`
    : `["boundary"="administrative"]`;
  return `[out:json][timeout:20];
area["ISO3166-2"="BR-${uf}"]->.uf;
area["name"~"^${escaped}$",i]${adminFilter}(area.uf)->.searchArea;
(
  node["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
  way["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
  relation["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
);
out tags;`;
};

async function runOverpassRequest(query) {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch(
        `${endpoint}?data=${encodeURIComponent(query)}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);
      if (!response.ok) continue;

      const data = await response.json();
      if (data && Array.isArray(data.elements)) {
        const rawNames = data.elements.map((el) => el.tags?.name).filter(Boolean);
        return sanitizeNeighborhoodList(rawNames);
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }
  return [];
}

async function queryOverpassByCityAndUf(cleanCity, uf) {
  const strictList = await runOverpassRequest(buildOverpassQuery(cleanCity, uf, true));
  if (strictList.length > 0) return strictList;
  return runOverpassRequest(buildOverpassQuery(cleanCity, uf, false));
}

export async function fetchCityNeighborhoods(cityName, stateUf = "MG") {
  if (!cityName || !cityName.trim()) {
    return { success: false, neighborhoods: [], error: "Nome da cidade não informado." };
  }

  const cleanCity = cityName.trim();
  const cleanUf = String(stateUf || "MG").trim().toUpperCase().slice(0, 2) || "MG";
  const normalizedKey = normalizeText(cleanCity);
  const cacheKey = `${CACHE_PREFIX}${normalizedKey}_${cleanUf.toLowerCase()}`;

  // 1. Catálogo persistente no Supabase (compartilhado entre todas as lojas)
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase.rpc("get_city_neighborhoods", {
        p_city_key: normalizedKey,
        p_state_uf: cleanUf,
      });
      if (!error && data?.found && Array.isArray(data.neighborhoods) && data.neighborhoods.length > 0) {
        const list = sanitizeNeighborhoodList(data.neighborhoods);
        writeLocalCache(cacheKey, list);
        return {
          success: true,
          neighborhoods: list,
          count: list.length,
          city: data.city_name || cleanCity,
          fromDatabase: true,
        };
      }
    } catch {}
  }

  // 2. Cache local v3 (24h)
  const cachedList = readLocalCache(cacheKey);
  if (cachedList) {
    return {
      success: true,
      neighborhoods: cachedList,
      count: cachedList.length,
      city: cleanCity,
      fromCache: true,
    };
  }

  // 3. Consulta Overpass API filtrada por UF + município (com espelho redundante)
  const overpassList = await queryOverpassByCityAndUf(cleanCity, cleanUf);
  if (overpassList.length > 0) {
    writeLocalCache(cacheKey, overpassList);
    persistToSupabaseCatalog(normalizedKey, cleanUf, cleanCity, overpassList, "overpass");
    return {
      success: true,
      neighborhoods: overpassList,
      count: overpassList.length,
      city: cleanCity,
    };
  }

  // 4. Fallback: Nominatim validando que a cidade retornada corresponde à cidade solicitada
  try {
    const q = `${cleanCity}, ${cleanUf}, Brazil`;
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=50`;
    const nomRes = await fetch(nomUrl, { headers: { Accept: "application/json" } });

    if (nomRes.ok) {
      const nomData = await nomRes.json();
      const rawNames = [];
      (nomData || []).forEach((item) => {
        const addr = item.address || {};
        const itemCity = normalizeText(addr.city || addr.town || addr.municipality || addr.village);
        if (itemCity && itemCity !== normalizedKey) return;
        const nh = addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district;
        if (nh) rawNames.push(nh);
      });

      const nomList = sanitizeNeighborhoodList(rawNames);
      if (nomList.length > 0) {
        writeLocalCache(cacheKey, nomList);
        persistToSupabaseCatalog(normalizedKey, cleanUf, cleanCity, nomList, "nominatim");
        return {
          success: true,
          neighborhoods: nomList,
          count: nomList.length,
          city: cleanCity,
        };
      }
    }
  } catch (nomErr) {
    console.warn("Nominatim fallback falhou:", nomErr);
  }

  return {
    success: false,
    neighborhoods: [],
    city: cleanCity,
    error: `Nenhum bairro encontrado automaticamente para "${cleanCity} - ${cleanUf}". Você pode adicionar manualmente os bairros atendidos.`,
  };
}

const CITIES_CACHE_KEY = "pedemuleke_br_cities_v1";
const CITIES_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Busca todos os municípios do Brasil pela API oficial do IBGE com cache local.
 */
export async function fetchBrazilianCities() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(CITIES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.cities) &&
          parsed.cities.length > 1000 &&
          Date.now() - Number(parsed.savedAt || 0) < CITIES_CACHE_TTL_MS
        ) {
          return parsed.cities;
        }
      }
    }
  } catch (_e) {}

  try {
    const res = await fetch("https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome");
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    const cities = data
      .map((m) => {
        const name = String(m?.nome || "").trim();
        const uf = String(
          m?.microrregiao?.mesorregiao?.UF?.sigla ||
          m?.["regiao-imediata"]?.["regiao-intermediaria"]?.UF?.sigla ||
          ""
        ).trim();
        if (!name) return null;
        return {
          name,
          uf,
          label: uf ? `${name} - ${uf}` : name,
          norm: normalizeText(`${name} ${uf}`),
        };
      })
      .filter(Boolean);

    try {
      if (typeof localStorage !== "undefined" && cities.length > 1000) {
        localStorage.setItem(CITIES_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), cities }));
      }
    } catch (_e) {}

    return cities;
  } catch (_err) {
    return [];
  }
}
