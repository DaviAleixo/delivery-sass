import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation, useParams } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { clearAllTenantCaches } from "@/entities/storage";

const TenantContext = createContext({
  tenant: null,
  tenantId: null,
  tenantSlug: null,
  isLoadingTenant: true,
  tenantNotFound: false,
  themeConfig: null,
});

// Lista de palavras reservadas que não são slugs de lojas
const RESERVED_SLUGS = new Set([
  "menu",
  "dashboard",
  "orders",
  "pedidos",
  "pdv",
  "pdvorders",
  "clients",
  "products",
  "categories",
  "banners",
  "coupons",
  "complements",
  "reports",
  "settings",
  "superadmin",
  "adminlogin",
  "login",
  "myorders",
  "printorder",
  "home",
  "api",
]);

export function TenantProvider({ children }) {
  const location = useLocation();
  const [tenant, setTenant] = useState(null);
  const [isLoadingTenant, setIsLoadingTenant] = useState(true);
  const [tenantNotFound, setTenantNotFound] = useState(false);

  // Extrai o possível slug do primeiro segmento da URL
  const extractSlugFromPath = () => {
    const segments = location.pathname.split("/").filter(Boolean);
    if (segments.length > 0) {
      const first = segments[0].toLowerCase();
      if (!RESERVED_SLUGS.has(first)) {
        return first;
      }
    }
    // Se for SuperAdmin, não há tenant ativo
    if (location.pathname.toLowerCase().includes("superadmin")) {
      return null;
    }
    // Fallback para o tenant salvo na sessão ou nulo
    return localStorage.getItem("current_tenant_slug") || null;
  };

  const currentSlug = extractSlugFromPath();

  useEffect(() => {
    if (currentSlug && currentSlug !== "vrumm" && currentSlug !== "vruum-burguer" && currentSlug !== localStorage.getItem("current_tenant_slug")) {
      clearAllTenantCaches();
    }
    loadTenantData(currentSlug);
  }, [currentSlug, location.pathname]);

  const loadTenantData = async (slugToSearch) => {
    if (!slugToSearch) {
      setTenant(null);
      setTenantNotFound(false);
      setIsLoadingTenant(false);
      return;
    }

    setIsLoadingTenant(true);
    setTenantNotFound(false);
    try {
      if (isSupabaseConfigured() && supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        const sourceTable = session?.user ? "tenants" : "tenants_public";
        // Busca o restaurante pelo slug ou id (suporta alias vrumm / vruum-burguer)
        let query = supabase.from(sourceTable).select("*");
        if (slugToSearch === "vrumm" || slugToSearch === "vruum-burguer") {
          query = query.or("slug.eq.vruum-burguer,slug.eq.vrumm,id.eq.a0000000-0000-0000-0000-000000000001");
        } else {
          query = query.eq("slug", slugToSearch);
        }

        let { data, error } = await query.maybeSingle();

        // Se o usuário estiver logado em outra loja, a RLS de `tenants` oculta lojas terceiras (ex: /demo/menu);
        // nesse caso faz fallback para a view pública `tenants_public`.
        if ((!data || error) && sourceTable === "tenants") {
          let pubQuery = supabase.from("tenants_public").select("*");
          if (slugToSearch === "vrumm" || slugToSearch === "vruum-burguer") {
            pubQuery = pubQuery.or("slug.eq.vruum-burguer,slug.eq.vrumm,id.eq.a0000000-0000-0000-0000-000000000001");
          } else {
            pubQuery = pubQuery.eq("slug", slugToSearch);
          }
          const pubRes = await pubQuery.maybeSingle();
          if (!pubRes.error && pubRes.data) {
            data = pubRes.data;
            error = null;
          }
        }

        if (!error && data) {
          setTenant(data);
          setTenantNotFound(false);

          // 🔒 Se um operador/admin de restaurante (não super_admin) estiver logado,
          // não sobrescreve os identificadores oficiais do restaurante dele no localStorage caso acesse outra URL
          const rawUser = localStorage.getItem("admin_user");
          let isForeignStoreForAdmin = false;
          if (rawUser) {
            try {
              const parsed = JSON.parse(rawUser);
              if (parsed?.tenant_slug && parsed?.role !== "super_admin" && parsed.tenant_slug.toLowerCase() !== data.slug.toLowerCase()) {
                isForeignStoreForAdmin = true;
              }
            } catch {}
          }

          if (!isForeignStoreForAdmin) {
            localStorage.setItem("current_tenant_id", data.id);
            localStorage.setItem("current_tenant_slug", data.slug);
            localStorage.setItem("current_tenant_name", data.name);
            localStorage.setItem(`tenant_id_by_slug_${data.slug}`, data.id);
            localStorage.setItem(`tenant_name_by_slug_${data.slug}`, data.name);
          }

          // Injeta a cor primária dinâmica da marca no CSS
          if (data.theme_config?.primary_color) {
            document.documentElement.style.setProperty("--primary-color", data.theme_config.primary_color);
          }
          return;
        }
      }

      // Se o slug for especificamente a loja piloto Vruum Burguer
      if (slugToSearch === "vrumm" || slugToSearch === "vruum-burguer") {
        const fallbackTenant = {
          id: "a0000000-0000-0000-0000-000000000001",
          slug: "vruum-burguer",
          name: "Vruum Burguer",
          plan: "basic",
          logo_url: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&h=300&fit=crop",
          banner_url: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=1200&h=400&fit=crop",
          phone: "(11) 99999-9999",
          whatsapp: "11999999999",
          address: "Av. Brasil, 1500 - Centro",
          delivery_fee: 6.50,
          min_order_value: 20.00,
          delivery_time: "40-50 min",
          opening_time: "18:00",
          closing_time: "23:59",
          open_days: ["segunda","terca","quarta","quinta","sexta","sabado","domingo"],
          theme_config: { primary_color: "#E11D48", secondary_color: "#111827" },
          payment_methods: {
            accept_cash: true,
            accept_card_credit: true,
            accept_card_debit: true,
            accept_card_meal: true,
            accept_online_mp: false,
            mp_access_token: "",
          },
          is_active: true,
        };
        setTenant(fallbackTenant);
        setTenantNotFound(false);
        localStorage.setItem("current_tenant_id", fallbackTenant.id);
        localStorage.setItem("current_tenant_slug", fallbackTenant.slug);
        localStorage.setItem("current_tenant_name", fallbackTenant.name);
      } else if (isSupabaseConfigured() && supabase) {
        // Slug inexistente no banco: nunca inventar cardápio ou vazar dados de outra loja
        setTenant(null);
        setTenantNotFound(true);
      } else {
        // Se for uma nova loja, NUNCA herda dados da Vruum Burguer: tudo 100% limpo!
        const cleanName = slugToSearch.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
        const cleanTenant = {
          id: localStorage.getItem(`tenant_id_by_slug_${slugToSearch}`) || null,
          slug: slugToSearch,
          name: localStorage.getItem(`tenant_name_by_slug_${slugToSearch}`) || cleanName,
          plan: "basic",
          logo_url: null,
          banner_url: null,
          phone: "",
          whatsapp: "",
          address: "",
          instagram: "",
          delivery_fee: 0,
          min_order_value: 0,
          delivery_time: "40-50 min",
          opening_time: "18:00",
          closing_time: "23:59",
          open_days: [],
          theme_config: { primary_color: "#E11D48", secondary_color: "#111827" },
          is_active: true,
        };
        setTenant(cleanTenant);
      }
    } catch (_err) {
      console.warn("Erro ao resolver tenant:", _err);
    } finally {
      setIsLoadingTenant(false);
    }
  };

  const resolvedTenantId = (() => {
    if (tenant?.id) return tenant.id;
    if (currentSlug === "vrumm" || currentSlug === "vruum-burguer") return "a0000000-0000-0000-0000-000000000001";
    if (currentSlug) {
      const cachedBySlug = localStorage.getItem(`tenant_id_by_slug_${currentSlug}`);
      if (cachedBySlug) return cachedBySlug;
      if (localStorage.getItem("current_tenant_slug") === currentSlug) {
        return localStorage.getItem("current_tenant_id") || null;
      }
      return null; // NUNCA retorna o tenant_id de outra empresa!
    }
    return localStorage.getItem("current_tenant_id") || null;
  })();

  const value = {
    tenant,
    tenantId: resolvedTenantId,
    tenantSlug: tenant?.slug || currentSlug || null,
    isLoadingTenant,
    tenantNotFound,
    themeConfig: tenant?.theme_config || null,
  };

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  return useContext(TenantContext);
}
