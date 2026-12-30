import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { LayoutDashboard, Package, Boxes, ShoppingBag, Settings, LogOut, Image as ImageIcon, Tag, BarChart, Folder, Users, Monitor, Layers, Flame, Lock, CreditCard, ExternalLink, RefreshCw, Bike, ChevronRight, ChevronDown, UtensilsCrossed, Wallet, CircleDollarSign, Sparkles, Loader2 } from "lucide-react";
import { Settings as SettingsEntity } from "@/entities/Settings";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { isRealtimeChannelActive } from "@/lib/realtimeHub";
import { useAuth } from "@/lib/AuthContext";
import { getStoreStatusInfo } from "@/utils/storeStatus";
import { getBrasiliaParts, getBrasiliaTodayKey } from "@/utils/dateTime";
import { createSelfAsaasSubscription } from "@/services/asaasService";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PrinterNavbarControl from "@/components/admin/PrinterNavbarControl";
import FirstLoginContractModal from "@/components/admin/FirstLoginContractModal";
import OfflineSyncBanner from "@/components/admin/OfflineSyncBanner";
import { scheduleOfflinePreload } from "@/lib/offlinePreload";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast as sonnerToast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const navigationItems = [
  {
    title: "Dashboard",
    pageKey: "Dashboard",
    url: createPageUrl("Dashboard"),
    icon: LayoutDashboard,
  },
  {
    title: "Pedidos",
    pageKey: "Orders",
    url: createPageUrl("Orders"),
    icon: ShoppingBag,
  },
  {
    title: "PDV Balcão",
    pageKey: "PDV",
    url: createPageUrl("PDV"),
    icon: Monitor,
  },
  {
    title: "Gestão de Caixa",
    pageKey: "CashManagement",
    url: createPageUrl("CashManagement"),
    icon: Wallet,
  },
  {
    title: "Financeiro",
    pageKey: "Financial",
    url: createPageUrl("Financial"),
    icon: CircleDollarSign,
  },
  {
    title: "Salão & Mesas",
    pageKey: "Tables",
    url: createPageUrl("Tables"),
    icon: UtensilsCrossed,
  },
  {
    title: "KDS",
    pageKey: "KDS",
    url: createPageUrl("KDS"),
    icon: Flame,
  },
  {
    title: "Entregadores",
    pageKey: "DeliveryDrivers",
    url: createPageUrl("DeliveryDrivers"),
    icon: Bike,
    hidden: true,
  },
  {
    title: "Clientes",
    pageKey: "Clients",
    url: createPageUrl("Clients"),
    icon: Users,
  },
  {
    title: "Produtos",
    pageKey: "Products",
    url: createPageUrl("Products"),
    icon: Package,
  },
  {
    title: "Estoque",
    pageKey: "Stock",
    url: createPageUrl("Stock"),
    icon: Boxes,
  },
  {
    title: "Categorias",
    pageKey: "Categories",
    url: createPageUrl("Categories"),
    icon: Folder,
  },
  {
    title: "Complementos",
    pageKey: "Complements",
    url: createPageUrl("Complements"),
    icon: Layers,
  },
  {
    title: "Cupons",
    pageKey: "Coupons",
    url: createPageUrl("Coupons"),
    icon: Tag,
  },
  {
    title: "Banners",
    pageKey: "Banners",
    url: createPageUrl("Banners"),
    icon: ImageIcon,
  },
  {
    title: "Relatórios",
    pageKey: "Reports",
    url: createPageUrl("Reports"),
    icon: BarChart,
  },
  {
    title: "Configurações",
    pageKey: "Settings",
    url: createPageUrl("Settings"),
    icon: Settings,
  },
];

