import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";
import { Order } from "@/entities/Order";
import { Category } from "@/entities/Category";
import { Product } from "@/entities/Product";
import { ProductAdditional } from "@/entities/ProductAdditional";
import { ComplementGroup } from "@/entities/ComplementGroup";
import { ComplementItem } from "@/entities/ComplementItem";
import { ProductComplementGroup } from "@/entities/ProductComplementGroup";
import { ProductionSector } from "@/entities/ProductionSector";
import { Settings } from "@/entities/Settings";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { invalidateCache } from "@/entities/storage";
import { runRpcWithOfflineQueue, dispatchToLocalSpoolerHub } from "@/lib/offlineSync";
import { useAuth } from "@/lib/AuthContext";
import { useTenant } from "@/lib/TenantContext";
import {
  stampOrderItemsWithSectors,
  filterOrderItemsForSector,
  getDefaultKdsFallbackSector,
  resolveItemSector,
  analyzeOrderPrintJobs,
} from "@/utils/sectorUtils";
import { useFifoPrintQueue } from "@/hooks/useFifoPrintQueue";
import ProductDetailModal from "@/components/menu/ProductDetailModal";
import PizzaBuilderModal from "@/components/menu/PizzaBuilderModal";
import TableCustomerLinkField from "@/components/tables/TableCustomerLinkField";
import TablePartialComandasSelector, {
  computePartialComandaBreakdown,
  resolveUniqueComandaName,
} from "@/components/tables/TablePartialComandasSelector";
import {
  buildCategoryVariationComplementGroup,
  findMatchingCategory,
  hasPizzaPrices,
  isVariationGridCategory,
} from "@/utils/pizzaPricing";
import { createTablePixPayment, checkTablePixStatus } from "@/services/mercadoPagoService";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  UtensilsCrossed,
  RefreshCw,
  LogOut,
  Search,
  Plus,
  Minus,
  Send,
  ArrowLeft,
  UserCheck,
  Clock,
  Receipt,
  Users,
  ArrowRightLeft,
  Printer,
  Percent,
  CheckCircle2,
  Banknote,
  CreditCard,
  QrCode,
  Tag,
  BellRing,
  Trash2,
  Copy,
  Loader2,
  Bell,
  Store,
  BarChart3,
  Check,
  Gift,
  Crown,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const QUICK_NOTE_CHIPS = [
  "Sem cebola",
  "Sem tomate",
  "Bem passado",
  "Ao ponto",
  "Gelo e limão",
  "Para viagem",
];

function playWaiterAlertTone() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([200, 100, 200]);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {}
}

function normalizeCompareStr(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function getCommercialDayStartMs(cutoffHour = 4) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(cutoffHour, 0, 0, 0);
  if (now.getHours() < cutoffHour) {
    start.setDate(start.getDate() - 1);
  }
  return start.getTime();
}

function getWaiterDisplayName(authUser) {
  if (authUser?.username) return authUser.username;
  try {
    const raw = localStorage.getItem("admin_user");
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.username) return parsed.username;
  } catch {}
  return "Garçom";
}

function getActiveTenantId(tenant, authUser) {
  return (
    tenant?.id ||
    authUser?.tenant_id ||
    localStorage.getItem("current_tenant_id") ||
    "a0000000-0000-0000-0000-000000000001"
  );
}

const WAITER_PAYMENT_METHODS = [
  { id: "pix", label: "Pix", icon: QrCode },
  { id: "dinheiro", label: "Dinheiro", icon: Banknote },
  { id: "cartao_debito", label: "Cartão Débito", icon: CreditCard },
  { id: "cartao_credito", label: "Cartão Crédito", icon: CreditCard },
  { id: "vale_refeicao", label: "Vale Refeição", icon: Receipt, fullWidth: true },
];

function getWaiterPaymentLabel(methodKey) {
  const m = String(methodKey || "").toLowerCase();
  if (m === "dinheiro" || m === "cash") return "Dinheiro";
  if (m === "pix") return "Pix";
  if (m === "cartao_debito" || m === "debito" || m === "debit") return "Cartão Débito";
  if (m === "cartao_credito" || m === "credito" || m === "credit") return "Cartão Crédito";
  if (m === "vale_refeicao" || m === "vale" || m === "refeicao" || m === "voucher") return "Vale Refeição";
  if (m.startsWith("multiplo")) return "Múltiplos Meios";
  return methodKey || "Outro";
}

function getSessionPaymentsList(session) {
  const details = session?.payment_details;
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Array.isArray(details.payments) ? details.payments : [];
}

function formatMoney(v) {
  return (Number(v) || 0).toFixed(2).replace(".", ",");
}

function formatElapsed(isoDate) {
  if (!isoDate) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  return formatDurationMinutes(diffMin);
}

