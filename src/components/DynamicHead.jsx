import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTenant } from "@/lib/TenantContext";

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
  "privacidade",
  "politica-de-privacidade",
  "termos",
  "termos-de-uso",
]);

const ADMIN_FAVICON = "/icons/favicon-64x64.png";
const ADMIN_APPLE_ICON = "/icons/apple-touch-icon.png";

export default function DynamicHead() {
  const location = useLocation();
  const { tenant } = useTenant();

  useEffect(() => {
    const pathname = location.pathname.toLowerCase();
    const isLegalRoute =
      pathname === "/privacidade" ||
      pathname === "/politica-de-privacidade" ||
      pathname === "/termos" ||
      pathname === "/termos-de-uso";
    const isPublicCustomerRoute =
      pathname === "/menu" ||
      pathname.endsWith("/menu") ||
      pathname.includes("/myorders") ||
      pathname.includes("/meus-pedidos");

    let createdBlobUrl = null;

    const applyAdminManifest = (appName) => {
      if (typeof window === "undefined") return;
      const origin = window.location.origin;
      const manifestData = {
        id: `${origin}/login`,
        name: appName,
        short_name: appName,
        description:
          "Painel administrativo completo para gestão de pedidos, KDS, PDV, mesas, caixa e configurações.",
        start_url: `${origin}/login`,
        scope: `${origin}/`,
        display: "standalone",
        orientation: "any",
        theme_color: "#047857",
        background_color: "#ffffff",
        lang: "pt-BR",
        categories: ["business", "food", "productivity"],
        icons: [
          {
            src: `${origin}/icons/icon-192x192.png`,
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: `${origin}/icons/icon-512x512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: `${origin}/icons/icon-maskable-512x512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      };

      const blob = new Blob([JSON.stringify(manifestData)], {
        type: "application/manifest+json",
      });
      createdBlobUrl = URL.createObjectURL(blob);

      let manifestLink = document.querySelector("link[rel='manifest']");
      if (!manifestLink) {
        manifestLink = document.createElement("link");
        manifestLink.rel = "manifest";
        document.head.appendChild(manifestLink);
      }
      manifestLink.href = createdBlobUrl;

      let appleTitle = document.querySelector("meta[name='apple-mobile-web-app-title']");
      if (!appleTitle) {
        appleTitle = document.createElement("meta");
        appleTitle.name = "apple-mobile-web-app-title";
        document.head.appendChild(appleTitle);
      }
      appleTitle.content = appName;
    };

    const setAdminIcons = () => {
      updateFavicon(ADMIN_FAVICON, "image/png", ADMIN_APPLE_ICON);
    };

    // 1. Caso especial: Super Admin (Torre de Controle Master da Plataforma)
    if (pathname.includes("superadmin")) {
      document.title = "PedeMuleke — Super Admin";
      setAdminIcons();
      applyAdminManifest("PedeMuleke Painel Admin");
      return () => {
        if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
      };
    }

    // 2. Extrai slug da loja na URL se presente (ex: /texas-grill/dashboard -> slug = "texas-grill")
    const segments = location.pathname.split("/").filter(Boolean);
    const firstSegment = segments.length > 0 ? segments[0].toLowerCase() : null;
    const urlSlug = firstSegment && !RESERVED_SLUGS.has(firstSegment) ? firstSegment : null;

    // Caso especial: Login Geral da plataforma (sem loja específica)
    if (!urlSlug && (pathname === "/login" || pathname.includes("adminlogin"))) {
      document.title = "PedeMuleke — Login Administrativo";
      setAdminIcons();
      applyAdminManifest("PedeMuleke Painel Admin");
      return () => {
        if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
      };
    }

    // 3. Determina o nome e foto (logo) da loja ativa
    let storeName = tenant?.name || null;
    let logoUrl = null;

    if (urlSlug) {
      if (tenant?.slug === urlSlug) {
        storeName = tenant.name || urlSlug;
        logoUrl = tenant.logo_url || null;
      } else if (localStorage.getItem("current_tenant_slug") === urlSlug) {
        storeName = localStorage.getItem("current_tenant_name") || urlSlug;
      } else {
        storeName = urlSlug
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
      }
    } else {
      storeName = tenant?.name || localStorage.getItem("current_tenant_name") || null;
      logoUrl = tenant?.logo_url || null;
    }

    const displayStoreName = storeName || "PedeMuleke";

    // Garantia estrita: se a loja NÃO for a Vruum Burguer, NUNCA usa imagem da Vruum Burguer
    if (urlSlug && urlSlug !== "vrumm" && urlSlug !== "vruum-burguer") {
      if (logoUrl && logoUrl.includes("photo-1550547660-d9450f859349")) {
        logoUrl = null;
      }
    }

    // 4. Título dinâmico da aba com base na tela
    if (pathname.includes("dashboard")) {
      document.title = `PedeMuleke - ${displayStoreName} — Painel Admin`;
    } else if (pathname.includes("clients") || pathname.includes("clientes")) {
      document.title = `PedeMuleke - ${displayStoreName} — Clientes`;
    } else if (pathname.includes("orders") || pathname.includes("pedidos")) {
      document.title = `PedeMuleke - ${displayStoreName} — Pedidos`;
    } else if (pathname.includes("products") || pathname.includes("produtos")) {
      document.title = `PedeMuleke - ${displayStoreName} — Produtos`;
    } else if (pathname.includes("categories") || pathname.includes("categorias")) {
      document.title = `PedeMuleke - ${displayStoreName} — Categorias`;
    } else if (pathname.includes("settings") || pathname.includes("configuracoes")) {
      document.title = `PedeMuleke - ${displayStoreName} — Configurações`;
    } else if (pathname.includes("reports") || pathname.includes("relatorios")) {
      document.title = `PedeMuleke - ${displayStoreName} — Relatórios`;
    } else if (pathname.includes("pdv")) {
      document.title = `PedeMuleke - ${displayStoreName} — PDV Balcão`;
    } else if (pathname === "/privacidade" || pathname === "/politica-de-privacidade") {
      document.title = "PedeMuleke — Política de Privacidade";
    } else if (pathname === "/termos" || pathname === "/termos-de-uso") {
      document.title = "PedeMuleke — Termos de Uso";
    } else if (pathname === "/login" || pathname.includes("adminlogin") || pathname.endsWith("/admin")) {
      document.title = `PedeMuleke - ${displayStoreName} — Login Administrativo`;
    } else if (pathname.includes("myorders") || pathname.includes("meus-pedidos")) {
      document.title = `${displayStoreName} — Meus Pedidos`;
    } else if (isPublicCustomerRoute) {
      document.title = `${displayStoreName} — Cardápio Online`;
    } else {
      document.title = `PedeMuleke - ${displayStoreName}`;
    }

    // 5. Páginas legais públicas: ícone do PedeMuleke, sem PWA Admin
    if (isLegalRoute) {
      const manifestLink = document.querySelector("link[rel='manifest']");
      if (manifestLink) manifestLink.remove();
      setAdminIcons();
      return undefined;
    }

    // 6. Rotas públicas de cliente (Cardápio / Meus Pedidos): sem PWA Admin, favicon da loja se houver
    if (isPublicCustomerRoute) {
      const manifestLink = document.querySelector("link[rel='manifest']");
      if (manifestLink) manifestLink.remove();

      if (logoUrl) {
        updateFavicon(logoUrl, "image/png", logoUrl);
      } else {
        clearFavicon();
      }
      return undefined;
    }

    // 6. Rotas do Admin: SEMPRE usa a logo PedeMuleke (mascote fundo branco) e nome "PedeMuleke - {empresa}"
    setAdminIcons();
    const pwaName = storeName ? `PedeMuleke - ${storeName}` : "PedeMuleke Painel Admin";
    applyAdminManifest(pwaName);

    return () => {
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [location.pathname, tenant]);

  const clearFavicon = () => {
    const existingIcons = document.querySelectorAll("link[rel*='icon']");
    existingIcons.forEach((el) => el.remove());

    const favicon = document.createElement("link");
    favicon.rel = "icon";
    favicon.href = "data:,";
    document.head.appendChild(favicon);

    const shortcut = document.createElement("link");
    shortcut.rel = "shortcut icon";
    shortcut.href = "data:,";
    document.head.appendChild(shortcut);

    const appleTouchIcon = document.createElement("link");
    appleTouchIcon.rel = "apple-touch-icon";
    appleTouchIcon.href = "data:,";
    document.head.appendChild(appleTouchIcon);
  };

  const updateFavicon = (href, type = "image/png", appleHref = href) => {
    const existingIcons = document.querySelectorAll("link[rel*='icon']");
    existingIcons.forEach((el) => el.remove());

    const favicon = document.createElement("link");
    favicon.rel = "icon";
    favicon.type = type;
    favicon.href = href;
    document.head.appendChild(favicon);

    const shortcut = document.createElement("link");
    shortcut.rel = "shortcut icon";
    shortcut.type = type;
    shortcut.href = href;
    document.head.appendChild(shortcut);

    const appleTouchIcon = document.createElement("link");
    appleTouchIcon.rel = "apple-touch-icon";
    appleTouchIcon.href = appleHref;
    document.head.appendChild(appleTouchIcon);
  };

  return null;
}
