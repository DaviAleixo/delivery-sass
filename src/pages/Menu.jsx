import React, { useState, useEffect, useRef } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Product } from "@/entities/Product";
import { ProductAdditional } from "@/entities/ProductAdditional";
import { Order } from "@/entities/Order";
import { Settings } from "@/entities/Settings";
import { BannerImage } from "@/entities/BannerImage";
import { Category } from "@/entities/Category";
import { ComplementGroup } from "@/entities/ComplementGroup";
import { ComplementItem } from "@/entities/ComplementItem";
import { ProductComplementGroup } from "@/entities/ProductComplementGroup";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";
import { ProductionSector } from "@/entities/ProductionSector";
import { stampOrderItemsWithSectors } from "@/utils/sectorUtils";
import { getOrCreateCheckoutOrderId, clearCheckoutIdempotencyKey } from "@/utils/checkoutIdempotency";
import { AnimatePresence, motion } from "framer-motion";
import ProductCard from "../components/menu/ProductCard";
import PopularProductsRow from "../components/menu/PopularProductsRow";
import RecentOrdersRow from "../components/menu/RecentOrdersRow";
import Cart from "../components/menu/Cart";
import OrderModal, { fetchCustomerAddresses } from "../components/menu/OrderModal";
import PixOnlineModal from "../components/menu/PixOnlineModal";
import BannerCarousel from "../components/menu/BannerCarousel";
import UserProfileSheet from "../components/menu/UserProfileSheet";
import { User } from "@/entities/User";
import { matchNeighborhood } from "@/utils/neighborhoodMatcher";
import StoreInfoSheet from "../components/menu/StoreInfoSheet";
import ProductDetailModal from "../components/menu/ProductDetailModal";
import PizzaBuilderModal from "../components/menu/PizzaBuilderModal";
import {
  buildCategoryVariationComplementGroup,
  getCategoryMatrixSizes,
  findMatchingCategory,
  hasPizzaPrices,
  getMinPizzaPrice,
  isVariationGridCategory,
} from "@/utils/pizzaPricing";
import { 
  ShoppingBag, 
  Bike, 
  ChevronRight, 
  Search, 
  MapPin, 
  Phone, 
  Instagram,
  CheckCircle2,
  Info,
  Ticket,
  Package,
  Utensils,
  BellRing,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { isStoreOpen } from "@/utils/storeStatus";
import { useTenant } from "@/lib/TenantContext";
import { getCustomMenuTemplate } from "@/custom-menus/registry";

export default function MenuPage() {
  const navigate = useNavigate();
  const { tenant, tenantId } = useTenant();
  const [searchParams] = useSearchParams();
  const acceptsDineIn = tenant ? tenant.accepts_dine_in !== false : true;
  const rawUrlMesa = searchParams.get("mesa");
  const urlMesa = acceptsDineIn ? rawUrlMesa : null;

  const salonMode = tenant?.salon_mode || (tenant?.plan === 'showcase' ? 'showcase' : (tenant?.plan === 'table' ? 'table_only' : 'full'));
  const isTableQrVisualOnly = Boolean(urlMesa && (tenant?.table_qr_visual_only === true || tenant?.payment_methods?.table_qr_visual_only === true));
  const isVisualOnly = salonMode === 'showcase' || isTableQrVisualOnly;
  const isTableOnly = salonMode === 'table_only';
  const hasTopNotice = Boolean(urlMesa || (isTableOnly && !urlMesa));

  const segments = typeof window !== "undefined" ? window.location.pathname.split("/").filter(Boolean) : [];
  const RESERVED_SEGMENTS = ["menu", "dashboard", "orders", "pdv", "adminlogin", "login", "superadmin"];
  const routeSlug = segments.length > 0 && !RESERVED_SEGMENTS.includes(segments[0].toLowerCase()) ? segments[0].toLowerCase() : null;
  const isDemoStore = routeSlug === "demo" || String(tenant?.slug || "").toLowerCase() === "demo";
  const isVruumRoute = !routeSlug || routeSlug === "vrumm" || routeSlug === "vruum-burguer";

  const resolvedInitialStoreName = tenant?.name
    || (typeof window !== "undefined" ? localStorage.getItem("current_tenant_name") : null)
    || (isVruumRoute ? "Vruum Burguer" : (routeSlug ? routeSlug.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : "Restaurante"));

  const [products, setProducts] = useState([]);
  const [additionals, setAdditionals] = useState([]);
  const [settings, setSettings] = useState(() => ({
    restaurant_name: resolvedInitialStoreName,
    restaurant_logo: tenant?.logo_url || "",
    opening_time: tenant?.opening_time || "18:00",
    closing_time: tenant?.closing_time || "23:59",
    open_days: tenant?.open_days || [],
    delivery_fee: tenant?.delivery_fee ?? 6.50,
    min_order_value: tenant?.min_order_value ?? 20.00,
    delivery_time: tenant?.delivery_time || "40-50 min",
    payment_methods: tenant?.payment_methods || null,
    cashback_enabled: tenant?.cashback_enabled ?? false,
    cashback_rate: Number(tenant?.cashback_rate ?? 5),
    cashback_validity_days: tenant?.cashback_validity_days ?? 15,
    cashback_max_discount_percentage: Number(tenant?.cashback_max_discount_percentage ?? 50),
  }));
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productionSectors, setProductionSectors] = useState([]);
  const [activeCategory, setActiveCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState([]);
  const [isCartVisible, setIsCartVisible] = useState(false);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [pixOnlineOrder, setPixOnlineOrder] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedPizzaProduct, setSelectedPizzaProduct] = useState(null);
  const [tableOrderConfirmed, setTableOrderConfirmed] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [storeIsOpen, setStoreIsOpen] = useState(true);
  const [activeGuestOrder, setActiveGuestOrder] = useState(null);
  const [activeOrdersCount, setActiveOrdersCount] = useState(1);
  const [recentOrders, setRecentOrders] = useState([]);
  const [complementGroups, setComplementGroups] = useState([]);
  const [complementItems, setComplementItems] = useState([]);
  const [productComplementGroups, setProductComplementGroups] = useState([]);
  const [headerHeight, setHeaderHeight] = useState(88);
  const headerRef = useRef(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isUserProfileOpen, setIsUserProfileOpen] = useState(false);
  const [customerSavedAddress, setCustomerSavedAddress] = useState(null);

  const loadCustomerAddress = async () => {
    try {
      let u = currentUser;
      if (!u) {
        try {
          u = await User.me();
          if (u && u.id) setCurrentUser(u);
        } catch {}
      }

      let phone = u?.phone || "";
      let email = u?.email || "";

      if (!phone && !email) {
        try {
          const guestInfo = JSON.parse(localStorage.getItem("vrumburguer_guest_info") || "{}");
          if (guestInfo.customer_phone) phone = guestInfo.customer_phone;
          if (guestInfo.customer_email) email = guestInfo.customer_email;
        } catch {}
      }

      if (phone || email) {
        const addrs = await fetchCustomerAddresses(phone, email);
        if (addrs && addrs.length > 0) {
          const def = addrs.find(a => a.is_default) || addrs[0];
          setCustomerSavedAddress(def);
          return;
        }
      }

      try {
        const localAddr = JSON.parse(localStorage.getItem("vrumburguer_last_address") || "null");
        if (localAddr && (localAddr.neighborhood || localAddr.street)) {
          setCustomerSavedAddress(localAddr);
          return;
        }
      } catch {}

      setCustomerSavedAddress(null);
    } catch (_err) {
      console.warn("Erro ao buscar endereço do cliente:", _err);
    }
  };

  useEffect(() => {
    loadCustomerAddress();

    const handleAddrChange = (e) => {
      if (e?.detail) setCustomerSavedAddress(e.detail);
      else loadCustomerAddress();
    };

    const handleAuthChange = (e) => {
      if (e?.detail) setCurrentUser(e.detail);
      else setCurrentUser(null);
      loadCustomerAddress();
    };

    window.addEventListener("customer_address_changed", handleAddrChange);
    window.addEventListener("customer_auth_changed", handleAuthChange);

    const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return () => {
      window.removeEventListener("customer_address_changed", handleAddrChange);
      window.removeEventListener("customer_auth_changed", handleAuthChange);
    };
  }, [isUserProfileOpen]);

  useEffect(() => {
    User.me().then(u => {
      if (u && u.id) {
        setCurrentUser(u);
        loadCustomerAddress();
      } else {
        setCurrentUser(null);
      }
    }).catch(() => setCurrentUser(null));
  }, []);

  useEffect(() => {
    if (!headerRef.current) return;
    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
    };
    updateHeaderHeight();
    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(headerRef.current);
    window.addEventListener("resize", updateHeaderHeight);
    const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateHeaderHeight);
    };
  }, []);

  useEffect(() => {
    if (urlMesa) {
      try {
        localStorage.setItem("vrumburguer_table_number", urlMesa);
      } catch {}
    }
  }, [urlMesa]);

  const requestNotificationPermission = async () => {
    try {
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {}
  };

  useEffect(() => {
    if (!isVruumRoute && !tenantId) {
      setProducts([]);
      setCategories([]);
      setAdditionals([]);
      setComplementGroups([]);
      setComplementItems([]);
      setBanners([]);
      return;
    }

    loadData();
    checkActiveOrders();
    loadRecentOrders();
    requestNotificationPermission();

    const unsubSettings = Settings.subscribe(() => loadData());
    const unsubBanners = BannerImage.subscribe(() => loadData());
    const unsubProducts = Product.subscribe(() => loadData());
    const unsubCategories = Category.subscribe(() => loadData());

    const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return () => {
      if (typeof unsubSettings === "function") unsubSettings();
      if (typeof unsubBanners === "function") unsubBanners();
      if (typeof unsubProducts === "function") unsubProducts();
      if (typeof unsubCategories === "function") unsubCategories();
    };
  }, [tenantId, tenant, routeSlug]);

  const loadRecentOrders = async () => {
    try {
      const currentTenantId = tenant?.id || tenantId;
      if (!currentTenantId) return;

      if (isSupabaseConfigured() && supabase) {
        const tokenEntries = JSON.parse(localStorage.getItem("vrumburguer_recent_orders_tokens") || "[]");
        if (!Array.isArray(tokenEntries) || tokenEntries.length === 0) {
          setRecentOrders([]);
          return;
        }
        const { data: tokOrders } = await supabase.rpc("get_public_orders_by_tokens", {
          p_tokens: tokenEntries,
          p_tenant_id: currentTenantId,
        });
        const scoped = (Array.isArray(tokOrders) ? tokOrders : []).filter(
          (o) => !o?.tenant_id || String(o.tenant_id) === String(currentTenantId)
        );
        setRecentOrders(scoped.slice(0, 10));
        return;
      }

      const allOrders = await Order.list("-created_date", 25);
      const recentIds = JSON.parse(localStorage.getItem("vrumburguer_recent_orders") || "[]");
      const filtered = Array.isArray(allOrders)
        ? allOrders.filter(o => recentIds.includes(o.id))
        : [];
      setRecentOrders(filtered.slice(0, 10));
    } catch (_err) {
      console.log("Erro ao carregar últimos pedidos:", _err);
    }
  };

  const checkActiveOrders = async () => {
    try {
      // Pedidos na mesa / QR Code NÃO têm componente de rastreamento
      if (urlMesa) {
        setActiveGuestOrder(null);
        setActiveOrdersCount(0);
        return;
      }

      if (isSupabaseConfigured() && supabase) {
        const currentTenantId = tenant?.id || tenantId;
        if (!currentTenantId) {
          setActiveGuestOrder(null);
          setActiveOrdersCount(0);
          return;
        }
        const tokenEntries = JSON.parse(localStorage.getItem("vrumburguer_recent_orders_tokens") || "[]");
        if (!Array.isArray(tokenEntries) || tokenEntries.length === 0) {
          setActiveGuestOrder(null);
          setActiveOrdersCount(0);
          return;
        }
        const { data: tokOrders } = await supabase.rpc("get_public_orders_by_tokens", {
          p_tokens: tokenEntries,
          p_tenant_id: currentTenantId,
        });
        const activeList = (Array.isArray(tokOrders) ? tokOrders : []).filter(o =>
          (!o?.tenant_id || String(o.tenant_id) === String(currentTenantId)) &&
          o.order_type !== 'dine_in' &&
          !o.table_number &&
          ['pendente', 'confirmado', 'preparando', 'enviado'].includes(o.status)
        );
        setActiveGuestOrder(activeList[0] || null);
        setActiveOrdersCount(activeList.length || (activeList[0] ? 1 : 0));
        return;
      }

      const recentIds = JSON.parse(localStorage.getItem("vrumburguer_recent_orders") || "[]");
      if (!Array.isArray(recentIds) || recentIds.length === 0) {
        setActiveGuestOrder(null);
        setActiveOrdersCount(0);
        return;
      }

      const allOrders = await Order.list("-created_date", 10);
      const activeList = allOrders.filter(o => 
        recentIds.includes(o.id) && 
        !o.user_email && 
        o.order_type !== 'dine_in' && 
        !o.table_number &&
        ['pendente', 'confirmado', 'preparando', 'enviado'].includes(o.status)
      );
      setActiveGuestOrder(activeList[0] || null);
      setActiveOrdersCount(activeList.length || (activeList[0] ? 1 : 0));
    } catch (_err) {
      console.log("Erro ao verificar pedidos ativos:", _err);
      setActiveGuestOrder(null);
      setActiveOrdersCount(0);
    }
  };

  const loadData = async () => {
    try {
      const segments = window.location.pathname.split("/").filter(Boolean);
      const RESERVED = ["menu", "dashboard", "orders", "pdv", "adminlogin", "login", "superadmin"];
      const pathSlug = segments.length > 0 && !RESERVED.includes(segments[0].toLowerCase()) ? segments[0].toLowerCase() : null;
      const bundleSlug = pathSlug || routeSlug || tenant?.slug || (isVruumRoute ? "vruum-burguer" : localStorage.getItem("current_tenant_slug"));

      let productsData = [];
      let additionalsData = [];
      let settingsData = [];
      let bannerData = [];
      let categoryData = [];
      let groupsData = [];
      let itemsData = [];
      let pcgData = [];
      let sectorsData = [];
      let currentTenant = tenant;
      let loadedFromBundle = false;

      if (isSupabaseConfigured() && supabase && bundleSlug) {
        try {
          const { data: bundle, error: bundleError } = await supabase.rpc("get_public_menu_bundle", {
            p_slug: bundleSlug,
          });
          if (!bundleError && bundle && bundle.tenant) {
            currentTenant = bundle.tenant;
            productsData = Array.isArray(bundle.products) ? bundle.products : [];
            additionalsData = Array.isArray(bundle.product_additionals) ? bundle.product_additionals : [];
            bannerData = Array.isArray(bundle.banner_images) ? bundle.banner_images : [];
            categoryData = Array.isArray(bundle.categories) ? bundle.categories : [];
            groupsData = Array.isArray(bundle.complement_groups) ? bundle.complement_groups : [];
            itemsData = Array.isArray(bundle.complement_items) ? bundle.complement_items : [];
            pcgData = Array.isArray(bundle.product_complement_groups) ? bundle.product_complement_groups : [];
            sectorsData = Array.isArray(bundle.production_sectors) ? bundle.production_sectors : [];
            localStorage.setItem("current_tenant_id", bundle.tenant.id);
            localStorage.setItem("current_tenant_slug", bundle.tenant.slug);
            localStorage.setItem("current_tenant_name", bundle.tenant.name);
            loadedFromBundle = true;
          }
        } catch (_bundleErr) {
          console.warn("Fallback para queries individuais no Menu:", _bundleErr);
        }
      }

      if (!loadedFromBundle) {
        const activeTenantId = tenantId 
          || (isVruumRoute ? "a0000000-0000-0000-0000-000000000001" : (routeSlug ? localStorage.getItem(`tenant_id_by_slug_${routeSlug}`) : null));

        if (!activeTenantId) {
          setProducts([]);
          setCategories([]);
          return;
        }

        [productsData, additionalsData, settingsData, bannerData, categoryData, groupsData, itemsData, pcgData, sectorsData] = await Promise.all([
          Product.filter({ tenant_id: activeTenantId, available: true }, "-created_date"),
          ProductAdditional.filter({ tenant_id: activeTenantId }),
          Settings.list(),
          BannerImage.filter({ tenant_id: activeTenantId, active: true }, "order_index"),
          Category.filter({ tenant_id: activeTenantId }, "order_index"),
          ComplementGroup.filter({ tenant_id: activeTenantId }, "order_index"),
          ComplementItem.filter({ tenant_id: activeTenantId }, "order_index"),
          ProductComplementGroup.filter({ tenant_id: activeTenantId }, "-created_date"),
          ProductionSector.filter({ tenant_id: activeTenantId }, "order_index").catch(() => []),
        ]);

        if (isSupabaseConfigured() && supabase) {
          try {
            let tenantQuery = supabase.from("tenants").select("*");
            if (pathSlug === "vrumm" || pathSlug === "vruum-burguer") {
              tenantQuery = tenantQuery.or("slug.eq.vruum-burguer,slug.eq.vrumm,id.eq.a0000000-0000-0000-0000-000000000001");
            } else if (pathSlug) {
              tenantQuery = tenantQuery.eq("slug", pathSlug);
            } else if (activeTenantId) {
              tenantQuery = tenantQuery.eq("id", activeTenantId);
            } else {
              tenantQuery = tenantQuery.eq("id", "a0000000-0000-0000-0000-000000000001");
            }

            const { data: dbTenant } = await tenantQuery.maybeSingle();
            if (dbTenant) {
              currentTenant = dbTenant;
              localStorage.setItem("current_tenant_id", dbTenant.id);
              localStorage.setItem("current_tenant_slug", dbTenant.slug);
              localStorage.setItem("current_tenant_name", dbTenant.name);
            }
          } catch (_err) {
            console.warn("Sync tenant in Menu:", _err);
          }
        }
      }

      setProducts(productsData || []);
      setAdditionals(additionalsData || []);
      setComplementGroups(groupsData || []);
      setComplementItems(itemsData || []);
      setProductComplementGroups(pcgData || []);
      setProductionSectors(Array.isArray(sectorsData) ? sectorsData : []);

      const effectiveSlug = pathSlug || currentTenant?.slug || localStorage.getItem("current_tenant_slug");
      const isVruum = effectiveSlug === "vrumm" || effectiveSlug === "vruum-burguer";

      const resolvedSettings = {
        restaurant_name: currentTenant?.name || (isVruum ? "Vruum Burguer" : "Novo Restaurante"),
        restaurant_logo: currentTenant?.logo_url || (isVruum ? settingsData[0]?.restaurant_logo : null),
        banner_url: currentTenant?.banner_url || (isVruum ? settingsData[0]?.banner_url : null),
        delivery_fee: currentTenant?.delivery_fee ?? (isVruum ? 6.50 : 0),
        min_order_value: currentTenant?.min_order_value ?? (isVruum ? 20.00 : 0),
        delivery_time: currentTenant?.delivery_time || "40-50 min",
        delivery_fee_type: currentTenant?.delivery_fee_type || "fixed",
        delivery_neighborhoods: Array.isArray(currentTenant?.delivery_neighborhoods) ? currentTenant.delivery_neighborhoods : [],
        delivery_unlisted_policy: currentTenant?.delivery_unlisted_policy || "block",
        delivery_fallback_fee: currentTenant?.delivery_fallback_fee ?? 10.00,
        free_delivery_threshold: currentTenant?.free_delivery_threshold ?? null,
        phone: currentTenant?.phone || (isVruum ? settingsData[0]?.phone : ""),
        whatsapp: currentTenant?.whatsapp || (isVruum ? settingsData[0]?.whatsapp : ""),
        address: currentTenant?.address || settingsData[0]?.address || "Rua das Flores, 123 - Centro",
        address_street: currentTenant?.address_street || settingsData[0]?.address_street || "",
        address_number: currentTenant?.address_number || settingsData[0]?.address_number || "",
        address_neighborhood: currentTenant?.address_neighborhood || settingsData[0]?.address_neighborhood || "",
        address_city: currentTenant?.address_city || settingsData[0]?.address_city || "",
        address_state: currentTenant?.address_state || settingsData[0]?.address_state || "",
        instagram: currentTenant?.instagram || (isVruum ? settingsData[0]?.instagram : ""),
        opening_time: currentTenant?.opening_time || "18:00",
        closing_time: currentTenant?.closing_time || "23:59",
        open_days: currentTenant?.open_days || [],
        payment_methods: currentTenant?.payment_methods || null,
        manual_store_open: currentTenant?.manual_store_open ?? null,
        manual_override_date: currentTenant?.manual_override_date ?? null,
        salon_mode: currentTenant?.salon_mode || "full",
        accepts_delivery: currentTenant?.accepts_delivery !== false,
        accepts_takeaway: currentTenant?.accepts_takeaway !== false,
        auto_accept_delivery: Boolean(currentTenant?.auto_accept_delivery),
        cashback_enabled: currentTenant?.cashback_enabled ?? tenant?.cashback_enabled ?? false,
        cashback_rate: Number(currentTenant?.cashback_rate ?? tenant?.cashback_rate ?? 5),
        cashback_validity_days: currentTenant?.cashback_validity_days ?? tenant?.cashback_validity_days ?? 15,
        cashback_max_discount_percentage: Number(currentTenant?.cashback_max_discount_percentage ?? tenant?.cashback_max_discount_percentage ?? 50),
      };

      setSettings(resolvedSettings);
      setStoreIsOpen(isStoreOpen(resolvedSettings));
      setBanners(bannerData || []);
      setCategories(categoryData || []);
      
      if (!activeCategory && categoryData && categoryData.length > 0) {
        setActiveCategory(categoryData[0].id);
      }
    } catch (_error) {
      console.error("Erro ao carregar dados:", _error);
    }
  };

  // Enriquecer produtos com o menor valor de tamanho / variações da grade
  const enrichedProducts = React.useMemo(() => {
    if (!products || products.length === 0) return [];

    const sizeGroups = (complementGroups || []).filter(g => g.active !== false && g.is_size_selector);
    const sizeGroupIds = new Set(sizeGroups.map(g => g.id));

    return products.map(prod => {
      // 1. Grade de variações de categoria / pizza_prices
      const matchedCat = findMatchingCategory(prod, categories);
      const catSizes = getCategoryMatrixSizes(matchedCat);
      const hasSpecificPrices = hasPizzaPrices(prod);
      const isGridCat = isVariationGridCategory(matchedCat);

      if (hasSpecificPrices || (isGridCat && catSizes.length > 0)) {
        const minVarPrice = getMinPizzaPrice(prod, catSizes);
        if (Number.isFinite(minVarPrice) && minVarPrice > 0) {
          return {
            ...prod,
            price: minVarPrice,
            min_size_price: minVarPrice,
          };
        }
      }

      // 2. Grupos de complementos de escolha única tradicionais (is_size_selector)
      if (productComplementGroups && productComplementGroups.length > 0 && sizeGroupIds.size > 0) {
        const linkedSizeGroupLinks = productComplementGroups.filter(
          pcg => pcg.product_id === prod.id && sizeGroupIds.has(pcg.group_id)
        );
        if (linkedSizeGroupLinks.length > 0) {
          const sizeGroupIdsForProd = new Set(linkedSizeGroupLinks.map(l => l.group_id));
          const relevantItems = (complementItems || []).filter(
            i => i.active !== false && sizeGroupIdsForProd.has(i.group_id) && Number(i.price || 0) > 0
          );
          if (relevantItems.length > 0) {
            const minPrice = Math.min(...relevantItems.map(i => Number(i.price)));
            return {
              ...prod,
              price: minPrice,
              min_size_price: minPrice,
            };
          }
        }
      }

      return prod;
    });
  }, [products, categories, complementGroups, productComplementGroups, complementItems]);

  const popularRankedProducts = React.useMemo(() => {
    if (!enrichedProducts || enrichedProducts.length === 0) return [];

    return [...enrichedProducts]
      .filter(p => p.available !== false)
      .sort((a, b) => {
        if (b.popular && !a.popular) return 1;
        if (a.popular && !b.popular) return -1;
        const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (Number(b.price) || 0) - (Number(a.price) || 0);
      })
      .slice(0, 7);
  }, [enrichedProducts]);

  const addToCart = (product, selectedAdditionals = [], quantity = 1, notes = "") => {
    const matchedCategory = categories.find(
      (c) => c.id === product.category_id || c.id === product.category
    );
    const resolvedCatName =
      matchedCategory?.name ||
      (typeof product.category === "string" && product.category ? product.category : "Geral");

    setCart((prevCart) => {
      const existingItemIndex = prevCart.findIndex(
        (item) =>
          item.id === product.id &&
          JSON.stringify(item.additionals) === JSON.stringify(selectedAdditionals) &&
          item.notes === notes
      );

      if (existingItemIndex > -1) {
        const newCart = [...prevCart];
        newCart[existingItemIndex].quantity += quantity;
        return newCart;
      }

      return [
        ...prevCart,
        {
          ...product,
          cartItemId: `${product.id || 'item'}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          category_name: resolvedCatName,
          additionals: selectedAdditionals,
          quantity,
          notes,
        },
      ];
    });

    setIsCartVisible(true);
  };

  const updateCartQuantity = (index, newQuantity) => {
    if (newQuantity <= 0) {
      setCart((prevCart) => prevCart.filter((_, i) => i !== index));
    } else {
      setCart((prevCart) =>
        prevCart.map((item, i) =>
          i === index ? { ...item, quantity: newQuantity } : item
        )
      );
    }
  };

  const handleProductClick = (product) => {
    if (isVisualOnly) return;
    const matchedCat = findMatchingCategory(product, categories);

    if (matchedCat?.type === 'pizza') {
      setSelectedPizzaProduct(product);
    } else {
      setSelectedProduct(product);
    }
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => {
      const additionalsTotal = (item.additionals || []).reduce((sum, ad) => sum + ad.price, 0);
      return total + (item.price + additionalsTotal) * item.quantity;
    }, 0);
  };

  const isSearching = Boolean(searchQuery.trim());
  const effectiveCategory = activeCategory || (categories?.[0]?.id || "");
  const filteredProducts = enrichedProducts.filter(product => {
    const matchesCategory = isSearching || !effectiveCategory || product.category === effectiveCategory || product.category_id === effectiveCategory;
    const matchesSearch = !isSearching || 
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (product.description && product.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const displayCategories = React.useMemo(() => {
    if (!categories || categories.length === 0) return [];
    return categories.filter(c => c.id !== "all" && c.name?.toLowerCase() !== "todos");
  }, [categories]);

  const activeCategoryObj = categories.find(c => c.id === effectiveCategory) || categories?.[0];

  // Agrupamento por categorias para renderização em componentes grandes
  const categorizedSections = React.useMemo(() => {
    if (isSearching) {
      return [
        {
          id: "search_results",
          name: "Resultados da Busca",
          description: `${filteredProducts.length} itens encontrados`,
          products: filteredProducts,
        }
      ];
    }

    if (effectiveCategory) {
      return [
        {
          id: effectiveCategory,
          name: activeCategoryObj?.name || "Cardápio",
          description: activeCategoryObj?.description || "",
          products: filteredProducts,
        }
      ];
    }

    const realCategories = (categories || []).filter(c => c.id !== "all" && c.name?.toLowerCase() !== "todos");
    const sections = [];
    const usedProductIds = new Set();

    realCategories.forEach(cat => {
      const catProducts = enrichedProducts.filter(p => 
        p.available !== false && (p.category === cat.id || p.category_id === cat.id)
      );
      if (catProducts.length > 0) {
        catProducts.forEach(p => usedProductIds.add(p.id));
        sections.push({
          id: cat.id,
          name: cat.name,
          description: cat.description,
          products: catProducts,
        });
      }
    });

    const uncategorized = enrichedProducts.filter(p => p.available !== false && !usedProductIds.has(p.id));
    if (uncategorized.length > 0) {
      sections.push({
        id: "uncategorized",
        name: "Outros Produtos",
        description: "",
        products: uncategorized,
      });
    }

    if (sections.length === 0 && filteredProducts.length > 0) {
      sections.push({
        id: "all",
        name: "Nosso Cardápio",
        description: "",
        products: filteredProducts,
      });
    }

    return sections;
  }, [isSearching, effectiveCategory, activeCategoryObj, filteredProducts, categories, products]);

  const handleCartToggle = () => {
    setIsCartVisible(!isCartVisible);
  };

  const handleCheckout = () => {
    if (!storeIsOpen) {
      alert("Desculpe, o restaurante está fechado no momento para novos pedidos.");
      return;
    }
    loadData();
    setShowOrderModal(true);
  };

  const isSubmittingRef = useRef(false);

  const submitOrder = async (orderData) => {
    if (isSubmittingRef.current || isSubmitting) {
      console.warn("[Menu] Tentativa de submissão duplicada bloqueada por idempotência.");
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      // Resolução inteligente do Tenant ID:
      // 1. Tenta pegar tenant_id dos itens do pedido / carrinho / produtos carregados
      // 2. Se não houver, tenta tenantId do contexto ou tenant?.id
      // 3. Em seguida localStorage ou slug da rota
      const activeTenantId = 
        orderData?.items?.[0]?.tenant_id ||
        cart?.[0]?.tenant_id ||
        products?.[0]?.tenant_id ||
        tenantId || 
        tenant?.id || 
        (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) || 
        "5489690b-a8dd-4f5e-bd75-de339521ac47";
      const isPixOnline = orderData.payment_method === 'pix_online';
      
      // Usa ID persistido por carrinho/sessão de checkout (ou gera fallback determinístico único)
      const deterministicOrderId = orderData.id || getOrCreateCheckoutOrderId(activeTenantId, cart);

      const isPickupOrder = orderData.order_type === 'pickup' || orderData.order_type === 'balcao';
      const isTableOrder = !isPickupOrder && (orderData.order_type === 'dine_in' || Boolean(urlMesa) || Boolean(orderData.table_number));
      const effectiveTableNumber = orderData.table_number || urlMesa || null;
      let tableSessionId = orderData.table_session_id || null;

      // No modo Supabase, create_public_order já abre/vincula table_session_id atomicamente no servidor
      // (evita chamadas anônimas 401/403 bloqueadas por RLS em table_sessions e restaurant_tables)
      if (!isSupabaseConfigured() && isTableOrder && effectiveTableNumber) {
        try {
          const sessions = await TableSession.list("-opened_at", 50);
          const activeSession = sessions.find(s => 
            String(s.table_number) === String(effectiveTableNumber) &&
            (s.status === 'open' || s.status === 'bill_requested')
          );
          if (activeSession) {
            tableSessionId = activeSession.id;
          } else {
            const tables = await RestaurantTable.list();
            const table = tables.find(t => String(t.table_number) === String(effectiveTableNumber));
            const newSession = await TableSession.create({
              tenant_id: activeTenantId,
              table_id: table?.id || null,
              table_number: String(effectiveTableNumber),
              customer_name: orderData.customer_name || `Mesa ${effectiveTableNumber}`,
              customer_phone: orderData.customer_phone || "",
              people_count: 2,
              opened_at: new Date().toISOString(),
              status: "open",
            });
            tableSessionId = newSession.id;
            if (table?.id) {
              await RestaurantTable.update(table.id, { status: "occupied" }).catch(() => {});
            }
          }
        } catch (_sessErr) {
          console.warn("Erro ao vincular sessão da mesa no Menu:", _sessErr);
        }
      }

      // Sanitiza itens para garantir que pizzas customizadas apontem sempre para um product_id real do cardápio
      const sanitizedOrderItems = (orderData.items || []).map((item) => {
        const isPizza = item.is_pizza || (Array.isArray(item.pizza_flavors) && item.pizza_flavors.length > 0);
        let prodId = item.product_id || item.id;
        
        if (isPizza) {
          const flavorId = item.pizza_flavors?.[0]?.product_id || item.pizza_flavors?.[0]?.id;
          const fallbackPizza = products.find(p => p.id === flavorId) || products.find(p => p.category === item.category_id || p.category_id === item.category_id);
          prodId = flavorId || fallbackPizza?.id || prodId;
        }

        return {
          ...item,
          product_id: prodId,
          pizza_flavors: Array.isArray(item.pizza_flavors) ? item.pizza_flavors.map(f => ({
            ...f,
            id: f.id || f.product_id || prodId,
            product_id: f.product_id || f.id || prodId,
          })) : [],
        };
      });

      const stampedItems = stampOrderItemsWithSectors(sanitizedOrderItems, {
        sectors: productionSectors,
        products,
        categories,
      });

      const resolvedOrderType = isTableOrder ? "dine_in" : (orderData.order_type || "delivery");
      let createdOrder = null;

      if (isDemoStore) {
        const subtotal = stampedItems.reduce(
          (acc, it) => acc + Number(it.total_price ?? it.price ?? 0) * Number(it.quantity ?? 1),
          0
        );
        const demoDiscount = Number(orderData.discount_amount || 0);
        createdOrder = {
          ...orderData,
          id: deterministicOrderId || `demo-order-${Date.now()}`,
          order_number: Math.floor(100 + Math.random() * 899),
          tenant_id: activeTenantId,
          order_type: resolvedOrderType,
          table_number: effectiveTableNumber,
          items: stampedItems,
          total_amount: Math.max(0, subtotal - demoDiscount),
          status: "confirmado",
          payment_status: "pending_delivery",
          is_demo: true,
        };
      } else if (isSupabaseConfigured() && supabase) {
        const { data: rpcOrder, error: rpcOrderErr } = await supabase.rpc("create_public_order", {
          p_tenant_id: activeTenantId,
          p_customer_name: orderData.customer_name || (isTableOrder ? `Mesa ${effectiveTableNumber}` : "Cliente"),
          p_customer_phone: orderData.customer_phone || "",
          p_delivery_type: resolvedOrderType,
          p_delivery_address: orderData.customer_address || "",
          p_payment_method: orderData.payment_method || "dinheiro",
          p_items: stampedItems,
          p_coupon_code: !isTableOrder ? (orderData.coupon_code || null) : null,
          p_notes: orderData.notes || null,
          p_table_number: effectiveTableNumber,
          p_neighborhood: orderData.delivery_neighborhood || null,
          p_use_cashback: Boolean(orderData.use_cashback || (orderData.cashback_discount > 0)),
          p_cashback_amount: orderData.cashback_discount ? Number(orderData.cashback_discount) : null,
          p_card_brand: orderData.card_brand || null,
          p_change_for: orderData.change_for ? String(orderData.change_for) : null,
          p_customer_email: orderData.customer_email || orderData.user_email || null,
          p_order_id: deterministicOrderId || null,
          p_customer_authenticated: Boolean(orderData.customer_authenticated),
        });

        if (rpcOrderErr || !rpcOrder?.success) {
          throw new Error(rpcOrderErr?.message || rpcOrder?.message || "Erro ao processar pedido no servidor.");
        }
        createdOrder = {
          ...orderData,
          ...rpcOrder,
          id: rpcOrder.order_id || rpcOrder.id,
          tenant_id: activeTenantId,
          order_type: resolvedOrderType,
          table_number: effectiveTableNumber,
        };
      } else {
        const shouldAutoConfirmDelivery = Boolean(settings?.auto_accept_delivery) && resolvedOrderType === "delivery";
        const orderPayload = {
          ...orderData,
          items: stampedItems,
          ...(deterministicOrderId ? { id: deterministicOrderId } : {}),
          status: isPixOnline
            ? "aguardando_pagamento"
            : ((isTableOrder || shouldAutoConfirmDelivery) ? "confirmado" : "pendente"),
          payment_status: isPixOnline ? "pending" : "pending_delivery",
          tenant_id: activeTenantId,
          order_type: resolvedOrderType,
          table_number: effectiveTableNumber,
          table_session_id: tableSessionId,
        };
        createdOrder = await Order.create(orderPayload);
      }

      if (!isTableOrder) {
        try {
          const recentOrders = JSON.parse(localStorage.getItem("vrumburguer_recent_orders") || "[]");
          if (!recentOrders.includes(createdOrder.id)) {
            recentOrders.unshift(createdOrder.id);
            localStorage.setItem("vrumburguer_recent_orders", JSON.stringify(recentOrders.slice(0, 10)));
          }
          if (createdOrder.tracking_token) {
            const tokenEntries = JSON.parse(localStorage.getItem("vrumburguer_recent_orders_tokens") || "[]");
            const filteredTokens = Array.isArray(tokenEntries)
              ? tokenEntries.filter((t) => t && t.id !== createdOrder.id)
              : [];
            filteredTokens.unshift({ id: createdOrder.id, tracking_token: createdOrder.tracking_token });
            localStorage.setItem("vrumburguer_recent_orders_tokens", JSON.stringify(filteredTokens.slice(0, 15)));
          }
        } catch {}
      } else {
        setActiveGuestOrder(null);
      }
      
      const hasOnlineMp = Boolean(
        tenant?.payment_methods?.accept_online_mp &&
        (tenant?.payment_methods?.has_online_mp || tenant?.payment_methods?.mp_access_token)
      );

      if (!isPixOnline) {
        setCart([]);
      }
      if (!isPixOnline || !hasOnlineMp) {
        clearCheckoutIdempotencyKey(activeTenantId);
      }
      setShowOrderModal(false);
      setIsCartVisible(false);

      // Se for pedido de mesa / salão, confirma diretamente na tela sem redirecionar para MyOrders e sem rastreamento
      if (isTableOrder) {
        setActiveGuestOrder(null);
        setTableOrderConfirmed(createdOrder);
        return;
      }
      
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Pedido Enviado! 🎉", {
          body: "Acompanhe o preparo e a entrega em tempo real!",
          icon: "/favicon.ico",
        });
      }

      // Se for PIX Online Mercado Pago e a loja tiver PIX Online configurado, abre o modal do QR Code!
      if (isPixOnline && hasOnlineMp) {
        setPixOnlineOrder(createdOrder);
        return;
      }
      
      const tokenQuery = createdOrder.tracking_token ? `&token=${createdOrder.tracking_token}` : "";
      navigate(`${createPageUrl("MyOrders")}?id=${createdOrder.id}${tokenQuery}`);
    } catch (_error) {
      console.error("[Menu submitOrder error]:", _error);
      alert("Erro ao enviar pedido. Tente novamente.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Se a loja foi pausada pelo SuperAdmin ou por inadimplência/vencimento de fatura, o cardápio sai do ar!
  let isMenuSuspended = false;
  if (tenant) {
    if (tenant.is_active === false) {
      isMenuSuspended = true;
    } else if (tenant.next_due_date && tenant.subscription_status !== "ACTIVE" && tenant.subscription_status !== "active") {
      try {
        const dueDate = new Date(tenant.next_due_date + "T23:59:59");
        const now = new Date();
        const toleranceMs = 2 * 24 * 60 * 60 * 1000;
        if (now.getTime() > dueDate.getTime() + toleranceMs) {
          isMenuSuspended = true;
        }
      } catch (_e) {}
    }
  }

  if (isMenuSuspended) {
    const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
      <div className="min-h-screen bg-[#0d0a09] text-stone-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#171210] border border-stone-800 rounded-3xl p-8 text-center shadow-2xl space-y-5">
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt={tenant.name} className="w-20 h-20 mx-auto rounded-2xl object-cover border border-stone-700" />
          ) : (
            <div className="w-20 h-20 mx-auto rounded-2xl bg-stone-900 border border-stone-800 flex items-center justify-center text-2xl font-black text-rose-500">
              {(tenant.name || "D").substring(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight">{tenant.name || "Restaurante"}</h2>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold mt-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              Cardápio Temporariamente Indisponível
            </div>
          </div>
          <p className="text-sm text-stone-400 leading-relaxed">
            Este estabelecimento está com o atendimento online pausado no momento. Por favor, volte mais tarde ou tente novamente em breve!
          </p>
          {tenant.phone && (
            <div className="pt-2 border-t border-stone-800/80">
              <p className="text-xs text-stone-500">Dúvidas? Entre em contato diretamente com a loja:</p>
              <p className="text-sm font-semibold text-stone-300 mt-0.5">{tenant.phone}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Modal de Confirmação Direta do Pedido na Mesa (Sem WhatsApp, Sem Stepper de Rastreio)
  const renderTableOrderConfirmedModal = () => (
    <Dialog 
      open={Boolean(tableOrderConfirmed)} 
      onOpenChange={(open) => {
        if (!open) setTableOrderConfirmed(null);
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full max-w-md rounded-3xl p-6 text-center border-stone-200 shadow-2xl bg-white focus:outline-none">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3.5 shadow-xs">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <span className="text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 border border-emerald-200/90 px-3.5 py-1 rounded-full mb-2">
            {(() => {
              const rawTbl = String(tableOrderConfirmed?.table_number || urlMesa || "Salão").trim();
              return /^mesa\b/i.test(rawTbl) ? rawTbl : `Mesa ${rawTbl}`;
            })()}
          </span>

          <h3 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
            Pedido Confirmado!
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-xs leading-relaxed">
            Seu pedido foi enviado para a cozinha e já está sendo preparado pela equipe.
          </p>

          {/* Resumo rápido dos itens do pedido */}
          {tableOrderConfirmed && (() => {
            const itemsList = Array.isArray(tableOrderConfirmed.items) 
              ? tableOrderConfirmed.items 
              : (typeof tableOrderConfirmed.items === 'string' ? (() => { try { return JSON.parse(tableOrderConfirmed.items); } catch { return []; } })() : []);
            
            const totalFormatted = Number(tableOrderConfirmed.total_amount || tableOrderConfirmed.total || 0).toFixed(2).replace('.', ',');
            
            const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
              <div className="w-full mt-4 p-3.5 bg-stone-50 rounded-2xl border border-stone-200/80 text-left max-h-48 overflow-y-auto space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 flex justify-between">
                  <span>Itens Enviados</span>
                  <span className="text-stone-900 font-extrabold">Total: R$ {totalFormatted}</span>
                </div>
                <div className="divide-y divide-stone-200/70 pt-1">
                  {itemsList.map((item, idx) => (
                    <div key={idx} className="py-1.5 flex justify-between items-center text-xs">
                      <span className="font-semibold text-stone-800 truncate pr-2">
                        {item.quantity}x {item.product_name || item.name}
                      </span>
                      <span className="font-bold text-stone-700 shrink-0">
                        R$ {Number(item.total_price ?? item.subtotal ?? ((item.product_price ?? item.price ?? 0) * (item.quantity || 1))) .toFixed(2).replace('.', ',')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="mt-4 p-3 bg-stone-100 border border-stone-200 rounded-xl text-left w-full">
            <p className="text-xs text-stone-700 font-medium leading-relaxed">
              O pagamento é realizado diretamente no caixa ou com o garçom ao encerrar sua conta.
            </p>
          </div>

          <Button
            onClick={() => setTableOrderConfirmed(null)}
            className="w-full mt-5 h-12 rounded-2xl bg-[#047857] hover:bg-[#036348] text-white font-black text-sm shadow-md active:scale-[0.98] transition-all cursor-pointer"
          >
            Continuar no Cardápio
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  // Despacho de Template Customizado (caso configurado na loja)
  const CustomMenuTemplate = getCustomMenuTemplate(tenant?.custom_template);

  const getDeliveryFeeDisplay = () => {
    const acceptsDelivery = (settings?.accepts_delivery !== false) && (tenant?.accepts_delivery !== false);
    const isSalonOnly = salonMode === 'table_only';
    if (!acceptsDelivery || isSalonOnly || urlMesa || isVisualOnly) {
      return null;
    }

    const feeType = settings?.delivery_fee_type || tenant?.delivery_fee_type || 'fixed';
    const registeredNeighborhoods = (Array.isArray(settings?.delivery_neighborhoods) && settings.delivery_neighborhoods.length > 0)
      ? settings.delivery_neighborhoods
      : (Array.isArray(tenant?.delivery_neighborhoods) ? tenant.delivery_neighborhoods : []);
    const activeNeighborhoods = registeredNeighborhoods.filter(n => n && n.active !== false && n.fee !== undefined && n.fee !== null);

    // Caso 1: Loja configurada para taxa por bairro
    if (feeType === 'neighborhood' && activeNeighborhoods.length > 0) {
      // Se o cliente tem endereço e bairro identificados:
      if (customerSavedAddress && customerSavedAddress.neighborhood) {
        const match = matchNeighborhood(customerSavedAddress.neighborhood, registeredNeighborhoods);
        if (match && match.matched) {
          const fee = Number(match.fee || 0);
          const neighborhoodName = match.neighborhood?.name || customerSavedAddress.neighborhood;
          return {
            title: fee === 0 ? `Entrega Grátis • ${neighborhoodName}` : `Entrega: R$ ${fee.toFixed(2).replace('.', ',')} • ${neighborhoodName}`,
            subtitle: "Valor calculado para seu endereço cadastrado"
          };
        }

        // Se não encontrou o bairro no cadastro:
        const unlistedPolicy = settings?.delivery_unlisted_policy || tenant?.delivery_unlisted_policy || 'block';
        const fallbackFee = Number(settings?.delivery_fallback_fee ?? tenant?.delivery_fallback_fee ?? 10);
        if (unlistedPolicy === 'block') {
          return {
            title: "Entrega indisponível para seu bairro",
            subtitle: `Toque para conferir seu endereço (${customerSavedAddress.neighborhood})`
          };
        } else {
          return {
            title: fallbackFee === 0 ? `Entrega Grátis • ${customerSavedAddress.neighborhood}` : `Entrega: R$ ${fallbackFee.toFixed(2).replace('.', ',')} • ${customerSavedAddress.neighborhood}`,
            subtitle: "Taxa padrão para localidades fora da rota principal"
          };
        }
      }

      // Cliente sem endereço identificado (visitante ou sem endereço cadastrado):
      const fees = activeNeighborhoods.map(n => Number(n.fee || 0));
      const minFee = Math.min(...fees);
      return {
        title: minFee === 0 ? "Entrega a partir de Grátis" : `Entrega a partir de R$ ${minFee.toFixed(2).replace('.', ',')}`,
        subtitle: "Valor calculado conforme seu endereço"
      };
    }

    // Caso 2: Taxa fixa (ou sem bairros cadastrados)
    const fixedFee = Number(settings?.delivery_fee ?? tenant?.delivery_fee ?? 0);
    if (customerSavedAddress && customerSavedAddress.neighborhood) {
      return {
        title: fixedFee === 0 ? "Entrega Grátis" : `Entrega: R$ ${fixedFee.toFixed(2).replace('.', ',')}`,
        subtitle: `Entregamos no seu endereço (${customerSavedAddress.neighborhood})`
      };
    }

    return {
      title: fixedFee === 0 ? "Entrega Grátis" : `Entrega: R$ ${fixedFee.toFixed(2).replace('.', ',')}`,
      subtitle: "Valor calculado conforme seu endereço"
    };
  };

  const deliveryFeeDisplay = getDeliveryFeeDisplay();

  const getMinDeliveryFeeFormatted = () => {
    const feeType = settings?.delivery_fee_type || tenant?.delivery_fee_type || 'fixed';
    const registeredNeighborhoods = (Array.isArray(settings?.delivery_neighborhoods) && settings.delivery_neighborhoods.length > 0)
      ? settings.delivery_neighborhoods
      : (Array.isArray(tenant?.delivery_neighborhoods) ? tenant.delivery_neighborhoods : []);
    const activeNeighborhoods = registeredNeighborhoods.filter(n => n && n.active !== false && n.fee !== undefined && n.fee !== null);

    if (customerSavedAddress && customerSavedAddress.neighborhood) {
      if (feeType === 'neighborhood' && activeNeighborhoods.length > 0) {
        const match = matchNeighborhood(customerSavedAddress.neighborhood, registeredNeighborhoods);
        if (match && match.matched) {
          const fee = Number(match.fee || 0);
          return fee === 0 ? "Grátis" : `R$ ${fee.toFixed(2).replace('.', ',')}`;
        }
      }
    }

    if (feeType === 'neighborhood' && activeNeighborhoods.length > 0) {
      const fees = activeNeighborhoods.map(n => Number(n.fee || 0));
      const minFee = Math.min(...fees);
      return minFee === 0 ? "Grátis" : `R$ ${minFee.toFixed(2).replace('.', ',')}`;
    }

    const fixedFee = Number(settings?.delivery_fee ?? tenant?.delivery_fee ?? 5);
    return fixedFee === 0 ? "Grátis" : `R$ ${fixedFee.toFixed(2).replace('.', ',')}`;
  };

  const minDeliveryFeeFormatted = getMinDeliveryFeeFormatted();

  // Regras de Frete Grátis e Pedido Mínimo da Loja
  const freeDeliveryThreshold = Number(tenant?.free_delivery_threshold ?? settings?.free_delivery_threshold ?? 0);
  const minOrderValue = Number(tenant?.min_order_value ?? settings?.min_order_value ?? 0);
  const cartSubtotal = getCartTotal();
  const isCartFreeDelivery = freeDeliveryThreshold > 0 && cartSubtotal >= freeDeliveryThreshold;
  const missingForFreeDelivery = Math.max(0, freeDeliveryThreshold - cartSubtotal);

  // Condições Dinâmicas de Exibição dos Cards de Destaque
  const acceptsDelivery = (settings?.accepts_delivery !== false) && (tenant?.accepts_delivery !== false);
  const isSalonOnly = salonMode === 'table_only';
  const feeType = settings?.delivery_fee_type || tenant?.delivery_fee_type || 'fixed';
  const registeredNeighborhoods = (Array.isArray(settings?.delivery_neighborhoods) && settings.delivery_neighborhoods.length > 0)
    ? settings.delivery_neighborhoods
    : (Array.isArray(tenant?.delivery_neighborhoods) ? tenant.delivery_neighborhoods : []);
  const activeNeighborhoods = registeredNeighborhoods.filter(n => n && n.active !== false && n.fee !== undefined && n.fee !== null);

  const hasDeliveryConfig = feeType === 'neighborhood' 
    ? activeNeighborhoods.length > 0 
    : (settings?.delivery_fee !== undefined && settings?.delivery_fee !== null && settings?.delivery_fee !== "") ||
      (tenant?.delivery_fee !== undefined && tenant?.delivery_fee !== null && tenant?.delivery_fee !== "");

  const showDeliveryCard = !isVisualOnly && !urlMesa && !searchQuery.trim() && acceptsDelivery && !isSalonOnly && hasDeliveryConfig;

  const cashbackEnabled = Boolean(settings?.cashback_enabled ?? tenant?.cashback_enabled);
  const activeCashbackRate = Number(settings?.cashback_rate ?? tenant?.cashback_rate ?? 0);
  const showCashbackCard = !isVisualOnly && !urlMesa && !searchQuery.trim() && cashbackEnabled && activeCashbackRate > 0;

  const hasAnyHighlightCard = showDeliveryCard || showCashbackCard;
  const isSingleHighlightCard = (showDeliveryCard && !showCashbackCard) || (!showDeliveryCard && showCashbackCard);

  if (CustomMenuTemplate) {
    const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
      <>
        <CustomMenuTemplate
          tenant={tenant}
          tenantId={tenantId}
          settings={settings}
          resolvedInitialStoreName={resolvedInitialStoreName}
          deliveryFeeDisplay={deliveryFeeDisplay}
          customerSavedAddress={customerSavedAddress}
          products={products}
          categories={categories}
          banners={banners}
          cart={cart}
          storeIsOpen={storeIsOpen}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          handleAddToCart={addToCart}
          handleCartToggle={handleCartToggle}
          setIsCartVisible={setIsCartVisible}
          setShowOrderModal={setShowOrderModal}
          setSelectedProduct={setSelectedProduct}
          urlMesa={urlMesa}
          salonMode={salonMode}
          isVisualOnly={isVisualOnly}
          isTableOnly={isTableOnly}
          hasTopNotice={hasTopNotice}
          activeGuestOrder={activeGuestOrder}
          setActiveGuestOrder={setActiveGuestOrder}
          popularRankedProducts={popularRankedProducts}
          handleProductClick={handleProductClick}
          recentOrders={recentOrders}
          addToCart={addToCart}
          isSearching={isSearching}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          activeCategoryObj={activeCategoryObj}
          filteredProducts={filteredProducts}
          updateCartQuantity={updateCartQuantity}
          handleCheckout={handleCheckout}
          complementGroups={complementGroups}
          productComplementGroups={productComplementGroups}
          complementItems={complementItems}
          additionals={additionals}
          showOrderModal={showOrderModal}
          getCartTotal={getCartTotal}
          submitOrder={submitOrder}
          isSubmitting={isSubmitting}
          pixOnlineOrder={pixOnlineOrder}
          setPixOnlineOrder={setPixOnlineOrder}
          selectedProduct={selectedProduct}
          isCartVisible={isCartVisible}
          navigate={navigate}
          tableOrderConfirmed={tableOrderConfirmed}
          setTableOrderConfirmed={setTableOrderConfirmed}
        />
        {renderTableOrderConfirmedModal()}
      </>
    );
  }

  const formattedStoreAddress = (() => {
    if (!settings) return "Rua das Flores, 123 - Centro";
    if (settings.address_street) {
      return [
        settings.address_street,
        settings.address_number ? `, ${settings.address_number}` : "",
        settings.address_neighborhood ? ` - ${settings.address_neighborhood}` : ""
      ].join("");
    }
    return settings.address || "Rua das Flores, 123 - Centro";
  })();

  const hasBanners = Boolean(banners && banners.length > 0);

  const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-white text-[#171717] selection:bg-[#047857] selection:text-white"
      style={{ fontFamily: "'Adyen', Helvetica, Arial, sans-serif" }}
    >
      {isDemoStore && (
        <div className="w-full bg-[#001222] text-white border-b border-emerald-500/30 px-3 py-2 text-xs sm:text-sm">
          <div className="container mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center rounded-full bg-[#00d16a]/15 border border-[#00d16a]/40 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#00d16a] shrink-0">
                Modo Demonstração
              </span>
              <span className="truncate text-slate-200">
                Teste pedidos à vontade — use o cupom <strong className="text-white">DEMO10</strong> para 10% OFF.
              </span>
            </div>
            <Link
              to="/login?signup=1"
              className="inline-flex items-center rounded-md bg-[#00d16a] px-3 py-1 text-xs font-semibold text-[#001222] hover:bg-[#00e274] transition-colors shrink-0"
            >
              Criar minha loja grátis
            </Link>
          </div>
        </div>
      )}
      {/* Header Clean Retail com Barra Superior e Navbar com base reta */}
      <header ref={headerRef} className="sticky top-0 z-40 bg-white transition-all">
        {/* Barra Superior de Mesa quando acessado via QR Code */}
        {urlMesa && (
          <div className="w-full py-1.5 px-3 sm:px-4 bg-[#044e3a] text-white">
            <div className="container mx-auto max-w-6xl flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="flex items-center gap-1.5 font-bold">
                <Utensils className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Mesa {urlMesa}</span>
              </span>
              <button
                type="button"
                onClick={handleCallWaiter}
                disabled={isCallingWaiter || waiterCalledRecently}
                className="inline-flex items-center gap-1.5 rounded bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                <BellRing className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {waiterCalledRecently
                    ? "Garçom Chamado"
                    : isCallingWaiter
                    ? "Chamando..."
                    : "Chamar Garçom"}
                </span>
              </button>
            </div>
          </div>
        )}
        {/* Barra Superior Dinâmica (Verde escuro #044e3a quando Aberto) - Oculta quando acessado via QR Code de Mesa */}
        {!urlMesa && (
          <div className={`w-full py-1.5 px-3 sm:px-4 transition-colors duration-200 ${
            storeIsOpen 
              ? 'bg-[#044e3a] text-white' 
              : 'bg-[#991b1b] text-white'
          }`}>
            <div className="container mx-auto max-w-6xl flex items-center justify-center md:justify-between text-[11px] sm:text-xs font-semibold gap-2">
              <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap min-w-0">
                {storeIsOpen ? (
                  <span className="flex items-center gap-1.5 font-bold shrink-0">
                    <Bike className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>Entrega em até {settings?.delivery_time || "60–80 min"}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 font-bold shrink-0 text-red-100">
                    <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                    <span>Loja fechada no momento</span>
                  </span>
                )}
              </div>

              {/* Endereço da loja: Visível no Desktop */}
              {formattedStoreAddress && (
                <div className="hidden md:flex items-center gap-1 text-[11px] opacity-90 truncate max-w-md">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
                  <span className="truncate">{formattedStoreAddress}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Barra Principal da Loja com base reta */}
        <div className="container mx-auto px-4 sm:px-6 py-2.5 max-w-6xl">
            <div className="flex items-center justify-between">
              {/* Avatar Circular e Nome da Loja Centralizado Verticalmente */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center overflow-hidden border border-gray-200 bg-gray-50 shadow-2xs">
                  {settings?.restaurant_logo ? (
                    <img src={settings.restaurant_logo} alt="Logo" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-bold text-xs text-gray-800">
                      {(settings?.restaurant_name || resolvedInitialStoreName).substring(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <h1 className="text-base sm:text-lg font-black text-gray-950 tracking-tight leading-none" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                  {settings?.restaurant_name || resolvedInitialStoreName}
                </h1>
              </div>

              {/* Ações Topo: Sacola com Contador Verde e Botão de Meu Perfil */}
              <div className="flex items-center gap-1 sm:gap-1.5">
                {!isVisualOnly && (
                  <button
                    type="button"
                    onClick={handleCartToggle}
                    title="Carrinho"
                    className="relative w-9 h-9 rounded-full flex items-center justify-center text-gray-700 hover:text-gray-950 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-5 h-5 text-gray-800" />
                    {cart.reduce((total, item) => total + item.quantity, 0) > 0 && (
                      <span 
                        className="absolute -top-0.5 -right-0.5 bg-[#046c4e] text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center border-2 border-white leading-none shadow-2xs"
                      >
                        {cart.reduce((total, item) => total + item.quantity, 0)}
                      </span>
                    )}
                  </button>
                )}

                <StoreInfoSheet 
                  settings={settings}
                  trigger={
                    <button 
                      type="button"
                      className="w-9 h-9 rounded-full flex items-center justify-center text-gray-700 hover:text-gray-950 hover:bg-gray-100 transition-colors cursor-pointer"
                      title="Informações da Loja"
                    >
                      <Info className="w-5 h-5" />
                    </button>
                  }
                />

                {!urlMesa && (
                  <UserProfileSheet 
                    open={isUserProfileOpen} 
                    onOpenChange={setIsUserProfileOpen}
                    isDemo={isDemoStore} 
                    tenantId={
                      cart?.[0]?.tenant_id ||
                      products?.[0]?.tenant_id ||
                      tenantId ||
                      tenant?.id ||
                      (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null)
                    }
                  />
                )}
              </div>
            </div>
          </div>
      </header>

      {/* Banner de Salão quando loja é mesa-only mas cliente abriu sem QR Code da mesa */}
      {!isVisualOnly && isTableOnly && !urlMesa && (
        <div className="mt-3 container mx-auto px-4 max-w-6xl">
          <div className="bg-stone-100 border border-stone-200 text-stone-900 rounded-2xl p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-stone-200/80 flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5 text-stone-700" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase text-stone-600">Autoatendimento nas Mesas</p>
                <p className="text-xs sm:text-sm font-medium text-stone-700">Aponte a câmera para o QR Code da sua mesa para enviar seu pedido direto para a cozinha</p>
              </div>
            </div>
            <span className="text-[11px] bg-white border border-stone-200 text-stone-800 px-3 py-1 rounded-xl font-bold whitespace-nowrap shadow-xs">
              Salão & Mesas
            </span>
          </div>
        </div>
      )}

      {/* Card "Meus Pedidos" Ativo (Inspirado em app moderno / Foto 1) */}
      {!isVisualOnly && !urlMesa && activeGuestOrder && activeGuestOrder.order_type !== 'dine_in' && !activeGuestOrder.table_number && (
        <div className="my-3 sm:my-3.5 container mx-auto px-4 max-w-6xl">
          <Link to={`${createPageUrl("MyOrders")}?id=${activeGuestOrder.id}`} className="block group">
            <motion.div 
              initial={{ opacity: 0, y: -8 }} 
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl p-3 sm:p-3.5 border border-stone-200/90 shadow-xs hover:border-emerald-300 hover:shadow-sm transition-all flex items-center justify-between gap-3 cursor-pointer select-none"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100/70 group-hover:scale-105 transition-transform">
                  <Ticket className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-stone-900 group-hover:text-emerald-700 transition-colors">
                    Meus pedidos
                  </h3>
                  <p className="text-xs text-stone-500 font-medium truncate mt-0.5">
                    Acompanhe o status do seu pedido
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {activeOrdersCount} {activeOrdersCount > 1 ? 'ativos' : 'ativo'}
                </span>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-stone-600 group-hover:translate-x-0.5 transition-all" />
              </div>
            </motion.div>
          </Link>
        </div>
      )}

      

      {/* Banners Carrossel (Full Width, com cantos superiores arredondados logo abaixo da navbar reta) */}
      {hasBanners && (
        <div className="w-full">
          <BannerCarousel banners={banners} />
        </div>
      )}

      {/* Camada Branca Sobreposta com Cantos Superiores Arredondados */}
      <div 
        className={`w-full bg-white relative z-10 transition-all ${
          hasBanners 
            ? "-mt-2.5 sm:-mt-3 rounded-t-[24px] sm:rounded-t-[28px]" 
            : ""
        }`}
      >
        <main className="container mx-auto px-4 sm:px-6 pt-5 pb-36 max-w-6xl space-y-5">
          {/* Barra de Categorias em Pílulas */}
          <div 
            id="menu-categories-row" 
            className="sticky z-20 bg-white/95 backdrop-blur-md py-1.5 -mx-4 px-4 sm:-mx-6 sm:px-6"
            style={{ top: `${headerHeight}px` }}
          >
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1">
              {displayCategories.map((category) => {
                const isActive = effectiveCategory === category.id;
                const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(category.id);
                      setSearchQuery("");
                    }}
                    className={`flex-shrink-0 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap select-none ${
                      isActive
                        ? "bg-[#046c4e] text-white shadow-xs"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barra de Busca */}
          <div className="relative w-full">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="menu-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar no cardápio..."
              className="w-full bg-gray-50/90 border border-gray-200/80 rounded-full pl-10 pr-9 py-2.5 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#046c4e] focus:ring-1 focus:ring-[#046c4e]/30 outline-none shadow-2xs transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 text-xs font-bold p-1 cursor-pointer"
                aria-label="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>

          {/* Grid Dinâmico dos Cards de Destaque: Entrega & Cashback */}
          {hasAnyHighlightCard && (
            <div className={`grid gap-2.5 sm:gap-3.5 ${isSingleHighlightCard ? "grid-cols-1 w-full" : "grid-cols-2"}`}>
              {/* Card 1: Entrega com background entrega.png */}
              {showDeliveryCard && (
                <div 
                  onClick={() => setIsUserProfileOpen(true)}
                  className="relative rounded-2xl p-3 sm:p-3.5 overflow-hidden border border-emerald-100/90 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between min-h-[110px] sm:min-h-[125px] group select-none w-full"
                  style={{ 
                    backgroundImage: "url('/imgs/entrega.png')",
                    backgroundSize: "100% 100%",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat"
                  }}
                >
                  {/* Linha superior: Rótulo e Seta */}
                  <div className="flex items-start justify-between gap-1 relative z-10">
                    <span className="text-[11px] sm:text-xs font-semibold text-emerald-950/80 leading-tight">
                      {isCartFreeDelivery ? "Frete do Pedido" : "Entrega a partir de"}
                    </span>
                    <ChevronRight className="w-4 h-4 text-emerald-900/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </div>

                  {/* Valor em destaque e Subtítulo */}
                  <div className="relative z-10 mt-1 max-w-[70%]">
                    {isCartFreeDelivery ? (
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span 
                          className="text-base sm:text-xl font-black text-emerald-800 tracking-tight block leading-tight"
                          style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                        >
                          Grátis 🎉
                        </span>
                        <span className="text-[11px] line-through text-emerald-950/40 font-semibold">
                          {minDeliveryFeeFormatted}
                        </span>
                      </div>
                    ) : (
                      <span 
                        className="text-base sm:text-xl font-black text-emerald-950 tracking-tight block leading-tight"
                        style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                      >
                        {minDeliveryFeeFormatted}
                      </span>
                    )}

                    <p className="text-[10px] sm:text-[11px] text-emerald-900/80 mt-0.5 leading-snug line-clamp-2 font-medium">
                      {isCartFreeDelivery ? (
                        <span className="text-emerald-800 font-bold">
                          ✓ Frete Grátis Confirmado!
                        </span>
                      ) : (
                        freeDeliveryThreshold > 0 ? (
                          cartSubtotal > 0 ? (
                            <span>Faltam <strong>R$ {missingForFreeDelivery.toFixed(2).replace('.', ',')}</strong> p/ Frete Grátis</span>
                          ) : (
                            customerSavedAddress?.neighborhood ? (
                              <span>{customerSavedAddress.neighborhood} • Grátis acima de R$ {freeDeliveryThreshold.toFixed(2).replace('.', ',')}</span>
                            ) : (
                              <span>Grátis a partir de R$ {freeDeliveryThreshold.toFixed(2).replace('.', ',')}</span>
                            )
                          )
                        ) : (
                          deliveryFeeDisplay?.subtitle || "Valor calculado para seu endereço."
                        )
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Card 2: Cashback com background cashback.png */}
              {showCashbackCard && (
                <div 
                  onClick={() => setIsUserProfileOpen(true)}
                  className="relative rounded-2xl p-3 sm:p-3.5 overflow-hidden border border-amber-100/90 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between min-h-[110px] sm:min-h-[125px] group select-none w-full"
                  style={{ 
                    backgroundImage: "url('/imgs/cashback.png')",
                    backgroundSize: "100% 100%",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat"
                  }}
                >
                  {/* Linha superior: Rótulo e Seta */}
                  <div className="flex items-start justify-between gap-1 relative z-10">
                    <span className="text-[11px] sm:text-xs font-semibold text-amber-950/80 leading-tight">
                      Ganhe
                    </span>
                    <ChevronRight className="w-4 h-4 text-amber-900/60 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </div>

                  {/* Valor em destaque e Subtítulo */}
                  <div className="relative z-10 mt-1 max-w-[70%]">
                    <span 
                      className="text-base sm:text-xl font-black text-amber-950 tracking-tight block leading-tight"
                      style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                    >
                      {activeCashbackRate}% de volta
                    </span>
                    <p className="text-[10px] sm:text-[11px] text-amber-900/75 mt-0.5 leading-snug line-clamp-2 font-normal">
                      Faça um pedido e use nas próximas compras.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

        {isSearching && (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black tracking-widest text-[#046c4e] uppercase">
              <span>BUSCA NO CARDÁPIO</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-950 mt-0.5 tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
              Resultados para "{searchQuery}"
            </h2>
          </div>
        )}

        {/* Carrossel dos Mais Pedidos (Inspirado na Foto 1) */}
        {!searchQuery.trim() && (
          <PopularProductsRow
            products={popularRankedProducts}
            onProductClick={handleProductClick}
            isStoreOpen={storeIsOpen}
            isVisualOnly={isVisualOnly}
          />
        )}

        {/* Carrossel dos Últimos Pedidos (Inspirado na Foto 1) */}
        {!isVisualOnly && !searchQuery.trim() && recentOrders.length > 0 && (
          <RecentOrdersRow
            orders={recentOrders}
            products={products}
            onAddToCart={addToCart}
            isStoreOpen={storeIsOpen}
          />
        )}

        {/* Lista de Produtos Organizada em Componentes Grandes (Inspirado na Foto 1) */}
        {categorizedSections.map((section) => (
          <div key={section.id} className="space-y-3">
            {/* Título da Categoria Estilo Foto 1 */}
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <h3 
                  className="text-base sm:text-lg font-black text-[#171717] tracking-tight"
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                >
                  {section.name}
                </h3>
                {section.description && (
                  <p className="text-xs text-stone-400 hidden sm:block">
                    {section.description}
                  </p>
                )}
              </div>
            </div>

            {/* Componente Grande Card Branco Englobando os Produtos */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E5EAE7] shadow-xs overflow-hidden divide-y divide-[#E5EAE7]">
              <AnimatePresence>
                {section.products.map((product, idx) => {
                  const matchedCat = findMatchingCategory(product, categories);
                  const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      categorySizes={getCategoryMatrixSizes(matchedCat)}
                      onProductClick={handleProductClick}
                      isStoreOpen={storeIsOpen}
                      isPopular={idx === 0 && section.id === "all"}
                      isVisualOnly={isVisualOnly}
                      cashbackRate={settings?.cashback_enabled ? Number(settings?.cashback_rate || 0) : 0}
                    />
                  );
                })}
              </AnimatePresence>
            </div>
          </div>
        ))}

        {filteredProducts.length === 0 && (
          <div className="text-center py-16 bg-white rounded-3xl border border-[#E5EAE7] p-8 space-y-3 shadow-xs">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-stone-50 border border-stone-200/80 flex items-center justify-center">
              <Package className="w-8 h-8 text-stone-300 stroke-[1.5]" />
            </div>
            <h3 className="text-lg font-bold text-[#171717]">Nenhum produto encontrado</h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              {searchQuery ? `Não encontramos itens para "${searchQuery}". Tente outro termo.` : "Não há produtos disponíveis nesta categoria no momento."}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] hover:text-[#036348] bg-[#D1E9DF]/40 hover:bg-[#D1E9DF] border border-[#D1E9DF] px-4 py-2 rounded-full transition-colors cursor-pointer"
              >
                Limpar busca
              </button>
            )}
          </div>
        )}
      </main>
    </div>

      {/* Rodapé Institucional Clean */}
      <footer className="bg-white border-t border-[#E5EAE7] py-10 px-4">
        <div className="container mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center">
                {settings?.restaurant_logo ? (
                  <img src={settings.restaurant_logo} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center font-black text-sm text-stone-900">
                    {(settings?.restaurant_name || resolvedInitialStoreName).substring(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <h4 className="font-black text-base text-stone-900 tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                {settings?.restaurant_name || resolvedInitialStoreName}
              </h4>
            </div>
            <p className="text-xs text-stone-500 leading-relaxed max-w-xs font-normal">
              Os melhores produtos preparados com ingredientes selecionados e entrega rápida para você.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs text-stone-600">
            <p className="font-black uppercase tracking-wider text-stone-400 text-[11px]">Localização & Contato</p>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
              <span>{settings?.address || "Endereço não informado"}</span>
            </div>
            {settings?.whatsapp ? (
              <a
                href={`https://wa.me/55${settings.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-stone-700 hover:text-emerald-700 transition-colors group"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 group-hover:scale-110 transition-transform" />
                <span className="font-medium">{settings.whatsapp}</span>
              </a>
            ) : settings?.phone && !/^0+$/.test(settings.phone.replace(/\D/g, '')) ? (
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
                <span>{settings.phone}</span>
              </div>
            ) : null}
            {settings?.instagram && (
              <a
                href={`https://instagram.com/${settings.instagram.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-stone-700 hover:text-stone-900 transition-colors"
              >
                <Instagram className="w-3.5 h-3.5 text-stone-600 flex-shrink-0" />
                <span>{settings.instagram}</span>
              </a>
            )}
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs text-stone-600">
            <p className="font-black uppercase tracking-wider text-stone-400 text-[11px]">Status da Loja</p>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${storeIsOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className={storeIsOpen ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                {storeIsOpen ? 'Aberto no momento' : 'Fechado no momento'}
              </span>
            </div>
            <p className="text-stone-500 text-[11px]">
              {storeIsOpen ? 'Recebendo novos pedidos normalmente.' : 'No momento não estamos aceitando novos pedidos.'}
            </p>
          </div>
        </div>

        <div className="container mx-auto max-w-6xl pt-8 mt-8 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <p>© {new Date().getFullYear()} {settings?.restaurant_name || resolvedInitialStoreName}. Todos os direitos reservados.</p>
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <a href="/termos" target="_blank" rel="noopener noreferrer" className="hover:text-stone-700 transition-colors">
              Termos de Uso
            </a>
            <span>•</span>
            <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="hover:text-stone-700 transition-colors">
              Política de Privacidade
            </a>
          </div>
        </div>
      </footer>

      {/* Carrinho flutuante */}
      {!isVisualOnly && (
        <AnimatePresence>
          <Cart
            cart={cart}
            updateQuantity={updateCartQuantity}
            onCheckout={handleCheckout}
            deliveryFee={settings?.delivery_fee || 0}
            isVisible={isCartVisible}
            onToggle={handleCartToggle}
            products={products}
            categories={categories}
            onAddToCart={addToCart}
            onSelectProduct={handleProductClick}
            complementGroups={complementGroups}
            productComplementGroups={productComplementGroups}
          />
        </AnimatePresence>
      )}

      <OrderModal
        isOpen={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        cart={cart}
        total={getCartTotal()}
        isDemo={isDemoStore}
        deliveryFee={settings?.delivery_fee ?? tenant?.delivery_fee ?? 0}
        minOrderValue={minOrderValue}
        deliveryTime={tenant?.delivery_time || settings?.delivery_time || "40-50 min"}
        deliveryRules={{
          ...(settings || {}),
          ...(tenant || {}),
          free_delivery_threshold: freeDeliveryThreshold,
          min_order_value: minOrderValue,
        }}
        tenantId={
          cart?.[0]?.tenant_id ||
          products?.[0]?.tenant_id ||
          tenantId ||
          tenant?.id ||
          (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) ||
          "5489690b-a8dd-4f5e-bd75-de339521ac47"
        }
        initialTableNumber={urlMesa || ""}
        onSubmit={submitOrder}
        isSubmitting={isSubmitting}
      />

      {pixOnlineOrder && (
        <PixOnlineModal
          isOpen={Boolean(pixOnlineOrder)}
          onClose={() => {
            clearCheckoutIdempotencyKey(
              cart?.[0]?.tenant_id ||
              products?.[0]?.tenant_id ||
              tenantId ||
              tenant?.id ||
              (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) ||
              "5489690b-a8dd-4f5e-bd75-de339521ac47"
            );
            setPixOnlineOrder(null);
            setShowOrderModal(true);
          }}
          order={pixOnlineOrder}
          accessToken={tenant?.payment_methods?.mp_access_token}
          tenant={tenant}
          onPaymentApproved={(paidOrder) => {
            clearCheckoutIdempotencyKey(
              cart?.[0]?.tenant_id ||
              products?.[0]?.tenant_id ||
              tenantId ||
              tenant?.id ||
              (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) ||
              "5489690b-a8dd-4f5e-bd75-de339521ac47"
            );
            setPixOnlineOrder(null);
            setCart([]);
            const tq = paidOrder.tracking_token ? `&token=${paidOrder.tracking_token}` : "";
            navigate(`${createPageUrl("MyOrders")}?id=${paidOrder.id}${tq}`);
          }}
          onPaymentConvertedToDelivery={(convertedOrder) => {
            clearCheckoutIdempotencyKey(
              cart?.[0]?.tenant_id ||
              products?.[0]?.tenant_id ||
              tenantId ||
              tenant?.id ||
              (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) ||
              "5489690b-a8dd-4f5e-bd75-de339521ac47"
            );
            setPixOnlineOrder(null);
            setCart([]);
            const tq = convertedOrder.tracking_token ? `&token=${convertedOrder.tracking_token}` : "";
            navigate(`${createPageUrl("MyOrders")}?id=${convertedOrder.id}${tq}`);
          }}
        />
      )}

      {/* Modal de Confirmação Direta do Pedido na Mesa (Sem WhatsApp, Sem Stepper de Rastreio) */}
      {renderTableOrderConfirmedModal()}
      
      {!isVisualOnly && selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          complementGroups={(() => {
            const matchedCategory = findMatchingCategory(selectedProduct, categories);
            const virtualVariationGroup = buildCategoryVariationComplementGroup(
              selectedProduct,
              matchedCategory
            );

            const linkedGroupIds = productComplementGroups
              .filter(pcg => pcg.product_id === selectedProduct.id)
              .map(pcg => pcg.group_id);

            const dbGroups = complementGroups
              .filter(g => g.active !== false && linkedGroupIds.includes(g.id))
              .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
              .map(g => ({
                ...g,
                items: complementItems
                  .filter(i => i.group_id === g.id && i.active !== false)
                  .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
              }));

            return virtualVariationGroup ? [virtualVariationGroup, ...dbGroups] : dbGroups;
          })()}
          additionals={additionals.filter(a => a.product_id === selectedProduct.id)}
          isOpen={!!selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          isVisualOnly={isVisualOnly}
        />
      )}

      {!isVisualOnly && selectedPizzaProduct && (() => {
        const matchedPizzaCategory = findMatchingCategory(selectedPizzaProduct, categories);

        const categoryFlavors = products.filter(p => {
          if (!matchedPizzaCategory) {
            return p.category === selectedPizzaProduct.category || p.category_id === selectedPizzaProduct.category_id;
          }
          return p.category === matchedPizzaCategory.id || 
                 p.category_id === matchedPizzaCategory.id || 
                 (p.category && typeof p.category === 'string' && p.category.toLowerCase() === matchedPizzaCategory.name?.toLowerCase());
        });

        const [isCallingWaiter, setIsCallingWaiter] = useState(false);
  const [waiterCalledRecently, setWaiterCalledRecently] = useState(false);

  const handleCallWaiter = async () => {
    if (!urlMesa || isCallingWaiter || waiterCalledRecently) return;
    const activeTid = tenant?.id || tenantId || localStorage.getItem("current_tenant_id");
    if (!activeTid || !isSupabaseConfigured() || !supabase) return;
    setIsCallingWaiter(true);
    try {
      const { data, error } = await supabase.rpc("request_waiter_call", {
        p_tenant_id: activeTid,
        p_table_number: String(urlMesa),
      });
      if (error || data?.success === false) {
        toast.info(data?.error || "Solicite ao garçom ou abra a mesa no balcão.");
      } else {
        setWaiterCalledRecently(true);
        toast.success(`Garçom chamado para a Mesa ${urlMesa}!`);
        setTimeout(() => setWaiterCalledRecently(false), 30000);
      }
    } catch {
      toast.error("Não foi possível chamar o garçom agora.");
    } finally {
      setIsCallingWaiter(false);
    }
  };

  return (
          <PizzaBuilderModal
            isOpen={Boolean(selectedPizzaProduct)}
            onClose={() => setSelectedPizzaProduct(null)}
            initialProduct={selectedPizzaProduct}
            category={matchedPizzaCategory}
            allCategoryProducts={categoryFlavors}
            allComplementGroups={complementGroups}
            allComplementItems={complementItems}
            productComplementGroups={productComplementGroups}
            pricingRule={tenant?.pizza_pricing_rule || 'highest_price'}
            onAddToCart={addToCart}
            isVisualOnly={isVisualOnly}
          />
        );
      })()}
    </div>
  );
}