function formatDurationMinutes(totalMin) {
  const mins = Math.max(0, Math.floor(Number(totalMin) || 0));
  if (mins < 60) return `${mins}m`;
  if (mins < 24 * 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h${m > 0 ? String(m).padStart(2, "0") : ""}`;
  }
  const d = Math.floor(mins / (24 * 60));
  const h = Math.floor((mins % (24 * 60)) / 60);
  return `${d}d${h > 0 ? ` ${h}h` : ""}`;
}

export default function WaiterPage() {
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const { tenant } = useTenant();
  const { enqueueOrders, manualPrintOrder } = useFifoPrintQueue();

  const waiterName = useMemo(() => getWaiterDisplayName(authUser), [authUser]);
  const activeTenantId = useMemo(
    () => getActiveTenantId(tenant, authUser),
    [tenant, authUser]
  );
  const isAdminViewer = authUser?.role === "admin" || authUser?.role === "super_admin";
  const isHeadWaiter = authUser?.role === "garcom_chefe";
  const userPerms = useMemo(
    () => (Array.isArray(authUser?.permissions) ? authUser.permissions : []),
    [authUser?.permissions]
  );
  const canManageTables =
    isAdminViewer ||
    (isHeadWaiter && (userPerms.includes("*") || userPerms.includes("WaiterManageTables")));
  const canViewTeamReports =
    isAdminViewer ||
    (isHeadWaiter && (userPerms.includes("*") || userPerms.includes("WaiterTeamReports")));

  const [tables, setTables] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [complementGroups, setComplementGroups] = useState([]);
  const [complementItems, setComplementItems] = useState([]);
  const [productComplementGroups, setProductComplementGroups] = useState([]);
  const [additionals, setAdditionals] = useState([]);
  const [productionSectors, setProductionSectors] = useState([]);
  const [settings, setSettings] = useState(null);
  const [tenantRuntimeConfig, setTenantRuntimeConfig] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const knownReadyIdsRef = useRef(null);
  const knownCallsRef = useRef(null);

  // Views: "tables" | "ready" | "counter" | "shift" | "table_detail" | "catalog"
  const [viewMode, setViewMode] = useState("tables");
  const [filterStatus, setFilterStatus] = useState("all"); // all | available | occupied | bill_requested
  const [tableSearch, setTableSearch] = useState("");
  const [deliveringOrderId, setDeliveringOrderId] = useState(null);
  const [readySectorFilter, setReadySectorFilter] = useState("all");
  const [tableDetailTab, setTableDetailTab] = useState("by_person"); // "by_person" | "summary" | "rounds"
  const [isCounterCheckoutOpen, setIsCounterCheckoutOpen] = useState(false);
  const [counterCustomerName, setCounterCustomerName] = useState("");
  const [counterPaymentMethod, setCounterPaymentMethod] = useState("pix");
  const [isConfirmingCounter, setIsConfirmingCounter] = useState(false);

  // Selected table & modals
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [openModalTable, setOpenModalTable] = useState(null);
  const [openCustomerName, setOpenCustomerName] = useState("");
  const [openCustomerPhone, setOpenCustomerPhone] = useState("");
  const [isOpeningTable, setIsOpeningTable] = useState(false);

  // Comanda & Transfer & Split & Cancel modals
  const [isAddComandaOpen, setIsAddComandaOpen] = useState(false);
  const [newComandaName, setNewComandaName] = useState("");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferMode, setTransferMode] = useState("move"); // "move" | "merge" | "comanda"
  const [transferTargetId, setTransferTargetId] = useState("");
  const [transferComandaName, setTransferComandaName] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [isPreBillOpen, setIsPreBillOpen] = useState(false);
  const [isCloseTableOpen, setIsCloseTableOpen] = useState(false);
  const [isManageTablesOpen, setIsManageTablesOpen] = useState(false);
  const [newTableNumber, setNewTableNumber] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState("4");
  const [isSavingTable, setIsSavingTable] = useState(false);
  const [deletingTableId, setDeletingTableId] = useState(null);
  const [closeMode, setCloseMode] = useState("comanda"); // "comanda" | "partial"
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [closePaymentMethod, setClosePaymentMethod] = useState("pix");
  const [closeDiscount, setCloseDiscount] = useState("");
  const [closeCashGiven, setCloseCashGiven] = useState("");
  const [partialAmountInput, setPartialAmountInput] = useState("");
  const [partialPayerName, setPartialPayerName] = useState("");
  const [lockedComandaName, setLockedComandaName] = useState(null);
  const [partialPayScope, setPartialPayScope] = useState("full_comanda"); // "full_comanda" | "custom"
  const [partialComandaSelections, setPartialComandaSelections] = useState({});
  const [isClosingTable, setIsClosingTable] = useState(false);
  const [closeCustomerPhone, setCloseCustomerPhone] = useState("");
  const [closeCustomerName, setCloseCustomerName] = useState("");
  const [closeCustomerData, setCloseCustomerData] = useState(null);
  const [useCashbackOnClose, setUseCashbackOnClose] = useState(false);
  const [splitPeople, setSplitPeople] = useState(1);

  // PIX dinâmico no fechamento
  const [waiterPixData, setWaiterPixData] = useState(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);

  // Cancelamento de pedido
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);

  // Modais de customização (Complementos / Pizza)
  const [selectedProductModal, setSelectedProductModal] = useState(null);
  const [selectedPizzaModal, setSelectedPizzaModal] = useState(null);

  // Catalog & cart state
  const [selectedComandaName, setSelectedComandaName] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("all");
  const [productSearch, setProductSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAllData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      const [tbls, sess, ords, cats, prods, groups, cItems, pcg, addits, sectors, sets, tenantCfgRes] = await Promise.all([
        RestaurantTable.list("table_number").catch(() => []),
        TableSession.list("-opened_at", 150).catch(() => []),
        Order.list("-created_date", 250).catch(() => []),
        Category.list("order_index").catch(() => []),
        Product.filter({ available: true }).catch(() => []),
        ComplementGroup.list("order_index").catch(() => []),
        ComplementItem.list("order_index").catch(() => []),
        ProductComplementGroup.list("-created_date").catch(() => []),
        ProductAdditional.list().catch(() => []),
        ProductionSector.list("order_index").catch(() => []),
        Settings.list().catch(() => []),
        isSupabaseConfigured() && supabase && activeTenantId
          ? Promise.resolve(
              supabase
                .from("tenants")
                .select("payment_methods, kds_show_dine_in, kds_show_pos")
                .eq("id", activeTenantId)
                .maybeSingle()
            ).catch(() => ({ data: null }))
          : Promise.resolve({ data: null }),
      ]);

      const safeOrders = Array.isArray(ords) ? ords : [];
      const safeSessions = Array.isArray(sess)
        ? sess.filter((s) => s.status === "open" || s.status === "bill_requested")
        : [];

      // Alerta sonoro/vibração quando pedido fica Pronto no KDS
      const currentReadyIds = new Set(
        safeOrders.filter((o) => o.status === "pronto").map((o) => o.id)
      );
      if (knownReadyIdsRef.current !== null) {
        const newlyReady = safeOrders.filter(
          (o) => o.status === "pronto" && !knownReadyIdsRef.current.has(o.id)
        );
        if (newlyReady.length > 0) {
          playWaiterAlertTone();
          const first = newlyReady[0];
          toast.success(
            `Pedido pronto na cozinha${first.table_number ? ` — Mesa ${first.table_number}` : ""}!`
          );
        }
      }
      knownReadyIdsRef.current = currentReadyIds;

      // Alerta quando cliente aperta "Chamar Garçom" no QR Code
      const currentCalls = new Map();
      safeSessions.forEach((s) => {
        if (s.payment_details?.waiter_called_at) {
          currentCalls.set(s.id, s.payment_details.waiter_called_at);
        }
      });
      if (knownCallsRef.current !== null) {
        for (const [sid, ts] of currentCalls.entries()) {
          if (knownCallsRef.current.get(sid) !== ts) {
            const sessObj = safeSessions.find((s) => s.id === sid);
            playWaiterAlertTone();
            toast.warning(`Mesa ${sessObj?.table_number || ""} chamando garçom!`);
            break;
          }
        }
      }
      knownCallsRef.current = currentCalls;

      setTables(Array.isArray(tbls) ? tbls : []);
      setSessions(safeSessions);
      setOrders(safeOrders);
      setCategories(Array.isArray(cats) ? cats : []);
      setProducts(Array.isArray(prods) ? prods.filter((p) => !p.is_ingredient) : []);
      setComplementGroups(Array.isArray(groups) ? groups : []);
      setComplementItems(Array.isArray(cItems) ? cItems : []);
      setProductComplementGroups(Array.isArray(pcg) ? pcg : []);
      setAdditionals(Array.isArray(addits) ? addits : []);
      setProductionSectors(Array.isArray(sectors) ? sectors : []);
      if (Array.isArray(sets) && sets.length > 0) setSettings(sets[0]);
      if (tenantCfgRes?.data) setTenantRuntimeConfig(tenantCfgRes.data);
    } catch (err) {
      console.error("[WaiterPage] Erro ao carregar dados:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTenantId]);

  const loadLiveTablesAndOrders = useCallback(async () => {
    try {
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      const [tbls, sess, ords] = await Promise.all([
        RestaurantTable.list("table_number").catch(() => []),
        TableSession.list("-opened_at", 150).catch(() => []),
        Order.list("-created_date", 250).catch(() => []),
      ]);
      const safeOrders = Array.isArray(ords) ? ords : [];
      const safeSessions = Array.isArray(sess)
        ? sess.filter((s) => s.status === "open" || s.status === "bill_requested")
        : [];
      setTables(Array.isArray(tbls) ? tbls : []);
      setSessions(safeSessions);
      setOrders(safeOrders);
    } catch (err) {
      console.error("[WaiterPage] Erro no sync ao vivo:", err);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const tickTimer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(tickTimer);
  }, []);

  // Realtime sync instantâneo com Salão & Mesas / KDS / Caixa / outros garçons
  useEffect(() => {
    const handleLocalDbEvent = () => loadLiveTablesAndOrders();
    window.addEventListener("db_event_restaurant_tables", handleLocalDbEvent);
    window.addEventListener("db_event_table_sessions", handleLocalDbEvent);
    window.addEventListener("db_event_orders", handleLocalDbEvent);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadLiveTablesAndOrders();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    // Fallback leve caso WebSocket oscile no 4G/Wi-Fi do garçom
    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadLiveTablesAndOrders();
      }
    }, 8000);

    let channel = null;
    if (isSupabaseConfigured() && supabase && activeTenantId) {
      channel = supabase
        .channel(`waiter-sync-${activeTenantId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "restaurant_tables", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadLiveTablesAndOrders()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "table_sessions", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadLiveTablesAndOrders()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders", filter: `tenant_id=eq.${activeTenantId}` },
          (payload) => {
            if (payload.eventType === "DELETE" && payload.old?.id) {
              setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
              return;
            }
            const nextOrd = payload.new;
            if (nextOrd?.id) {
              if (
                nextOrd.status === "pronto" &&
                knownReadyIdsRef.current !== null &&
                !knownReadyIdsRef.current.has(nextOrd.id)
              ) {
                knownReadyIdsRef.current.add(nextOrd.id);
                playWaiterAlertTone();
                toast.success(
                  `Pedido pronto no KDS${nextOrd.table_number ? ` — Mesa ${nextOrd.table_number}` : ""}!`
                );
              }
              setOrders((prev) => {
                const exists = prev.some((o) => o.id === nextOrd.id);
                if (!exists) return [nextOrd, ...prev];
                return prev.map((o) => (o.id === nextOrd.id ? { ...o, ...nextOrd } : o));
              });
            }
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "table_comandas", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadLiveTablesAndOrders()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "production_sectors", filter: `tenant_id=eq.${activeTenantId}` },
          () => {
            invalidateCache("production_sectors");
            loadAllData(true);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "categories", filter: `tenant_id=eq.${activeTenantId}` },
          () => {
            invalidateCache("categories");
            loadAllData(true);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "products", filter: `tenant_id=eq.${activeTenantId}` },
          () => {
            invalidateCache("products");
            loadAllData(true);
          }
        )
        .subscribe((status) => {
          setRealtimeConnected(status === "SUBSCRIBED");
        });
    }

    return () => {
      clearInterval(fallbackTimer);
      window.removeEventListener("db_event_restaurant_tables", handleLocalDbEvent);
      window.removeEventListener("db_event_table_sessions", handleLocalDbEvent);
      window.removeEventListener("db_event_orders", handleLocalDbEvent);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [activeTenantId, loadLiveTablesAndOrders, loadAllData]);

  const isServiceFeeEnabled = settings?.table_service_fee_enabled === true;
  const serviceFeeRate = Number(settings?.table_service_fee_rate ?? 10);
  const defaultFeeIncluded = isServiceFeeEnabled;

  const hasMercadoPago = useMemo(() => {
    const pm =
      tenantRuntimeConfig?.payment_methods ||
      tenant?.payment_methods ||
      settings?.payment_methods ||
      {};
    return Boolean(pm.mp_access_token || pm.mp_enabled);
  }, [tenantRuntimeConfig, tenant, settings]);

  const kdsSectors = useMemo(
    () =>
      (Array.isArray(productionSectors) ? productionSectors : [])
        .filter((s) => s.is_active !== false && s.operation_mode !== "print_only")
        .sort((a, b) => (Number(a.order_index) || 0) - (Number(b.order_index) || 0)),
    [productionSectors]
  );

  const sectorLookup = useMemo(() => {
    const fallback = getDefaultKdsFallbackSector(productionSectors);
    return {
      sectors: productionSectors,
      products,
      categories,
      fallbackSectorId: fallback?.id || null,
    };
  }, [productionSectors, products, categories]);

  const isKdsEnabled = useMemo(() => {
    const dineInOn =
      tenantRuntimeConfig?.kds_show_dine_in !== undefined &&
      tenantRuntimeConfig?.kds_show_dine_in !== null
        ? tenantRuntimeConfig.kds_show_dine_in !== false
        : settings?.kds_show_dine_in !== undefined && settings?.kds_show_dine_in !== null
        ? settings.kds_show_dine_in !== false
        : true;
    const posOn =
      tenantRuntimeConfig?.kds_show_pos !== undefined &&
      tenantRuntimeConfig?.kds_show_pos !== null
        ? tenantRuntimeConfig.kds_show_pos !== false
        : settings?.kds_show_pos !== undefined && settings?.kds_show_pos !== null
        ? settings.kds_show_pos !== false
        : true;
    const hasActiveSectorKds = productionSectors.length === 0 || kdsSectors.length > 0;
    return (dineInOn || posOn) && hasActiveSectorKds;
  }, [tenantRuntimeConfig, settings, productionSectors.length, kdsSectors.length]);

  const readyOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === "pronto")
        .sort(
          (a, b) =>
            new Date(a.updated_date || a.created_date || 0).getTime() -
            new Date(b.updated_date || b.created_date || 0).getTime()
        ),
    [orders]
  );

  const showReadyTab = isKdsEnabled || readyOrders.length > 0;

  const myShiftStats = useMemo(() => {
    const shiftStartMs = getCommercialDayStartMs(4);
    const normWaiter = normalizeCompareStr(waiterName);
    const isAdminViewer = authUser?.role === "admin" || authUser?.role === "super_admin";

    const todayValidOrders = orders.filter((o) => {
      if (o.status === "cancelado") return false;
      const dt = o.created_date || o.created_at;
      if (!dt) return false;
      return new Date(dt).getTime() >= shiftStartMs;
    });

    let myOrdersToday = todayValidOrders.filter((o) => {
      const ordWaiter = normalizeCompareStr(o.waiter_name);
      return Boolean(ordWaiter) && ordWaiter === normWaiter;
    });

    // Se um admin/gerente abrir o App do Garçom sem ter pedidos no próprio nome, mostra o resumo do turno dos garçons
    const showingAllWaiters = isAdminViewer && myOrdersToday.length === 0;
    if (showingAllWaiters) {
      myOrdersToday = todayValidOrders.filter((o) => Boolean(String(o.waiter_name || "").trim()));
    }

    const totalSold = myOrdersToday.reduce(
      (sum, o) => sum + (Number(o.total_amount ?? o.total ?? 0) || 0),
      0
    );
    const uniqueTables = new Set(
      myOrdersToday
        .map((o) => {
          const tblNum = String(o.table_number || "").trim();
          if (!tblNum || tblNum.toLowerCase() === "balcão" || o.order_type === "pickup") {
            return null;
          }
          return o.table_session_id ? `session:${o.table_session_id}` : `table:${tblNum}`;
        })
        .filter(Boolean)
    );
    const sorted = [...myOrdersToday].sort(
      (a, b) =>
        new Date(b.created_date || b.created_at || 0).getTime() -
        new Date(a.created_date || a.created_at || 0).getTime()
    );
    return {
      totalSold,
      orderCount: myOrdersToday.length,
      tablesServed: uniqueTables.size,
      estimatedCommission: isServiceFeeEnabled ? totalSold * (serviceFeeRate / 100) : 0,
      recentOrders: sorted.slice(0, 20),
      showingAllWaiters,
    };
  }, [orders, waiterName, authUser?.role, isServiceFeeEnabled, serviceFeeRate]);

  const teamShiftStats = useMemo(() => {
    if (!canViewTeamReports) return null;
    const shiftStartMs = getCommercialDayStartMs(4);
    const validOrders = orders.filter((o) => {
      if (o.status === "cancelado") return false;
      const dt = o.created_date || o.created_at;
      if (!dt) return false;
      return new Date(dt).getTime() >= shiftStartMs && Boolean(String(o.waiter_name || "").trim());
    });

    const byWaiter = new Map();
    for (const o of validOrders) {
      const rawName = String(o.waiter_name || "").trim();
      const key = normalizeCompareStr(rawName) || rawName.toLowerCase();
      if (!byWaiter.has(key)) {
        byWaiter.set(key, {
          name: rawName,
          totalSold: 0,
          orderCount: 0,
          tables: new Set(),
        });
      }
      const entry = byWaiter.get(key);
      entry.totalSold += Number(o.total_amount ?? o.total ?? 0) || 0;
      entry.orderCount += 1;
      const tblNum = String(o.table_number || "").trim();
      if (tblNum && tblNum.toLowerCase() !== "balcão" && o.order_type !== "pickup") {
        entry.tables.add(o.table_session_id ? `session:${o.table_session_id}` : `table:${tblNum}`);
      }
    }

    const waitersList = Array.from(byWaiter.values())
      .map((w) => ({
        name: w.name,
        totalSold: w.totalSold,
        orderCount: w.orderCount,
        tablesServed: w.tables.size,
        ticketAvg: w.orderCount > 0 ? w.totalSold / w.orderCount : 0,
        estimatedCommission: isServiceFeeEnabled ? w.totalSold * (serviceFeeRate / 100) : 0,
      }))
      .sort((a, b) => b.totalSold - a.totalSold);

    const teamTotalSold = waitersList.reduce((sum, w) => sum + w.totalSold, 0);
    const teamOrderCount = waitersList.reduce((sum, w) => sum + w.orderCount, 0);
    const teamCommission = isServiceFeeEnabled ? teamTotalSold * (serviceFeeRate / 100) : 0;

    return {
      waitersList,
      teamTotalSold,
      teamOrderCount,
      teamCommission,
    };
  }, [canViewTeamReports, orders, isServiceFeeEnabled, serviceFeeRate]);

  const handleOpenManageTables = () => {
    const maxNum = tables.reduce((max, t) => {
      const n = parseInt(t.table_number, 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    setNewTableNumber(String(maxNum + 1));
    setNewTableCapacity("4");
    setIsManageTablesOpen(true);
  };

  const handleCreateTable = async (e) => {
    e.preventDefault();
    const cleanNum = String(newTableNumber || "").trim();
    if (!cleanNum) {
      toast.error("Informe o número ou identificação da mesa.");
      return;
    }
    const alreadyExists = tables.some(
      (t) => String(t.table_number).trim().toLowerCase() === cleanNum.toLowerCase()
    );
    if (alreadyExists) {
      toast.error(`A Mesa ${cleanNum} já existe.`);
      return;
    }
    setIsSavingTable(true);
    try {
      await RestaurantTable.create({
        tenant_id: activeTenantId,
        table_number: cleanNum,
        label: `Mesa ${cleanNum}`,
        capacity: parseInt(newTableCapacity, 10) || 4,
        status: "available",
      });
      invalidateCache("restaurant_tables");
      window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
      await loadAllData(true);
      toast.success(`Mesa ${cleanNum} criada com sucesso!`);
      const nextNum = (parseInt(cleanNum, 10) || tables.length) + 1;
      setNewTableNumber(String(nextNum));
    } catch (err) {
      toast.error(err?.message || "Não foi possível criar a mesa.");
    } finally {
      setIsSavingTable(false);
    }
  };

  const handleDeleteFreeTable = async (tbl) => {
    if (!tbl || tbl.isOccupied) {
      toast.error("Não é possível excluir uma mesa ocupada.");
      return;
    }
    setDeletingTableId(tbl.id);
    try {
      await RestaurantTable.delete(tbl.id);
      invalidateCache("restaurant_tables");
      window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
      await loadAllData(true);
      toast.success(`Mesa ${tbl.table_number} removida.`);
    } catch (err) {
      toast.error(err?.message || "Erro ao remover mesa.");
    } finally {
      setDeletingTableId(null);
    }
  };

  const enrichedTables = useMemo(() => {
    return [...tables]
      .sort((a, b) => (parseInt(a.table_number, 10) || 0) - (parseInt(b.table_number, 10) || 0))
      .map((tbl) => {
        const activeSession = sessions.find(
          (s) =>
            (s.status === "open" || s.status === "bill_requested") &&
            (s.table_id === tbl.id || String(s.table_number) === String(tbl.table_number))
        );
        const tableOrders = orders.filter((o) => {
          if (o.status === "cancelado") return false;
          if (activeSession && o.table_session_id === activeSession.id) return true;
          if (
            !activeSession &&
            (tbl.status === "occupied" || tbl.status === "bill_requested") &&
            String(o.table_number) === String(tbl.table_number) &&
            o.order_type === "dine_in"
          ) {
            return true;
          }
          return false;
        });

        const subtotal = tableOrders.reduce(
          (acc, o) => acc + (Number(o.total_amount ?? o.total ?? 0) || 0),
          0
        );

        const sessionFeePref = activeSession?.payment_details?.service_fee_included;
        const includeServiceFee =
          isServiceFeeEnabled &&
          (sessionFeePref !== undefined ? Boolean(sessionFeePref) : defaultFeeIncluded);
        const serviceFeeAmount = includeServiceFee ? subtotal * (serviceFeeRate / 100) : 0;
        const totalWithFee = subtotal + serviceFeeAmount;

        // Agrupa consumo por comanda/pessoa
        const comandasSet = new Set();
        const savedComandas = activeSession?.payment_details?.comandas;
        if (Array.isArray(savedComandas)) {
          savedComandas.forEach((c) => {
            if (c) comandasSet.add(String(c));
          });
        }
        if (activeSession?.customer_name) comandasSet.add(activeSession.customer_name);

        const byPersonMap = {};
        tableOrders.forEach((o) => {
          const pName = (o.customer_name || activeSession?.customer_name || "Comanda 01").trim();
          comandasSet.add(pName);
          if (!byPersonMap[pName]) byPersonMap[pName] = { name: pName, total: 0, count: 0 };
          byPersonMap[pName].total += Number(o.total_amount ?? o.total ?? 0) || 0;
          byPersonMap[pName].count += 1;
        });

        const comandasList = Array.from(comandasSet);
        if (comandasList.length === 0 && activeSession) comandasList.push("Comanda 01");

        const isBillRequested =
          tbl.status === "bill_requested" || activeSession?.status === "bill_requested";
        const isOccupied =
          isBillRequested || tbl.status === "occupied" || Boolean(activeSession);

        const lastOrderTs = tableOrders.reduce((maxTs, o) => {
          const ts = o.created_date ? new Date(o.created_date).getTime() : 0;
          return ts > maxTs ? ts : maxTs;
        }, 0);
        const openedTs = activeSession?.opened_at ? new Date(activeSession.opened_at).getTime() : 0;
        const lastActivityTs = lastOrderTs || openedTs;
        const idleMinutes =
          isOccupied && lastActivityTs > 0
            ? Math.max(0, Math.floor((nowTick - lastActivityTs) / 60000))
            : 0;
        const hasReadyOrder = tableOrders.some((o) => o.status === "pronto");
        const waiterCalledAt = activeSession?.payment_details?.waiter_called_at || null;
        const hasWaiterCall = Boolean(waiterCalledAt);

        const priorPayments = getSessionPaymentsList(activeSession);
        const priorPaidTotal = priorPayments.reduce(
          (s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0),
          0
        );
        const remainingBalance = Math.max(0, totalWithFee - priorPaidTotal);

        const chronologicalOrders = [...tableOrders].sort(
          (a, b) => new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime()
        );

        const aggregatedMap = {};
        let totalItemsCount = 0;
        chronologicalOrders.forEach((ord) => {
          const items = Array.isArray(ord.items) ? ord.items : [];
          items.forEach((it) => {
            const qty = Number(it.quantity || it.qty || 1) || 1;
            const unitPrice = Number(it.product_price ?? it.price ?? 0) || 0;
            const name = it.product_name || it.name || "Item";
            const notes = it.notes || "";
            const totalPrice = Number(it.subtotal ?? unitPrice * qty) || unitPrice * qty;
            totalItemsCount += qty;
            const key = `${name}__${unitPrice}__${notes}`;
            if (!aggregatedMap[key]) {
              aggregatedMap[key] = { name, unitPrice, notes, quantity: 0, totalPrice: 0 };
            }
            aggregatedMap[key].quantity += qty;
            aggregatedMap[key].totalPrice += totalPrice;
          });
        });
        const aggregatedItems = Object.values(aggregatedMap);

        const ordersByCustomerMap = {};
        comandasList.forEach((cName) => {
          const key = cName.trim().toLowerCase();
          if (!ordersByCustomerMap[key]) {
            ordersByCustomerMap[key] = {
              name: cName.trim(),
              items: [],
              itemsCount: 0,
              totalAmount: 0,
              paidAmount: 0,
              lastPaymentMethod: "",
            };
          }
        });
        chronologicalOrders.forEach((ord) => {
          const pName = (ord.customer_name || activeSession?.customer_name || "Comanda 01").trim();
          const key = pName.toLowerCase();
          if (!ordersByCustomerMap[key]) {
            ordersByCustomerMap[key] = {
              name: pName,
              items: [],
              itemsCount: 0,
              totalAmount: 0,
              paidAmount: 0,
              lastPaymentMethod: "",
            };
          }
          const ordItems = Array.isArray(ord.items) ? ord.items : [];
          ordItems.forEach((it) => {
            const qty = Number(it.quantity || it.qty || 1) || 1;
            const unitPrice = Number(it.product_price ?? it.price ?? 0) || 0;
            const sub = Number(it.subtotal ?? unitPrice * qty) || unitPrice * qty;
            ordersByCustomerMap[key].itemsCount += qty;
            ordersByCustomerMap[key].items.push({
              name: it.product_name || it.name || "Item",
              quantity: qty,
              notes: it.notes || "",
              totalPrice: sub,
            });
          });
          ordersByCustomerMap[key].totalAmount += Number(ord.total_amount ?? ord.total ?? 0) || 0;
        });
        priorPayments.forEach((p) => {
          const pName = (p.customer_name || "").trim().toLowerCase();
          if (pName && ordersByCustomerMap[pName]) {
            ordersByCustomerMap[pName].paidAmount += (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0);
            ordersByCustomerMap[pName].lastPaymentMethod =
              p.method_label || getWaiterPaymentLabel(p.method);
          }
        });
        const ordersByCustomer = Object.values(ordersByCustomerMap).map((person) => {
          const pFee = includeServiceFee ? person.totalAmount * (serviceFeeRate / 100) : 0;
          const pTotalWithFee = person.totalAmount + pFee;
          const remainingAmount = Math.max(0, pTotalWithFee - person.paidAmount);
          const isPaid = pTotalWithFee > 0 && remainingAmount <= 0.01;
          return { ...person, serviceFee: pFee, totalWithFee: pTotalWithFee, remainingAmount, isPaid };
        });

        return {
          ...tbl,
          isOccupied,
          isBillRequested,
          activeSession: activeSession || null,
          tableOrders,
          chronologicalOrders,
          aggregatedItems,
          totalItemsCount,
          ordersByCustomer,
          subtotal,
          includeServiceFee,
          serviceFeeAmount,
          totalWithFee,
          priorPayments,
          priorPaidTotal,
          remainingBalance,
          comandasList,
          byPerson: Object.values(byPersonMap),
          idleMinutes,
          hasReadyOrder,
          hasWaiterCall,
          waiterCalledAt,
        };
      });
  }, [tables, sessions, orders, nowTick, isServiceFeeEnabled, defaultFeeIncluded, serviceFeeRate]);

  const selectedTable = useMemo(
    () => enrichedTables.find((t) => t.id === selectedTableId) || null,
    [enrichedTables, selectedTableId]
  );

  useEffect(() => {
    if (isCloseTableOpen && selectedTable) {
      setCloseCustomerPhone(selectedTable.activeSession?.customer_phone || "");
      setCloseCustomerName(selectedTable.activeSession?.customer_name || "");
      setCloseCustomerData(null);
      setUseCashbackOnClose(false);
      const feeMult = selectedTable.includeServiceFee ? serviceFeeRate / 100 : 0;
      const openComandas = (selectedTable.ordersByCustomer || [])
        .map((p) => ({
          ...p,
          rem: Math.min(
            selectedTable.remainingBalance,
            Math.max(0, p.totalAmount * (1 + feeMult) - (p.paidAmount || 0))
          ),
        }))
        .filter((p) => p.rem > 0.01);
      if (openComandas.length > 0) {
        const targetComanda =
          openComandas.find((c) => c.name.toLowerCase() === (partialPayerName || "").toLowerCase()) ||
          openComandas[0];
        setPartialPayerName(targetComanda.name);
        setPartialComandaSelections((prev) => {
          const hasSel = openComandas.some((c) => prev?.[c.name]?.selected);
          return hasSel
            ? prev
            : { [targetComanda.name]: { selected: true, mode: "full", amount: targetComanda.rem } };
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloseTableOpen, selectedTable?.id]);

  const filteredTables = useMemo(() => {
    return enrichedTables.filter((t) => {
      if (filterStatus === "available" && t.isOccupied) return false;
      if (filterStatus === "occupied" && !t.isOccupied) return false;
      if (filterStatus === "bill_requested" && !t.isBillRequested) return false;
      if (tableSearch.trim()) {
        const q = tableSearch.trim().toLowerCase();
        const numMatch = String(t.table_number || "").toLowerCase().includes(q);
        const labelMatch = String(t.label || "").toLowerCase().includes(q);
        const custMatch = String(t.activeSession?.customer_name || "").toLowerCase().includes(q);
        return numMatch || labelMatch || custMatch;
      }
      return true;
    });
  }, [enrichedTables, filterStatus, tableSearch]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.available === false) return false;
      if (selectedCatId !== "all" && p.category_id !== selectedCatId && p.category !== selectedCatId) {
        return false;
      }
      if (productSearch.trim()) {
        const q = productSearch.trim().toLowerCase();
        return (
          String(p.name || "").toLowerCase().includes(q) ||
          String(p.description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedCatId, productSearch]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + (Number(item.price) || 0) * item.qty, 0),
    [cart]
  );
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const handleLogout = async () => {
    try {
      await logout?.();
    } catch {}
    localStorage.removeItem("admin_auth");
    localStorage.removeItem("admin_user");
    navigate("/login", { replace: true });
  };

  const handleTableClick = (tbl) => {
    if (!tbl.isOccupied) {
      setOpenModalTable(tbl);
      setOpenCustomerName("");
      return;
    }
    setSelectedTableId(tbl.id);
    setSelectedComandaName(tbl.comandasList[0] || tbl.activeSession?.customer_name || "Comanda 01");
    setSplitPeople(1);
    setViewMode("table_detail");
  };

  const handleOpenTable = async (e, goToCatalog = true) => {
    e?.preventDefault();
    if (!openModalTable) return;
    setIsOpeningTable(true);
    try {
      const initialComanda = openCustomerName.trim() || "Comanda 01";
      const cleanCustomerPhone = String(openCustomerPhone || "").replace(/\D/g, "");
      let newSession = null;

      if (isSupabaseConfigured() && supabase) {
        const { data, error, offlineQueued } = await runRpcWithOfflineQueue("open_table_session", {
          p_tenant_id: activeTenantId,
          p_table_id: openModalTable.id,
          p_customer_name: initialComanda,
          p_customer_phone: cleanCustomerPhone.length >= 8 ? cleanCustomerPhone : null,
          p_people_count: 1,
        });
        if (error) {
          newSession = await TableSession.create({
            tenant_id: activeTenantId,
            table_id: openModalTable.id,
            table_number: openModalTable.table_number,
            customer_name: initialComanda,
            customer_phone: cleanCustomerPhone,
            people_count: 1,
            opened_at: new Date().toISOString(),
            status: "open",
            payment_details: { comandas: [initialComanda], payments: [] },
          });
          await RestaurantTable.update(openModalTable.id, { status: "occupied" });
        } else {
          newSession = data;
        }

        if (newSession?.id && !offlineQueued) {
          await runRpcWithOfflineQueue("create_table_comanda", {
            p_tenant_id: activeTenantId,
            p_session_id: newSession.id,
            p_name: initialComanda,
            p_tenant_id_opt: undefined,
          }).catch(() => {});
        }
      } else {
        newSession = await TableSession.create({
          tenant_id: activeTenantId,
          table_id: openModalTable.id,
          table_number: openModalTable.table_number,
          customer_name: initialComanda,
          customer_phone: cleanCustomerPhone,
          people_count: 1,
          opened_at: new Date().toISOString(),
          status: "open",
          payment_details: { comandas: [initialComanda], payments: [] },
        });
        await RestaurantTable.update(openModalTable.id, { status: "occupied" });
      }

      toast.success(`Mesa ${openModalTable.table_number} aberta!`);
      setSelectedTableId(openModalTable.id);
      setSelectedComandaName(initialComanda);
      setOpenModalTable(null);
      setOpenCustomerName("");
      setOpenCustomerPhone("");
      setCart([]);
      await loadAllData(true);
      setViewMode(goToCatalog ? "catalog" : "table_detail");
    } catch (err) {
      console.error("[WaiterPage] Erro ao abrir mesa:", err);
      toast.error("Não foi possível abrir a mesa.");
    } finally {
      setIsOpeningTable(false);
    }
  };

  const handleAddComanda = async (e) => {
    e?.preventDefault();
    if (!selectedTable) return;
    const existingNames = [
      ...(selectedTable.comandasList || []),
      ...(selectedTable.ordersByCustomer || []).map((p) => p.name),
    ];
    const nextIdx = (selectedTable.comandasList?.length || 0) + 1;
    const rawName = newComandaName.trim() || `Comanda ${String(nextIdx).padStart(2, "0")}`;
    const finalName = resolveUniqueComandaName(rawName, existingNames);
    try {
      const sess = selectedTable.activeSession;
      if (sess?.id && !String(sess.id).startsWith("virtual_")) {
        if (isSupabaseConfigured() && supabase) {
          await runRpcWithOfflineQueue(
            "create_table_comanda",
            {
              p_session_id: sess.id,
              p_name: finalName,
              p_tenant_id: activeTenantId,
            },
            { tenant_id: activeTenantId }
          ).catch(() => {});
        }
        const currentComandas = Array.isArray(sess.payment_details?.comandas)
          ? sess.payment_details.comandas
          : [];
        if (!currentComandas.some((c) => c.toLowerCase() === finalName.toLowerCase())) {
          const updatedDetails = {
            ...(typeof sess.payment_details === "object" && !Array.isArray(sess.payment_details)
              ? sess.payment_details
              : {}),
            comandas: [...currentComandas, finalName],
          };
          await TableSession.update(sess.id, { payment_details: updatedDetails }).catch(() => {});
        }
      }
      setSelectedComandaName(finalName);
      setNewComandaName("");
      setIsAddComandaOpen(false);
      toast.success(`Comanda "${finalName}" adicionada!`);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao criar comanda:", err);
      toast.error("Erro ao adicionar comanda.");
    }
  };

  const handleToggleServiceFee = async () => {
    if (!selectedTable?.activeSession?.id) return;
    const sess = selectedTable.activeSession;
    const nextVal = !selectedTable.includeServiceFee;
    try {
      const updatedDetails = {
        ...(typeof sess.payment_details === "object" && !Array.isArray(sess.payment_details)
          ? sess.payment_details
          : {}),
        service_fee_included: nextVal,
      };
      setSessions((prev) =>
        prev.map((s) => (s.id === sess.id ? { ...s, payment_details: updatedDetails } : s))
      );
      await TableSession.update(sess.id, { payment_details: updatedDetails });
      invalidateCache("table_sessions");
      window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
      toast.success(
        nextVal ? `Taxa de serviço (${serviceFeeRate}%) incluída.` : "Taxa de serviço dispensada."
      );
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao atualizar taxa:", err);
      toast.error("Erro ao atualizar taxa de serviço.");
    }
  };

  const handleRequestPreBill = async () => {
    if (!selectedTable) return;
    try {
      if (selectedTable.activeSession?.id) {
        await TableSession.update(selectedTable.activeSession.id, { status: "bill_requested" });
      }
      await RestaurantTable.update(selectedTable.id, { status: "bill_requested" });
      toast.success(`Mesa ${selectedTable.table_number}: Conta solicitada ao caixa!`);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao solicitar pré-conta:", err);
      toast.error("Erro ao solicitar pré-conta.");
    }
  };

  const getPartialComandaBreakdown = (tableObj, discountVal, selections) => {
    if (!tableObj) return { openComandas: [], allocations: [], totalGross: 0 };
    const feeMult = tableObj.includeServiceFee ? serviceFeeRate / 100 : 0;
    const maxRem = Math.max(0, (tableObj.totalWithFee || 0) - discountVal - (tableObj.priorPaidTotal || 0));
    const openComandas = (tableObj.ordersByCustomer || [])
      .map((p) => ({
        ...p,
        rem: Math.min(maxRem, Math.max(0, p.totalAmount * (1 + feeMult) - (p.paidAmount || 0))),
      }))
      .filter((p) => p.rem > 0.01);

    const { allocations, totalGross } = computePartialComandaBreakdown(openComandas, selections);
    return { openComandas, allocations, totalGross };
  };

  const handleRegisterPartialPayment = async () => {
    if (!selectedTable?.activeSession?.id) return;
    const discountNum = Math.max(0, Number(String(closeDiscount || "0").replace(",", ".")) || 0);
    const { openComandas, allocations, totalGross } = getPartialComandaBreakdown(
      selectedTable,
      discountNum,
      partialComandaSelections
    );
    const isComandaMode = closeMode === "comanda";
    const isPartialMode = closeMode === "partial";
    let validAllocs = [];
    let amt = 0;

    if (isComandaMode && openComandas.length > 0) {
      const targetComanda =
        openComandas.find((c) => c.name.toLowerCase() === (partialPayerName || "").toLowerCase()) ||
        openComandas[0];
      if (targetComanda && targetComanda.rem > 0.009) {
        validAllocs = [{ id: null, name: targetComanda.name, rem: targetComanda.rem, payAmt: targetComanda.rem, mode: "full" }];
        amt = targetComanda.rem;
      }
    } else if (isPartialMode && openComandas.length > 0) {
      validAllocs = allocations.filter((a) => a.payAmt > 0.009);
      amt = totalGross;
    } else {
      amt = Number(String(partialAmountInput || "").replace(",", "."));
    }

    if (!Number.isFinite(amt) || amt <= 0 || ((isComandaMode || isPartialMode) && openComandas.length > 0 && validAllocs.length === 0)) {
      toast.error("Selecione ao menos uma comanda e informe um valor válido.");
      return;
    }
    const maxPayable = Math.max(
      0,
      selectedTable.remainingBalance - discountNum
    );
    if (amt > maxPayable + 0.01) {
      toast.warning(`Valor excede o saldo restante (R$ ${formatMoney(maxPayable)}).`);
      return;
    }

    // Se este pagamento quita 100% do saldo restante da mesa, já fecha e libera a mesa atomicamente
    if (amt >= maxPayable - 0.01) {
      await handleCloseAndReleaseTable();
      return;
    }

    setIsClosingTable(true);
    try {
      const targetSession = selectedTable.activeSession;
      const paymentId = `pay_${Date.now()}_waiter`;
      const cleanPartialPhone = String(closeCustomerPhone || "").replace(/\D/g, "");
      const payerNameResolved =
        (validAllocs.length === 1 ? validAllocs[0].name : validAllocs.map((a) => a.name).join(" + ")) ||
        partialPayerName ||
        selectedComandaName ||
        closeCustomerName.trim() ||
        targetSession.customer_name ||
        "Cliente Mesa";

      const cbEnabled = Boolean(tenant?.cashback_enabled);
      const cbMaxPctRaw = Number(tenant?.cashback_max_discount_percentage ?? 50);
      const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
      const availCb = Number(closeCustomerData?.cashback_balance || 0);
      const maxPartialCb = cbEnabled && availCb > 0 && amt > 0
        ? Math.min(availCb, Math.round(amt * (effectiveCbMaxPct / 100) * 100) / 100)
        : 0;
      const requestedPartialCb = useCashbackOnClose ? maxPartialCb : 0;

      let appliedPartialCb = 0;
      let earnedPartialCb = 0;
      let netPartialPaid = amt;

      if (cbEnabled && cleanPartialPhone.length >= 10 && isSupabaseConfigured() && supabase) {
        const { data: cbRes, error: cbErr } = await supabase.rpc("process_table_partial_cashback", {
          p_tenant_id: activeTenantId,
          p_session_id: targetSession.id,
          p_table_number: String(selectedTable.table_number || ""),
          p_payment_id: paymentId,
          p_customer_phone: cleanPartialPhone,
          p_customer_name: payerNameResolved,
          p_gross_amount: amt,
          p_use_cashback: Boolean(useCashbackOnClose && requestedPartialCb > 0),
          p_cashback_amount: requestedPartialCb,
        });
        if (!cbErr && cbRes?.success) {
          appliedPartialCb = Number(cbRes.cashback_discount || 0);
          earnedPartialCb = Number(cbRes.cashback_earned || 0);
          netPartialPaid = Number(cbRes.net_paid ?? Math.max(0, amt - appliedPartialCb));
        }
      }

      const cashGivenNum = closePaymentMethod === "dinheiro" && closeCashGiven
        ? Number(String(closeCashGiven).replace(",", "."))
        : null;
      const changeVal = cashGivenNum && cashGivenNum > netPartialPaid ? cashGivenNum - netPartialPaid : 0;

      const newRecords = [];
      if (validAllocs.length > 0) {
        let remCbDiscount = appliedPartialCb;
        let remCbEarned = earnedPartialCb;
        let remNet = netPartialPaid;
        validAllocs.forEach((alloc, idx) => {
          const isLast = idx === validAllocs.length - 1;
          const ratio = amt > 0 ? alloc.payAmt / amt : 0;
          const allocCbDiscount = isLast
            ? Math.round(remCbDiscount * 100) / 100
            : Math.round(appliedPartialCb * ratio * 100) / 100;
          const allocCbEarned = isLast
            ? Math.round(remCbEarned * 100) / 100
            : Math.round(earnedPartialCb * ratio * 100) / 100;
          const allocNet = isLast
            ? Math.max(0, Math.round(remNet * 100) / 100)
            : Math.max(0, Math.round((alloc.payAmt - allocCbDiscount) * 100) / 100);
          remCbDiscount -= allocCbDiscount;
          remCbEarned -= allocCbEarned;
          remNet -= allocNet;

          newRecords.push({
            id: validAllocs.length === 1 ? paymentId : `${paymentId}_${idx + 1}`,
            amount: allocNet,
            cashback_discount: allocCbDiscount,
            cashback_earned: allocCbEarned,
            customer_phone: cleanPartialPhone.length >= 10 ? cleanPartialPhone : null,
            method: closePaymentMethod,
            method_label: getWaiterPaymentLabel(closePaymentMethod),
            customer_name: alloc.name,
            notes: `Lançado por Garçom: ${waiterName}`,
            cash_given: isLast ? cashGivenNum : null,
            change_amount: isLast ? changeVal : 0,
            created_at: new Date().toISOString(),
          });
        });
      } else {
        newRecords.push({
          id: paymentId,
          amount: netPartialPaid,
          cashback_discount: appliedPartialCb,
          cashback_earned: earnedPartialCb,
          customer_phone: cleanPartialPhone.length >= 10 ? cleanPartialPhone : null,
          method: closePaymentMethod,
          method_label: getWaiterPaymentLabel(closePaymentMethod),
          customer_name: partialPayerName || selectedComandaName || closeCustomerName.trim() || targetSession.customer_name || null,
          notes: `Lançado por Garçom: ${waiterName}`,
          cash_given: cashGivenNum,
          change_amount: changeVal,
          created_at: new Date().toISOString(),
        });
      }

      const updatedPayments = [...(selectedTable.priorPayments || []), ...newRecords];
      const updatedDetails = {
        ...(typeof targetSession.payment_details === "object" && !Array.isArray(targetSession.payment_details)
          ? targetSession.payment_details
          : {}),
        payments: updatedPayments,
      };

      await TableSession.update(targetSession.id, { payment_details: updatedDetails });
      invalidateCache("table_sessions");
      window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
      setPartialAmountInput("");
      setPartialComandaSelections({});
      setUseCashbackOnClose(false);
      setCloseCustomerData(null);
      if (earnedPartialCb > 0) {
        toast.info(`🎁 +R$ ${formatMoney(earnedPartialCb)} de cashback creditado na parcela!`);
      }
      setPartialPayerName("");
      setCloseCashGiven("");
      toast.success(`Pagamento parcial de R$ ${formatMoney(amt)} registrado!`);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro no pagamento parcial:", err);
      toast.error("Erro ao registrar pagamento parcial.");
    } finally {
      setIsClosingTable(false);
    }
  };

  const handleCloseAndReleaseTable = async (e) => {
    e?.preventDefault();
    if (!selectedTable) return;
    setIsClosingTable(true);
    try {
      const targetSession = selectedTable.activeSession;
      const targetSessionId = targetSession?.id;
      const isRealSession = Boolean(targetSessionId && !String(targetSessionId).startsWith("virtual_"));
      const discountVal = Math.max(0, Number(String(closeDiscount || "0").replace(",", ".")) || 0);
      const serviceFeeVal = selectedTable.includeServiceFee ? selectedTable.serviceFeeAmount : 0;
      const baseTotal = Math.max(0, selectedTable.subtotal + serviceFeeVal - discountVal);

      const priorPayments = selectedTable.priorPayments || [];
      const priorPaidTotal = priorPayments.reduce(
        (s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0),
        0
      );
      const remainingBeforeCashback = Math.max(0, baseTotal - priorPaidTotal);

      const cbEnabled = Boolean(tenant?.cashback_enabled);
      const cbMaxPctRaw = Number(tenant?.cashback_max_discount_percentage ?? 50);
      const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
      const availCb = Number(closeCustomerData?.cashback_balance || 0);
      const maxCb = cbEnabled && availCb > 0 && remainingBeforeCashback > 0
        ? Math.min(availCb, Math.round(remainingBeforeCashback * (effectiveCbMaxPct / 100) * 100) / 100)
        : 0;
      const appliedCashback = useCashbackOnClose ? maxCb : 0;
      const totalAmount = Math.max(0, baseTotal - appliedCashback);
      const remainingToSettle = Math.max(0, remainingBeforeCashback - appliedCashback);

      const allFinalPayments = [...priorPayments];
      if (remainingToSettle > 0) {
        const cashGivenNum = closePaymentMethod === "dinheiro" && closeCashGiven
          ? Number(String(closeCashGiven).replace(",", "."))
          : null;
        const changeVal = cashGivenNum && cashGivenNum > remainingToSettle
          ? cashGivenNum - remainingToSettle
          : 0;

        allFinalPayments.push({
          id: `pay_${Date.now()}_final`,
          amount: remainingToSettle,
          method: closePaymentMethod,
          method_label: getWaiterPaymentLabel(closePaymentMethod),
          customer_name: targetSession?.customer_name || null,
          notes: `Fechado por Garçom: ${waiterName}`,
          cash_given: cashGivenNum,
          change_amount: changeVal,
          created_at: new Date().toISOString(),
        });
      }

      const uniqueMethods = [...new Set(allFinalPayments.map((p) => p.method).filter(Boolean))];
      const finalMethod =
        totalAmount <= 0 && allFinalPayments.length === 0
          ? "sem_consumo"
          : uniqueMethods.length > 1
          ? "multiplo"
          : uniqueMethods[0] || closePaymentMethod;

      const finalPaymentDetails = {
        ...(typeof targetSession?.payment_details === "object" && !Array.isArray(targetSession?.payment_details)
          ? targetSession.payment_details
          : {}),
        cash_given:
          closePaymentMethod === "dinheiro" && closeCashGiven
            ? Number(String(closeCashGiven).replace(",", "."))
            : null,
        service_fee_included: selectedTable.includeServiceFee,
        discount: discountVal,
        closed_by_waiter: waiterName,
        payments: allFinalPayments,
      };

      let closeResultData = null;
      if (isSupabaseConfigured() && supabase) {
        if (isRealSession) {
          const cleanClosePhone = String(closeCustomerPhone || "").replace(/\D/g, "");
          const { data: closeRes, error: closeErr, offlineQueued } = await runRpcWithOfflineQueue(
            "close_table_session",
            {
              p_tenant_id: activeTenantId,
              p_session_id: targetSessionId,
              p_payment_method: finalMethod,
              p_payment_details: finalPaymentDetails,
              p_service_fee: serviceFeeVal,
              p_discount: discountVal,
              p_customer_phone: cleanClosePhone.length >= 10 ? cleanClosePhone : null,
              p_customer_name: closeCustomerName.trim() || targetSession?.customer_name || null,
              p_use_cashback: Boolean(useCashbackOnClose && appliedCashback > 0),
              p_cashback_amount: appliedCashback,
              p_cashback_base_amount: remainingBeforeCashback,
            },
            { tenant_id: activeTenantId }
          );
          closeResultData = closeRes;

          if (offlineQueued) {
            await RestaurantTable.update(selectedTable.id, { status: "available", current_session_id: null }).catch(() => {});
            await TableSession.update(targetSessionId, { status: "closed", closed_at: new Date().toISOString() }).catch(() => {});
          } else if (closeErr || closeRes?.success === false) {
            throw new Error(closeErr?.message || closeRes?.error || "Erro ao fechar a mesa.");
          }
        } else {
          await supabase
            .from("restaurant_tables")
            .update({ status: "available", current_session_id: null, updated_at: new Date().toISOString() })
            .eq("tenant_id", activeTenantId)
            .eq("id", selectedTable.id);
          for (const ord of selectedTable.tableOrders) {
            await Order.update(ord.id, {
              payment_status: "paid",
              status: "entregue",
              payment_method: finalMethod,
            }).catch(() => {});
          }
        }
      } else {
        if (targetSessionId) {
          await TableSession.update(targetSessionId, {
            status: "closed",
            closed_at: new Date().toISOString(),
            subtotal: selectedTable.subtotal,
            service_fee: serviceFeeVal,
            discount: discountVal,
            total_amount: totalAmount,
            payment_method: finalMethod,
            payment_details: finalPaymentDetails,
          }).catch(() => {});
        }
        await RestaurantTable.update(selectedTable.id, { status: "available", current_session_id: null });
        for (const ord of selectedTable.tableOrders) {
          await Order.update(ord.id, {
            status: "entregue",
            payment_status: "paid",
            payment_method: finalMethod,
          }).catch(() => {});
        }
      }

      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
      window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
      window.dispatchEvent(new CustomEvent("db_event_orders", { detail: { type: "update" } }));

      toast.success(`Mesa ${selectedTable.table_number} fechada e liberada!`);
      if (Number(closeResultData?.cashback_earned || 0) > 0) {
        toast.info(`🎁 +R$ ${formatMoney(closeResultData.cashback_earned)} de cashback creditado ao cliente!`);
      }
      setIsCloseTableOpen(false);
      setIsPreBillOpen(false);
      setCloseDiscount("");
      setCloseCashGiven("");
      setPartialAmountInput("");
      setCloseCustomerPhone("");
      setCloseCustomerName("");
      setCloseCustomerData(null);
      setUseCashbackOnClose(false);
      setSelectedTableId(null);
      setViewMode("tables");
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao fechar/liberar mesa:", err);
      toast.error(err?.message || "Erro ao fechar e liberar mesa.");
    } finally {
      setIsClosingTable(false);
    }
  };

  const handlePrintPreBill = async () => {
    if (!selectedTable) return;
    const storeTitle = (settings?.restaurant_name || tenant?.name || "PEDEMULEKE").toUpperCase();
    const lines = [
      "==========================================",
      `         CONFERENCIA - MESA ${selectedTable.table_number}`,
      `         ${storeTitle}`,
      "==========================================",
      `Garcom: ${waiterName}`,
      `Data: ${new Date().toLocaleString("pt-BR")}`,
      "------------------------------------------",
    ];
    selectedTable.tableOrders.forEach((o) => {
      (Array.isArray(o.items) ? o.items : []).forEach((it) => {
        const q = it.quantity || 1;
        const n = it.product_name || it.name || "Item";
        const sub = Number(it.subtotal || (it.price || 0) * q);
        lines.push(`${q}x ${n} - R$ ${formatMoney(sub)}`);
      });
    });
    lines.push("------------------------------------------");
    lines.push(`Subtotal: R$ ${formatMoney(selectedTable.subtotal)}`);
    if (selectedTable.includeServiceFee) {
      lines.push(`Taxa Servico (${serviceFeeRate}%): R$ ${formatMoney(selectedTable.serviceFeeAmount)}`);
    }
    lines.push(`TOTAL: R$ ${formatMoney(selectedTable.totalWithFee)}`);
    lines.push("==========================================");

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch("http://127.0.0.1:9100/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: lines.join("\r\n"),
          order: { id: `prebill_${selectedTable.table_number}` },
          storeName: settings?.restaurant_name || tenant?.name,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          toast.success(`Pré-conta da Mesa ${selectedTable.table_number} impressa!`);
          return;
        }
      }
    } catch {}
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
      return;
    }
    toast.info("Nenhuma impressora conectada neste aparelho — solicite a impressão no caixa.");
  };

  const handleDismissWaiterCall = async (tbl = selectedTable) => {
    if (!tbl?.activeSession?.id) return;
    try {
      const details = {
        ...(typeof tbl.activeSession.payment_details === "object" && !Array.isArray(tbl.activeSession.payment_details)
          ? tbl.activeSession.payment_details
          : {}),
      };
      delete details.waiter_called_at;
      await TableSession.update(tbl.activeSession.id, { payment_details: details });
      invalidateCache("table_sessions");
      toast.success(`Chamado da Mesa ${tbl.table_number} atendido!`);
      await loadAllData(true);
    } catch {
      toast.error("Erro ao marcar chamado como atendido.");
    }
  };

  const handleCancelOrder = async (e) => {
    e?.preventDefault();
    if (!cancellingOrder) return;
    setIsCancellingOrder(true);
    try {
      await Order.update(cancellingOrder.id, {
        status: "cancelado",
        cancel_reason: cancelReason.trim() || `Cancelado pelo garçom ${waiterName}`,
        cancelled_at: new Date().toISOString(),
      });
      invalidateCache("orders");
      window.dispatchEvent(new CustomEvent("db_event_orders", { detail: { type: "update" } }));
      toast.success("Item/pedido cancelado da mesa.");
      setCancellingOrder(null);
      setCancelReason("");
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao cancelar pedido:", err);
      toast.error("Erro ao cancelar pedido.");
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const handleGenerateWaiterPix = async (amountToCharge) => {
    if (!selectedTable || amountToCharge <= 0) return;
    setIsGeneratingPix(true);
    try {
      const sessionId =
        selectedTable.activeSession?.id &&
        !String(selectedTable.activeSession.id).startsWith("virtual_")
          ? selectedTable.activeSession.id
          : null;
      const res = await createTablePixPayment({
        tenantId: activeTenantId,
        sessionId,
        tableNumber: selectedTable.table_number,
        amount: Number(amountToCharge.toFixed(2)),
        payerName: selectedTable.activeSession?.customer_name || `Mesa ${selectedTable.table_number}`,
        payerEmail: "",
      });
      if (!res?.success || !res?.qrCode) {
        toast.error(res?.error || "PIX online não configurado nesta loja (verifique Mercado Pago).");
        return;
      }
      setWaiterPixData({
        paymentId: res.paymentId,
        qrCode: res.qrCode,
        qrCodeBase64: res.qrCodeBase64 || null,
        amount: amountToCharge,
      });
    } catch (err) {
      console.error("[WaiterPage] Erro ao gerar PIX:", err);
      toast.error("Erro ao gerar QR Code PIX.");
    } finally {
      setIsGeneratingPix(false);
    }
  };

  useEffect(() => {
    if (!waiterPixData?.paymentId || !isCloseTableOpen) return;
    const timer = setInterval(async () => {
      try {
        const st = await checkTablePixStatus({
          paymentId: waiterPixData.paymentId,
          tenantId: activeTenantId,
        });
        if (st?.isApproved || st?.status === "approved") {
          clearInterval(timer);
          setWaiterPixData(null);
          toast.success("PIX aprovado automaticamente!");
          await handleCloseAndReleaseTable();
        }
      } catch {}
    }, 3000);
    return () => clearInterval(timer);
  }, [waiterPixData, isCloseTableOpen, activeTenantId]);

  const handleTransferTable = async (e) => {
    e?.preventDefault();
    if (!selectedTable || !transferTargetId) return;
    const targetTbl = enrichedTables.find((t) => t.id === transferTargetId);
    if (!targetTbl) return;

    setIsTransferring(true);
    try {
      if (transferMode === "comanda") {
        const targetComanda = transferComandaName || selectedComandaName;
        const ordersToMove = selectedTable.tableOrders.filter(
          (o) => (o.customer_name || "Comanda 01").toLowerCase() === String(targetComanda).toLowerCase()
        );
        let destSessionId = targetTbl.activeSession?.id || null;
        if (!destSessionId) {
          const newSess = await TableSession.create({
            tenant_id: activeTenantId,
            table_id: targetTbl.id,
            table_number: String(targetTbl.table_number),
            customer_name: targetComanda,
            people_count: 1,
            opened_at: new Date().toISOString(),
            status: "open",
            payment_details: { comandas: [targetComanda], payments: [] },
          });
          destSessionId = newSess?.id || null;
          await RestaurantTable.update(targetTbl.id, { status: "occupied" });
        } else {
          const destComandas = Array.isArray(targetTbl.activeSession?.payment_details?.comandas)
            ? targetTbl.activeSession.payment_details.comandas
            : [];
          if (!destComandas.some((c) => c.toLowerCase() === targetComanda.toLowerCase())) {
            await TableSession.update(destSessionId, {
              payment_details: {
                ...(typeof targetTbl.activeSession.payment_details === "object"
                  ? targetTbl.activeSession.payment_details
                  : {}),
                comandas: [...destComandas, targetComanda],
              },
            }).catch(() => {});
          }
        }
        for (const ord of ordersToMove) {
          await Order.update(ord.id, {
            table_number: String(targetTbl.table_number),
            ...(destSessionId ? { table_session_id: destSessionId } : {}),
          }).catch(() => {});
        }
        toast.success(`Comanda "${targetComanda}" movida para Mesa ${targetTbl.table_number}!`);
      } else if (transferMode === "merge" && targetTbl.activeSession?.id) {
        // Juntar Mesa atual dentro da Mesa ocupada destino
        const destSessionId = targetTbl.activeSession.id;
        for (const ord of selectedTable.tableOrders) {
          await Order.update(ord.id, {
            table_number: String(targetTbl.table_number),
            table_session_id: destSessionId,
          }).catch(() => {});
        }
        const mergedComandas = Array.from(
          new Set([...(targetTbl.comandasList || []), ...(selectedTable.comandasList || [])])
        );
        const mergedPayments = [
          ...(targetTbl.priorPayments || []),
          ...(selectedTable.priorPayments || []),
        ];
        await TableSession.update(destSessionId, {
          payment_details: {
            ...(typeof targetTbl.activeSession.payment_details === "object"
              ? targetTbl.activeSession.payment_details
              : {}),
            comandas: mergedComandas,
            payments: mergedPayments,
          },
        }).catch(() => {});
        if (selectedTable.activeSession?.id) {
          await TableSession.update(selectedTable.activeSession.id, {
            status: "closed",
            closed_at: new Date().toISOString(),
          }).catch(() => {});
        }
        await RestaurantTable.update(selectedTable.id, { status: "available", current_session_id: null });
        toast.success(`Mesa ${selectedTable.table_number} juntada com Mesa ${targetTbl.table_number}!`);
      } else {
        // Trocar para mesa livre
        if (selectedTable.activeSession?.id) {
          await TableSession.update(selectedTable.activeSession.id, {
            table_id: targetTbl.id,
            table_number: String(targetTbl.table_number),
          });
        }
        for (const ord of selectedTable.tableOrders) {
          await Order.update(ord.id, { table_number: String(targetTbl.table_number) }).catch(() => {});
        }
        await RestaurantTable.update(selectedTable.id, { status: "available", current_session_id: null });
        await RestaurantTable.update(targetTbl.id, {
          status: selectedTable.isBillRequested ? "bill_requested" : "occupied",
        });
        toast.success(`Mesa ${selectedTable.table_number} transferida para Mesa ${targetTbl.table_number}!`);
      }

      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      setIsTransferOpen(false);
      setTransferTargetId("");
      setSelectedTableId(targetTbl.id);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao transferir/juntar mesa:", err);
      toast.error("Erro ao transferir mesa.");
    } finally {
      setIsTransferring(false);
    }
  };

  const handleProductTap = (prod) => {
    const matchedCat = findMatchingCategory(prod, categories);
    if (matchedCat?.type === "pizza") {
      setSelectedPizzaModal(prod);
      return;
    }
    const linkedGroupIds = productComplementGroups
      .filter((pcg) => pcg.product_id === prod.id)
      .map((pcg) => pcg.group_id);
    const hasGroups = complementGroups.some(
      (g) => g.active !== false && linkedGroupIds.includes(g.id)
    );
    const hasAdds = additionals.some((a) => a.product_id === prod.id);
    const hasGrid = isVariationGridCategory(matchedCat) || hasPizzaPrices(prod);

    if (hasGroups || hasAdds || hasGrid) {
      setSelectedProductModal(prod);
      return;
    }
    addProductToCart(prod);
  };

  const handleAddCustomizedItemToCart = (cartItem) => {
    const unitPrice = Number(cartItem.total_price ?? cartItem.price ?? 0) / Math.max(1, Number(cartItem.quantity || 1));
    const newEntry = {
      ...cartItem,
      cartKey: `${cartItem.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      price: Number.isFinite(unitPrice) ? unitPrice : Number(cartItem.price || 0),
      qty: Number(cartItem.quantity || 1),
      notes: cartItem.notes || "",
    };
    setCart((prev) => [...prev, newEntry]);
    setSelectedProductModal(null);
    setSelectedPizzaModal(null);
    toast.success(`${cartItem.name} adicionado!`);
  };

  const addProductToCart = (prod) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.id === prod.id && !i.cartKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { ...prod, cartKey: prod.id, qty: 1, notes: "" }];
    });
  };

  const updateCartQty = (cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) => ((item.cartKey || item.id) === cartKey ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const updateCartNotes = (cartKey, notes) => {
    setCart((prev) =>
      prev.map((item) => ((item.cartKey || item.id) === cartKey ? { ...item, notes } : item))
    );
  };

  const toggleQuickChip = (cartKey, chip) => {
    setCart((prev) =>
      prev.map((item) => {
        if ((item.cartKey || item.id) !== cartKey) return item;
        const parts = String(item.notes || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const exists = parts.some((p) => p.toLowerCase() === chip.toLowerCase());
        const nextParts = exists
          ? parts.filter((p) => p.toLowerCase() !== chip.toLowerCase())
          : [...parts, chip];
        return { ...item, notes: nextParts.join(", ") };
      })
    );
  };

  const buildStampedOrderItems = (cartList) =>
    stampOrderItemsWithSectors(
      cartList.map((item) => {
        const cat = categories.find((c) => c.id === item.category_id || c.id === item.category);
        return {
          product_id: item.id,
          product_name: item.name,
          name: item.name,
          product_price: Number(item.price) || 0,
          price: Number(item.price) || 0,
          category_id: cat?.id || item.category_id || item.category || null,
          category_name: cat?.name || "Geral",
          quantity: item.qty,
          subtotal: (Number(item.price) || 0) * item.qty,
          additionals: Array.isArray(item.additionals) ? item.additionals : [],
          complements: Array.isArray(item.complements) ? item.complements : [],
          pizza_size_id: item.pizza_size_id || null,
          pizza_flavors: Array.isArray(item.pizza_flavors) ? item.pizza_flavors : [],
          notes: item.notes || "",
        };
      }),
      { sectors: productionSectors, products, categories }
    );

  const ensurePendingPrintJobs = async (createdOrder) => {
    if (!createdOrder?.id || createdOrder._offlineQueued) return;
    if (!isSupabaseConfigured() || !supabase || !activeTenantId) return;
    try {
      const analysis = analyzeOrderPrintJobs(createdOrder, {
        sectors: productionSectors,
        products,
        categories,
      });
      const jobs = Array.isArray(analysis?.jobs) && analysis.jobs.length > 0
        ? analysis.jobs
        : [
            {
              sector_id: null,
              sector_key: "general",
              sector_name: "Geral",
              printer_name: null,
              printer_type: "thermal_raw",
              paper_width: "80mm",
              content_mode: "full_ticket",
              copies: 1,
              items: Array.isArray(createdOrder.items) ? createdOrder.items : [],
            },
          ];
      const rows = jobs
        .filter((j) => j.printer_type !== "a4_browser")
        .map((j) => ({
          tenant_id: activeTenantId,
          order_id: String(createdOrder.id),
          sector_id: j.sector_id || null,
          sector_key: String(j.sector_key || "general"),
          sector_name: j.sector_name || "Geral",
          printer_name: j.printer_name || null,
          printer_type: j.printer_type || "thermal_raw",
          paper_width: j.paper_width || "80mm",
          content_mode: j.content_mode || "full_ticket",
          copies: Math.max(1, Math.min(5, Number(j.copies) || 1)),
          items_payload: j.items || [],
          status: "pending",
        }));
      if (rows.length > 0) {
        await supabase
          .from("print_jobs")
          .upsert(rows, { onConflict: "order_id,sector_key", ignoreDuplicates: true });
      }
    } catch (err) {
      console.warn("[WaiterPage] Aviso ao enfileirar print_jobs:", err);
    }
  };

  const handleSendOrder = async () => {
    if (!selectedTable || cart.length === 0) return;
    setIsSubmitting(true);
    try {
      const personName =
        selectedComandaName.trim() ||
        selectedTable.activeSession?.customer_name ||
        "Comanda 01";

      const orderData = {
        tenant_id: activeTenantId,
        customer_name: personName,
        customer_phone: selectedTable.activeSession?.customer_phone || "",
        total_amount: cartTotal,
        status: "confirmado",
        payment_method: "comanda_mesa",
        order_type: "dine_in",
        table_number: String(selectedTable.table_number),
        table_session_id:
          selectedTable.activeSession?.id &&
          !String(selectedTable.activeSession.id).startsWith("virtual_")
            ? selectedTable.activeSession.id
            : null,
        waiter_name: waiterName,
        items: buildStampedOrderItems(cart),
      };

      const createdOrder = await Order.create(orderData);
      if (createdOrder) {
        ensurePendingPrintJobs(createdOrder);
        enqueueOrders([createdOrder]);
        if (createdOrder._offlineQueued) {
          dispatchToLocalSpoolerHub(createdOrder).catch(() => {});
          toast.warning(`Pedido salvo offline para Mesa ${selectedTable.table_number}.`);
        } else {
          toast.success(
            `Pedido enviado para Mesa ${selectedTable.table_number} (${waiterName})!`
          );
        }
      }

      setCart([]);
      await loadAllData(true);
      setViewMode("table_detail");
    } catch (err) {
      console.error("[WaiterPage] Erro ao enviar pedido:", err);
      toast.error("Erro ao enviar pedido para a cozinha.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkOrderDelivered = async (orderId) => {
    if (!orderId) return;
    setDeliveringOrderId(orderId);
    const deliveredAt = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: "entregue", delivered_at: deliveredAt } : o
      )
    );
    try {
      await Order.update(orderId, { status: "entregue", delivered_at: deliveredAt });
      invalidateCache("orders");
      toast.success("Pedido marcado como entregue!");
    } catch (err) {
      console.error("[WaiterPage] Erro ao marcar pedido entregue:", err);
      toast.error("Erro ao atualizar status do pedido.");
      loadLiveTablesAndOrders();
    } finally {
      setDeliveringOrderId(null);
    }
  };

  const handleConfirmCounterOrder = async (e) => {
    e?.preventDefault();
    if (cart.length === 0) return;
    setIsConfirmingCounter(true);
    try {
      const orderData = {
        tenant_id: activeTenantId,
        customer_name: counterCustomerName.trim() || "Cliente Balcão",
        customer_phone: "",
        total_amount: cartTotal,
        status: "confirmado",
        payment_status: "paid",
        payment_method: counterPaymentMethod,
        order_type: "pickup",
        table_number: "Balcão",
        waiter_name: waiterName,
        items: buildStampedOrderItems(cart),
      };

      const createdOrder = await Order.create(orderData);
      if (createdOrder) {
        ensurePendingPrintJobs(createdOrder);
        enqueueOrders([createdOrder]);
        if (createdOrder._offlineQueued) {
          dispatchToLocalSpoolerHub(createdOrder).catch(() => {});
          toast.warning("Venda balcão salva offline!");
        } else {
          toast.success("Venda rápida no balcão lançada!");
        }
      }

      setCart([]);
      setCounterCustomerName("");
      setIsCounterCheckoutOpen(false);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao lançar venda balcão:", err);
      toast.error("Erro ao registrar venda no balcão.");
    } finally {
      setIsConfirmingCounter(false);
    }
  };

  const storeName = settings?.restaurant_name || tenant?.name || "PedeMuleke";
  const occupiedCount = enrichedTables.filter((t) => t.isOccupied).length;
  const availableCount = enrichedTables.length - occupiedCount;
  const billCount = enrichedTables.filter((t) => t.isBillRequested).length;
  const freeTablesForTransfer = enrichedTables.filter(
    (t) => !t.isOccupied && t.id !== selectedTable?.id
  );

  return (
    <div
      className="min-h-screen bg-gray-100 flex justify-center"
      style={{
        "--radius": "0.25rem",
        fontFamily: "'Adyen', Helvetica, Arial, sans-serif",
      }}
    >
      <div
        className={cn(
          "w-full max-w-md min-h-screen bg-white sm:border-x sm:border-gray-200 flex flex-col",
          viewMode === "counter" && cartCount > 0 ? "pb-36" : "pb-20"
        )}
      >
        {/* Header Mobile-First Quadrado */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {viewMode === "table_detail" || viewMode === "catalog" ? (
              <button
                type="button"
                onClick={() => {
                  if (viewMode === "catalog") setViewMode("table_detail");
                  else setViewMode("tables");
                }}
                className="w-9 h-9 rounded-[4px] bg-gray-100 hover:bg-gray-200 border border-gray-200 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-gray-800" />
              </button>
            ) : (
              <img
                src="/imgs/mascote.png"
                alt="PedeMuleke"
                className="w-9 h-9 rounded-[4px] object-contain bg-gray-50 border border-gray-200 p-0.5 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-gray-950 truncate leading-tight">
                {viewMode === "tables"
                  ? storeName
                  : viewMode === "ready"
                  ? "Prontos (Boqueta)"
                  : viewMode === "counter"
                  ? "Balcão • Venda Rápida"
                  : viewMode === "shift"
                  ? "Meu Turno"
                  : viewMode === "table_detail" && selectedTable
                  ? `Mesa ${selectedTable.table_number}`
                  : selectedTable
                  ? `Lançar — Mesa ${selectedTable.table_number}`
                  : storeName}
              </h1>
              <p className="text-[11px] text-[#047857] font-bold flex items-center gap-1.5 truncate">
                <span
                  className={cn(
                    "w-2 h-2 rounded-[2px] shrink-0",
                    realtimeConnected ? "bg-emerald-500" : "bg-amber-400"
                  )}
                />
                <span>
                  {isHeadWaiter ? "Garçom Chefe" : "Garçom"}: {waiterName}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                loadAllData(true);
              }}
              className="w-9 h-9 rounded-[4px] border border-gray-200 bg-white flex items-center justify-center text-gray-700 hover:bg-gray-50 cursor-pointer"
              title="Atualizar"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-9 h-9 rounded-[4px] border border-gray-200 bg-white flex items-center justify-center text-rose-600 hover:bg-rose-50 cursor-pointer"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* VIEW 1: MAPA DE MESAS (Mobile-First) */}
        {viewMode === "tables" && (
          <main className="flex-1 flex flex-col">
            <div className="p-3 bg-gray-50 border-b border-gray-200 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder="Buscar mesa ou cliente..."
                    className="pl-9 h-10 !rounded-[4px] bg-white border-gray-300 text-sm"
                  />
                </div>
                {canManageTables && (
                  <button
                    type="button"
                    onClick={handleOpenManageTables}
                    className="h-10 px-3 !rounded-[4px] bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    title="Criar ou remover mesas"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Mesas</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "all", label: `Todas (${enrichedTables.length})` },
                  { id: "available", label: `Livres (${availableCount})` },
                  { id: "occupied", label: `Ocupadas (${occupiedCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterStatus(tab.id)}
                    className={cn(
                      "h-8 rounded-[4px] text-xs font-bold border cursor-pointer transition-colors",
                      filterStatus === tab.id
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {billCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterStatus(filterStatus === "bill_requested" ? "all" : "bill_requested")}
                  className={cn(
                    "w-full h-8 rounded-[4px] text-xs font-bold border cursor-pointer",
                    filterStatus === "bill_requested"
                      ? "bg-purple-700 text-white border-purple-700"
                      : "bg-purple-50 text-purple-800 border-purple-200"
                  )}
                >
                  Aguardando Conta ({billCount})
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="py-16 text-center text-sm text-gray-500">Carregando mesas...</div>
            ) : filteredTables.length === 0 ? (
              <div className="py-16 text-center text-sm text-gray-500">
                Nenhuma mesa encontrada.
              </div>
            ) : (
              <div className="p-3 grid grid-cols-2 gap-2.5">
                {filteredTables.map((tbl) => (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => handleTableClick(tbl)}
                    className="rounded-[4px] border border-gray-200 bg-white text-left cursor-pointer flex flex-col justify-between overflow-hidden active:bg-gray-50 min-h-[104px]"
                  >
                    <div
                      className={cn(
                        "h-1.5 w-full",
                        tbl.isBillRequested
                          ? "bg-purple-600"
                          : tbl.isOccupied
                          ? "bg-amber-500"
                          : "bg-[#047857]"
                      )}
                    />
                    <div className="p-2.5 flex-1 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <span className="text-base font-black text-gray-950 leading-tight block">
                            Mesa {tbl.table_number}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] shrink-0",
                            tbl.isBillRequested
                              ? "bg-purple-100 text-purple-800"
                              : tbl.isOccupied
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-50 text-[#047857]"
                          )}
                        >
                          {tbl.isBillRequested ? "Conta" : tbl.isOccupied ? "Ocupada" : "Livre"}
                        </span>
                      </div>

                      <div className="mt-2">
                        {tbl.isOccupied ? (
                          <>
                            <div className="flex items-center justify-between text-[11px] text-gray-600">
                              <span className="font-medium truncate">
                                {tbl.activeSession?.customer_name || "Comanda"}
                              </span>
                              {tbl.activeSession?.opened_at && (
                                <span className="text-gray-400 shrink-0 tabular-nums">
                                  {formatElapsed(tbl.activeSession.opened_at)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1 mt-0.5">
                              <span className="text-sm font-black text-gray-950 tabular-nums">
                                R$ {formatMoney(tbl.priorPaidTotal > 0 ? tbl.remainingBalance : tbl.totalWithFee)}
                              </span>
                              {tbl.hasWaiterCall ? (
                                <span className="text-[10px] font-bold px-1 py-0.5 rounded-[3px] bg-rose-600 text-white animate-pulse">
                                  Chamando
                                </span>
                              ) : tbl.hasReadyOrder ? (
                                <span className="text-[10px] font-bold px-1 py-0.5 rounded-[3px] bg-emerald-600 text-white">
                                  Pronto
                                </span>
                              ) : tbl.idleMinutes >= 15 ? (
                                <span
                                  className={cn(
                                    "text-[10px] font-bold px-1 py-0.5 rounded-[3px]",
                                    tbl.idleMinutes >= 30
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-amber-100 text-amber-800"
                                  )}
                                >
                                  {formatDurationMinutes(tbl.idleMinutes)}
                                </span>
                              ) : null}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs font-bold text-[#047857] flex items-center gap-1">
                            <Plus className="w-3.5 h-3.5" /> Abrir
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </main>
        )}

        {/* VIEW 2: DETALHE DA MESA (Mobile-First) */}
        {viewMode === "table_detail" && selectedTable && (
          <main className="flex-1 flex flex-col">
            {/* Bloco Topo Fixo da Mesa */}
            <div className="bg-gray-50 border-b border-gray-200 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      {selectedTable.priorPaidTotal > 0 ? "Restante da Mesa" : "Total da Mesa"}
                    </span>
                    {selectedTable.isBillRequested && (
                      <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-1.5 py-0.5 rounded-[3px]">
                        Conta Solicitada
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-black text-gray-950 tabular-nums leading-tight">
                    R$ {formatMoney(selectedTable.priorPaidTotal > 0 ? selectedTable.remainingBalance : selectedTable.totalWithFee)}
                  </p>
                  {selectedTable.priorPaidTotal > 0 ? (
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Total R$ {formatMoney(selectedTable.totalWithFee)} • Já pago R$ {formatMoney(selectedTable.priorPaidTotal)}
                    </p>
                  ) : (
                    selectedTable.includeServiceFee && (
                      <p className="text-[11px] text-gray-500">
                        Subtotal R$ {formatMoney(selectedTable.subtotal)} + {serviceFeeRate}% (R${" "}
                        {formatMoney(selectedTable.serviceFeeAmount)})
                      </p>
                    )
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsTransferOpen(true)}
                    className="h-9 px-2.5 rounded-[4px] border border-gray-300 bg-white text-xs font-bold text-gray-700 flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Trocar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPreBillOpen(true)}
                    className="h-9 px-2.5 rounded-[4px] border border-gray-300 bg-white text-xs font-bold text-gray-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Pré-Conta</span>
                  </button>
                </div>
              </div>

              {selectedTable.hasWaiterCall && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[4px] bg-rose-50 border border-rose-300 text-rose-900">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <BellRing className="w-4 h-4 text-rose-600 shrink-0 animate-bounce" />
                    <span>Cliente chamando o garçom!</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleDismissWaiterCall(selectedTable)}
                    className="h-7 px-2.5 !rounded-[3px] bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Atender
                  </Button>
                </div>
              )}

            </div>

            {/* Barra rápida de Nova Comanda */}
            <div className="px-3.5 py-2.5 border-b border-gray-200 flex items-center justify-between bg-white">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                Comandas ({selectedTable.ordersByCustomer.filter((p) => !p.isPaid).length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setNewComandaName("");
                  setIsAddComandaOpen(true);
                }}
                className="text-xs font-bold text-[#047857] flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nova Comanda
              </button>
            </div>

            {/* Abas: Por Pessoa | Itens | Rodadas */}
            <div className="flex-1 bg-white">
              <div className="p-2 bg-gray-50 border-b border-gray-200 grid grid-cols-3 gap-1.5">
                {[
                  {
                    id: "by_person",
                    label: `Por Pessoa (${selectedTable.ordersByCustomer.filter((p) => !p.isPaid).length})`,
                  },
                  {
                    id: "summary",
                    label: `Itens (${selectedTable.totalItemsCount})`,
                  },
                  {
                    id: "rounds",
                    label: `Rodadas (${selectedTable.chronologicalOrders.length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTableDetailTab(tab.id)}
                    className={cn(
                      "h-8 px-1.5 rounded-[4px] text-[11px] font-bold border cursor-pointer truncate",
                      tableDetailTab === tab.id
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {selectedTable.tableOrders.length === 0 && tableDetailTab !== "by_person" ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  Nenhum item lançado nesta mesa ainda.
                </div>
              ) : tableDetailTab === "by_person" ? (
                <div className="p-3 space-y-2.5 bg-gray-50 pb-24">
                  {selectedTable.ordersByCustomer.filter((p) => !p.isPaid).length === 0 ? (
                    <div className="p-6 text-center text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-[4px]">
                      Todas as comandas foram quitadas. Toque em Fechar Mesa para liberar.
                    </div>
                  ) : (
                    selectedTable.ordersByCustomer
                      .filter((p) => !p.isPaid)
                      .map((person) => (
                    <div
                      key={person.name}
                      className={cn(
                        "bg-white border rounded-[4px] overflow-hidden",
                        person.isPaid ? "border-emerald-300" : "border-gray-200"
                      )}
                    >
                      <div className="p-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-extrabold text-gray-950 capitalize truncate">
                              {person.name}
                            </span>
                            {person.isPaid ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] bg-emerald-100 text-emerald-800">
                                Quitado ({person.lastPaymentMethod || "Pago"})
                              </span>
                            ) : person.totalAmount === 0 ? (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-gray-100 text-gray-600">
                                Aberta (0 itens)
                              </span>
                            ) : person.paidAmount > 0 ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-[3px] bg-amber-100 text-amber-800">
                                Parcial (Resta R$ {formatMoney(person.remainingAmount)})
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-gray-500">
                            {person.itemsCount} {person.itemsCount === 1 ? "item" : "itens"}
                          </p>
                        </div>
                        <span className="text-sm font-black text-gray-950 tabular-nums shrink-0">
                          R$ {formatMoney(person.totalAmount)}
                        </span>
                      </div>

                      {person.items.length > 0 && (
                        <div className="p-3 space-y-1">
                          {person.items.map((it, iIdx) => (
                            <div key={iIdx} className="flex items-start justify-between gap-2 text-xs">
                              <span className="text-gray-700">
                                <strong>{it.quantity}x</strong> {it.name}
                                {it.notes ? (
                                  <span className="text-[11px] text-amber-700"> ({it.notes})</span>
                                ) : null}
                              </span>
                              <span className="font-bold text-gray-900 tabular-nums shrink-0">
                                R$ {formatMoney(it.totalPrice)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="px-3 pb-2.5 pt-1 flex items-center justify-end gap-3">
                        {!person.isPaid && person.remainingAmount > 0 && selectedTable.activeSession?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              const feeMult = selectedTable.includeServiceFee ? serviceFeeRate / 100 : 0;
                              const personTotalWithFee = person.totalAmount * (1 + feeMult);
                              const personRemaining = Math.min(
                                selectedTable.remainingBalance,
                                Math.max(0, personTotalWithFee - person.paidAmount)
                              );
                              setCloseMode("comanda");
                              setLockedComandaName(person.name);
                              setPartialPayerName(person.name);
                              setPartialPayScope("full_comanda");
                              setPartialAmountInput(personRemaining.toFixed(2).replace(".", ","));
                              setPartialComandaSelections({
                                [person.name]: { selected: true, mode: "full", amount: personRemaining },
                              });
                              setCloseDiscount("");
                              setIsCloseTableOpen(true);
                            }}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-[3px] bg-emerald-50 border border-emerald-200 text-[#047857] hover:bg-emerald-100 cursor-pointer flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3" /> Receber
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedComandaName(person.name);
                            setCart([]);
                            setViewMode("catalog");
                          }}
                          className="text-[11px] font-bold text-[#047857] hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Lançar p/ {person.name}
                        </button>
                      </div>
                    </div>
                  ))
                  )}
                </div>
              ) : tableDetailTab === "summary" ? (
                <div className="divide-y divide-gray-200 border-b border-gray-200 pb-20">
                  {selectedTable.aggregatedItems.map((it, idx) => (
                    <div key={idx} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-[4px] bg-emerald-50 border border-emerald-200 text-[#047857] font-black text-xs flex items-center justify-center shrink-0">
                          {it.quantity}x
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 truncate">{it.name}</p>
                          <p className="text-[11px] text-gray-500">
                            R$ {formatMoney(it.unitPrice)} cada
                            {it.notes ? ` • ${it.notes}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-black text-gray-950 tabular-nums shrink-0">
                        R$ {formatMoney(it.totalPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-gray-200 border-b border-gray-200 pb-20">
                  {selectedTable.chronologicalOrders.map((ord, rIdx) => {
                    const statusBadgeMap = {
                      pendente: { label: "Pendente", cls: "bg-amber-100 text-amber-800" },
                      confirmado: { label: "Confirmado", cls: "bg-sky-100 text-sky-800" },
                      preparando: { label: "Preparando", cls: "bg-indigo-100 text-indigo-800" },
                      pronto: { label: "Pronto", cls: "bg-emerald-600 text-white" },
                      entregue: { label: "Entregue", cls: "bg-gray-100 text-gray-600" },
                    };
                    const stMeta = statusBadgeMap[ord.status] || {
                      label: ord.status || "Lançado",
                      cls: "bg-gray-100 text-gray-700",
                    };
                    const orderTime = ord.created_date
                      ? new Date(ord.created_date).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "";
                    return (
                      <div key={ord.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-gray-900 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded-[3px] bg-gray-100 text-gray-800 text-[10px] font-black">
                              Rodada {rIdx + 1}
                            </span>
                            <span>{ord.customer_name || "Comanda"}</span>
                            {orderTime && <span className="text-[11px] font-normal text-gray-400">({orderTime})</span>}
                            <span className={cn("px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold", stMeta.cls)}>
                              {stMeta.label}
                            </span>
                            {ord.waiter_name && (
                              <span className="bg-emerald-50 text-[#047857] border border-emerald-200 px-1.5 py-0.5 rounded-[3px] text-[10px]">
                                {ord.waiter_name}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const reprintOrder = {
                                  ...ord,
                                  customer_name: `${ord.customer_name || `Mesa ${selectedTable.table_number}`} (Rodada ${rIdx + 1})`,
                                };
                                manualPrintOrder(reprintOrder);
                                dispatchToLocalSpoolerHub(reprintOrder).catch(() => {});
                                toast.success(`Rodada ${rIdx + 1} enviada para reimpressão!`);
                              }}
                              className="p-1 rounded-[3px] text-gray-600 hover:bg-gray-100 cursor-pointer"
                              title={`Reimprimir Rodada ${rIdx + 1}`}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-black text-gray-950 tabular-nums">
                              R$ {formatMoney(ord.total_amount ?? ord.total ?? 0)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setCancelReason("");
                                setCancellingOrder(ord);
                              }}
                              className="p-1 rounded-[3px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Cancelar pedido"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-0.5">
                          {(Array.isArray(ord.items) ? ord.items : []).map((it, idx) => (
                            <div key={idx} className="text-xs text-gray-600">
                              <strong>{it.quantity || 1}x</strong> {it.product_name || it.name}
                              {it.notes ? ` (${it.notes})` : ""}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Barra Inferior Fixa Mobile (Zona do Polegar) */}
            <div className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
              <div className="w-full max-w-md bg-white border-t border-gray-200 p-3 grid grid-cols-2 gap-2 pointer-events-auto">
                <Button
                  type="button"
                  onClick={() => {
                    setCloseDiscount("");
                    setIsCloseTableOpen(true);
                  }}
                  variant="outline"
                  className="h-11 !rounded-[4px] border-gray-300 text-gray-900 font-extrabold text-xs cursor-pointer"
                >
                  Fechar Mesa
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setViewMode("catalog");
                  }}
                  className="h-11 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-extrabold text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-1" /> Lançar Itens
                </Button>
              </div>
            </div>
          </main>
        )}

        {/* VIEW 3: CATÁLOGO RÁPIDO MOBILE (MESA OU BALCÃO) */}
        {((viewMode === "catalog" && selectedTable) || viewMode === "counter") && (
          <main className="flex-1 flex flex-col">
            <div className="p-3 bg-gray-50 border-b border-gray-200 space-y-2.5">
              <div className="bg-emerald-50 border border-emerald-200 rounded-[4px] px-3 py-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-950">
                  {viewMode === "counter" ? (
                    <>Venda Rápida — <strong>Balcão / Retirada</strong></>
                  ) : (
                    <>Comanda: <strong>{selectedComandaName || "Comanda 01"}</strong></>
                  )}
                </span>
                <span className="text-[#047857] font-bold">{waiterName}</span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar produto..."
                  className="pl-9 h-10 !rounded-[4px] bg-white border-gray-300 text-sm"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                <button
                  type="button"
                  onClick={() => setSelectedCatId("all")}
                  className={cn(
                    "px-3 h-8 rounded-[4px] text-xs font-bold whitespace-nowrap border cursor-pointer",
                    selectedCatId === "all"
                      ? "bg-gray-900 text-white border-gray-900"
                      : "bg-white text-gray-700 border-gray-300"
                  )}
                >
                  Todos
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    className={cn(
                      "px-3 h-8 rounded-[4px] text-xs font-bold whitespace-nowrap border cursor-pointer",
                      selectedCatId === cat.id
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300"
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {cart.length > 0 && (
              <div className="bg-emerald-50/60 border-b border-emerald-200 p-3 space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                  Itens no Pedido ({cartCount})
                </p>
                <div className="space-y-2">
                  {cart.map((cItem) => {
                    const key = cItem.cartKey || cItem.id;
                    return (
                      <div key={key} className="bg-white border border-emerald-200 rounded-[4px] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-gray-900 truncate">{cItem.name}</p>
                            <p className="text-[11px] font-black text-[#047857] tabular-nums">
                              R$ {formatMoney((Number(cItem.price) || 0) * cItem.qty)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(key, -1)}
                              className="w-7 h-7 rounded-[4px] bg-gray-100 border border-gray-300 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-black tabular-nums">{cItem.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(key, 1)}
                              className="w-7 h-7 rounded-[4px] bg-[#047857] text-white flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <Input
                          value={cItem.notes || ""}
                          onChange={(e) => updateCartNotes(key, e.target.value)}
                          placeholder="Observação do item..."
                          className="h-7 text-[11px] !rounded-[3px] bg-gray-50 border-gray-200"
                        />
                        <div className="flex flex-wrap gap-1">
                          {QUICK_NOTE_CHIPS.map((chip) => {
                            const active = String(cItem.notes || "")
                              .toLowerCase()
                              .includes(chip.toLowerCase());
                            return (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => toggleQuickChip(key, chip)}
                                className={cn(
                                  "px-1.5 py-0.5 rounded-[3px] text-[10px] font-semibold border cursor-pointer",
                                  active
                                    ? "bg-gray-900 text-white border-gray-900"
                                    : "bg-gray-50 text-gray-600 border-gray-200"
                                )}
                              >
                                {chip}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="divide-y divide-gray-200 border-b border-gray-200 bg-white">
              {filteredProducts.map((prod) => {
                const qtyTotal = cart
                  .filter((c) => c.id === prod.id)
                  .reduce((s, c) => s + c.qty, 0);
                return (
                  <div
                    key={prod.id}
                    onClick={() => handleProductTap(prod)}
                    className={cn(
                      "p-3 flex items-center justify-between gap-3 cursor-pointer active:bg-gray-50",
                      qtyTotal > 0 ? "bg-emerald-50/30" : "bg-white"
                    )}
                  >
                    <div className="w-14 h-14 rounded-[4px] overflow-hidden bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center relative">
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UtensilsCrossed className="w-5 h-5 text-gray-300" />
                      )}
                      {qtyTotal > 0 && (
                        <span className="absolute top-0.5 left-0.5 min-w-[18px] h-4 px-1 rounded-[2px] bg-[#047857] text-white text-[10px] font-black flex items-center justify-center">
                          {qtyTotal}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold text-gray-900 line-clamp-1">
                        {prod.name}
                      </p>
                      {prod.description && (
                        <p className="text-[11px] text-gray-500 line-clamp-1">
                          {prod.description}
                        </p>
                      )}
                      <p className="text-sm font-black text-[#047857] tabular-nums">
                        R$ {formatMoney(prod.price)}
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProductTap(prod);
                      }}
                      className="h-8 px-3 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add
                    </Button>
                  </div>
                );
              })}
            </div>
          </main>
        )}

        {/* VIEW: PRONTOS (BOQUETA MULTI-KDS) */}
        {viewMode === "ready" && (() => {
          const activeReadySector =
            readySectorFilter === "all"
              ? null
              : kdsSectors.find((s) => String(s.id) === String(readySectorFilter)) || null;
          const filteredReadyOrders = activeReadySector
            ? readyOrders.filter(
                (ord) => filterOrderItemsForSector(ord, activeReadySector, sectorLookup).length > 0
              )
            : readyOrders;

          return (
            <main className="flex-1 p-3 space-y-2.5 bg-gray-50">
              {kdsSectors.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
                  <button
                    type="button"
                    onClick={() => setReadySectorFilter("all")}
                    className={cn(
                      "px-3 h-8 rounded-[4px] text-xs font-bold whitespace-nowrap border cursor-pointer",
                      readySectorFilter === "all"
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300"
                    )}
                  >
                    Todos KDS ({readyOrders.length})
                  </button>
                  {kdsSectors.map((sec) => {
                    const secCount = readyOrders.filter(
                      (ord) => filterOrderItemsForSector(ord, sec, sectorLookup).length > 0
                    ).length;
                    const active = String(readySectorFilter) === String(sec.id);
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setReadySectorFilter(String(sec.id))}
                        className={cn(
                          "px-3 h-8 rounded-[4px] text-xs font-bold whitespace-nowrap border cursor-pointer",
                          active
                            ? "bg-[#047857] text-white border-[#047857]"
                            : "bg-white text-gray-700 border-gray-300"
                        )}
                      >
                        {sec.name} ({secCount})
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredReadyOrders.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-[4px] p-8 text-center space-y-2">
                  <Bell className="w-8 h-8 text-gray-300 mx-auto" />
                  <p className="text-sm font-extrabold text-gray-800">Nenhum pedido pronto no momento</p>
                  <p className="text-xs text-gray-500">
                    Assim que qualquer setor no KDS finalizar um pedido, ele aparecerá aqui para retirada.
                  </p>
                </div>
              ) : (
                filteredReadyOrders.map((ord) => {
                  const itemsList = activeReadySector
                    ? filterOrderItemsForSector(ord, activeReadySector, sectorLookup)
                    : Array.isArray(ord.items)
                    ? ord.items
                    : [];
                  const sectorNames = Array.from(
                    new Set(
                      (Array.isArray(ord.items) ? ord.items : [])
                        .map((it) => resolveItemSector(it, sectorLookup)?.sectorName)
                        .filter(Boolean)
                    )
                  );
                  const isCounterOrd =
                    String(ord.table_number || "").toLowerCase() === "balcão" ||
                    ord.order_type === "pickup";
                  return (
                    <div
                      key={ord.id}
                      className="bg-white border border-emerald-300 rounded-[4px] p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-[3px] bg-emerald-600 text-white text-[11px] font-black">
                              {ord.table_number
                                ? isCounterOrd
                                  ? "Balcão"
                                  : `Mesa ${ord.table_number}`
                                : `#${String(ord.id).slice(0, 6)}`}
                            </span>
                            {sectorNames.map((sName) => (
                              <span
                                key={sName}
                                className="px-1.5 py-0.5 rounded-[3px] bg-gray-100 border border-gray-300 text-gray-700 text-[10px] font-bold"
                              >
                                {sName}
                              </span>
                            ))}
                            <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatElapsed(ord.updated_date || ord.created_date)}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-gray-900 mt-1">
                            {ord.customer_name || "Cliente"}
                            {ord.waiter_name ? ` • Garçom: ${ord.waiter_name}` : ""}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          disabled={deliveringOrderId === ord.id}
                          onClick={() => handleMarkOrderDelivered(ord.id)}
                          className="h-9 px-3 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" />
                          {deliveringOrderId === ord.id ? "Salvando..." : "Entregue"}
                        </Button>
                      </div>
                      <div className="border-t border-gray-100 pt-2 space-y-1">
                        {itemsList.map((it, idx) => (
                          <p key={idx} className="text-xs text-gray-800 font-semibold">
                            {it.quantity || 1}x {it.product_name || it.name}
                            {it.notes ? (
                              <span className="text-[11px] text-amber-700 font-normal"> ({it.notes})</span>
                            ) : null}
                          </p>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </main>
          );
        })()}

        {/* VIEW: MEU TURNO (RELATÓRIO DO GARÇOM) */}
        {viewMode === "shift" && (
          <main className="flex-1 p-3 space-y-3 bg-gray-50">
            <div className="bg-white border border-gray-200 rounded-[4px] p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Resumo de Hoje • {myShiftStats.showingAllWaiters ? "Todos os Garçons" : waiterName}
              </p>
              <p className="text-2xl font-black text-gray-950 tabular-nums mt-0.5">
                R$ {formatMoney(myShiftStats.totalSold)}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Total vendido apenas nos pedidos lançados por você hoje
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white border border-gray-200 rounded-[4px] p-3">
                <p className="text-[11px] font-bold text-gray-500 uppercase">Pedidos Lançados</p>
                <p className="text-xl font-black text-gray-950 tabular-nums mt-0.5">
                  {myShiftStats.orderCount}
                </p>
              </div>
              <div className="bg-white border border-gray-200 rounded-[4px] p-3">
                <p className="text-[11px] font-bold text-gray-500 uppercase">Mesas Atendidas</p>
                <p className="text-xl font-black text-gray-950 tabular-nums mt-0.5">
                  {myShiftStats.tablesServed}
                </p>
              </div>
              {isServiceFeeEnabled && (
                <div className="col-span-2 bg-emerald-50 border border-emerald-200 rounded-[4px] p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-emerald-900 uppercase">
                      Comissão Estimada ({serviceFeeRate}%)
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      Baseada na taxa de serviço configurada
                    </p>
                  </div>
                  <p className="text-lg font-black text-[#047857] tabular-nums">
                    R$ {formatMoney(myShiftStats.estimatedCommission)}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 px-0.5">
                Seus Últimos Lançamentos ({myShiftStats.recentOrders.length})
              </p>
              {myShiftStats.recentOrders.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-[4px] p-6 text-center text-xs text-gray-500">
                  Você ainda não lançou pedidos hoje.
                </div>
              ) : (
                <div className="bg-white border border-gray-200 rounded-[4px] divide-y divide-gray-200">
                  {myShiftStats.recentOrders.map((ord) => (
                    <div key={ord.id} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 truncate">
                          {ord.table_number
                            ? String(ord.table_number).toLowerCase() === "balcão"
                              ? "Balcão"
                              : `Mesa ${ord.table_number}`
                            : "Pedido"}{" "}
                          • {ord.customer_name || "Cliente"}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {ord.created_date
                            ? new Date(ord.created_date).toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : ""}{" "}
                          • {ord.status}
                        </p>
                      </div>
                      <span className="font-black text-gray-950 tabular-nums shrink-0">
                        R$ {formatMoney(ord.total_amount ?? ord.total ?? 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {canViewTeamReports && teamShiftStats && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between px-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    Relatório ao Vivo da Equipe ({teamShiftStats.waitersList.length})
                  </p>
                  <span className="text-[11px] font-black text-gray-900 tabular-nums">
                    Total: R$ {formatMoney(teamShiftStats.teamTotalSold)}
                  </span>
                </div>

                {teamShiftStats.waitersList.length === 0 ? (
                  <div className="bg-white border border-gray-200 rounded-[4px] p-4 text-center text-xs text-gray-500">
                    Nenhum garçom lançou pedidos no turno de hoje ainda.
                  </div>
                ) : (
                  <div className="bg-white border border-amber-200 rounded-[4px] divide-y divide-gray-200">
                    {teamShiftStats.waitersList.map((w, idx) => (
                      <div key={w.name} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-gray-950 truncate flex items-center gap-1.5">
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black shrink-0">
                              {idx + 1}
                            </span>
                            <span className="truncate">{w.name}</span>
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {w.orderCount} {w.orderCount === 1 ? "pedido" : "pedidos"} • {w.tablesServed}{" "}
                            {w.tablesServed === 1 ? "mesa" : "mesas"} • Ticket R$ {formatMoney(w.ticketAvg)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-black text-gray-950 tabular-nums">
                            R$ {formatMoney(w.totalSold)}
                          </p>
                          {isServiceFeeEnabled && (
                            <p className="text-[10px] font-bold text-[#047857] tabular-nums">
                              10%: R$ {formatMoney(w.estimatedCommission)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>
        )}

        {/* Barra fixa inferior para enviar pedido (Mesa ou Balcão) */}
        {(viewMode === "catalog" || viewMode === "counter") && cartCount > 0 && (
          <div
            className={cn(
              "fixed inset-x-0 z-40 flex justify-center pointer-events-none",
              viewMode === "counter" ? "bottom-16" : "bottom-0"
            )}
          >
            <div className="w-full max-w-md bg-white border-t border-gray-200 p-3 flex items-center justify-between gap-3 pointer-events-auto">
              <div>
                <p className="text-[11px] font-semibold text-gray-500">
                  {cartCount} {cartCount === 1 ? "item" : "itens"} •{" "}
                  {viewMode === "counter" ? "Balcão" : `Mesa ${selectedTable?.table_number}`}
                </p>
                <p className="text-base font-black text-gray-950 tabular-nums">
                  R$ {formatMoney(cartTotal)}
                </p>
              </div>
              {viewMode === "counter" ? (
                <Button
                  type="button"
                  onClick={() => setIsCounterCheckoutOpen(true)}
                  className="h-10 px-4 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  Finalizar Venda
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSendOrder}
                  disabled={isSubmitting}
                  className="h-10 px-4 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer"
                >
                  <Send className="w-4 h-4 mr-1.5" />
                  {isSubmitting ? "Enviando..." : "Enviar"}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Navigation Bar (Abas Principais) */}
        {["tables", "ready", "counter", "shift"].includes(viewMode) && (
          <nav className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
            <div className="w-full max-w-md h-16 bg-white border-t border-gray-200 grid auto-cols-fr grid-flow-col pointer-events-auto">
              {[
                { id: "tables", label: "Mesas", icon: UtensilsCrossed },
                ...(showReadyTab
                  ? [{ id: "ready", label: "Prontos", icon: Bell, badge: readyOrders.length }]
                  : []),
                { id: "counter", label: "Balcão", icon: Store },
                { id: "shift", label: "Meu Turno", icon: BarChart3 },
              ].map((navItem) => {
                const NavIcon = navItem.icon;
                const active = viewMode === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => {
                      if (navItem.id === "counter" && viewMode !== "counter") {
                        setCart([]);
                        setSelectedCatId("all");
                        setProductSearch("");
                      }
                      setViewMode(navItem.id);
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 relative cursor-pointer border-t-2 transition-colors",
                      active
                        ? "border-[#047857] text-[#047857] bg-emerald-50/40"
                        : "border-transparent text-gray-500 hover:text-gray-900"
                    )}
                  >
                    <div className="relative">
                      <NavIcon className="w-5 h-5" />
                      {navItem.badge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-[3px] bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                          {navItem.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-bold leading-none">{navItem.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Modal Finalizar Venda Balcão */}
        <Dialog open={isCounterCheckoutOpen} onOpenChange={setIsCounterCheckoutOpen}>
          <DialogContent className="max-w-sm !rounded-[6px]">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">
                Finalizar Venda • Balcão
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleConfirmCounterOrder} className="space-y-3 pt-1">
              <div className="bg-gray-50 border border-gray-200 rounded-[4px] p-3 flex items-center justify-between">
                <span className="text-xs font-bold text-gray-600">Total ({cartCount} itens)</span>
                <span className="text-lg font-black text-gray-950 tabular-nums">
                  R$ {formatMoney(cartTotal)}
                </span>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Nome do Cliente (opcional)
                </label>
                <Input
                  value={counterCustomerName}
                  onChange={(e) => setCounterCustomerName(e.target.value)}
                  placeholder="Ex: Cliente Balcão"
                  className="h-10 !rounded-[4px]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  Forma de Pagamento
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {WAITER_PAYMENT_METHODS.map((pm) => {
                    const Icon = pm.icon;
                    const active = counterPaymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setCounterPaymentMethod(pm.id)}
                        className={cn(
                          "h-10 px-3 rounded-[4px] text-xs font-bold border cursor-pointer flex items-center justify-center gap-2",
                          pm.fullWidth && "col-span-2",
                          active
                            ? "bg-[#047857] text-white border-[#047857]"
                            : "bg-white text-gray-700 border-gray-300"
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCounterCheckoutOpen(false)}
                  className="!rounded-[4px]"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isConfirmingCounter}
                  className="!rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold"
                >
                  {isConfirmingCounter ? "Confirmando..." : "Confirmar Venda"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal Abrir Mesa Livre */}
        <Dialog
          open={Boolean(openModalTable)}
          onOpenChange={(o) => {
            if (!o) {
              setOpenModalTable(null);
              setOpenCustomerPhone("");
            }
          }}
        >
          <DialogContent className="max-w-sm !rounded-[6px]">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">
                Abrir Mesa {openModalTable?.table_number}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => handleOpenTable(e, true)} className="space-y-4 mt-2">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  Nome do Cliente / Comanda (Opcional)
                </label>
                <Input
                  value={openCustomerName}
                  onChange={(e) => setOpenCustomerName(e.target.value)}
                  placeholder="Ex: João ou Comanda 01"
                  className="h-10 !rounded-[4px] text-sm"
                  autoFocus
                />
              </div>
              <TableCustomerLinkField
                tenantId={activeTenantId}
                customerName={openCustomerName}
                onChangeName={setOpenCustomerName}
                customerPhone={openCustomerPhone}
                onChangePhone={setOpenCustomerPhone}
                compact
              />
              <div className="flex flex-col gap-2">
                <Button
                  type="submit"
                  disabled={isOpeningTable}
                  className="w-full h-10 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
                >
                  {isOpeningTable ? "Abrindo..." : "Abrir e Lançar Pedido"}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpenModalTable(null)}
                    className="h-9 !rounded-[4px] font-bold cursor-pointer"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isOpeningTable}
                    onClick={(e) => handleOpenTable(e, false)}
                    className="h-9 !rounded-[4px] font-bold cursor-pointer"
                  >
                    Só Abrir Mesa
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal Nova Comanda */}
        <Dialog open={isAddComandaOpen} onOpenChange={setIsAddComandaOpen}>
          <DialogContent className="max-w-sm !rounded-[6px]">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">Nova Comanda na Mesa</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddComanda} className="space-y-4 mt-2">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  Nome da Pessoa / Comanda
                </label>
                <Input
                  value={newComandaName}
                  onChange={(e) => setNewComandaName(e.target.value)}
                  placeholder="Ex: Maria, Comanda 02..."
                  className="h-10 !rounded-[4px] text-sm"
                  autoFocus
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddComandaOpen(false)}
                  className="h-9 !rounded-[4px] font-bold cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="h-9 px-5 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
                >
                  Adicionar
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal Pré-Conta Visual na Tela */}
        <Dialog open={isPreBillOpen} onOpenChange={setIsPreBillOpen}>
          <DialogContent className="max-w-sm !rounded-[6px] max-h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">
                Pré-Conta — Mesa {selectedTable?.table_number}
              </DialogTitle>
            </DialogHeader>
            {selectedTable && (
              <div className="space-y-3 overflow-y-auto pr-1 text-xs">
                <div className="bg-gray-50 border border-gray-200 rounded-[4px] p-3 space-y-1">
                  <p className="font-bold text-gray-900 uppercase">{storeName}</p>
                  <p className="text-gray-600">Garçom: <strong>{waiterName}</strong></p>
                  <p className="text-gray-500">
                    Comandas: {selectedTable.comandasList.join(", ") || "Comanda 01"}
                  </p>
                </div>

                <div className="border border-gray-200 rounded-[4px] p-3 space-y-2 bg-white">
                  <p className="font-bold text-gray-500 uppercase text-[10px] tracking-wider">
                    Itens Consumidos
                  </p>
                  {selectedTable.tableOrders.length === 0 ? (
                    <p className="text-gray-400">Nenhum item lançado.</p>
                  ) : (
                    <div className="space-y-1.5 divide-y divide-gray-100">
                      {selectedTable.tableOrders.flatMap((o) =>
                        (Array.isArray(o.items) ? o.items : []).map((it, idx) => {
                          const q = it.quantity || 1;
                          const sub = Number(it.subtotal || (it.price || 0) * q);
                          return (
                            <div key={`${o.id}-${idx}`} className="pt-1.5 first:pt-0 flex justify-between gap-2">
                              <span className="text-gray-800">
                                <strong>{q}x</strong> {it.product_name || it.name}
                              </span>
                              <span className="font-bold text-gray-900 tabular-nums shrink-0">
                                R$ {formatMoney(sub)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  <div className="border-t border-dashed border-gray-300 pt-2 space-y-1">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-semibold">R$ {formatMoney(selectedTable.subtotal)}</span>
                    </div>
                    {selectedTable.includeServiceFee && (
                      <div className="flex justify-between text-gray-600">
                        <span>Taxa de Serviço ({serviceFeeRate}%)</span>
                        <span className="tabular-nums font-semibold">R$ {formatMoney(selectedTable.serviceFeeAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-black text-gray-950 pt-1">
                      <span>TOTAL</span>
                      <span className="tabular-nums">R$ {formatMoney(selectedTable.totalWithFee)}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrintPreBill}
                    className="h-9 !rounded-[4px] font-bold cursor-pointer"
                  >
                    <Printer className="w-4 h-4 mr-1.5" /> Imprimir
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setIsPreBillOpen(false);
                      setCloseDiscount("");
                      setIsCloseTableOpen(true);
                    }}
                    className="h-9 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
                  >
                    Fechar e Liberar
                  </Button>
                </div>
                {!selectedTable.isBillRequested && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={async () => {
                      await handleRequestPreBill();
                      setIsPreBillOpen(false);
                    }}
                    className="w-full h-8 !rounded-[4px] text-xs font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
                  >
                    Apenas avisar caixa (Pedir Conta)
                  </Button>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal Fechar & Liberar Mesa (Quadrado, Direto e Limpo) */}
        <Dialog
          open={isCloseTableOpen}
          onOpenChange={(open) => {
            setIsCloseTableOpen(open);
            if (!open) {
              setCloseMode("comanda");
              setLockedComandaName(null);
              setShowDiscountInput(false);
              setPartialComandaSelections({});
            }
          }}
        >
          <DialogContent className="max-w-sm !rounded-[6px] p-4 max-h-[92vh] overflow-y-auto">
            {selectedTable && (() => {
              const discountNum = Math.max(0, Number(String(closeDiscount || "0").replace(",", ".")) || 0);
              const totalWithDiscount = Math.max(0, selectedTable.totalWithFee - discountNum);
              const remainingBeforeCashback = Math.max(0, totalWithDiscount - (selectedTable.priorPaidTotal || 0));

              const partialBreakdown = getPartialComandaBreakdown(selectedTable, discountNum, partialComandaSelections);
              const selectedSingleComanda =
                partialBreakdown.openComandas.find(
                  (c) => c.name.toLowerCase() === (partialPayerName || "").toLowerCase()
                ) || partialBreakdown.openComandas[0] || null;
              const partialAmountNum =
                closeMode === "comanda"
                  ? selectedSingleComanda
                    ? selectedSingleComanda.rem
                    : remainingBeforeCashback
                  : partialBreakdown.openComandas.length > 0
                  ? partialBreakdown.totalGross
                  : Math.max(0, Number(String(partialAmountInput || "0").replace(",", ".")) || 0);
              const isPartialOrComanda = remainingBeforeCashback > 0;
              const cashbackBase = isPartialOrComanda ? partialAmountNum : remainingBeforeCashback;

              const cbEnabled = Boolean(tenant?.cashback_enabled);
              const cbRate = Number(tenant?.cashback_rate || 0);
              const cbMaxPctRaw = Number(tenant?.cashback_max_discount_percentage ?? 50);
              const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
              const availCb = Number(closeCustomerData?.cashback_balance || 0);
              const maxCbDiscount = cbEnabled && availCb > 0 && cashbackBase > 0
                ? Math.min(availCb, Math.round(cashbackBase * (effectiveCbMaxPct / 100) * 100) / 100)
                : 0;
              const appliedCbDiscount = useCashbackOnClose ? maxCbDiscount : 0;
              const remainingNow = Math.max(0, remainingBeforeCashback - appliedCbDiscount);
              const netPayableForCashback = Math.max(0, cashbackBase - appliedCbDiscount);
              const amountToPayNow =
                remainingBeforeCashback <= 0.01 ? 0 : netPayableForCashback;
              const isComandaView = closeMode === "comanda" && Boolean(selectedSingleComanda);
              const displayConsumo = isComandaView ? selectedSingleComanda.totalAmount : selectedTable.subtotal;
              const displayFeeAmount = displayConsumo * (serviceFeeRate / 100);
              const displayPriorPaid = isComandaView
                ? Number(selectedSingleComanda.paidAmount || 0)
                : Number(selectedTable.priorPaidTotal || 0);
              const cleanCloseDigits = String(closeCustomerPhone || "").replace(/\D/g, "");
              const estimatedCbEarned = cbEnabled && cbRate > 0 && cleanCloseDigits.length >= 10 && netPayableForCashback > 0
                ? Math.round(netPayableForCashback * (cbRate / 100) * 100) / 100
                : 0;

              const cashGivenNum = Number(String(closeCashGiven || "0").replace(",", ".")) || 0;
              const changePreview = closePaymentMethod === "dinheiro" && cashGivenNum > amountToPayNow
                ? cashGivenNum - amountToPayNow
                : 0;

              return (
                <>
                  <DialogHeader className="text-left pb-2.5 border-b border-gray-200">
                    <DialogTitle className="text-base font-extrabold text-gray-900">
                      {isComandaView
                        ? `Receber ${selectedSingleComanda.name} • Mesa ${selectedTable.table_number}`
                        : closeMode === "partial"
                        ? `Pagamento Parcial • Mesa ${selectedTable.table_number}`
                        : `Fechar Mesa ${selectedTable.table_number}`}
                    </DialogTitle>
                    <p className="text-xs text-gray-500">
                      {isComandaView
                        ? `Mesa ${selectedTable.table_number} • Garçom: ${waiterName}`
                        : `${selectedTable.activeSession?.customer_name || "Comanda 01"} • Garçom: ${waiterName}`}
                    </p>
                  </DialogHeader>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (remainingBeforeCashback <= 0.01) {
                        handleCloseAndReleaseTable(e);
                      } else {
                        handleRegisterPartialPayment();
                      }
                    }}
                    className="space-y-3.5 pt-2.5"
                  >
                    <div className="bg-gray-50 border border-gray-200 rounded-[4px] p-3 space-y-1 text-xs">
                      <div className="flex justify-between text-gray-600">
                        <span>{isComandaView ? `Consumo (${selectedSingleComanda.name})` : "Consumo da Mesa"}</span>
                        <span className="font-semibold tabular-nums">R$ {formatMoney(displayConsumo)}</span>
                      </div>
                      {isServiceFeeEnabled && (
                        <div className="flex items-center justify-between pt-1 border-t border-gray-200">
                          <label className="flex items-center gap-2 cursor-pointer text-gray-700 select-none">
                            <input
                              type="checkbox"
                              checked={Boolean(selectedTable.includeServiceFee)}
                              onChange={handleToggleServiceFee}
                              className="rounded border-gray-300 text-[#047857] focus:ring-[#047857]"
                            />
                            <span className="font-medium">Taxa de serviço ({serviceFeeRate}%)</span>
                          </label>
                          <span
                            className={cn(
                              "font-semibold tabular-nums",
                              selectedTable.includeServiceFee ? "text-gray-900" : "text-gray-400 line-through"
                            )}
                          >
                            R$ {formatMoney(displayFeeAmount)}
                          </span>
                        </div>
                      )}
                      {displayPriorPaid > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Já Pago {isComandaView ? `(${selectedSingleComanda.name})` : "(Parciais)"}</span>
                          <span className="tabular-nums">- R$ {formatMoney(displayPriorPaid)}</span>
                        </div>
                      )}
                      {!isComandaView && closeMode === "partial" && remainingBeforeCashback > 0 && (
                        <div className="flex justify-between text-gray-500">
                          <span>Restante total da mesa</span>
                          <span className="font-semibold tabular-nums">R$ {formatMoney(remainingBeforeCashback)}</span>
                        </div>
                      )}
                      {discountNum > 0 && (
                        <div className="flex justify-between text-amber-700 font-semibold">
                          <span>Desconto</span>
                          <span className="tabular-nums">- R$ {formatMoney(discountNum)}</span>
                        </div>
                      )}
                      {appliedCbDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Cashback Utilizado</span>
                          <span className="tabular-nums">- R$ {formatMoney(appliedCbDiscount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-base font-black text-gray-950 pt-1.5 border-t border-gray-200">
                        <span>Saldo a Receber</span>
                        <span className="tabular-nums">R$ {formatMoney(amountToPayNow)}</span>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-[4px] p-2.5 space-y-2">
                      <TableCustomerLinkField
                        tenantId={activeTenantId}
                        customerName={closeCustomerName}
                        onChangeName={setCloseCustomerName}
                        customerPhone={closeCustomerPhone}
                        onChangePhone={setCloseCustomerPhone}
                        onCustomerResolved={(c) => {
                          setCloseCustomerData(c);
                          if (!c) setUseCashbackOnClose(false);
                        }}
                        allowNameInput
                        autoLookupKey={isCloseTableOpen ? (selectedTable.activeSession?.id || selectedTable.id) : null}
                        compact
                      />

                      {cbEnabled && maxCbDiscount > 0 && (
                        <label className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-[4px] px-2.5 py-2 cursor-pointer">
                          <span className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                            <input
                              type="checkbox"
                              checked={useCashbackOnClose}
                              onChange={(e) => setUseCashbackOnClose(e.target.checked)}
                              className="rounded border-emerald-400 text-[#047857] focus:ring-[#047857]"
                            />
                            <span>Usar cashback (saldo R$ {formatMoney(availCb)})</span>
                          </span>
                          <span className="text-xs font-black text-[#047857] shrink-0">
                            - R$ {formatMoney(maxCbDiscount)}
                          </span>
                        </label>
                      )}

                      {estimatedCbEarned > 0 && (
                        <p className="text-[11px] font-bold text-[#047857] flex items-center gap-1">
                          <Gift className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isPartialOrComanda
                              ? `Gera + R$ ${formatMoney(estimatedCbEarned)} de cashback nesta parcela`
                              : `Gera + R$ ${formatMoney(estimatedCbEarned)} de cashback nesta conta`}
                          </span>
                        </p>
                      )}
                    </div>

                    {(() => {
                      const visiblePriorPayments = isComandaView
                        ? (selectedTable.priorPayments || []).filter(
                            (p) =>
                              (p.customer_name || "").trim().toLowerCase() ===
                              selectedSingleComanda.name.trim().toLowerCase()
                          )
                        : selectedTable.priorPayments || [];
                      if (visiblePriorPayments.length === 0) return null;
                      return (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-[4px] p-2.5 space-y-1 text-xs">
                          <p className="font-bold text-emerald-900">Pagamentos registrados:</p>
                          {visiblePriorPayments.map((p, idx) => (
                            <div key={p.id || idx} className="flex justify-between text-emerald-800">
                              <span className="truncate pr-2">
                                {p.method_label || getWaiterPaymentLabel(p.method)}
                                {p.customer_name ? ` (${p.customer_name})` : ""}
                              </span>
                              <span className="font-bold tabular-nums shrink-0">
                                R$ {formatMoney(p.amount)}
                                {Number(p.cashback_discount || 0) > 0 && (
                                  <span className="text-[10px] font-semibold text-emerald-700 ml-1">
                                    (+R$ {formatMoney(p.cashback_discount)} cb)
                                  </span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {remainingNow > 0 && (
                      <>
                        {selectedTable.activeSession?.id && (
                          <div className="grid grid-cols-2 p-0.5 rounded-[4px] bg-gray-100 border border-gray-200">
                            <button
                              type="button"
                              onClick={() => {
                                setCloseMode("comanda");
                                if (partialBreakdown.openComandas.length > 0 && !partialPayerName) {
                                  setPartialPayerName(partialBreakdown.openComandas[0].name);
                                }
                              }}
                              className={cn(
                                "h-8 rounded-[3px] text-[11px] font-bold cursor-pointer",
                                closeMode === "comanda"
                                  ? "bg-white text-gray-950 border border-gray-200"
                                  : "text-gray-500"
                              )}
                            >
                              Quitar Comanda
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCloseMode("partial");
                                const { openComandas } = partialBreakdown;
                                const hasAnySelected = openComandas.some((c) => partialComandaSelections[c.name]?.selected);
                                if (!hasAnySelected && openComandas.length > 0) {
                                  const first = openComandas[0];
                                  setPartialComandaSelections({
                                    [first.name]: { selected: true, mode: "custom", amount: 0 },
                                  });
                                }
                              }}
                              className={cn(
                                "h-8 rounded-[3px] text-[11px] font-bold cursor-pointer",
                                closeMode === "partial"
                                  ? "bg-white text-gray-950 border border-gray-200"
                                  : "text-gray-500"
                              )}
                            >
                              Parcial
                            </button>
                          </div>
                        )}

                        {closeMode === "comanda" && !lockedComandaName && partialBreakdown.openComandas.length > 1 && (
                          <div className="space-y-2 bg-gray-50/80 border border-gray-200 rounded-[4px] p-3">
                            <p className="text-[11px] font-bold text-gray-600">
                              Qual comanda vai quitar agora?
                            </p>
                            <div className="divide-y divide-gray-200 border border-gray-200 rounded-[4px] bg-white overflow-hidden">
                              {partialBreakdown.openComandas.map((p) => {
                                const isSelectedPayer =
                                  (selectedSingleComanda?.name || "").toLowerCase() === p.name.toLowerCase();
                                return (
                                  <button
                                    key={p.name}
                                    type="button"
                                    onClick={() => setPartialPayerName(p.name)}
                                    className={cn(
                                      "w-full px-3 py-2 flex items-center justify-between text-xs cursor-pointer transition-colors",
                                      isSelectedPayer
                                        ? "bg-emerald-50/70 text-gray-950 font-bold"
                                        : "bg-white text-gray-700 hover:bg-gray-50 font-medium"
                                    )}
                                  >
                                    <span className="flex items-center gap-2">
                                      <span
                                        className={cn(
                                          "w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0",
                                          isSelectedPayer
                                            ? "border-[#047857] bg-[#047857]"
                                            : "border-gray-300 bg-white"
                                        )}
                                      >
                                        {isSelectedPayer && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                      </span>
                                      <span className="truncate">{p.name}</span>
                                    </span>
                                    <span className="font-mono font-bold tabular-nums text-gray-900">
                                      R$ {formatMoney(p.rem)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {closeMode === "partial" && (
                          <div className="space-y-2.5 bg-gray-50/80 border border-gray-200 rounded-[4px] p-3">
                            {partialBreakdown.openComandas.length > 0 ? (
                              <TablePartialComandasSelector
                                openComandas={partialBreakdown.openComandas}
                                selections={partialComandaSelections}
                                onChangeSelections={setPartialComandaSelections}
                                appliedCashbackDiscount={appliedCbDiscount}
                                compact
                                formatMoney={formatMoney}
                              />
                            ) : (
                              <div>
                                <label className="text-xs font-bold text-gray-700 block mb-1">
                                  Valor do Pagamento Parcial
                                </label>
                                <CurrencyInput
                                  value={partialAmountNum}
                                  onValueChange={(num) =>
                                    setPartialAmountInput(num > 0 ? num.toFixed(2).replace(".", ",") : "")
                                  }
                                  placeholder="R$ 0,00"
                                  className="h-10 !rounded-[4px] text-sm font-bold bg-white"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        <div>
                          <label className="text-xs font-bold text-gray-700 block mb-1.5">
                            Forma de Pagamento
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            {WAITER_PAYMENT_METHODS.map((pm) => {
                              const Icon = pm.icon;
                              const isActive = closePaymentMethod === pm.id;
                              return (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setClosePaymentMethod(pm.id)}
                                  className={cn(
                                    "h-10 px-3 rounded-[4px] text-xs font-bold border cursor-pointer flex items-center justify-center gap-2",
                                    pm.fullWidth && "col-span-2",
                                    isActive
                                      ? "bg-[#047857] text-white border-[#047857]"
                                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                                  )}
                                >
                                  <Icon className="w-4 h-4 shrink-0" />
                                  <span>{pm.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {closePaymentMethod === "pix" && hasMercadoPago && (
                          <div className="bg-emerald-50 border border-emerald-200 rounded-[4px] p-3 space-y-2">
                            {!waiterPixData ? (
                              <Button
                                type="button"
                                variant="outline"
                                disabled={isGeneratingPix}
                                onClick={() => handleGenerateWaiterPix(amountToPayNow)}
                                className="w-full h-9 !rounded-[4px] bg-white border-emerald-300 text-[#047857] font-bold text-xs cursor-pointer"
                              >
                                {isGeneratingPix ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                    Gerando QR Code...
                                  </>
                                ) : (
                                  <>
                                    <QrCode className="w-3.5 h-3.5 mr-1.5" />
                                    Gerar QR Code PIX na Tela
                                  </>
                                )}
                              </Button>
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-center">
                                <div className="bg-white p-2 rounded-[4px] border border-gray-200">
                                  <QRCodeSVG value={waiterPixData.qrCode} size={150} />
                                </div>
                                <p className="text-[11px] font-bold text-emerald-900">
                                  Aguardando pagamento PIX de R$ {formatMoney(waiterPixData.amount)}...
                                </p>
                                <div className="flex gap-1.5 w-full">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(waiterPixData.qrCode);
                                      toast.success("Código PIX copiado!");
                                    }}
                                    className="flex-1 h-8 !rounded-[4px] bg-white text-xs font-bold cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5 mr-1" /> Copiar
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setWaiterPixData(null)}
                                    className="h-8 px-2.5 !rounded-[4px] text-xs font-bold text-gray-600 cursor-pointer"
                                  >
                                    Fechar QR
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {closePaymentMethod === "dinheiro" && (
                          <div>
                            <label className="text-xs font-bold text-gray-700 block mb-1">
                              Valor Recebido / Troco para (Opcional)
                            </label>
                            <Input
                              type="text"
                              inputMode="decimal"
                              value={closeCashGiven}
                              onChange={(e) => setCloseCashGiven(e.target.value)}
                              placeholder="0,00"
                              className="h-10 !rounded-[4px] text-sm font-bold"
                            />
                            {changePreview > 0 && (
                              <p className="text-xs font-bold text-[#047857] mt-1">
                                Troco: R$ {formatMoney(changePreview)}
                              </p>
                            )}
                          </div>
                        )}

                        {closeMode === "full" && (
                          <div>
                            {!showDiscountInput ? (
                              <button
                                type="button"
                                onClick={() => setShowDiscountInput(true)}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-900 cursor-pointer"
                              >
                                <Tag className="w-3.5 h-3.5" /> Adicionar desconto
                              </button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  value={closeDiscount}
                                  onChange={(e) => setCloseDiscount(e.target.value)}
                                  placeholder="Desconto em R$ (ex: 5,00)"
                                  className="h-9 !rounded-[4px] text-sm"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCloseDiscount("");
                                    setShowDiscountInput(false);
                                  }}
                                  className="text-xs font-bold text-gray-500 px-2 cursor-pointer"
                                >
                                  Limpar
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-200">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCloseTableOpen(false)}
                        className="h-10 !rounded-[4px] font-bold cursor-pointer"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        disabled={isClosingTable || (remainingBeforeCashback > 0.01 && partialAmountNum <= 0)}
                        className="h-10 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
                      >
                        {isClosingTable
                          ? "Processando..."
                          : remainingBeforeCashback <= 0.01 || partialAmountNum >= remainingBeforeCashback - 0.01
                          ? "Quitar e Liberar Mesa"
                          : closeMode === "comanda"
                          ? "Quitar Comanda"
                          : "Registrar Parcial"}
                      </Button>
                    </div>
                  </form>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* Modal Trocar / Juntar Mesa / Mover Comanda */}
        <Dialog
          open={isTransferOpen}
          onOpenChange={(o) => {
            setIsTransferOpen(o);
            if (!o) {
              setTransferMode("move");
              setTransferTargetId("");
            }
          }}
        >
          <DialogContent className="max-w-sm !rounded-[6px]">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold">
                Mesa {selectedTable?.table_number} — Mover / Juntar
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleTransferTable} className="space-y-3.5 mt-2">
              <div className="grid grid-cols-3 p-0.5 rounded-[4px] bg-gray-100 border border-gray-200">
                {[
                  { id: "move", label: "Trocar" },
                  { id: "merge", label: "Juntar" },
                  { id: "comanda", label: "1 Comanda" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setTransferMode(m.id);
                      setTransferTargetId("");
                    }}
                    className={cn(
                      "h-8 rounded-[3px] text-xs font-bold cursor-pointer",
                      transferMode === m.id
                        ? "bg-white text-gray-950 border border-gray-200"
                        : "text-gray-500"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {transferMode === "comanda" && selectedTable && (
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Comanda a mover
                  </label>
                  <select
                    value={transferComandaName || selectedComandaName}
                    onChange={(e) => setTransferComandaName(e.target.value)}
                    className="w-full h-10 rounded-[4px] border border-gray-300 px-3 text-sm bg-white"
                  >
                    {selectedTable.comandasList.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  {transferMode === "merge"
                    ? "Escolha a mesa ocupada para juntar"
                    : transferMode === "comanda"
                    ? "Mesa de destino"
                    : "Escolha a mesa livre de destino"}
                </label>
                <select
                  value={transferTargetId}
                  onChange={(e) => setTransferTargetId(e.target.value)}
                  className="w-full h-10 rounded-[4px] border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value="">Selecione uma mesa...</option>
                  {enrichedTables
                    .filter((t) => {
                      if (t.id === selectedTable?.id) return false;
                      if (transferMode === "move") return !t.isOccupied;
                      if (transferMode === "merge") return t.isOccupied;
                      return true;
                    })
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        Mesa {t.table_number} ({t.isOccupied ? "Ocupada" : "Livre"})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsTransferOpen(false)}
                  className="h-9 !rounded-[4px] font-bold cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={!transferTargetId || isTransferring}
                  className="h-9 px-5 !rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
                >
                  {isTransferring ? "Salvando..." : "Confirmar"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal Cancelar Item / Pedido da Mesa */}
        <Dialog open={Boolean(cancellingOrder)} onOpenChange={(o) => !o && setCancellingOrder(null)}>
          <DialogContent className="max-w-sm !rounded-[6px]">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-rose-700">
                Cancelar Pedido da Mesa {selectedTable?.table_number}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCancelOrder} className="space-y-3 mt-1">
              <p className="text-xs text-gray-600">
                Confirma o cancelamento deste lançamento de{" "}
                <strong>R$ {formatMoney(cancellingOrder?.total_amount ?? cancellingOrder?.total ?? 0)}</strong>?
              </p>
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Motivo (opcional, ex: cliente desistiu)"
                className="h-9 !rounded-[4px] text-sm"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCancellingOrder(null)}
                  className="h-9 !rounded-[4px] font-bold cursor-pointer"
                >
                  Voltar
                </Button>
                <Button
                  type="submit"
                  disabled={isCancellingOrder}
                  className="h-9 px-4 !rounded-[4px] bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  {isCancellingOrder ? "Cancelando..." : "Confirmar Cancelamento"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modais de Customização (Complementos, Tamanhos & Pizza Meio-a-Meio) */}
        {selectedProductModal && (
          <ProductDetailModal
            product={selectedProductModal}
            complementGroups={(() => {
              const matchedCategory = findMatchingCategory(selectedProductModal, categories);
              const virtualVariationGroup = buildCategoryVariationComplementGroup(
                selectedProductModal,
                matchedCategory
              );
              const linkedGroupIds = productComplementGroups
                .filter((pcg) => pcg.product_id === selectedProductModal.id)
                .map((pcg) => pcg.group_id);
              const dbGroups = complementGroups
                .filter((g) => g.active !== false && linkedGroupIds.includes(g.id))
                .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
                .map((g) => ({
                  ...g,
                  items: complementItems
                    .filter((i) => i.group_id === g.id && i.active !== false)
                    .sort((a, b) => (a.order_index || 0) - (b.order_index || 0)),
                }));
              return virtualVariationGroup ? [virtualVariationGroup, ...dbGroups] : dbGroups;
            })()}
            additionals={additionals.filter((a) => a.product_id === selectedProductModal.id)}
            isOpen={Boolean(selectedProductModal)}
            onClose={() => setSelectedProductModal(null)}
            onAddToCart={handleAddCustomizedItemToCart}
            isVisualOnly={false}
          />
        )}

        {selectedPizzaModal && (() => {
          const matchedPizzaCategory = findMatchingCategory(selectedPizzaModal, categories);
          const categoryFlavors = products.filter((p) => {
            if (!matchedPizzaCategory) {
              return p.category === selectedPizzaModal.category || p.category_id === selectedPizzaModal.category_id;
            }
            return (
              p.category === matchedPizzaCategory.id ||
              p.category_id === matchedPizzaCategory.id ||
              (p.category && typeof p.category === "string" && p.category.toLowerCase() === matchedPizzaCategory.name?.toLowerCase())
            );
          });
          return (
            <PizzaBuilderModal
              isOpen={Boolean(selectedPizzaModal)}
              onClose={() => setSelectedPizzaModal(null)}
              initialProduct={selectedPizzaModal}
              category={matchedPizzaCategory}
              allCategoryProducts={categoryFlavors}
              allComplementGroups={complementGroups}
              allComplementItems={complementItems}
              productComplementGroups={productComplementGroups}
              pricingRule={tenant?.pizza_pricing_rule || "highest_price"}
              onAddToCart={handleAddCustomizedItemToCart}
              isVisualOnly={false}
            />
          );
        })()}

        {/* MODAL: GERENCIAR MESAS (GARÇOM CHEFE) */}
        <Dialog open={isManageTablesOpen} onOpenChange={setIsManageTablesOpen}>
          <DialogContent className="max-w-sm rounded-2xl p-4">
            <DialogHeader>
              <DialogTitle className="text-base font-black text-gray-950 flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-600" />
                Gerenciar Mesas do Salão
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateTable} className="space-y-2.5 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-[11px] font-bold text-gray-600 block mb-1">
                    Nº da Nova Mesa
                  </label>
                  <Input
                    value={newTableNumber}
                    onChange={(e) => setNewTableNumber(e.target.value)}
                    placeholder="Ex: 16"
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 block mb-1">
                    Lugares
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="30"
                    value={newTableCapacity}
                    onChange={(e) => setNewTableCapacity(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={isSavingTable}
                className="w-full h-9 bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer"
              >
                {isSavingTable ? "Criando..." : "Criar Nova Mesa"}
              </Button>
            </form>

            <div className="pt-2 border-t border-gray-200 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Mesas Cadastradas ({enrichedTables.length})
              </p>
              <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-lg">
                {enrichedTables.map((tbl) => (
                  <div
                    key={tbl.id}
                    className="px-2.5 py-2 flex items-center justify-between gap-2 text-xs bg-white"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "w-2 h-2 rounded-full shrink-0",
                          tbl.isOccupied ? "bg-amber-500" : "bg-emerald-500"
                        )}
                      />
                      <span className="font-bold text-gray-900">Mesa {tbl.table_number}</span>
                      <span className="text-[11px] text-gray-500">
                        {tbl.isOccupied ? "Ocupada" : "Livre"}
                      </span>
                    </div>
                    {!tbl.isOccupied ? (
                      <button
                        type="button"
                        disabled={deletingTableId === tbl.id}
                        onClick={() => handleDeleteFreeTable(tbl)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer disabled:opacity-50"
                        title="Remover mesa livre"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-amber-700 px-1.5 py-0.5 bg-amber-50 rounded">
                        Em uso
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
