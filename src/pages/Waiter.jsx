import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";
import { Order } from "@/entities/Order";
import { Category } from "@/entities/Category";
import { Product } from "@/entities/Product";
import { ProductionSector } from "@/entities/ProductionSector";
import { Settings } from "@/entities/Settings";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { invalidateCache } from "@/entities/storage";
import { runRpcWithOfflineQueue, dispatchToLocalSpoolerHub } from "@/lib/offlineSync";
import { useAuth } from "@/lib/AuthContext";
import { useTenant } from "@/lib/TenantContext";
import { stampOrderItemsWithSectors } from "@/utils/sectorUtils";
import { useFifoPrintQueue } from "@/hooks/useFifoPrintQueue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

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
  const { enqueueOrders } = useFifoPrintQueue();

  const waiterName = useMemo(() => getWaiterDisplayName(authUser), [authUser]);
  const activeTenantId = useMemo(
    () => getActiveTenantId(tenant, authUser),
    [tenant, authUser]
  );

  const [tables, setTables] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [productionSectors, setProductionSectors] = useState([]);
  const [settings, setSettings] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  // Views: "tables" | "table_detail" | "catalog"
  const [viewMode, setViewMode] = useState("tables");
  const [filterStatus, setFilterStatus] = useState("all"); // all | available | occupied | bill_requested
  const [tableSearch, setTableSearch] = useState("");

  // Selected table & modals
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [openModalTable, setOpenModalTable] = useState(null);
  const [openCustomerName, setOpenCustomerName] = useState("");
  const [isOpeningTable, setIsOpeningTable] = useState(false);

  // Comanda & Transfer & Split modals
  const [isAddComandaOpen, setIsAddComandaOpen] = useState(false);
  const [newComandaName, setNewComandaName] = useState("");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [isPreBillOpen, setIsPreBillOpen] = useState(false);
  const [isCloseTableOpen, setIsCloseTableOpen] = useState(false);
  const [closeMode, setCloseMode] = useState("full"); // "full" | "partial"
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [closePaymentMethod, setClosePaymentMethod] = useState("pix");
  const [closeDiscount, setCloseDiscount] = useState("");
  const [closeCashGiven, setCloseCashGiven] = useState("");
  const [partialAmountInput, setPartialAmountInput] = useState("");
  const [isClosingTable, setIsClosingTable] = useState(false);
  const [splitPeople, setSplitPeople] = useState(1);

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
      const [tbls, sess, ords, cats, prods, sectors, sets] = await Promise.all([
        RestaurantTable.list("table_number").catch(() => []),
        TableSession.list("-opened_at", 150).catch(() => []),
        Order.list("-created_date", 250).catch(() => []),
        Category.list("order_index").catch(() => []),
        Product.filter({ available: true }).catch(() => []),
        ProductionSector.list("order_index").catch(() => []),
        Settings.list().catch(() => []),
      ]);

      setTables(Array.isArray(tbls) ? tbls : []);
      setSessions(
        Array.isArray(sess)
          ? sess.filter((s) => s.status === "open" || s.status === "bill_requested")
          : []
      );
      setOrders(Array.isArray(ords) ? ords : []);
      setCategories(Array.isArray(cats) ? cats : []);
      setProducts(Array.isArray(prods) ? prods : []);
      setProductionSectors(Array.isArray(sectors) ? sectors : []);
      if (Array.isArray(sets) && sets.length > 0) setSettings(sets[0]);
    } catch (err) {
      console.error("[WaiterPage] Erro ao carregar dados:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const tickTimer = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(tickTimer);
  }, []);

  // Realtime sync com Salão & Mesas / KDS / Caixa / outros garçons
  useEffect(() => {
    const handleLocalDbEvent = () => loadAllData(true);
    window.addEventListener("db_event_restaurant_tables", handleLocalDbEvent);
    window.addEventListener("db_event_table_sessions", handleLocalDbEvent);
    window.addEventListener("db_event_orders", handleLocalDbEvent);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadAllData(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    // Fallback leve caso WebSocket oscile no 4G/Wi-Fi do garçom
    const fallbackTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadAllData(true);
      }
    }, 15000);

    let channel = null;
    if (isSupabaseConfigured() && supabase && activeTenantId) {
      channel = supabase
        .channel(`waiter-sync-${activeTenantId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "restaurant_tables", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadAllData(true)
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "table_sessions", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadAllData(true)
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadAllData(true)
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "table_comandas", filter: `tenant_id=eq.${activeTenantId}` },
          () => loadAllData(true)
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
  }, [activeTenantId, loadAllData]);

  const isServiceFeeEnabled = settings?.table_service_fee_enabled === true;
  const serviceFeeRate = Number(settings?.table_service_fee_rate ?? 10);
  const defaultFeeIncluded =
    settings?.table_service_fee_default_included === true ||
    settings?.payment_methods?.table_service_fee_default_included === true;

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

        const priorPayments = getSessionPaymentsList(activeSession);
        const priorPaidTotal = priorPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
        const remainingBalance = Math.max(0, totalWithFee - priorPaidTotal);

        return {
          ...tbl,
          isOccupied,
          isBillRequested,
          activeSession: activeSession || null,
          tableOrders,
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
        };
      });
  }, [tables, sessions, orders, nowTick, isServiceFeeEnabled, defaultFeeIncluded, serviceFeeRate]);

  const selectedTable = useMemo(
    () => enrichedTables.find((t) => t.id === selectedTableId) || null,
    [enrichedTables, selectedTableId]
  );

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
      let newSession = null;

      if (isSupabaseConfigured() && supabase) {
        const { data, error, offlineQueued } = await runRpcWithOfflineQueue("open_table_session", {
          p_tenant_id: activeTenantId,
          p_table_id: openModalTable.id,
          p_customer_name: initialComanda,
          p_customer_phone: null,
          p_people_count: 1,
        });
        if (error) {
          newSession = await TableSession.create({
            tenant_id: activeTenantId,
            table_id: openModalTable.id,
            table_number: openModalTable.table_number,
            customer_name: initialComanda,
            customer_phone: "",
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
          customer_phone: "",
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
    const nextIdx = (selectedTable.comandasList?.length || 0) + 1;
    const finalName = newComandaName.trim() || `Comanda ${String(nextIdx).padStart(2, "0")}`;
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
      await TableSession.update(sess.id, { payment_details: updatedDetails });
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

  const handleRegisterPartialPayment = async () => {
    if (!selectedTable?.activeSession?.id) return;
    const amt = Number(String(partialAmountInput || "").replace(",", "."));
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Informe um valor válido para o pagamento parcial.");
      return;
    }
    const maxPayable = Math.max(
      0,
      selectedTable.remainingBalance - (Number(String(closeDiscount || "0").replace(",", ".")) || 0)
    );
    if (amt > maxPayable + 0.01) {
      toast.warning(`Valor excede o saldo restante (R$ ${formatMoney(maxPayable)}).`);
      return;
    }

    setIsClosingTable(true);
    try {
      const targetSession = selectedTable.activeSession;
      const cashGivenNum = closePaymentMethod === "dinheiro" && closeCashGiven
        ? Number(String(closeCashGiven).replace(",", "."))
        : null;
      const changeVal = cashGivenNum && cashGivenNum > amt ? cashGivenNum - amt : 0;

      const newPayRecord = {
        id: `pay_${Date.now()}_waiter`,
        amount: amt,
        method: closePaymentMethod,
        method_label: getWaiterPaymentLabel(closePaymentMethod),
        customer_name: selectedComandaName || targetSession.customer_name || null,
        notes: `Lançado por Garçom: ${waiterName}`,
        cash_given: cashGivenNum,
        change_amount: changeVal,
        created_at: new Date().toISOString(),
      };

      const updatedPayments = [...(selectedTable.priorPayments || []), newPayRecord];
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
      const totalAmount = Math.max(0, selectedTable.subtotal + serviceFeeVal - discountVal);

      const priorPayments = selectedTable.priorPayments || [];
      const priorPaidTotal = priorPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const remainingToSettle = Math.max(0, totalAmount - priorPaidTotal);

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

      if (isSupabaseConfigured() && supabase) {
        if (isRealSession) {
          const { data: closeRes, error: closeErr, offlineQueued } = await runRpcWithOfflineQueue(
            "close_table_session",
            {
              p_tenant_id: activeTenantId,
              p_session_id: targetSessionId,
              p_payment_method: finalMethod,
              p_payment_details: finalPaymentDetails,
              p_service_fee: serviceFeeVal,
              p_discount: discountVal,
            },
            { tenant_id: activeTenantId }
          );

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
      setIsCloseTableOpen(false);
      setIsPreBillOpen(false);
      setCloseDiscount("");
      setCloseCashGiven("");
      setPartialAmountInput("");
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
    toast.info("Nenhuma impressora conectada neste aparelho — solicite a impressão no caixa.");
  };

  const handleTransferTable = async (e) => {
    e?.preventDefault();
    if (!selectedTable || !transferTargetId) return;
    const targetTbl = enrichedTables.find((t) => t.id === transferTargetId);
    if (!targetTbl) return;

    setIsTransferring(true);
    try {
      if (selectedTable.activeSession?.id) {
        await TableSession.update(selectedTable.activeSession.id, {
          table_id: targetTbl.id,
          table_number: String(targetTbl.table_number),
        });
      }
      for (const ord of selectedTable.tableOrders) {
        await Order.update(ord.id, { table_number: String(targetTbl.table_number) }).catch(() => {});
      }
      await RestaurantTable.update(selectedTable.id, { status: "available" });
      await RestaurantTable.update(targetTbl.id, {
        status: selectedTable.isBillRequested ? "bill_requested" : "occupied",
      });

      toast.success(`Mesa ${selectedTable.table_number} transferida para Mesa ${targetTbl.table_number}!`);
      setIsTransferOpen(false);
      setTransferTargetId("");
      setSelectedTableId(targetTbl.id);
      await loadAllData(true);
    } catch (err) {
      console.error("[WaiterPage] Erro ao transferir mesa:", err);
      toast.error("Erro ao transferir mesa.");
    } finally {
      setIsTransferring(false);
    }
  };

  const addProductToCart = (prod) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { ...prod, qty: 1, notes: "" }];
    });
  };

  const updateCartQty = (prodId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === prodId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const updateCartNotes = (prodId, notes) => {
    setCart((prev) => prev.map((item) => (item.id === prodId ? { ...item, notes } : item)));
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
        items: stampOrderItemsWithSectors(
          cart.map((item) => {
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
              additionals: [],
              notes: item.notes || "",
            };
          }),
          { sectors: productionSectors, products, categories }
        ),
      };

      const createdOrder = await Order.create(orderData);
      if (createdOrder) {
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

  const storeName = settings?.restaurant_name || tenant?.name || "PedeMuleke";
  const occupiedCount = enrichedTables.filter((t) => t.isOccupied).length;
  const availableCount = enrichedTables.length - occupiedCount;
  const billCount = enrichedTables.filter((t) => t.isBillRequested).length;
  const freeTablesForTransfer = enrichedTables.filter(
    (t) => !t.isOccupied && t.id !== selectedTable?.id
  );

  return (
    <div
      className="min-h-screen bg-[#F7F9F8] flex flex-col pb-24"
      style={{ fontFamily: "'Adyen', Helvetica, Arial, sans-serif" }}
    >
      {/* Header Padronizado PedeMuleke */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200/90 px-4 py-3 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {viewMode !== "tables" ? (
            <button
              type="button"
              onClick={() => {
                if (viewMode === "catalog") setViewMode("table_detail");
                else setViewMode("tables");
              }}
              className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-stone-700" />
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-xs">
              <UtensilsCrossed className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold text-stone-900 truncate leading-tight">
              {viewMode === "tables"
                ? storeName
                : viewMode === "table_detail" && selectedTable
                ? `Mesa ${selectedTable.table_number}`
                : selectedTable
                ? `Lançar — Mesa ${selectedTable.table_number}`
                : storeName}
            </h1>
            <p className="text-[11px] text-[#047857] font-semibold flex items-center gap-1.5 truncate">
              <span
                className={cn(
                  "w-2 h-2 rounded-full shrink-0",
                  realtimeConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                )}
                title={realtimeConnected ? "Conectado em tempo real" : "Sincronizando..."}
              />
              <UserCheck className="w-3 h-3 shrink-0" />
              <span>Garçom: {waiterName}</span>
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
            className="w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-stone-600 hover:bg-stone-50 cursor-pointer"
            title="Atualizar"
          >
            <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-rose-600 hover:bg-rose-50 cursor-pointer"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* VIEW 1: MAPA DE MESAS */}
      {viewMode === "tables" && (
        <main className="p-4 space-y-4 max-w-3xl mx-auto w-full">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Buscar mesa, setor ou cliente..."
              className="pl-10 h-11 rounded-2xl bg-white border-stone-200 text-sm shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-hide">
            {[
              { id: "all", label: `Todas (${enrichedTables.length})` },
              { id: "available", label: `Livres (${availableCount})` },
              { id: "occupied", label: `Ocupadas (${occupiedCount})` },
              ...(billCount > 0 ? [{ id: "bill_requested", label: `Conta (${billCount})` }] : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={cn(
                  "px-3.5 h-9 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border cursor-pointer",
                  filterStatus === tab.id
                    ? "bg-[#047857] text-white border-[#047857] shadow-xs"
                    : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-sm text-stone-500">Carregando mesas...</div>
          ) : filteredTables.length === 0 ? (
            <div className="py-16 text-center text-sm text-stone-500">
              Nenhuma mesa encontrada.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredTables.map((tbl) => (
                <button
                  key={tbl.id}
                  type="button"
                  onClick={() => handleTableClick(tbl)}
                  className={cn(
                    "p-3.5 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between min-h-[126px] shadow-2xs",
                    tbl.isBillRequested
                      ? "bg-purple-50/90 border-purple-300 hover:border-purple-400"
                      : tbl.isOccupied
                      ? "bg-amber-50/85 border-amber-300 hover:border-amber-400"
                      : "bg-white border-emerald-200 hover:border-[#047857]"
                  )}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-stone-400 block">
                        {tbl.label || "Salão"}
                      </span>
                      <span className="text-lg font-black text-stone-900 leading-tight">
                        Mesa {tbl.table_number}
                      </span>
                    </div>
                    <Badge
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 border-0 shrink-0",
                        tbl.isBillRequested
                          ? "bg-purple-200 text-purple-900"
                          : tbl.isOccupied
                          ? "bg-amber-200/80 text-amber-900"
                          : "bg-emerald-100 text-[#047857]"
                      )}
                    >
                      {tbl.isBillRequested ? "Conta" : tbl.isOccupied ? "Ocupada" : "Livre"}
                    </Badge>
                  </div>

                  <div className="mt-3 space-y-0.5">
                    {tbl.isOccupied ? (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-stone-600">
                          <span className="font-semibold truncate">
                            {tbl.activeSession?.customer_name || "Comanda aberta"}
                          </span>
                          {tbl.activeSession?.opened_at && (
                            <span className="flex items-center gap-0.5 text-stone-500 shrink-0">
                              <Clock className="w-3 h-3" />
                              {formatElapsed(tbl.activeSession.opened_at)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <p className="text-base font-black text-stone-950 tabular-nums">
                            R$ {formatMoney(tbl.totalWithFee)}
                          </p>
                          {tbl.hasReadyOrder ? (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-600 text-white animate-pulse">
                              Pronto!
                            </span>
                          ) : tbl.idleMinutes >= 15 ? (
                            <span
                              className={cn(
                                "text-[10px] font-bold px-1.5 py-0.5 rounded-md",
                                tbl.idleMinutes >= 30
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-amber-200/80 text-amber-900"
                              )}
                            >
                              Ociosa {formatDurationMinutes(tbl.idleMinutes)}
                            </span>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <p className="text-xs font-bold text-[#047857] flex items-center gap-1">
                        <Plus className="w-3.5 h-3.5" /> Abrir mesa
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>
      )}

      {/* VIEW 2: DETALHE DA MESA (Todas as ações do Salão) */}
      {viewMode === "table_detail" && selectedTable && (
        <main className="p-4 space-y-4 max-w-3xl mx-auto w-full">
          {/* Card Resumo + Ação Principal */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-stone-500 whitespace-nowrap">Total da Mesa</span>
                  {selectedTable.isBillRequested && (
                    <Badge className="bg-purple-100 text-purple-800 border-0 text-[10px] font-bold whitespace-nowrap">
                      Conta Solicitada
                    </Badge>
                  )}
                </div>
                <p className="text-2xl font-black text-stone-950 tabular-nums">
                  R$ {formatMoney(selectedTable.totalWithFee)}
                </p>
                {selectedTable.includeServiceFee && (
                  <p className="text-[11px] text-stone-500">
                    Subtotal R$ {formatMoney(selectedTable.subtotal)} + {serviceFeeRate}% (R${" "}
                    {formatMoney(selectedTable.serviceFeeAmount)})
                  </p>
                )}
              </div>
              <Button
                type="button"
                onClick={() => {
                  setCart([]);
                  setViewMode("catalog");
                }}
                className="h-11 px-4 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-sm cursor-pointer shadow-xs shrink-0"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Lançar Itens
              </Button>
            </div>

            {/* Ações rápidas do Salão */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setIsTransferOpen(true)}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 text-[11px] font-bold text-stone-700 cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4 text-stone-600" />
                <span>Trocar Mesa</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPreBillOpen(true)}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 text-[11px] font-bold text-stone-700 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-stone-600" />
                <span>Pré-Conta</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseDiscount("");
                  setIsCloseTableOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-emerald-200 bg-emerald-50 text-[11px] font-bold text-[#047857] hover:bg-emerald-100 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Fechar Mesa</span>
              </button>
            </div>

            {/* Taxa de Serviço 10% (somente quando habilitada nas configurações da loja) */}
            {isServiceFeeEnabled && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-200/80">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
                  <Percent className="w-4 h-4 text-[#047857]" />
                  <span>Incluir {serviceFeeRate}% do Garçom</span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleServiceFee}
                  className={cn(
                    "px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors",
                    selectedTable.includeServiceFee
                      ? "bg-[#047857] text-white"
                      : "bg-white border border-stone-300 text-stone-600"
                  )}
                >
                  {selectedTable.includeServiceFee ? "Ativo" : "Dispensado"}
                </button>
              </div>
            )}
          </div>

          {/* Comandas / Pessoas na Mesa */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Comandas na Mesa ({selectedTable.comandasList.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setNewComandaName("");
                  setIsAddComandaOpen(true);
                }}
                className="text-xs font-bold text-[#047857] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nova Comanda
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedTable.comandasList.map((cName) => {
                const isSelected = selectedComandaName === cName;
                const personInfo = selectedTable.byPerson.find(
                  (p) => p.name.toLowerCase() === cName.toLowerCase()
                );
                return (
                  <button
                    key={cName}
                    type="button"
                    onClick={() => setSelectedComandaName(cName)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5",
                      isSelected
                        ? "bg-[#047857] text-white border-[#047857]"
                        : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                    )}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{cName}</span>
                    {personInfo && (
                      <span className={cn("tabular-nums", isSelected ? "text-emerald-100" : "text-stone-500")}>
                        • R$ {formatMoney(personInfo.total)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Divisão rápida por pessoas */}
          {selectedTable.totalWithFee > 0 && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between gap-3 shadow-2xs">
              <div>
                <p className="text-xs font-bold text-stone-700">Dividir conta igualitária</p>
                <p className="text-xs text-stone-500">
                  Por pessoa:{" "}
                  <strong className="text-stone-950 tabular-nums">
                    R$ {formatMoney(selectedTable.totalWithFee / Math.max(1, splitPeople))}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSplitPeople((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 rounded-lg bg-stone-100 flex items-center justify-center font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="w-6 text-center text-sm font-black tabular-nums">{splitPeople}</span>
                <button
                  type="button"
                  onClick={() => setSplitPeople((p) => Math.min(30, p + 1))}
                  className="w-8 h-8 rounded-lg bg-stone-100 flex items-center justify-center font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Lista de Pedidos Lançados */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 px-1">
              Pedidos lançados ({selectedTable.tableOrders.length})
            </h2>
            {selectedTable.tableOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
                Nenhum item lançado nesta mesa ainda.
              </div>
            ) : (
              selectedTable.tableOrders.map((ord) => {
                const statusBadgeMap = {
                  pendente: { label: "Pendente", cls: "bg-amber-100 text-amber-800" },
                  confirmado: { label: "Confirmado", cls: "bg-sky-100 text-sky-800" },
                  preparando: { label: "Preparando", cls: "bg-indigo-100 text-indigo-800" },
                  pronto: { label: "Pronto!", cls: "bg-emerald-600 text-white" },
                  entregue: { label: "Entregue", cls: "bg-stone-100 text-stone-600" },
                };
                const stMeta = statusBadgeMap[ord.status] || {
                  label: ord.status || "Lançado",
                  cls: "bg-stone-100 text-stone-700",
                };
                return (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-stone-800 flex-wrap">
                      <span>{ord.customer_name || "Comanda"}</span>
                      <Badge className={cn("border-0 text-[10px] font-bold", stMeta.cls)}>
                        {stMeta.label}
                      </Badge>
                      {ord.waiter_name && (
                        <Badge className="bg-emerald-50 text-[#047857] border border-emerald-200 text-[10px]">
                          Garçom: {ord.waiter_name}
                        </Badge>
                      )}
                    </div>
                    <span className="font-black text-stone-900 tabular-nums">
                      R$ {formatMoney(ord.total_amount ?? ord.total ?? 0)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {(Array.isArray(ord.items) ? ord.items : []).map((it, idx) => (
                      <div key={idx} className="text-xs text-stone-600 flex justify-between gap-2">
                        <span>
                          <strong>{it.quantity || 1}x</strong> {it.product_name || it.name}
                          {it.notes ? ` (${it.notes})` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </main>
      )}

      {/* VIEW 3: CATÁLOGO RÁPIDO MOBILE */}
      {viewMode === "catalog" && selectedTable && (
        <main className="p-4 space-y-3 max-w-3xl mx-auto w-full">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-950">
              Comanda ativa: <strong>{selectedComandaName || "Comanda 01"}</strong>
            </span>
            <span className="text-[#047857] font-bold">Garçom: {waiterName}</span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Buscar produto..."
              className="pl-10 h-11 rounded-2xl bg-white border-stone-200 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <button
              type="button"
              onClick={() => setSelectedCatId("all")}
              className={cn(
                "px-3.5 h-8 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer",
                selectedCatId === "all"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200"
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
                  "px-3.5 h-8 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer",
                  selectedCatId === cat.id
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white text-stone-600 border-stone-200"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredProducts.map((prod) => {
              const inCart = cart.find((c) => c.id === prod.id);
              return (
                <div
                  key={prod.id}
                  className={cn(
                    "rounded-2xl border p-3 flex flex-col gap-2.5 shadow-2xs transition-all",
                    inCart
                      ? "bg-emerald-50/40 border-[#047857] ring-1 ring-[#047857]/15"
                      : "bg-white border-stone-200 hover:border-stone-300"
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200/70 shrink-0 flex items-center justify-center relative">
                      {prod.image_url ? (
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UtensilsCrossed className="w-6 h-6 text-stone-300" />
                      )}
                      {inCart && (
                        <span className="absolute top-1 left-1 min-w-[20px] h-5 px-1.5 rounded-full bg-[#047857] text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                          {inCart.qty}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-extrabold text-stone-900 line-clamp-1">
                        {prod.name}
                      </p>
                      {prod.description && (
                        <p className="text-[11px] text-stone-500 line-clamp-1">
                          {prod.description}
                        </p>
                      )}
                      <p className="text-sm font-black text-[#047857] tabular-nums pt-0.5">
                        R$ {formatMoney(prod.price)}
                      </p>
                    </div>

                    {inCart ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, -1)}
                          className="w-9 h-9 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 flex items-center justify-center cursor-pointer shadow-2xs"
                        >
                          <Minus className="w-4 h-4 text-stone-700" />
                        </button>
                        <span className="w-6 text-center text-sm font-black tabular-nums text-stone-900">
                          {inCart.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, 1)}
                          className="w-9 h-9 rounded-xl bg-[#047857] hover:bg-[#036348] text-white flex items-center justify-center cursor-pointer shadow-xs"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => addProductToCart(prod)}
                        className="h-9 px-3.5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shrink-0 shadow-xs"
                      >
                        <Plus className="w-4 h-4 mr-1" /> Adicionar
                      </Button>
                    )}
                  </div>

                  {inCart && (
                    <Input
                      value={inCart.notes || ""}
                      onChange={(e) => updateCartNotes(prod.id, e.target.value)}
                      placeholder="Observação (ex: sem cebola, bem passado)..."
                      className="h-8 text-xs rounded-lg bg-stone-50 border-stone-200"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* Barra fixa inferior para enviar pedido */}
      {viewMode === "catalog" && cartCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-stone-200 p-3 shadow-lg">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-stone-500">
                {cartCount} {cartCount === 1 ? "item" : "itens"} • Mesa {selectedTable?.table_number}
              </p>
              <p className="text-base font-black text-stone-950 tabular-nums">
                R$ {formatMoney(cartTotal)}
              </p>
            </div>
            <Button
              type="button"
              onClick={handleSendOrder}
              disabled={isSubmitting}
              className="h-11 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-sm cursor-pointer shadow-sm"
            >
              <Send className="w-4 h-4 mr-2" />
              {isSubmitting ? "Enviando..." : "Enviar p/ Cozinha"}
            </Button>
          </div>
        </div>
      )}

      {/* Modal Abrir Mesa Livre */}
      <Dialog open={Boolean(openModalTable)} onOpenChange={(o) => !o && setOpenModalTable(null)}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              Abrir Mesa {openModalTable?.table_number}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => handleOpenTable(e, true)} className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Nome do Cliente / Comanda (Opcional)
              </label>
              <Input
                value={openCustomerName}
                onChange={(e) => setOpenCustomerName(e.target.value)}
                placeholder="Ex: João ou Comanda 01"
                className="h-11 rounded-xl text-sm"
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                disabled={isOpeningTable}
                className="w-full h-11 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
              >
                {isOpeningTable ? "Abrindo..." : "Abrir e Lançar Pedido"}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenModalTable(null)}
                  className="h-10 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isOpeningTable}
                  onClick={(e) => handleOpenTable(e, false)}
                  className="h-10 rounded-xl font-bold cursor-pointer"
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
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">Nova Comanda na Mesa</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddComanda} className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Nome da Pessoa / Comanda
              </label>
              <Input
                value={newComandaName}
                onChange={(e) => setNewComandaName(e.target.value)}
                placeholder="Ex: Maria, Comanda 02..."
                className="h-11 rounded-xl text-sm"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddComandaOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
              >
                Adicionar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Pré-Conta Visual na Tela */}
      <Dialog open={isPreBillOpen} onOpenChange={setIsPreBillOpen}>
        <DialogContent className="max-w-sm rounded-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              Pré-Conta — Mesa {selectedTable?.table_number}
            </DialogTitle>
          </DialogHeader>
          {selectedTable && (
            <div className="space-y-3 overflow-y-auto pr-1 text-xs">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3 space-y-1">
                <p className="font-extrabold text-stone-900 uppercase">{storeName}</p>
                <p className="text-stone-600">Garçom: <strong>{waiterName}</strong></p>
                <p className="text-stone-500">
                  Comandas: {selectedTable.comandasList.join(", ") || "Comanda 01"}
                </p>
              </div>

              <div className="border border-stone-200 rounded-2xl p-3 space-y-2 bg-white">
                <p className="font-bold text-stone-500 uppercase text-[10px] tracking-wider">
                  Itens Consumidos
                </p>
                {selectedTable.tableOrders.length === 0 ? (
                  <p className="text-stone-400">Nenhum item lançado.</p>
                ) : (
                  <div className="space-y-1.5 divide-y divide-stone-100">
                    {selectedTable.tableOrders.flatMap((o) =>
                      (Array.isArray(o.items) ? o.items : []).map((it, idx) => {
                        const q = it.quantity || 1;
                        const sub = Number(it.subtotal || (it.price || 0) * q);
                        return (
                          <div key={`${o.id}-${idx}`} className="pt-1.5 first:pt-0 flex justify-between gap-2">
                            <span className="text-stone-800">
                              <strong>{q}x</strong> {it.product_name || it.name}
                            </span>
                            <span className="font-bold text-stone-900 tabular-nums shrink-0">
                              R$ {formatMoney(sub)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                <div className="border-t border-dashed border-stone-300 pt-2 space-y-1">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold">R$ {formatMoney(selectedTable.subtotal)}</span>
                  </div>
                  {selectedTable.includeServiceFee && (
                    <div className="flex justify-between text-stone-600">
                      <span>Taxa de Serviço ({serviceFeeRate}%)</span>
                      <span className="tabular-nums font-semibold">R$ {formatMoney(selectedTable.serviceFeeAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-black text-stone-950 pt-1">
                    <span>TOTAL</span>
                    <span className="tabular-nums">R$ {formatMoney(selectedTable.totalWithFee)}</span>
                  </div>
                  {splitPeople > 1 && (
                    <div className="flex justify-between text-emerald-700 font-bold pt-0.5">
                      <span>Dividido por {splitPeople} pessoas</span>
                      <span className="tabular-nums">
                        R$ {formatMoney(selectedTable.totalWithFee / splitPeople)} / cada
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrintPreBill}
                  className="h-10 rounded-xl font-bold cursor-pointer"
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
                  className="h-10 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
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
                  className="w-full h-9 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
                >
                  Apenas avisar caixa (Pedir Conta)
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Fechar & Liberar Mesa (Padrão PDV / Saipos Profissional) */}
      <Dialog
        open={isCloseTableOpen}
        onOpenChange={(open) => {
          setIsCloseTableOpen(open);
          if (!open) {
            setCloseMode("full");
            setShowDiscountInput(false);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-3xl p-0 overflow-hidden max-h-[92vh] flex flex-col">
          {selectedTable && (() => {
            const discountNum = Math.max(0, Number(String(closeDiscount || "0").replace(",", ".")) || 0);
            const totalWithDiscount = Math.max(0, selectedTable.totalWithFee - discountNum);
            const remainingNow = Math.max(0, totalWithDiscount - (selectedTable.priorPaidTotal || 0));
            const cashGivenNum = Number(String(closeCashGiven || "0").replace(",", ".")) || 0;
            const changePreview = closePaymentMethod === "dinheiro" && cashGivenNum > remainingNow
              ? cashGivenNum - remainingNow
              : 0;

            return (
              <>
                <div className="bg-stone-900 text-white px-5 pt-5 pb-4 space-y-3">
                  <DialogHeader className="text-left space-y-0.5 pr-8">
                    <DialogTitle className="text-base font-extrabold text-white tracking-tight">
                      Fechar Mesa {selectedTable.table_number}
                    </DialogTitle>
                    <p className="text-xs text-stone-400">
                      {selectedTable.activeSession?.customer_name || "Comanda 01"} • Garçom: {waiterName}
                    </p>
                  </DialogHeader>

                  <div className="bg-white/10 border border-white/10 rounded-2xl p-3.5 flex items-end justify-between gap-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider font-bold text-emerald-300 block">
                        Saldo a Receber
                      </span>
                      <span className="text-3xl font-black tracking-tight tabular-nums leading-none mt-1 block">
                        R$ {formatMoney(remainingNow)}
                      </span>
                    </div>
                    <div className="text-right text-[11px] text-stone-300 space-y-0.5 tabular-nums">
                      <div>Consumo: R$ {formatMoney(selectedTable.subtotal)}</div>
                      {selectedTable.includeServiceFee && (
                        <div>Taxa ({serviceFeeRate}%): R$ {formatMoney(selectedTable.serviceFeeAmount)}</div>
                      )}
                      {selectedTable.priorPaidTotal > 0 && (
                        <div className="text-emerald-300 font-bold">
                          Pago: -R$ {formatMoney(selectedTable.priorPaidTotal)}
                        </div>
                      )}
                      {discountNum > 0 && (
                        <div className="text-amber-300 font-bold">
                          Desc.: -R$ {formatMoney(discountNum)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (closeMode === "partial") {
                      handleRegisterPartialPayment();
                    } else {
                      handleCloseAndReleaseTable(e);
                    }
                  }}
                  className="p-5 space-y-4 overflow-y-auto flex-1 bg-white"
                >
                  {selectedTable.priorPayments?.length > 0 && (
                    <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3 space-y-1.5 text-xs">
                      <p className="font-extrabold text-emerald-950 text-[11px] uppercase tracking-wider">
                        Pagamentos Registrados ({selectedTable.priorPayments.length})
                      </p>
                      {selectedTable.priorPayments.map((p, idx) => (
                        <div key={p.id || idx} className="flex justify-between text-emerald-900">
                          <span className="truncate pr-2">
                            {p.method_label || getWaiterPaymentLabel(p.method)}
                            {p.customer_name ? ` • ${p.customer_name}` : ""}
                          </span>
                          <span className="font-bold tabular-nums shrink-0">R$ {formatMoney(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {remainingNow > 0 && (
                    <>
                      {selectedTable.activeSession?.id && (
                        <div className="grid grid-cols-2 p-1 rounded-2xl bg-stone-100 border border-stone-200/80">
                          <button
                            type="button"
                            onClick={() => setCloseMode("full")}
                            className={cn(
                              "h-9 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                              closeMode === "full"
                                ? "bg-white text-stone-950 shadow-2xs"
                                : "text-stone-500 hover:text-stone-800"
                            )}
                          >
                            Quitar Tudo
                          </button>
                          <button
                            type="button"
                            onClick={() => setCloseMode("partial")}
                            className={cn(
                              "h-9 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
                              closeMode === "partial"
                                ? "bg-white text-stone-950 shadow-2xs"
                                : "text-stone-500 hover:text-stone-800"
                            )}
                          >
                            Pagamento Parcial
                          </button>
                        </div>
                      )}

                      {closeMode === "partial" && (
                        <div className="space-y-2 bg-stone-50 border border-stone-200 rounded-2xl p-3">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-stone-700">
                              Valor do Pagamento Parcial (R$)
                            </label>
                            <div className="flex items-center gap-1">
                              {[2, 3, 4].map((div) => (
                                <button
                                  key={div}
                                  type="button"
                                  onClick={() =>
                                    setPartialAmountInput((remainingNow / div).toFixed(2).replace(".", ","))
                                  }
                                  className="px-2 py-0.5 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                                >
                                  1/{div}
                                </button>
                              ))}
                            </div>
                          </div>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={partialAmountInput}
                            onChange={(e) => setPartialAmountInput(e.target.value)}
                            placeholder={`Ex: ${formatMoney(remainingNow / 2)}`}
                            className="h-11 rounded-xl text-base font-black text-center bg-white"
                          />
                        </div>
                      )}

                      <div>
                        <label className="text-[11px] font-extrabold uppercase tracking-wider text-stone-500 block mb-2">
                          Forma de Pagamento
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {WAITER_PAYMENT_METHODS.map((pm) => {
                            const Icon = pm.icon;
                            const isActive = closePaymentMethod === pm.id;
                            return (
                              <button
                                key={pm.id}
                                type="button"
                                onClick={() => setClosePaymentMethod(pm.id)}
                                className={cn(
                                  "h-11 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2",
                                  pm.fullWidth && "col-span-2",
                                  isActive
                                    ? "bg-[#047857] text-white border-[#047857] shadow-xs"
                                    : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                                )}
                              >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span>{pm.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {closePaymentMethod === "dinheiro" && (
                        <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-bold text-stone-700">
                              Valor Recebido (Troco)
                            </label>
                            <div className="flex items-center gap-1">
                              {[
                                { label: "Exato", val: remainingNow },
                                { label: "R$ 50", val: 50 },
                                { label: "R$ 100", val: 100 },
                              ].map((q) => (
                                <button
                                  key={q.label}
                                  type="button"
                                  onClick={() => setCloseCashGiven(Number(q.val).toFixed(2).replace(".", ","))}
                                  className="px-2 py-0.5 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                                >
                                  {q.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={closeCashGiven}
                            onChange={(e) => setCloseCashGiven(e.target.value)}
                            placeholder={`Ex: ${formatMoney(Math.ceil(remainingNow))}`}
                            className="h-10 rounded-xl text-sm font-bold bg-white"
                          />
                          {changePreview > 0 && (
                            <div className="flex justify-between items-center text-xs font-extrabold text-[#047857] pt-0.5">
                              <span>Troco a devolver:</span>
                              <span className="tabular-nums text-sm">R$ {formatMoney(changePreview)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {closeMode === "full" && (
                        <div>
                          {!showDiscountInput ? (
                            <button
                              type="button"
                              onClick={() => setShowDiscountInput(true)}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-stone-900 cursor-pointer"
                            >
                              <Tag className="w-3.5 h-3.5" /> Adicionar desconto
                            </button>
                          ) : (
                            <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl p-2.5">
                              <Tag className="w-4 h-4 text-stone-400 shrink-0" />
                              <Input
                                type="text"
                                inputMode="decimal"
                                value={closeDiscount}
                                onChange={(e) => setCloseDiscount(e.target.value)}
                                placeholder="Desconto em R$ (ex: 5,00)"
                                className="h-9 rounded-lg text-sm bg-white border-stone-200"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setCloseDiscount("");
                                  setShowDiscountInput(false);
                                }}
                                className="text-xs font-bold text-stone-500 px-2 cursor-pointer"
                              >
                                Limpar
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-stone-100">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCloseTableOpen(false)}
                      className="h-11 rounded-xl font-bold cursor-pointer"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={isClosingTable || (closeMode === "partial" && !partialAmountInput)}
                      className="h-11 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-extrabold cursor-pointer shadow-sm"
                    >
                      {isClosingTable
                        ? "Processando..."
                        : closeMode === "partial"
                        ? "Registrar Parcial"
                        : "Confirmar e Liberar"}
                    </Button>
                  </div>
                </form>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Modal Trocar / Transferir Mesa */}
      <Dialog open={isTransferOpen} onOpenChange={setIsTransferOpen}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black">
              Transferir Mesa {selectedTable?.table_number}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTransferTable} className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Escolha a mesa livre de destino
              </label>
              <select
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm bg-white"
              >
                <option value="">Selecione uma mesa...</option>
                {freeTablesForTransfer.map((t) => (
                  <option key={t.id} value={t.id}>
                    Mesa {t.table_number} ({t.label || "Salão"})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsTransferOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!transferTargetId || isTransferring}
                className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
              >
                {isTransferring ? "Transferindo..." : "Confirmar Troca"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
