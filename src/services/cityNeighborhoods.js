import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/**
 * Serviço de Busca de Bairros Oficiais por Cidade/UF:
 * 1. Consulta o catálogo compartilhado no Supabase (`city_neighborhoods`).
 * 2. Usa cache local v2 (24h) para respostas instantâneas.
 * 3. Consulta Overpass (OpenStreetMap) filtrado por UF (ISO3166-2) e município (admin_level=8),
 *    com deduplicação normalizada (sem acento/case/prefixo "Bairro ") e limpeza de ruído.
 * 4. Fallback Nominatim validando município correspondente.
 * 5. Salva cidades novas no Supabase para reutilização entre lojas.
 */

const CACHE_PREFIX = "delivery_nh_cache_v2_";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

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
      // Prefere versão sem prefixo "Bairro " e com acentuação oficial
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

// Catálogo offline curado (usado apenas como fallback se o Supabase estiver indisponível)
const KNOWN_CITY_NEIGHBORHOODS = {
  "conselheiro lafaiete": [
    "Albertina", "Albinópolis", "Angélica", "Antônio Severino", "Arcádia",
    "Barreira", "Bela Vista", "Belavinha", "Cachoeira", "Campo Alegre",
    "Carijós", "Centro", "Chapada", "Cidade Satélite", "Copacabana", "Distrito Industrial",
    "Dom Silvério", "Fonte Grande", "Gagé", "Granja das Hortênsias", "Jardim Alvorada",
    "Jardim América", "Jardim Cachoeira", "Jardim do Sol", "Jardim Europa", "Morro da Mina",
    "Morro Vermelho", "Novo Horizonte", "Oscar Correia", "Padre Pedro", "Paulo VI",
    "Progresso", "Queluz", "Real de Queluz", "Recanto dos Colibris", "Residencial Aroeiras",
    "Residencial Topázio", "Sagrado Coração de Jesus", "Santa Cecília", "Santa Cruz",
    "Santa Efigênia", "Santa Luzia", "Santa Maria", "Santa Matilde", "Santa Rosa",
    "Santa Terezinha", "Santo Agostinho", "Santo Antônio", "São Benedito", "São Dimas",
    "São Geraldo", "São Gonçalo", "São João", "São José", "São Judas Tadeu", "São Lucas",
    "São Marcos", "São Sebastião", "Siderúrgico", "Sion", "Triângulo", "União",
    "Vila Imperial", "Vila Resende", "Vista Alegre",
  ],
  "congonhas": [
    "Alvorada", "Basílica", "Boa Vista", "Campinho", "Centro", "Dom Oscar", "Eldorado",
    "Grand Park", "Ideal", "Jardim Profeta", "Lamartine", "Lobo Leite", "Matriz",
    "Nova Cidade", "Novo Cruzeiro", "Pascoal Vartuli", "Pires", "Praia", "Primavera",
    "Residencial Gualter", "Rosário", "Santa Mônica", "São Gonçalo", "Vila Andréas",
    "Vila São Vicente",
  ],
  "ouro branco": [
    "Amália Rodrigues", "Belvedere", "Centro", "Coqueiros", "Inconfidentes", "Luzia Augusta",
    "Nossa Senhora da Conceição", "Novo Horizonte", "Pioneiros", "Primeiro de Maio",
    "São Francisco", "Siderurgia", "Soledade", "Tiradentes", "Vale do Sol",
  ],
};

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

async function queryOverpassByCityAndUf(cleanCity, uf) {
  const escaped = escapeOverpassRegex(cleanCity);
  const query = `[out:json][timeout:20];
area["ISO3166-2"="BR-${uf}"]->.uf;
area["name"~"^${escaped}$",i]["boundary"="administrative"]["admin_level"="8"](area.uf)->.searchArea;
(
  node["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
  way["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
  relation["place"~"^(suburb|neighbourhood|quarter)$"](area.searchArea);
);
out tags;`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) return [];
    const data = await response.json();
    const rawNames = (data?.elements || [])
      .map((el) => el.tags?.name)
      .filter(Boolean);
    return sanitizeNeighborhoodList(rawNames);
  } catch {
    clearTimeout(timeoutId);
    return [];
  }
}

export async function fetchCityNeighborhoods(cityName, stateUf = "MG") {
  if (!cityName || !cityName.trim()) {
    return { success: false, neighborhoods: [], error: "Nome da cidade não informado." };
  }

  const cleanCity = cityName.trim();
  const cleanUf = String(stateUf || "MG").trim().toUpperCase().slice(0, 2) || "MG";
  const normalizedKey = normalizeText(cleanCity);
  const cacheKey = `${CACHE_PREFIX}${normalizedKey}_${cleanUf.toLowerCase()}`;

  // 1. Tenta buscar primeiro no catálogo persistente do Supabase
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

  // 2. Fallback para lista curada offline (cidades principais)
  if (KNOWN_CITY_NEIGHBORHOODS[normalizedKey]) {
    const list = sanitizeNeighborhoodList(KNOWN_CITY_NEIGHBORHOODS[normalizedKey]);
    return {
      success: true,
      neighborhoods: list,
      count: list.length,
      city: cleanCity,
      fromKnownCatalog: true,
    };
  }

  // 3. Cache local v2 (24h)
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

  // 4. Consulta Overpass API filtrada por UF + município (admin_level=8)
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

  // 5. Fallback: Nominatim validando que a cidade retornada corresponde à cidade solicitada
  try {
    const q = `${cleanCity}, ${cleanUf}, Brazil`;
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=50`;
    const nomRes = await fetch(nomUrl);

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