import { Order } from "@/entities/Order";
import { soundAlert } from "@/utils/soundAlert";
import { useToast } from "@/components/ui/use-toast";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user: authUser, isAdminAuthenticated: isSessionAuth, isLoadingAuth, logout } = useAuth();
  const [user, setUser] = React.useState(null);
  const [settings, setSettings] = React.useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = React.useState(true);
  const [openNavGroups, setOpenNavGroups] = React.useState(() => {
    try {
      const saved = localStorage.getItem("pedemuleke_sidebar_open_groups");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [pendingOrdersCount, setPendingOrdersCount] = React.useState(0);
  const [showBillingModal, setShowBillingModal] = React.useState(false);
  const [billingCpfCnpj, setBillingCpfCnpj] = React.useState("");
  const [isGeneratingBilling, setIsGeneratingBilling] = React.useState(false);
  const [billingError, setBillingError] = React.useState("");
  const [generatedPayLink, setGeneratedPayLink] = React.useState("");
  
  const knownPendingIds = React.useRef(new Set());
  const isFirstLoad = React.useRef(true);
  const isFetchingRef = React.useRef(false);

  const publicPages = ["Menu", "MyOrders", "AdminLogin", "Home", "PrintOrder", "PrintShiftClosing", "SuperAdmin"];
  const isPublicPage = publicPages.includes(currentPageName);
  const isAdminAuthenticated = isSupabaseConfigured()
    ? isSessionAuth
    : (isSessionAuth || (typeof window !== "undefined" && localStorage.getItem("admin_auth") === "authenticated"));

  React.useEffect(() => {
    if (authUser) {
      setUser(authUser);
    }
  }, [authUser]);

  React.useEffect(() => {
    loadUser();
    loadSettings();
    setIsCheckingAuth(false);
  }, [location.pathname, currentPageName]);

  React.useEffect(() => {
    if (!isPublicPage && isAdminAuthenticated && user?.tenant_id && user?.role !== "super_admin") {
      scheduleOfflinePreload(user.tenant_id);
    }
  }, [isPublicPage, isAdminAuthenticated, user?.tenant_id, user?.role]);

  const pathSegments = location.pathname.split("/").filter(Boolean);
  const RESERVED_LIST = new Set(["menu", "dashboard", "orders", "pedidos", "pdv", "kds", "garcom", "waiter", "deliverydrivers", "clients", "products", "categories", "banners", "coupons", "complements", "reports", "settings", "superadmin", "adminlogin", "login", "myorders", "printorder", "home", "api"]);
  const routeStoreSlug = pathSegments.length > 0 && !RESERVED_LIST.has(pathSegments[0].toLowerCase()) ? pathSegments[0].toLowerCase() : null;
  const prettySlugName = routeStoreSlug ? routeStoreSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : null;

  const currentStoreName = settings?.restaurant_name 
    || (routeStoreSlug ? (routeStoreSlug === "vrumm" || routeStoreSlug === "vruum-burguer" ? "Vruum Burguer" : prettySlugName) : (typeof window !== "undefined" ? localStorage.getItem("current_tenant_name") : null)) 
    || 'Vruum Burguer';

  // Sincroniza em tempo real o contador de pedidos pendentes na barra lateral
  React.useEffect(() => {
    const handleCountChange = (e) => {
      if (typeof e.detail === "number") {
        setPendingOrdersCount(e.detail);
      }
    };
    window.addEventListener("pendingOrdersCountChanged", handleCountChange);
    return () => window.removeEventListener("pendingOrdersCountChanged", handleCountChange);
  }, []);

  React.useEffect(() => {
    if (!isPublicPage && !isAdminAuthenticated && !isLoadingAuth && !isCheckingAuth) {
      navigate(createPageUrl("AdminLogin"), { replace: true });
      return;
    }

    // 🔒 Blindagem Cross-Tenant Estrita:
    // Impede que um operador/administrador da Loja A acesse o painel administrativo da Loja B
    if (!isPublicPage && isAdminAuthenticated && user && !isLoadingAuth) {
      const isSuperAdmin = user.role === "super_admin";
      if (!isSuperAdmin && routeStoreSlug && user.tenant_slug) {
        const cleanRouteSlug = routeStoreSlug.toLowerCase();
        const cleanUserSlug = user.tenant_slug.toLowerCase();
        const cleanUserCode = user.tenant_code ? String(user.tenant_code).toLowerCase() : "";
        const isMatch = cleanRouteSlug === cleanUserSlug || (cleanUserCode && cleanRouteSlug === cleanUserCode);
        if (!isMatch) {
          toast({
            title: "Acesso Não Autorizado",
            description: `Você não possui permissão para acessar o painel de "${routeStoreSlug}".`,
            variant: "destructive",
          });
          navigate(`/${cleanUserSlug}/dashboard`, { replace: true });
          return;
        }
      }
    }
  }, [isPublicPage, isAdminAuthenticated, isLoadingAuth, isCheckingAuth, user, routeStoreSlug, navigate, toast]);

  // Alerta Global de Novos Pedidos para TODAS as abas do Painel Administrativo do RESTAURANTE (nunca SuperAdmin)
  React.useEffect(() => {
    const isVisualOnly = settings?.salon_mode === "showcase" || settings?.plan === "showcase";
    if (isPublicPage || !isAdminAuthenticated || currentPageName === "SuperAdmin" || isVisualOnly) {
      soundAlert.stopContinuousAlert();
      soundAlert.setPendingCount(0);
      return;
    }

    // Solicita permissão para notificações na área de trabalho do PC
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    const checkNewOrders = async () => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const ordersData = await Order.list("-created_date", 25);
        const safeOrders = Array.isArray(ordersData) ? ordersData : [];
        const currentPending = safeOrders.filter(o => o.status === 'pendente');
        const currentPendingIds = currentPending.map(o => o.id);

        // Atualiza o alarme sonoro contínuo do restaurante
        soundAlert.setPendingCount(currentPending.length);

        // Atualiza a numeração de pedidos pendentes na barra lateral
        setPendingOrdersCount(currentPending.length);
        if (typeof document !== "undefined" && currentPending.length > 0) {
          document.title = `(${currentPending.length}) 🛵 ${currentStoreName} — Pedidos`;
        }

        if (!isFirstLoad.current) {
          const newOrders = currentPending.filter(o => !knownPendingIds.current.has(o.id));
          if (newOrders.length > 0) {
            // Notificação visual na tela
            const firstNew = newOrders[0];
            const orderNum = String(firstNew.id).slice(-6).toUpperCase();
            const clientName = firstNew.customer_name || "Cliente";
            
            toast({
              title: "🔔 Novo Pedido Recebido!",
              description: `Pedido #${orderNum} de ${clientName} (${firstNew.order_type === 'delivery' ? 'Delivery 🛵' : firstNew.order_type === 'dine_in' ? 'Mesa 🍽️' : 'Retirada 🥡'})`,
              duration: 10000,
            });

            // Notificação do Navegador (fecha automaticamente em 10 segundos)
            if ("Notification" in window && Notification.permission === "granted") {
              try {
                const notif = new Notification(`🔔 Novo Pedido #${orderNum}!`, {
                  body: `${clientName} acabou de enviar um pedido. Abra o painel para confirmar!`,
                  icon: "/favicon.ico",
                  tag: `order-${firstNew.id}`
                });
                setTimeout(() => {
                  try { notif.close(); } catch {}
                }, 10000);
              } catch (_e) {}
            }
          }
        }

        knownPendingIds.current = new Set(currentPendingIds);
        isFirstLoad.current = false;
      } catch (err) {
        console.log("Erro no monitor global de pedidos:", err);
      } finally {
        isFetchingRef.current = false;
      }
    };

    checkNewOrders();

    const activeTenantId = typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null;
    const rtFilter = activeTenantId ? `tenant_id=eq.${activeTenantId}` : null;
    let tickCount = 0;

    // Fallback inteligente: quando Realtime está ativo, reconcilia apenas a cada ~60s (e pula se a tela ativa já é Orders/KDS)
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (currentPageName === "Orders" || currentPageName === "KDS") return;
      tickCount += 1;
      const hasRealtime = Boolean(rtFilter && isRealtimeChannelActive("orders", rtFilter));
      if (hasRealtime && tickCount % 2 !== 0) return;
      checkNewOrders();
    }, 30000);

    // Atualiza imediatamente quando o lojista voltar à aba do painel
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        checkNewOrders();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    let unsubscribe;
    try {
      if (activeTenantId) {
        unsubscribe = Order.subscribe(() => {
          checkNewOrders();
        }, { filter: rtFilter });
      }
    } catch (_e) {}

    return () => {
      clearInterval(interval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (unsubscribe && typeof unsubscribe === "function") unsubscribe();
      soundAlert.stopContinuousAlert();
      soundAlert.setPendingCount(0);
    };
  }, [isPublicPage, isAdminAuthenticated, currentPageName, settings, user]);


  const loadUser = async () => {
    try {
      // 1. Tentar ler sessão nativa do Supabase Auth
      if (isSupabaseConfigured() && supabase) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user) {
            const { data: member } = await supabase
              .from("tenant_admins")
              .select("id, tenant_id, role, username")
              .eq("user_id", session.user.id)
              .maybeSingle();

            if (member) {
              let resolvedPerms = ["*"];
              if (member.role !== "super_admin" && member.role !== "admin") {
                const { data: adminProf } = await supabase
                  .from("admin_users")
                  .select("permissions")
                  .eq("id", session.user.id)
                  .maybeSingle();
                if (Array.isArray(adminProf?.permissions) && adminProf.permissions.length > 0) {
                  resolvedPerms = adminProf.permissions;
                }
              }
              setUser({
                id: member.id,
                user_id: session.user.id,
                username: member.username,
                role: member.role,
                tenant_id: member.tenant_id,
                permissions: resolvedPerms,
              });
              return;
            }
          }
        } catch (_authErr) {}
        setUser(null);
        return;
      }

      // 2. Fallback apenas quando Supabase não está configurado (modo demonstração offline)
      const storedAdmin = localStorage.getItem("admin_user");
      if (storedAdmin) {
        let username = "admin";
        let role = "admin";
        let permissions = [];
        let id = null;

        try {
          const parsed = JSON.parse(storedAdmin);
          if (typeof parsed === "string") {
            username = parsed;
          } else if (typeof parsed === "object" && parsed !== null) {
            username = parsed.username || parsed.name || parsed.email?.split("@")[0] || "admin";
            role = parsed.role || "admin";
            permissions = Array.isArray(parsed.permissions) ? parsed.permissions : [];
            id = parsed.id || null;
          }
        } catch {
          username = storedAdmin;
        }

        setUser({
          id,
          username,
          role,
          permissions,
        });
        return;
      }

      setUser(null);
    } catch (_error) {
      console.log("User not authenticated", _error);
      setUser(null);
    }
  };

  const userPermissions = React.useMemo(() => {
    let effectiveUser = user;
    if (!effectiveUser && typeof window !== "undefined" && navigator.onLine === false) {
      try {
        const raw = localStorage.getItem("admin_user");
        if (raw) effectiveUser = JSON.parse(raw);
      } catch (_e) {}
    }
    if (!effectiveUser) return [];
    if (effectiveUser.role === "admin" || effectiveUser.role === "super_admin" || effectiveUser.role === "owner") return ["*"];
    return Array.isArray(effectiveUser.permissions) ? effectiveUser.permissions : [];
  }, [user]);

  const hasPermission = React.useCallback((pageKey) => {
    if (!pageKey) return true;
    if (userPermissions.includes("*")) return true;
    if (userPermissions.includes(pageKey)) return true;
    if (pageKey === "PDVOrders") {
      return hasPermission("PDV");
    }
    if (pageKey === "DeliveryDrivers" && (userPermissions.includes("Orders") || userPermissions.includes("Settings") || userPermissions.includes("PDV"))) {
      return true;
    }
    return false;
  }, [userPermissions]);

  const activeSlug = routeStoreSlug || (typeof window !== "undefined" ? localStorage.getItem("current_tenant_slug") : null) || "vrumm";

  const allowedNavigationItems = React.useMemo(() => {
    const plan = settings?.plan;
    const salonMode = settings?.salon_mode || (plan === "showcase" ? "showcase" : (plan === "table" ? "table_only" : "full"));
    const isVisualOnly = salonMode === "showcase" || plan === "showcase";
    const isTableOnly = salonMode === "table_only" || plan === "table";

    return navigationItems
      .filter(item => {
        if (item.hidden) return false;
        if (!hasPermission(item.pageKey)) return false;
        if (item.pageKey === "Tables" && (settings?.accepts_dine_in === false || isVisualOnly)) return false;
        if (isVisualOnly) {
          const allowedInShowcase = ["Products", "Categories", "Complements", "Banners", "Settings"];
          return allowedInShowcase.includes(item.pageKey);
        } else if (isTableOnly) {
          const hiddenInTableOnly = ["DeliveryDrivers"];
          return !hiddenInTableOnly.includes(item.pageKey);
        }
        return true;
      })
      .map(item => ({
        ...item,
        url: `/${activeSlug}/${item.pageKey}`
      }));
  }, [hasPermission, activeSlug, settings?.plan, settings?.salon_mode, settings?.accepts_dine_in]);

  const sidebarGroups = React.useMemo(() => {
    const byKey = new Map(allowedNavigationItems.map((it) => [it.pageKey, it]));
    const pick = (keys) => keys.map((k) => byKey.get(k)).filter(Boolean);

    return {
      topItems: pick(["Dashboard", "Orders", "PDV"]),
      groups: [
        { id: "salao", label: "Salão & Operação", icon: UtensilsCrossed, items: pick(["Tables", "KDS", "DeliveryDrivers"]) },
        { id: "catalogo", label: "Cardápio & Estoque", icon: Package, items: pick(["Products", "Stock", "Categories", "Complements"]) },
        { id: "financeiro", label: "Financeiro & Gestão", icon: Wallet, items: pick(["CashManagement", "Financial", "Reports"]) },
        { id: "marketing", label: "Marketing & Clientes", icon: Users, items: pick(["Clients", "Coupons", "Banners"]) },
      ].filter((g) => g.items.length > 0),
      bottomItems: pick(["Settings"]),
    };
  }, [allowedNavigationItems]);

  React.useEffect(() => {
    const activeGroup = sidebarGroups.groups.find((g) =>
      g.items.some((item) => location.pathname === item.url)
    );
    if (activeGroup) {
      setOpenNavGroups((prev) => {
        if (prev[activeGroup.id]) return prev;
        const next = { ...prev, [activeGroup.id]: true };
        try { localStorage.setItem("pedemuleke_sidebar_open_groups", JSON.stringify(next)); } catch {}
        return next;
      });
    }
  }, [location.pathname, sidebarGroups.groups]);

  const toggleNavGroup = (groupId) => {
    setOpenNavGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try { localStorage.setItem("pedemuleke_sidebar_open_groups", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Se o usuário tentar acessar uma tela para a qual não tem permissão, redireciona
  React.useEffect(() => {
    if (!isPublicPage && isAdminAuthenticated && user && allowedNavigationItems.length > 0) {
      const effectivePageKey = currentPageName === "PDVOrders" ? "PDV" : currentPageName;
      const isAllowedByPlan = allowedNavigationItems.some(item => item.pageKey === effectivePageKey);
      if (!hasPermission(currentPageName) || !isAllowedByPlan) {
        const firstAllowed = allowedNavigationItems[0];
        if (firstAllowed) {
          toast({
            title: "Acesso Não Permitido",
            description: `Seu plano não possui acesso à tela "${currentPageName}".`,
            variant: "destructive",
          });
          navigate(firstAllowed.url, { replace: true });
        }
      }
    }
  }, [currentPageName, user, isPublicPage, isAdminAuthenticated, allowedNavigationItems, hasPermission, navigate, toast]);

  const loadSettings = async () => {
    try {
      const segments = location.pathname.split("/").filter(Boolean);
      const RESERVED = new Set(["menu", "dashboard", "orders", "pedidos", "pdv", "tables", "garcom", "waiter", "kds", "deliverydrivers", "clients", "products", "categories", "banners", "coupons", "complements", "reports", "settings", "superadmin", "adminlogin", "login", "myorders", "printorder", "home", "api"]);
      const slugFromPath = segments.length > 0 && !RESERVED.has(segments[0].toLowerCase()) ? segments[0].toLowerCase() : null;

      // 🔒 Proteção Cross-Tenant: Bloqueia leitura e sobrescrita de configurações de outra loja no painel admin
      if (!isPublicPage && user && user.role !== "super_admin" && user.tenant_slug) {
        const cleanRoute = slugFromPath?.toLowerCase();
        const cleanUser = user.tenant_slug.toLowerCase();
        if (cleanRoute && cleanRoute !== cleanUser) {
          return;
        }
      }

      const targetSlug = slugFromPath || localStorage.getItem("current_tenant_slug");
      const currentTenantId = localStorage.getItem("current_tenant_id");
      const currentTenantName = localStorage.getItem("current_tenant_name");

      if (slugFromPath && typeof window !== "undefined" && slugFromPath !== localStorage.getItem("current_tenant_slug")) {
        const isNumeric = /^\d+$/.test(slugFromPath);
        if (!isNumeric) {
          localStorage.setItem("current_tenant_slug", slugFromPath);
        }
        const fastId = localStorage.getItem(`tenant_id_by_slug_${slugFromPath}`);
        if (fastId) {
          localStorage.setItem("current_tenant_id", fastId);
        } else if (slugFromPath === "vrumm" || slugFromPath === "vruum-burguer") {
          localStorage.setItem("current_tenant_id", "a0000000-0000-0000-0000-000000000001");
        }
      }

      if (isSupabaseConfigured() && supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        const tenantTable = session?.user ? "tenants" : "tenants_public";
        const baseFields = "id, name, slug, plan, salon_mode, logo_url, banner_url, opening_time, closing_time, open_days, phone, address, whatsapp, instagram, delivery_fee, min_order_value, delivery_fee_type, delivery_neighborhoods, delivery_unlisted_policy, delivery_fallback_fee, free_delivery_threshold, address_city, address_state, address_neighborhood, cep, manual_store_open, manual_override_date, accepts_dine_in, accepts_delivery, accepts_takeaway";
        const selectFields = tenantTable === "tenants"
          ? `${baseFields}, is_active, subscription_status, next_due_date, payment_link, monthly_price, cpf_cnpj, asaas_subscription_id`
          : baseFields;
        let query = supabase.from(tenantTable).select(selectFields);
        if (targetSlug) {
          const isNumeric = /^\d+$/.test(targetSlug);
          if (isNumeric) {
            query = query.or(`slug.eq.${targetSlug},code.eq.${parseInt(targetSlug, 10)}`);
          } else {
            query = query.eq("slug", targetSlug);
          }
        } else if (currentTenantId) {
          query = query.eq("id", currentTenantId);
        }

        const { data: tenantData } = await query.maybeSingle();

        if (tenantData) {
          setSettings({
            restaurant_name: tenantData.name || currentTenantName || "Vruum Burguer",
            restaurant_logo: tenantData.logo_url || null,
            ...tenantData,
          });
          localStorage.setItem("current_tenant_id", tenantData.id);
          localStorage.setItem("current_tenant_slug", tenantData.slug);
          localStorage.setItem("current_tenant_name", tenantData.name);
          localStorage.setItem(`tenant_id_by_slug_${tenantData.slug}`, tenantData.id);
          localStorage.setItem(`tenant_name_by_slug_${tenantData.slug}`, tenantData.name);
          return;
        }
      }

      if (currentTenantName) {
        setSettings((prev) => ({
          ...prev,
          restaurant_name: currentTenantName,
          restaurant_logo: null,
        }));
        return;
      }

      const isVruum = currentTenantId === "a0000000-0000-0000-0000-000000000001" || localStorage.getItem("current_tenant_slug") === "vrumm";
      if (isVruum) {
        const settingsData = await SettingsEntity.list();
        if (settingsData && settingsData.length > 0) {
          setSettings(settingsData[0]);
        }
      } else {
        setSettings({
          restaurant_name: currentTenantName || "Minha Loja",
          restaurant_logo: null,
          instagram: null,
          phone: null,
          whatsapp: null,
          address: null,
          delivery_fee: 0,
          min_order_value: 0,
        });
      }
    } catch (_error) {
      console.log("Error loading settings", _error);
    }
  };

  const [isTogglingStore, setIsTogglingStore] = React.useState(false);

  // Sincronização em tempo real de alterações de configuração/status da loja
  React.useEffect(() => {
    const handleSettingsUpdated = (e) => {
      if (e.detail) {
        setSettings((prev) => ({ ...prev, ...e.detail }));
      }
    };
    window.addEventListener("settings_updated", handleSettingsUpdated);
    return () => window.removeEventListener("settings_updated", handleSettingsUpdated);
  }, []);

  React.useEffect(() => {
    const checkCutoffAutoClose = async () => {
      if (!settings?.id || !getStoreStatusInfo(settings).isOpen) return;
      const cutoffStr = String(settings.business_day_cutoff_time || "04:00").trim();
      const [hStr, mStr] = cutoffStr.split(":");
      const cutoffH = Number.parseInt(hStr, 10);
      const cutoffM = Number.parseInt(mStr, 10);
      if (!Number.isFinite(cutoffH) || !Number.isFinite(cutoffM)) return;

      const now = new Date();
      const br = getBrasiliaParts(now);
      const todayKey = getBrasiliaTodayKey();
      // Brasília é UTC-3 (sem horário de verão)
      const todayCutoffMs = Date.UTC(br.year, br.month - 1, br.day, cutoffH + 3, cutoffM, 0);
      if (now.getTime() < todayCutoffMs) return;

      const closedFlagKey = `pedemuleke_cutoff_closed_${settings.id}_${todayKey}`;
      if (localStorage.getItem(closedFlagKey)) return;

      const storedOpenedAt = Number(localStorage.getItem(`pedemuleke_store_opened_at_${settings.id}`) || 0);
      const fallbackUpdatedAt = settings.updated_at ? new Date(settings.updated_at).getTime() : 0;
      const lastOpenedMs = storedOpenedAt || fallbackUpdatedAt;
      if (lastOpenedMs >= todayCutoffMs) return;

      localStorage.setItem(closedFlagKey, "1");
      try {
        await SettingsEntity.update(settings.id, { manual_store_open: false });
        const nextSettings = { ...settings, manual_store_open: false };
        setSettings(nextSettings);
        window.dispatchEvent(new CustomEvent("settings_updated", { detail: nextSettings }));
        sonnerToast.info(`🌙 Loja fechada automaticamente no corte da madrugada (${cutoffStr}).`);
      } catch (err) {
        localStorage.removeItem(closedFlagKey);
        console.warn("[Layout] Erro ao fechar loja no corte da madrugada:", err);
      }
    };

    checkCutoffAutoClose();
    const timer = setInterval(checkCutoffAutoClose, 30000);
    return () => clearInterval(timer);
  }, [settings?.id, settings?.manual_store_open, settings?.business_day_cutoff_time]);

  const handleToggleStoreStatus = async () => {
    const currentStatus = getStoreStatusInfo(settings);
    const targetTenantId = settings?.id || localStorage.getItem("current_tenant_id") || "a0000000-0000-0000-0000-000000000001";
    setIsTogglingStore(true);
    try {
      const newStatus = !currentStatus.isOpen;

      const updatedData = {
        manual_store_open: newStatus,
      };

      await SettingsEntity.update(targetTenantId, updatedData);

      if (newStatus) {
        localStorage.setItem(`pedemuleke_store_opened_at_${targetTenantId}`, String(Date.now()));
      }

      const newSettings = { ...settings, ...updatedData, id: targetTenantId };
      setSettings(newSettings);

      window.dispatchEvent(new CustomEvent("settings_updated", { detail: newSettings }));
      sonnerToast.success(newStatus ? "🟢 Loja aberta manualmente!" : "🔴 Loja fechada manualmente!");
    } catch (err) {
      console.error("Erro ao resetar status da loja:", err);
      sonnerToast.error("Erro ao resetar status da loja.");
    } finally {
      setIsTogglingStore(false);
    }
  };

  const handleLogout = async () => {
    soundAlert.stopContinuousAlert();
    soundAlert.setPendingCount(0);
    try {
      await logout();
    } catch (_e) {}
    navigate(createPageUrl("AdminLogin"), { replace: true });
  };




  // Se for página de login, impressão ou SuperAdmin, mostrar sem layout de barra lateral de loja
  if (currentPageName === "AdminLogin" || currentPageName === "PrintOrder" || currentPageName === "PrintShiftClosing") {
    return <div className="min-h-screen bg-white">{children}</div>;
  }
  if (currentPageName === "SuperAdmin") {
    return <div className="min-h-screen bg-slate-950">{children}</div>;
  }

  // Se for página privada e não estiver logado como admin, redirecionar
  if (!isPublicPage && !isAdminAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600 mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">Redirecionando para login...</p>
        </div>
      </div>
    );
  }

  // Se a loja estiver pausada / suspensa por inadimplência ou vencimento da fatura
  const isFreePlan =
    settings?.monthly_price !== null &&
    settings?.monthly_price !== undefined &&
    settings?.monthly_price !== "" &&
    Number(settings.monthly_price) === 0;

  let isTenantSuspended = false;
  if (settings && user?.role !== "super_admin") {
    if (settings.is_active === false) {
      isTenantSuspended = true;
    } else if (!isFreePlan && settings.next_due_date && settings.subscription_status !== "ACTIVE" && settings.subscription_status !== "active") {
      try {
        const dueDate = new Date(settings.next_due_date + "T23:59:59");
        const now = new Date();
        const toleranceMs = 2 * 24 * 60 * 60 * 1000; // 2 dias de carência
        if (now.getTime() > dueDate.getTime() + toleranceMs) {
          isTenantSuspended = true;
        }
      } catch (_e) {}
    }
  }

  const existingPayLink = generatedPayLink || (
    /^https?:\/\//i.test(String(settings?.payment_link || "").trim())
      ? String(settings.payment_link).trim()
      : ""
  );

  const isTrialPending = Boolean(
    settings &&
    !isFreePlan &&
    user?.role !== "super_admin" &&
    settings.next_due_date &&
    settings.subscription_status !== "ACTIVE" &&
    settings.subscription_status !== "active"
  );

  let trialDaysLeft = null;
  if (isTrialPending && settings?.next_due_date) {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const dueStart = new Date(settings.next_due_date + "T00:00:00");
      trialDaysLeft = Math.max(0, Math.round((dueStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)));
    } catch (_e) {}
  }

  const resolvedMonthlyPrice = Number(settings?.monthly_price) > 0 ? Number(settings.monthly_price) : 199.90;

  const handleSelfSubscribe = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    setBillingError("");

    if (existingPayLink) {
      window.open(existingPayLink, "_blank", "noopener,noreferrer");
      return;
    }

    const cleanDoc = String(billingCpfCnpj || settings?.cpf_cnpj || "").replace(/\D/g, "");
    if (cleanDoc.length !== 11 && cleanDoc.length !== 14) {
      setBillingError("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido para emitir a cobrança.");
      return;
    }

    setIsGeneratingBilling(true);
    try {
      const res = await createSelfAsaasSubscription({
        tenantId: settings?.id || user?.tenant_id,
        cpfCnpj: cleanDoc,
      });

      if (!res.success || !res.paymentLink) {
        setBillingError(res.error || "Não foi possível gerar o link de pagamento agora.");
        return;
      }

      setGeneratedPayLink(res.paymentLink);
      setSettings((prev) => prev ? {
        ...prev,
        cpf_cnpj: cleanDoc,
        payment_link: res.paymentLink,
        asaas_subscription_id: res.subscriptionId,
        asaas_customer_id: res.customerId,
      } : prev);

      sonnerToast.success("Link de pagamento gerado! Abrindo checkout do Asaas...");
      window.open(res.paymentLink, "_blank", "noopener,noreferrer");
    } catch (_err) {
      setBillingError("Erro ao conectar com o Asaas. Tente novamente.");
    } finally {
      setIsGeneratingBilling(false);
    }
  };

  if (isTenantSuspended) {
    const paymentLink = existingPayLink;
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-rose-900/60 rounded-3xl p-8 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-950/80 border border-rose-800 flex items-center justify-center mx-auto text-rose-400">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">{settings?.restaurant_name || "Loja"}</h2>
            <p className="text-rose-400 text-xs font-bold uppercase tracking-wider mt-1">
              🔒 Loja Pausada / Assinatura Pendente
            </p>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Seu período gratuito encerrou ou há uma fatura pendente. Realize o pagamento de{" "}
            <strong className="text-white">R$ {resolvedMonthlyPrice.toFixed(2).replace(".", ",")}/mês</strong>{" "}
            no Asaas para liberar o painel e o cardápio na hora.
          </p>

          {paymentLink ? (
            <div className="space-y-2.5 pt-2">
              <a
                href={paymentLink}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-extrabold text-sm py-3.5 px-6 rounded-2xl shadow-lg transition-all"
              >
                <CreditCard className="w-4 h-4" />
                Pagar Fatura no Asaas (PIX / Cartão)
                <ExternalLink className="w-4 h-4 ml-1" />
              </a>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold py-3 px-4 rounded-xl border border-slate-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Já realizei o pagamento (Reativar Agora)
              </button>
            </div>
          ) : (
            <form onSubmit={handleSelfSubscribe} className="space-y-3 pt-1 text-left">
              {billingError && (
                <p className="text-xs text-rose-300 bg-rose-950/70 border border-rose-800/70 rounded-xl px-3 py-2">
                  {billingError}
                </p>
              )}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  CPF ou CNPJ do responsável (para emissão no Asaas)
                </label>
                <Input
                  type="text"
                  placeholder="Somente números (11 ou 14 dígitos)"
                  value={billingCpfCnpj}
                  onChange={(e) => setBillingCpfCnpj(e.target.value)}
                  className="bg-slate-950 border-slate-700 text-white placeholder:text-slate-500 h-11 rounded-xl text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isGeneratingBilling}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-extrabold text-sm py-3.5 px-6 rounded-2xl shadow-lg transition-all cursor-pointer disabled:opacity-60"
              >
                {isGeneratingBilling ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CreditCard className="w-4 h-4" />
                )}
                <span>
                  {isGeneratingBilling
                    ? "Gerando pagamento no Asaas..."
                    : `Ativar Plano Agora (R$ ${resolvedMonthlyPrice.toFixed(2).replace(".", ",")}/mês)`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold py-2.5 px-4 rounded-xl border border-slate-700 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Já realizei o pagamento (Reativar Agora)
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-800">
            <button
              onClick={handleLogout}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1.5 mx-auto cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair da conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Se não for a página do Menu, mostrar layout admin
  if (currentPageName !== "Menu" && currentPageName !== "MyOrders" && currentPageName !== "PrintOrder" && currentPageName !== "PrintShiftClosing") {
    // 🍳 Modo TV / Kiosk do KDS (sem barra lateral, sem menus, 100% tela cheia para TV ou Tablet na cozinha)
    const searchParams = new URLSearchParams(location.search);
    const isKioskMode = searchParams.get("kiosk") === "true" || searchParams.get("mode") === "kiosk";
    const isKitchenOnlyUser = userPermissions.length === 1 && userPermissions[0] === "KDS";
    const isKioskKDS = currentPageName === "KDS" && (isKioskMode || isKitchenOnlyUser);
    const isWaiterUser = user?.role === "garcom" || user?.role === "garcom_chefe" || (userPermissions.includes("Waiter") && !userPermissions.includes("*") && userPermissions.length <= 3);

    if (isWaiterUser && currentPageName !== "Waiter") {
      const targetSlug = user?.tenant_slug || localStorage.getItem("current_tenant_slug");
      navigate(targetSlug ? `/${targetSlug}/garcom` : "/garcom", { replace: true });
      return null;
    }

    if (isKioskKDS || currentPageName === "Waiter") {
      return (
        <div className="min-h-screen w-full bg-[#F7F9F8] overflow-x-hidden">
          {children}
        </div>
      );
    }

    const pageTitles = {
      Dashboard: "Dashboard",
      Orders: "Pedidos",
      KDS: "KDS",
      PDV: "PDV (Balcão)",
      CashManagement: "Gestão de Caixa",
      Financial: "Financeiro & Cofre",
      Tables: "Salão & Mesas",
      DeliveryDrivers: "Entregadores",
      Clients: "Clientes",
      Products: "Produtos",
      Categories: "Categorias",
      Complements: "Complementos",
      Coupons: "Cupons e Fidelidade",
      Banners: "Banners",
      Reports: "Relatórios",
      Settings: "Configurações",
    };
    const currentPageTitle = pageTitles[currentPageName] || currentPageName;
    const storeStatus = getStoreStatusInfo(settings);

    const isAppLikePage = currentPageName === "PDV";

    return (
      <SidebarProvider
        className={cn("w-full bg-[#F7F9F8]", isAppLikePage ? "h-screen overflow-hidden" : "min-h-screen")}
        style={{ fontFamily: "'Adyen', Helvetica, Arial, sans-serif" }}
      >
        <div
          className={cn("flex w-full bg-[#F7F9F8]", isAppLikePage ? "h-screen overflow-hidden" : "min-h-screen")}
          style={{ fontFamily: "'Adyen', Helvetica, Arial, sans-serif" }}
        >
          <Sidebar className="border-r border-gray-200/80 bg-white text-stone-900">
            {user?.role === "super_admin" && (
              <div className="p-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-200">
                <span className="font-semibold text-emerald-400">👑 Modo Super Admin</span>
                <Link
                  to={createPageUrl("SuperAdmin")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded text-[11px] font-bold"
                >
                  Painel Master
                </Link>
              </div>
            )}
            
            {/* Header da Sidebar com a Logo PedeMuleke Oficial */}
            <SidebarHeader className="border-b border-stone-100 px-4 py-2.5 bg-white flex items-center justify-center">
              <div className="flex items-center justify-center w-full">
                <img
                  src="/imgs/logo-painel.png"
                  alt="PedeMuleke"
                  className="h-10 w-auto max-w-[160px] object-contain object-center select-none mx-auto"
                />
              </div>
            </SidebarHeader>
            
            <SidebarContent className="px-3 py-3.5 bg-white">
              <SidebarGroup className="p-0">
                <SidebarGroupContent>
                  {/* Seção 1: Acesso Rápido */}
                  <div className="px-3 pb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                      Operação Rápida
                    </span>
                  </div>
                  <SidebarMenu className="space-y-0.5">
                    {sidebarGroups.topItems.map((item) => {
                      const isActive = location.pathname === item.url;
                      const isOrdersItem = item.title === "Pedidos";

                      return (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton
                            asChild
                            className={`h-10 transition-all duration-150 rounded-xl px-2.5 text-[13.5px] ${
                              isActive
                                ? "bg-[#E6F4EA] text-[#047857] font-bold shadow-2xs ring-1 ring-[#047857]/15 hover:bg-[#E6F4EA] hover:text-[#047857]"
                                : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 font-medium"
                            }`}
                          >
                            <Link to={item.url} className="flex items-center justify-between w-full">
                              <div className="flex items-center gap-2.5 truncate">
                                <span
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                    isActive
                                      ? "bg-[#047857] text-white shadow-2xs"
                                      : "bg-stone-100/90 text-stone-500 group-hover:text-stone-800"
                                  }`}
                                >
                                  <item.icon className="w-3.5 h-3.5" />
                                </span>
                                <span className="truncate">{item.title}</span>
                              </div>
                              {isOrdersItem && (
                                <span
                                  className={`ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center justify-center min-w-[22px] ${
                                    isActive
                                      ? "bg-[#D1E9DF] text-[#047857]"
                                      : pendingOrdersCount > 0
                                        ? "bg-[#047857] text-white animate-pulse"
                                        : "text-stone-500 bg-stone-100"
                                  }`}
                                >
                                  {pendingOrdersCount}
                                </span>
                              )}
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>

                  {/* Seção 2: Módulos em Árvore Retrátil */}
                  {sidebarGroups.groups.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-stone-100">
                      <div className="px-3 pb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                          Módulos & Gestão
                        </span>
                      </div>
                      <SidebarMenu className="space-y-0.5">
                        {sidebarGroups.groups.map((group) => {
                          const isOpen = Boolean(openNavGroups[group.id]);
                          const hasActiveChild = group.items.some((it) => location.pathname === it.url);
                          const GroupIcon = group.icon;

                          return (
                            <SidebarMenuItem key={group.id}>
                              <button
                                type="button"
                                onClick={() => toggleNavGroup(group.id)}
                                className={`w-full h-10 flex items-center justify-between rounded-xl px-2.5 text-[13.5px] transition-all duration-150 cursor-pointer focus:outline-none ${
                                  hasActiveChild && !isOpen
                                    ? "bg-[#E6F4EA]/90 text-[#047857] font-semibold ring-1 ring-[#047857]/15"
                                    : isOpen
                                      ? "bg-stone-100 text-stone-900 font-semibold"
                                      : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 font-medium"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 truncate">
                                  <span
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                      hasActiveChild
                                        ? "bg-[#E6F4EA] text-[#047857] ring-1 ring-[#047857]/20"
                                        : isOpen
                                          ? "bg-white text-stone-800 shadow-2xs"
                                          : "bg-stone-100/90 text-stone-500"
                                    }`}
                                  >
                                    <GroupIcon className="w-3.5 h-3.5" />
                                  </span>
                                  <span className="truncate">{group.label}</span>
                                </div>
                                <ChevronRight
                                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                                    isOpen ? "rotate-90 text-stone-700" : "text-stone-400"
                                  }`}
                                />
                              </button>

                              {isOpen && (
                                <div className="mt-1 ml-6 pl-2.5 border-l-2 border-[#D1E9DF] space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                                  {group.items.map((item) => {
                                    const isActive = location.pathname === item.url;
                                    return (
                                      <SidebarMenuButton
                                        key={item.title}
                                        asChild
                                        className={`h-8.5 transition-all duration-150 rounded-lg px-2.5 text-[13px] ${
                                          isActive
                                            ? "bg-[#E6F4EA] text-[#047857] font-bold shadow-none hover:bg-[#E6F4EA] hover:text-[#047857]"
                                            : "text-stone-600 hover:bg-stone-100/70 hover:text-stone-900 font-medium"
                                        }`}
                                      >
                                        <Link to={item.url} className="flex items-center justify-between w-full truncate">
                                          <div className="flex items-center gap-2 truncate">
                                            <item.icon className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? "text-[#047857]" : "text-stone-400"}`} />
                                            <span className="truncate">{item.title}</span>
                                          </div>
                                          {isActive && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#047857] shrink-0" />
                                          )}
                                        </Link>
                                      </SidebarMenuButton>
                                    );
                                  })}
                                </div>
                              )}
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </div>
                  )}

                  {/* Seção 3: Sistema / Configurações */}
                  {sidebarGroups.bottomItems.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-stone-100">
                      <SidebarMenu className="space-y-0.5">
                        {sidebarGroups.bottomItems.map((item) => {
                          const isActive = location.pathname === item.url;
                          return (
                            <SidebarMenuItem key={item.title}>
                              <SidebarMenuButton
                                asChild
                                className={`h-10 transition-all duration-150 rounded-xl px-2.5 text-[13.5px] ${
                                  isActive
                                    ? "bg-[#E6F4EA] text-[#047857] font-bold shadow-2xs ring-1 ring-[#047857]/15 hover:bg-[#E6F4EA] hover:text-[#047857]"
                                    : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 font-medium"
                                }`}
                              >
                                <Link to={item.url} className="flex items-center justify-between w-full">
                                  <div className="flex items-center gap-2.5 truncate">
                                    <span
                                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                        isActive
                                          ? "bg-[#047857] text-white shadow-2xs"
                                          : "bg-stone-100/90 text-stone-500"
                                      }`}
                                    >
                                      <item.icon className="w-3.5 h-3.5" />
                                    </span>
                                    <span className="truncate">{item.title}</span>
                                  </div>
                                  <ChevronRight className="w-3.5 h-3.5 text-stone-400 ml-auto shrink-0" />
                                </Link>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </div>
                  )}
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarGroup className="mt-auto pt-3 border-t border-stone-100 p-0">
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild className="h-10 rounded-xl bg-emerald-50/70 border border-[#D1E9DF] text-[#047857] hover:bg-[#E6F4EA] hover:border-[#047857]/30 transition-all font-semibold text-[13px]">
                        <Link to={`/${activeSlug}/menu`} target="_blank" className="flex items-center justify-between px-3 py-2">
                          <div className="flex items-center gap-2.5">
                            <ShoppingBag className="w-4 h-4 text-[#047857] flex-shrink-0" />
                            <span>Ver Cardápio Online</span>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>

            {/* Card da Loja no Rodapé da Sidebar */}
            <SidebarFooter className="border-t border-gray-100 p-3 bg-white">
              <div className="space-y-2">
                <div 
                  onClick={() => navigate(`/${activeSlug}/Settings`)}
                  className="border border-gray-200/90 bg-white rounded-2xl p-2.5 flex items-center justify-between shadow-2xs hover:bg-gray-50/70 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {settings?.restaurant_logo ? (
                      <img 
                        src={settings.restaurant_logo} 
                        alt="Logo" 
                        className="w-8 h-8 rounded-full object-cover border border-gray-100 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs uppercase">
                        {(settings?.restaurant_name || currentStoreName || "SR").substring(0, 2)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-gray-900 text-xs truncate leading-tight group-hover:text-[#047857] transition-colors">
                        {settings?.restaurant_name || currentStoreName || "Seu Restaurante"}
                      </p>
                      <p className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-0.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${storeStatus.isOpen ? "bg-emerald-500" : "bg-rose-500"} shrink-0`} />
                        <span>{storeStatus.isOpen ? "Loja aberta" : "Loja fechada"}</span>
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-gray-700 shrink-0 transition-colors" />
                </div>

                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-gray-400 font-medium truncate max-w-[150px]">
                    {user?.username || "admin"}
                  </span>
                  <button 
                    onClick={handleLogout}
                    className="text-[11px] text-gray-400 hover:text-rose-600 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Sair do painel"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            </SidebarFooter>
          </Sidebar>

          <main className={cn("flex-1 flex flex-col min-w-0 bg-[#F7F9F8]", isAppLikePage ? "h-screen overflow-hidden" : "min-h-screen")}>
            {/* Top Navbar Moderna Idêntica à Foto (sem notificação) */}
            <header className="bg-white border-b border-gray-150 px-4 md:px-6 py-2.5 shrink-0 flex items-center justify-between sticky top-0 z-20">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="text-gray-600 hover:text-gray-900 hover:bg-gray-100 p-2 rounded-xl transition-colors cursor-pointer" />
                <h1 className="text-sm md:text-base font-bold text-gray-900">{currentPageTitle}</h1>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Controle e Status Global da Impressora & Auto-Impressão */}
                {!(settings?.salon_mode === "showcase" || settings?.plan === "showcase") && <PrinterNavbarControl />}

                {/* Status da Loja com Abertura e Fechamento Manual */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      disabled={isTogglingStore}
                      className="bg-white border border-gray-200 text-gray-800 rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-2 shadow-2xs hover:bg-gray-50 transition-colors cursor-pointer select-none outline-none focus:ring-2 focus:ring-emerald-500/20"
                      title="Clique para abrir ou fechar a loja manualmente"
                    >
                      <span className={`w-2 h-2 rounded-full ${storeStatus.isOpen ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                      <span className="text-gray-800 font-bold">{storeStatus.isOpen ? "Loja Aberta" : "Loja Fechada"}</span>
                      
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                    </button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="end" className="w-64 p-2 bg-white rounded-2xl border border-gray-150 shadow-xl space-y-1 z-50">
                    <DropdownMenuLabel className="px-2.5 py-2 text-xs font-normal">
                      <div className="flex items-center justify-between font-bold text-gray-900 text-xs mb-0.5">
                        <span>Status Atual:</span>
                        <span className={`flex items-center gap-1.5 ${storeStatus.isOpen ? "text-emerald-700 font-black" : "text-rose-700 font-black"}`}>
                          <span className={`w-2 h-2 rounded-full ${storeStatus.isOpen ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                          {storeStatus.isOpen ? "Loja Aberta" : "Loja Fechada"}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Controle manual pelo lojista
                      </p>
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator className="my-1 bg-gray-100" />

                    {/* Botão de Abrir ou Fechar Manualmente */}
                    <DropdownMenuItem
                      onClick={handleToggleStoreStatus}
                      className={`cursor-pointer rounded-xl font-bold text-xs p-2.5 flex items-center gap-2.5 transition-colors ${
                        storeStatus.isOpen 
                          ? "text-rose-700 hover:bg-rose-50 focus:bg-rose-50 focus:text-rose-800" 
                          : "text-emerald-700 hover:bg-emerald-50 focus:bg-emerald-50 focus:text-emerald-800"
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${storeStatus.isOpen ? "bg-rose-500" : "bg-emerald-500 animate-pulse"}`} />
                      <span>{storeStatus.isOpen ? "Fechar Loja" : "Abrir Loja"}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <OfflineSyncBanner
              tenantId={
                user?.tenant_id ||
                (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null)
              }
            />

            {isTrialPending && (
              <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-xs shrink-0">
                <div className="flex items-center gap-2 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    <strong>Período de teste grátis:</strong>{" "}
                    {trialDaysLeft === 0
                      ? "encerra hoje"
                      : `restam ${trialDaysLeft} ${trialDaysLeft === 1 ? "dia" : "dias"}`}{" "}
                    • Plano Mensal <strong>R$ {resolvedMonthlyPrice.toFixed(2).replace(".", ",")}/mês</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (existingPayLink) {
                      window.open(existingPayLink, "_blank", "noopener,noreferrer");
                    } else {
                      setBillingError("");
                      setBillingCpfCnpj(settings?.cpf_cnpj || "");
                      setShowBillingModal(true);
                    }
                  }}
                  className="bg-white text-emerald-800 hover:bg-emerald-50 font-bold px-3 py-1 rounded-lg text-[11px] flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{existingPayLink ? "Pagar Fatura (PIX / Cartão)" : "Ativar Plano Agora"}</span>
                </button>
              </div>
            )}

            <div className={cn("flex-1 min-w-0", isAppLikePage ? "min-h-0 overflow-hidden flex flex-col" : "")}>
              {children}
            </div>
          </main>
        </div>

        <Dialog open={showBillingModal} onOpenChange={setShowBillingModal}>
          <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
            <DialogHeader>
              <DialogTitle className="text-lg font-black text-stone-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-700" />
                Ativar Assinatura Mensal
              </DialogTitle>
              <DialogDescription className="text-xs text-stone-500">
                Plano completo por <strong>R$ {resolvedMonthlyPrice.toFixed(2).replace(".", ",")}/mês</strong> (PIX, Cartão ou Boleto via Asaas). Assim que o pagamento for confirmado, sua loja continua ativa sem interrupção.
              </DialogDescription>
            </DialogHeader>

            {existingPayLink ? (
              <div className="space-y-3 pt-2">
                <a
                  href={existingPayLink}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm py-3 px-4 rounded-xl transition-colors"
                >
                  <span>Abrir Checkout do Asaas</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.location.reload()}
                  className="w-full rounded-xl text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Já paguei (Atualizar Status)
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSelfSubscribe} className="space-y-3 pt-2">
                {billingError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 font-medium">
                    {billingError}
                  </p>
                )}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700 block">
                    CPF ou CNPJ do responsável *
                  </label>
                  <Input
                    type="text"
                    placeholder="Somente números (11 ou 14 dígitos)"
                    value={billingCpfCnpj}
                    onChange={(e) => setBillingCpfCnpj(e.target.value)}
                    className="h-10 rounded-xl text-sm"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isGeneratingBilling}
                  className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm cursor-pointer"
                >
                  {isGeneratingBilling ? "Gerando link no Asaas..." : "Gerar Link de Pagamento (PIX / Cartão)"}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>

        <FirstLoginContractModal
          user={user}
          tenantId={settings?.tenant_id || user?.tenant_id}
          storeName={currentStoreName}
          onLogout={handleLogout}
        />
      </SidebarProvider>
    );
  }

  // Layout sem sidebar (Menu, Login, etc.)
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1">{children}</div>
    </div>
  );
}