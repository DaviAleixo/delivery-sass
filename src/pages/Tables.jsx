import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getActiveTenantId, invalidateCache } from "@/entities/storage";
import { runRpcWithOfflineQueue, dispatchToLocalSpoolerHub } from "@/lib/offlineSync";
import { isRealtimeChannelActive } from "@/lib/realtimeHub";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";
import { Order } from "@/entities/Order";
import { Settings as SettingsEntity } from "@/entities/Settings";
import { Product } from "@/entities/Product";
import { Category } from "@/entities/Category";
import { ProductionSector } from "@/entities/ProductionSector";
import { stampOrderItemsWithSectors } from "@/utils/sectorUtils";
import { appConfirm } from "@/components/ui/ConfirmDialogHost";
import { 
  UtensilsCrossed, 
  Plus, 
  Search, 
  QrCode, 
  Receipt, 
  User,
  CheckCircle2, 
  Printer, 
  Trash2, 
  Sparkles, 
  Layers, 
  CreditCard, 
  Banknote, 
  X, 
  ShoppingBag,
  Flame,
  ChevronRight,
  ExternalLink,
  Copy,
  Check,
  Clock,
  Gift
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCashSession } from "@/hooks/useCashSession";
import { useFifoPrintQueue } from "@/hooks/useFifoPrintQueue";
import TableCustomerLinkField from "@/components/tables/TableCustomerLinkField";
import TablePartialComandasSelector, {
  computePartialComandaBreakdown,
  resolveUniqueComandaName,
} from "@/components/tables/TablePartialComandasSelector";
import CashSessionBanner from "@/components/admin/cash/CashSessionBanner";
import OpenCashModal from "@/components/admin/cash/OpenCashModal";

export const PAYMENT_METHODS = [
  { id: "dinheiro", label: "Dinheiro", icon: Banknote },
  { id: "pix", label: "Pix", icon: QrCode },
  { id: "cartao_debito", label: "Cartão Débito", icon: CreditCard },
  { id: "cartao_credito", label: "Cartão Crédito", icon: CreditCard },
  { id: "vale_refeicao", label: "Vale Refeição", icon: Receipt },
];

export const getPaymentMethodLabel = (methodKey) => {
  const m = String(methodKey || "").toLowerCase();
  if (m === "dinheiro" || m === "cash") return "Dinheiro";
  if (m === "pix") return "Pix";
  if (m === "cartao_debito" || m === "debito" || m === "debit") return "Cartão Débito";
  if (m === "cartao_credito" || m === "credito" || m === "credit") return "Cartão Crédito";
  if (m === "vale_refeicao" || m === "vale" || m === "refeicao" || m === "voucher") return "Vale Refeição";
  if (m.startsWith("multiplo")) return "Múltiplos Meios";
  return methodKey || "Outro";
};

export const getSessionPaymentsList = (session) => {
  if (!session) return [];
  const details = session.payment_details;
  if (!details) return [];
  if (Array.isArray(details)) return details;
  if (Array.isArray(details.payments)) return details.payments;
  if (typeof details === "string") {
    try {
      const parsed = JSON.parse(details);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed?.payments)) return parsed.payments;
    } catch {
      return [];
    }
  }
  return [];
};

export const getNextComandaName = (existingNames = []) => {
  const safeList = Array.isArray(existingNames) ? existingNames.filter(Boolean) : [];
  let highestNum = 0;
  safeList.forEach(name => {
    const match = String(name || "").match(/comanda\s*(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > highestNum) {
        highestNum = num;
      }
    }
  });
  return `Comanda ${Math.max(highestNum, safeList.length) + 1}`;
};

export default function TablesPage() {
  const navigate = useNavigate();
  const [tables, setTables] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [comandas, setComandas] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productionSectors, setProductionSectors] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // 'all' | 'available' | 'occupied' | 'bill_requested'

  // Modals state
  const [selectedTable, setSelectedTable] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [isComandaDrawerOpen, setIsComandaDrawerOpen] = useState(false);
  const [isOpenTableModalOpen, setIsOpenTableModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isAddTableModalOpen, setIsAddTableModalOpen] = useState(false);
  const [addTableMode, setAddTableMode] = useState("single");
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isSettlementModalOpen, setIsSettlementModalOpen] = useState(false);
  const [isPrintPreBillOpen, setIsPrintPreBillOpen] = useState(false);
  const [showOpenCashModal, setShowOpenCashModal] = useState(false);
  const [pendingCashAction, setPendingCashAction] = useState(null);

  const cashSession = useCashSession();
  const { manualPrintOrder, enqueueOrders } = useFifoPrintQueue();

  const handleReprintTableOrder = (ord, roundNumber) => {
    if (!ord) return;
    const roundLabel = roundNumber ? `Rodada #${roundNumber}` : `Pedido #${String(ord.id).slice(-4).toUpperCase()}`;
    const reprintOrder = {
      ...ord,
      notes: ord.notes
        ? `[2a VIA - ${roundLabel}] ${ord.notes}`
        : `[2a VIA / REIMPRESSAO - ${roundLabel}]`,
    };
    manualPrintOrder(reprintOrder);
  };

  // Open Table Form State
  const [openCustomerName, setOpenCustomerName] = useState("");
  const [openCustomerPhone, setOpenCustomerPhone] = useState("");
  const [isOpeningTable, setIsOpeningTable] = useState(false);

  // Add Table Form State
  const [newTableNumber, setNewTableNumber] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState(4);
  const [isAddingTable, setIsAddingTable] = useState(false);

  // Batch Generation Form State
  const [batchCount, setBatchCount] = useState(10);
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);

  // Quick Order Item Addition inside Comanda
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [itemSearch, setItemSearch] = useState("");
  const [quickCart, setQuickCart] = useState([]);
  const [isSubmittingQuickOrder, setIsSubmittingQuickOrder] = useState(false);

  // Settlement / Payment Form State
  const [includeServiceFee, setIncludeServiceFee] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [showDiscountField, setShowDiscountField] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("dinheiro");
  const [cashGiven, setCashGiven] = useState("");
  const [isClosingSession, setIsClosingSession] = useState(false);
  const [partialPaymentAmount, setPartialPaymentAmount] = useState("");
  const [partialPayerName, setPartialPayerName] = useState("");
  const [partialNotes, setPartialNotes] = useState("");
  const [isRegisteringPartial, setIsRegisteringPartial] = useState(false);

  const [comandaViewMode, setComandaViewMode] = useState("by_person"); // 'by_person' | 'summary' | 'rounds'
  const [quickOrderPersonName, setQuickOrderPersonName] = useState("");
  const [_preBillViewMode, _setPreBillViewMode] = useState("by_person"); // 'by_person' | 'items'
  const [isCopiedSummary, setIsCopiedSummary] = useState(false);
  const [isPrintingPreBill, setIsPrintingPreBill] = useState(false);

  // Sub-Comandas por Mesa
  const [isAddComandaModalOpen, setIsAddComandaModalOpen] = useState(false);
  const [newComandaName, setNewComandaName] = useState("");
  const [suggestedComandaName, setSuggestedComandaName] = useState("Comanda 1");
  const [settlingComanda, setSettlingComanda] = useState(null); // Objeto da comanda que está sendo quitada individualmente
  const [preBillFilterPerson, setPreBillFilterPerson] = useState(null); // Nome da comanda para pré-conta individual (ou null para a mesa toda)
  const [settleCustomerPhone, setSettleCustomerPhone] = useState("");
  const [settleCustomerName, setSettleCustomerName] = useState("");
  const [settleCustomerData, setSettleCustomerData] = useState(null);
  const [useCashbackOnSettle, setUseCashbackOnSettle] = useState(false);

  // Abas do Modal de Pagamento: individual | shared | split
  const [settlementTab, setSettlementTab] = useState("individual");
  const [splitParts, setSplitParts] = useState(2);
  const [sharedAllocations, setSharedAllocations] = useState({});
  const [partialComandaSelections, setPartialComandaSelections] = useState({});

  // Configuração da taxa de serviço da mesa
  const isServiceFeeEnabled = settings?.table_service_fee_enabled === true;
  const isServiceFeeDefaultIncluded = isServiceFeeEnabled;
  const serviceFeeRate = Number(settings?.table_service_fee_rate ?? 10);
  const serviceFeeMultiplier = serviceFeeRate / 100;

  // Preferência em tempo real da taxa de serviço por mesa/sessão aberta
  const [tableServiceFeePrefs, setTableServiceFeePrefs] = useState(() => {
    try {
      const saved = localStorage.getItem("pedemuleke_table_fee_prefs");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const setTableServiceFeePref = (tableObj, included) => {
    if (!tableObj) return;
    const key = tableObj.activeSession?.id || tableObj.id;
    if (!key) return;
    const nextBool = Boolean(included);
    setTableServiceFeePrefs((prev) => {
      const next = { ...prev, [key]: nextBool };
      try {
        localStorage.setItem("pedemuleke_table_fee_prefs", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (selectedTable && (selectedTable.id === tableObj.id || selectedTable.activeSession?.id === tableObj.activeSession?.id)) {
      setIncludeServiceFee(nextBool);
    }

    const sess = tableObj.activeSession;
    if (sess?.id && !String(sess.id).startsWith("virtual_")) {
      const updatedDetails = {
        ...(typeof sess.payment_details === "object" && !Array.isArray(sess.payment_details)
          ? sess.payment_details
          : {}),
        service_fee_included: nextBool,
      };
      setSessions((prev) =>
        prev.map((s) => (s.id === sess.id ? { ...s, payment_details: updatedDetails } : s))
      );
      TableSession.update(sess.id, { payment_details: updatedDetails })
        .then(() => {
          invalidateCache("table_sessions");
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
          }
        })
        .catch((err) => console.warn("Erro ao sincronizar taxa de serviço na sessão:", err));
    }
  };

  // Timer para atualizar cronômetros das mesas a cada 30 segundos em tempo real
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Load Data
  const loadAllData = async (includeStatic = true) => {
    try {
      if (includeStatic) {
        invalidateCache("restaurant_tables");
        invalidateCache("table_sessions");
        invalidateCache("orders");
      }
      const isOnlineNow = typeof navigator === "undefined" || navigator.onLine !== false;
      const dynamicPromises = [
        RestaurantTable.list().catch(() => []),
        TableSession.list("-opened_at", 100).catch(() => []),
        Order.list("-created_date", 250).catch(() => []),
        (isOnlineNow && isSupabaseConfigured() && supabase ? Promise.resolve(supabase.from("table_comandas").select("*")).catch(() => ({ data: [] })) : Promise.resolve({ data: [] })),
      ];

      const staticPromises = includeStatic ? [
        Product.list().catch(() => []),
        Category.list().catch(() => []),
        SettingsEntity.list().catch(() => []),
        ProductionSector.list("order_index").catch(() => []),
      ] : [];

      const [loadedTables, loadedSessions, loadedOrders, loadedComandasRes, loadedProducts, loadedCategories, settingsList, loadedSectors] = await Promise.all([
        ...dynamicPromises,
        ...staticPromises
      ]);

      let finalTables = loadedTables || [];
      // Se não houver mesas cadastradas ainda para este restaurante, gera automaticamente
      if (finalTables.length === 0 && isOnlineNow) {
        const activeTenantId = getActiveTenantId();
        if (activeTenantId && isSupabaseConfigured() && supabase) {
          try {
            await supabase.rpc("generate_default_tables", {
              p_tenant_id: activeTenantId,
              p_count: 10,
            });
            finalTables = await RestaurantTable.list().catch(() => []);
          } catch {}
        }
      }

      setTables(finalTables);
      setSessions(loadedSessions || []);
      setOrders(loadedOrders || []);
      setComandas(loadedComandasRes?.data || []);
      if (includeStatic) {
        if (loadedProducts) setProducts(loadedProducts);
        if (loadedCategories) setCategories(loadedCategories);
        if (Array.isArray(loadedSectors)) setProductionSectors(loadedSectors);
        if (settingsList && settingsList.length > 0) {
          setSettings(settingsList[0]);
          setIncludeServiceFee(settingsList[0]?.table_service_fee_enabled === true);
        }
      }
    } catch (err) {
      console.error("Erro ao carregar dados do salão & mesas:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Carrega tudo na montagem inicial da tela
    loadAllData(true);

    const activeTenantId = getActiveTenantId();
    const tenantFilter = activeTenantId ? `tenant_id=eq.${activeTenantId}` : undefined;
    const subOpts = tenantFilter ? { filter: tenantFilter } : {};

    // Sincronização em tempo real multi-dispositivo (restaurant_tables, table_sessions e orders)
    const unsubTables = RestaurantTable.subscribe(() => loadAllData(false), subOpts);
    const unsubSessions = TableSession.subscribe(() => loadAllData(false), subOpts);
    const unsubOrders = Order.subscribe(() => loadAllData(false), subOpts);

    // Polling de segurança: 45s quando Realtime de mesas está ativo; 15s apenas se offline/desconectado
    let tickCount = 0;
    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      tickCount += 1;
      const rtConnected = Boolean(
        tenantFilter &&
        isRealtimeChannelActive("table_sessions", tenantFilter) &&
        isRealtimeChannelActive("restaurant_tables", tenantFilter)
      );
      if (rtConnected && tickCount % 3 !== 0) return;
      loadAllData(false);
    }, 15000);

    // Atualiza instantaneamente quando o usuário volta à aba de Mesas
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadAllData(false);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      clearInterval(intervalId);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof unsubTables === "function") unsubTables();
      if (typeof unsubSessions === "function") unsubSessions();
      if (typeof unsubOrders === "function") unsubOrders();
    };
  }, []);

  // Map active sessions to tables
  const tablesWithSessions = useMemo(() => {
    const cleanNum = (val) => String(val || "").replace(/^Mesa\s*/i, "").trim().toLowerCase();

    return tables.map(table => {
      const thisNum = cleanNum(table.table_number);

      // Localiza sessão aberta ou com pré-conta pedida para esta mesa
      const activeSession = sessions.find(s => 
        (s.table_id === table.id || cleanNum(s.table_number) === thisNum) &&
        (s.status === 'open' || s.status === 'bill_requested')
      );

      // Localiza todos os pedidos ativos vinculados a esta mesa ou sessão
      const tableOrders = orders.filter(o => {
        if (o.status === 'cancelado') return false;
        // Pedidos pagos já foram liquidados e não contam como consumo em aberto
        if (o.payment_status === 'paid') return false;

        // Se vinculado pela sessão ativa
        if (activeSession && o.table_session_id && o.table_session_id === activeSession.id) {
          return true;
        }

        // Se vinculado pelo número da mesa
        const orderNum = cleanNum(o.table_number);
        if (orderNum && orderNum === thisNum) {
          return true;
        }

        return false;
      });

      // Calcula itens consumidos e agrupa itens por produto (para listar o que a mesa consumiu)
      const itemMap = new Map();
      tableOrders.forEach(ord => {
        const items = Array.isArray(ord.items) ? ord.items : [];
        items.forEach(it => {
          const key = it.product_id || it.product_name || it.name || "Item";
          const name = it.product_name || it.name || "Item";
          const qty = Math.max(1, parseInt(it.quantity || it.qty || 1, 10));
          const unitPrice = Number(it.product_price ?? it.price ?? 0);
          const subtotal = Number(it.subtotal ?? (unitPrice * qty));

          if (itemMap.has(key)) {
            const prev = itemMap.get(key);
            itemMap.set(key, {
              ...prev,
              quantity: prev.quantity + qty,
              totalPrice: prev.totalPrice + subtotal,
            });
          } else {
            itemMap.set(key, {
              id: key,
              name,
              quantity: qty,
              unitPrice,
              totalPrice: subtotal,
              notes: it.notes || "",
            });
          }
        });
      });
      const aggregatedItems = Array.from(itemMap.values());

      const totalConsumed = tableOrders.reduce((sum, o) => {
        const amt = Number(o.total_amount ?? o.total ?? 0);
        if (!isNaN(amt) && amt > 0) return sum + amt;
        const items = Array.isArray(o.items) ? o.items : [];
        return sum + items.reduce((iSum, i) => iSum + Number(i.subtotal ?? ((i.price ?? i.product_price ?? 0) * (i.quantity ?? i.qty ?? 1))), 0);
      }, 0);

      const totalItemsCount = aggregatedItems.reduce((sum, it) => sum + it.quantity, 0);

      // Status efetivo: mesa ocupada apenas se houver sessão aberta ou pedidos em aberto não liquidados
      const hasActiveOrders = tableOrders.length > 0;
      const isBillRequested = (activeSession?.status === 'bill_requested') || (table.status === 'bill_requested');
      const isOccupied = isBillRequested ? false : (Boolean(activeSession) || hasActiveOrders);
      const effectiveStatus = isBillRequested ? 'bill_requested' : (isOccupied ? 'occupied' : 'available');

      // Sessão resolvida (com fallback para pedidos feitos no PDV)
      const resolvedSession = activeSession || (hasActiveOrders || isOccupied ? {
        id: tableOrders[0]?.table_session_id || `virtual_${table.id}`,
        table_id: table.id,
        table_number: table.table_number,
        customer_name: tableOrders[0]?.customer_name || `Comanda 1`,
        customer_phone: tableOrders[0]?.customer_phone || "",
        status: isBillRequested ? 'bill_requested' : 'open',
        opened_at: tableOrders[0]?.created_date || new Date().toISOString(),
        is_virtual: !activeSession,
      } : null);

      const sessionPayments = getSessionPaymentsList(resolvedSession);

      // Agrupamento detalhado por comanda / pessoa (com suporte a Comanda 1, 2, 3...)
      const customerMap = new Map();

      // 1. Inclui comandas relacionais cadastradas no banco (table_comandas) para esta sessão
      const relationalComandas = comandas.filter(c => 
        resolvedSession?.id && c.table_session_id === resolvedSession.id && c.status !== 'cancelled'
      );
      relationalComandas.forEach(cmd => {
        const cleanName = String(cmd.name || "").trim();
        if (cleanName) {
          const normKey = cleanName.toLowerCase();
          if (!customerMap.has(normKey)) {
            customerMap.set(normKey, {
              id: cmd.id,
              name: cleanName,
              status: cmd.status,
              phone: "",
              totalAmount: 0,
              itemsCount: 0,
              items: [],
              orderCount: 0,
            });
          } else {
            const existing = customerMap.get(normKey);
            existing.id = cmd.id;
            existing.status = cmd.status;
          }
        }
      });

      // 1.b. Inclui comandas legadas cadastradas na sessão (mesmo antes de terem pedidos lançados)
      const sessionComandas = Array.isArray(resolvedSession?.payment_details?.comandas)
        ? resolvedSession.payment_details.comandas
        : [];
      sessionComandas.forEach(cName => {
        const cleanName = String(cName || "").trim();
        if (cleanName) {
          const normKey = cleanName.toLowerCase();
          if (!customerMap.has(normKey)) {
            customerMap.set(normKey, {
              id: null,
              name: cleanName,
              status: 'open',
              phone: "",
              totalAmount: 0,
              itemsCount: 0,
              items: [],
              orderCount: 0,
            });
          }
        }
      });

      // 2. Mapeia todos os pedidos vinculados
      tableOrders.forEach(ord => {
        const rawName = (ord.customer_name || "").trim();
        const fallbackName = resolvedSession?.customer_name || `Comanda 1`;
        const personName = rawName || fallbackName;
        const normKey = personName.toLowerCase();

        const orderAmt = Number(ord.total_amount ?? ord.total ?? 0) || 
          (Array.isArray(ord.items) ? ord.items.reduce((acc, it) => acc + Number(it.subtotal ?? ((it.price ?? it.product_price ?? 0) * (it.quantity ?? it.qty ?? 1))), 0) : 0);

        if (!customerMap.has(normKey)) {
          customerMap.set(normKey, {
            name: personName,
            phone: ord.customer_phone || "",
            totalAmount: 0,
            itemsCount: 0,
            items: [],
            orderCount: 0,
          });
        }

        const personData = customerMap.get(normKey);
        personData.totalAmount += orderAmt;
        personData.orderCount += 1;

        const items = Array.isArray(ord.items) ? ord.items : [];
        items.forEach(it => {
          const qty = Math.max(1, parseInt(it.quantity || it.qty || 1, 10));
          const unitPrice = Number(it.product_price ?? it.price ?? 0);
          const subtotal = Number(it.subtotal ?? (unitPrice * qty));
          personData.itemsCount += qty;

          const existingItem = personData.items.find(pi => (pi.product_id && pi.product_id === it.product_id) || pi.name === (it.product_name || it.name));
          if (existingItem) {
            existingItem.quantity += qty;
            existingItem.totalPrice += subtotal;
          } else {
            personData.items.push({
              id: it.product_id || it.id || Math.random().toString(),
              name: it.product_name || it.name || "Item",
              quantity: qty,
              unitPrice,
              totalPrice: subtotal,
              notes: it.notes || "",
            });
          }
        });
      });

      // Se a mesa estiver aberta e não tiver nenhuma comanda, inicializa ao menos a Comanda 1 padrão
      if (customerMap.size === 0 && (isOccupied || isBillRequested)) {
        const defaultName = resolvedSession?.customer_name || "Comanda 1";
        customerMap.set(defaultName.toLowerCase(), {
          name: defaultName,
          phone: "",
          totalAmount: 0,
          itemsCount: 0,
          items: [],
          orderCount: 0,
        });
      }

      const sFeeMultiplierCalc = Number(settings?.table_service_fee_rate ?? 10) / 100;
      const sFeeEnabledCalc = settings?.table_service_fee_enabled === true;
      const sFeeDefaultIncluded = sFeeEnabledCalc;
      const tableSessionKey = resolvedSession?.id || table.id;
      const sessionFeePref =
        resolvedSession?.payment_details &&
        typeof resolvedSession.payment_details === "object" &&
        !Array.isArray(resolvedSession.payment_details)
          ? resolvedSession.payment_details.service_fee_included
          : undefined;
      const tableFeeActive = sFeeEnabledCalc && (
        sessionFeePref !== undefined
          ? Boolean(sessionFeePref)
          : tableServiceFeePrefs[tableSessionKey] !== undefined
          ? Boolean(tableServiceFeePrefs[tableSessionKey])
          : sFeeDefaultIncluded
      );

      // 3. Enriquece cada comanda com status de pagamento individual e saldo devedor
      const ordersByCustomer = Array.from(customerMap.values()).map(person => {
        const norm = (person.name || "").trim().toLowerCase();
        const pPayments = sessionPayments.filter(p => (p.customer_name || "").trim().toLowerCase() === norm);
        const pPaid = pPayments.reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
        const pFee = tableFeeActive ? (person.totalAmount * sFeeMultiplierCalc) : 0;
        const pTotalWithFee = person.totalAmount + pFee;
        const pRemaining = Math.max(0, pTotalWithFee - pPaid);
        const isPaid = (pPaid >= (pTotalWithFee - 0.01)) && (pTotalWithFee > 0);
        const pMethod = pPayments.length > 0 ? (pPayments[pPayments.length - 1].method_label || getPaymentMethodLabel(pPayments[pPayments.length - 1].method)) : null;

        return {
          ...person,
          paidAmount: pPaid,
          serviceFee: pFee,
          totalWithFee: pTotalWithFee,
          remainingAmount: pRemaining,
          isPaid,
          payments: pPayments,
          lastPaymentMethod: pMethod,
        };
      });

      // ⏱️ Cronômetro: Duração total da mesa aberta
      let tableDurationText = "";
      const openDateStr = resolvedSession?.opened_at || tableOrders[0]?.created_date;
      if (openDateStr && (isOccupied || isBillRequested)) {
        const openTime = new Date(openDateStr).getTime();
        const diffMinutes = Math.max(0, Math.floor((Date.now() - openTime) / (1000 * 60)));
        if (diffMinutes < 60) {
          tableDurationText = `${diffMinutes}m`;
        } else {
          const hours = Math.floor(diffMinutes / 60);
          const mins = diffMinutes % 60;
          tableDurationText = `${hours}h ${mins > 0 ? `${mins}m` : ""}`.trim();
        }
      }

      // Cronômetro Inteligente: Tempo decorrido desde o último pedido (Giro de Mesa)
      let lastOrderMinutes = null;
      let lastOrderText = "";
      let lastOrderStatus = "none"; // 'recent' | 'idle' | 'warning' | 'waiting_first' | 'none'
      let lastOrderBadge = null;

      if (isOccupied || isBillRequested) {
        if (tableOrders.length > 0) {
          let latestTimestamp = 0;
          tableOrders.forEach(ord => {
            const t = new Date(ord.created_date || ord.created_at || 0).getTime();
            if (t > latestTimestamp) latestTimestamp = t;
          });

          if (latestTimestamp > 0) {
            lastOrderMinutes = Math.max(0, Math.floor((Date.now() - latestTimestamp) / (1000 * 60)));
            if (lastOrderMinutes < 60) {
              lastOrderText = `${lastOrderMinutes}m`;
            } else {
              const h = Math.floor(lastOrderMinutes / 60);
              const m = lastOrderMinutes % 60;
              lastOrderText = `${h}h ${m > 0 ? `${m}m` : ""}`.trim();
            }

            if (lastOrderMinutes < 25) {
              lastOrderStatus = "recent";
              lastOrderBadge = {
                text: `Pedido há ${lastOrderText}`,
                label: `Último pedido há ${lastOrderText}`,
                style: "bg-emerald-50 text-emerald-800 border-emerald-200",
                dot: "bg-emerald-500",
              };
            } else if (lastOrderMinutes <= 45) {
              lastOrderStatus = "idle";
              lastOrderBadge = {
                text: `Sem pedir há ${lastOrderText}`,
                label: `Sem novos pedidos há ${lastOrderText}`,
                style: "bg-amber-50 text-amber-800 border-amber-200",
                dot: "bg-amber-500",
              };
            } else {
              lastOrderStatus = "warning";
              lastOrderBadge = {
                text: `Mesa ociosa há ${lastOrderText}`,
                label: `Mesa parada há ${lastOrderText}`,
                style: "bg-rose-50 text-rose-800 border-rose-200",
                dot: "bg-rose-500",
              };
            }
          }
        } else {
          lastOrderStatus = "waiting_first";
          lastOrderBadge = {
            text: `Aguardando 1º pedido${tableDurationText ? ` (${tableDurationText})` : ""}`,
            label: `Aguardando primeiro pedido`,
            style: "bg-amber-50 text-amber-900 border-amber-300",
            dot: "bg-amber-500",
          };
        }
      }

      const paidAmount = sessionPayments.reduce((sum, p) => sum + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
      const sFeeMultiplier = Number(settings?.table_service_fee_rate ?? 10) / 100;
      const serviceFeeVal = tableFeeActive ? (totalConsumed * sFeeMultiplier) : 0;
      const totalWithService = totalConsumed + serviceFeeVal;
      const remainingBalance = Math.max(0, totalWithService - paidAmount);
      const hasPartialPayments = paidAmount > 0;
      const isFullyPaid = hasPartialPayments && remainingBalance === 0;

      return {
        ...table,
        effectiveStatus,
        activeSession: resolvedSession,
        tableOrders,
        aggregatedItems,
        ordersByCustomer,
        totalConsumed,
        totalItemsCount,
        tableDurationText,
        lastOrderMinutes,
        lastOrderText,
        lastOrderStatus,
        lastOrderBadge,
        sessionPayments,
        paidAmount,
        includeServiceFeeActive: tableFeeActive,
        totalWithService,
        remainingBalance,
        hasPartialPayments,
        isFullyPaid,
      };
    }).sort((a, b) => {
      const numA = parseInt(a.table_number, 10);
      const numB = parseInt(b.table_number, 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return String(a.table_number).localeCompare(String(b.table_number));
    });
  }, [tables, sessions, orders, nowTick, settings]);

  // Statistics
  const metrics = useMemo(() => {
    const total = tablesWithSessions.length;
    const available = tablesWithSessions.filter(t => t.effectiveStatus === 'available').length;
    const occupied = tablesWithSessions.filter(t => t.effectiveStatus === 'occupied').length;
    const billRequested = tablesWithSessions.filter(t => t.effectiveStatus === 'bill_requested').length;
    const totalRevenueOpen = tablesWithSessions.reduce((sum, t) => sum + t.totalConsumed, 0);

    return {
      total,
      available,
      occupied,
      billRequested,
      totalRevenueOpen,
    };
  }, [tablesWithSessions]);

  // Filtered Tables
  const filteredTables = useMemo(() => {
    return tablesWithSessions.filter(table => {
      // Status filter
      if (filterStatus !== "all" && table.effectiveStatus !== filterStatus) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesNum = String(table.table_number).toLowerCase().includes(q);
        const matchesLabel = String(table.label || "").toLowerCase().includes(q);
        const matchesCustomer = table.activeSession?.customer_name?.toLowerCase().includes(q);
        return matchesNum || matchesLabel || matchesCustomer;
      }
      return true;
    });
  }, [tablesWithSessions, filterStatus, searchQuery]);

  // Live reference of the selected table synchronized with state updates
  const currentTable = useMemo(() => {
    if (!selectedTable) return null;
    return tablesWithSessions.find(t => t.id === selectedTable.id) || selectedTable;
  }, [tablesWithSessions, selectedTable]);

  // Handle click on table card
  const handleTableClick = (table) => {
    setSelectedTable(table);
    if (table.activeSession || table.effectiveStatus !== 'available') {
      setSelectedSession(table.activeSession || null);
      setIsComandaDrawerOpen(true);
    } else {
      setOpenCustomerName("");
      setOpenCustomerPhone("");
      setIsOpenTableModalOpen(true);
    }
  };

  // Open Table Session (com opção de lançamento imediato ou comanda vazia)
  const handleOpenTable = async (e, shouldLaunchOrderImmediately = false) => {
    e?.preventDefault();
    if (!selectedTable) return;

    try {
      setIsOpeningTable(true);
      const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";

      const initialComanda = openCustomerName.trim() || "Comanda 01";
      const cleanCustomerPhone = String(openCustomerPhone || "").replace(/\D/g, "");
      const initialDetails = { comandas: [initialComanda], payments: [] };

      // Call Supabase RPC or direct Entity creation
      let newSession = null;
      if (isSupabaseConfigured() && supabase) {
        const { data, error, offlineQueued } = await runRpcWithOfflineQueue(
          "open_table_session",
          {
            p_tenant_id: activeTenantId,
            p_table_id: selectedTable.id,
            p_customer_name: initialComanda,
            p_customer_phone: cleanCustomerPhone.length >= 8 ? cleanCustomerPhone : null,
            p_people_count: 1,
          },
          { tenant_id: activeTenantId }
        );

        if (error || offlineQueued) {
          if (error) console.warn("RPC open_table_session falhou, usando fallback direto:", error);
          newSession = await TableSession.create({
            tenant_id: activeTenantId,
            table_id: selectedTable.id,
            table_number: selectedTable.table_number,
            customer_name: initialComanda,
            customer_phone: cleanCustomerPhone,
            people_count: 1,
            opened_at: new Date().toISOString(),
            status: "open",
            payment_details: initialDetails,
          });
          await RestaurantTable.update(selectedTable.id, { status: "occupied" });
        } else {
          newSession = data;
        }

        // Garante criação da comanda no banco relacional table_comandas
        if (newSession?.id && !offlineQueued) {
          try {
            const { error: comandaErr } = await runRpcWithOfflineQueue(
              "create_table_comanda",
              {
                p_session_id: newSession.id,
                p_name: initialComanda,
                p_tenant_id: activeTenantId,
              },
              { tenant_id: activeTenantId }
            );
            if (comandaErr) console.warn("create_table_comanda RPC:", comandaErr);
          } catch (err) {
            console.warn("create_table_comanda RPC:", err);
          }
        }
      } else {
        newSession = await TableSession.create({
          tenant_id: activeTenantId,
          table_id: selectedTable.id,
          table_number: selectedTable.table_number,
          customer_name: initialComanda,
          customer_phone: "",
          people_count: 1,
          opened_at: new Date().toISOString(),
          status: "open",
          payment_details: initialDetails,
        });
        await RestaurantTable.update(selectedTable.id, { status: "occupied" });
      }

      toast.success(`Mesa ${selectedTable.table_number} aberta com ${initialComanda}!`);
      setIsOpenTableModalOpen(false);
      await loadAllData();

      setSelectedSession(newSession);
      if (shouldLaunchOrderImmediately) {
        setQuickOrderPersonName(initialComanda);
        setIsAddItemModalOpen(true);
      } else {
        setIsComandaDrawerOpen(true);
      }
    } catch (err) {
      console.error("Erro ao abrir mesa:", err);
      toast.error("Erro ao abrir mesa. Tente novamente.");
    } finally {
      setIsOpeningTable(false);
    }
  };

  // Add a single new table
  const handleAddTable = async (e) => {
    e.preventDefault();
    const num = newTableNumber.trim();
    if (!num) {
      toast.error("Informe o número ou nome da mesa.");
      return;
    }

    try {
      setIsAddingTable(true);
      const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
      await RestaurantTable.create({
        tenant_id: activeTenantId,
        table_number: num,
        label: "",
        capacity: Number(newTableCapacity) || 4,
        status: "available",
      });

      toast.success(`Mesa ${num} criada com sucesso!`);
      setNewTableNumber("");
      setIsAddTableModalOpen(false);
      await loadAllData();
    } catch (err) {
      console.error("Erro ao criar mesa:", err);
      toast.error("Erro ao criar mesa. Verifique se o número já existe.");
    } finally {
      setIsAddingTable(false);
    }
  };

  // Batch generate default tables
  const handleBatchGenerate = async () => {
    const safeCount = Math.min(200, Math.max(1, parseInt(batchCount, 10) || 0));
    if (!safeCount) {
      toast.error("Informe uma quantidade válida de mesas (mínimo 1).");
      return;
    }
    try {
      setIsGeneratingBatch(true);
      const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";

      if (isSupabaseConfigured() && supabase) {
        const { error } = await supabase.rpc("generate_default_tables", {
          p_tenant_id: activeTenantId,
          p_count: safeCount,
        });
        if (error) throw error;
      } else {
        // Fallback
        for (let i = 1; i <= safeCount; i++) {
          await RestaurantTable.create({
            tenant_id: activeTenantId,
            table_number: String(i),
            label: "",
            capacity: 4,
            status: "available",
          }).catch(() => {});
        }
      }

      toast.success(`${safeCount} ${safeCount === 1 ? "mesa gerada" : "mesas geradas"} com sucesso!`);
      setIsAddTableModalOpen(false);
      await loadAllData();
    } catch (err) {
      console.error("Erro ao gerar mesas em lote:", err);
      toast.error("Erro ao gerar mesas em lote.");
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  // Delete an available table
  const handleDeleteTable = async (tableId, tableNum, e) => {
    e?.stopPropagation();
    const ok = await appConfirm({
      title: `Excluir Mesa ${tableNum}?`,
      description: `Tem certeza que deseja excluir a Mesa ${tableNum}? Essa ação não pode ser desfeita.`,
      confirmText: "Excluir Mesa",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await RestaurantTable.delete(tableId);
      toast.success(`Mesa ${tableNum} excluída.`);
      if (selectedTable?.id === tableId) {
        setIsComandaDrawerOpen(false);
        setSelectedTable(null);
      }
      await loadAllData();
    } catch (err) {
      console.error("Erro ao excluir mesa:", err);
      toast.error("Erro ao excluir mesa. Verifique se não há pedidos pendentes.");
    }
  };

  // Request Pre-Bill (sets status to bill_requested)
  const handleRequestPreBill = async () => {
    if (!selectedTable) return;
    try {
      if (selectedSession?.id) {
        await TableSession.update(selectedSession.id, { status: "bill_requested" });
      }
      await RestaurantTable.update(selectedTable.id, { status: "bill_requested" });

      toast.info(`Mesa ${selectedTable.table_number}: Pré-conta solicitada!`);
      setIsPrintPreBillOpen(true);
      await loadAllData();
    } catch (err) {
      console.error("Erro ao solicitar pré-conta:", err);
      toast.error("Erro ao solicitar pré-conta.");
    }
  };

  // Gera texto da pré-conta para impressão térmica (80mm/58mm) com separação por pessoa ou individual
  const generatePreBillThermalText = (table, storeSettings, filterPerson = null) => {
    const width = 42;
    const storeName = (storeSettings?.restaurant_name || "RESTAURANTE").toUpperCase();
    const tableNum = String(table?.table_number || "");
    const session = table?.activeSession;
    const ordersByCustomer = table?.ordersByCustomer || [];
    const isFeeEnabled = Boolean(table?.includeServiceFeeActive);
    const feeRate = Number(storeSettings?.table_service_fee_rate ?? 10);
    const feeMultiplier = feeRate / 100;

    const pad = (left, right) => {
      const l = String(left || "");
      const r = String(right || "");
      const space = Math.max(1, width - l.length - r.length);
      return l + " ".repeat(space) + r;
    };

    const center = (text) => {
      const s = String(text || "").trim();
      if (s.length >= width) return s.slice(0, width);
      const leftPad = Math.floor((width - s.length) / 2);
      return " ".repeat(leftPad) + s;
    };

    const lines = [];
    lines.push(center(storeName));

    if (filterPerson) {
      lines.push(center(`*** PRE-CONTA: ${filterPerson.toUpperCase()} ***`));
      lines.push("-".repeat(width));
      lines.push(pad(`MESA ${tableNum}`, `COMANDA: ${filterPerson.toUpperCase()}`));
      lines.push(pad(`Data: ${new Date().toLocaleDateString("pt-BR")}`, `Hora: ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`));
      lines.push("=".repeat(width));

      const person = ordersByCustomer.find(p => (p.name || "").trim().toLowerCase() === filterPerson.trim().toLowerCase()) || {
        name: filterPerson,
        items: [],
        totalAmount: 0,
      };
      const pSubtotal = Number(person.totalAmount || 0);
      const pService = isFeeEnabled ? (pSubtotal * feeMultiplier) : 0;
      const pTotal = pSubtotal + pService;

      lines.push(center(`ITENS CONSUMIDOS (${person.itemsCount || (person.items || []).length})`));
      lines.push("-".repeat(width));
      (person.items || []).forEach(it => {
        const itemLine = `  ${it.quantity}x ${it.name}`;
        const itemPrice = `R$ ${Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}`;
        lines.push(pad(itemLine.slice(0, 28), itemPrice));
      });
      lines.push("-".repeat(width));
      lines.push(pad("SUBTOTAL:", `R$ ${pSubtotal.toFixed(2).replace(".", ",")}`));
      if (isFeeEnabled) {
        lines.push(pad(`TAXA SERVICO (${feeRate}% OPC.):`, `R$ ${pService.toFixed(2).replace(".", ",")}`));
        lines.push("-".repeat(width));
        lines.push(pad(`TOTAL DA COMANDA:`, `R$ ${pTotal.toFixed(2).replace(".", ",")}`));
      } else {
        lines.push("-".repeat(width));
        lines.push(pad(`TOTAL DA COMANDA:`, `R$ ${pSubtotal.toFixed(2).replace(".", ",")}`));
      }

      // Pagamentos desta comanda
      const allPayments = getSessionPaymentsList(session);
      const personPayments = allPayments.filter(p => (p.customer_name || "").trim().toLowerCase() === filterPerson.trim().toLowerCase());
      if (personPayments.length > 0) {
        const pPaid = personPayments.reduce((acc, p) => acc + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
        const pRem = Math.max(0, pTotal - pPaid);
        lines.push("-".repeat(width));
        lines.push(center("PAGAMENTOS RECEBIDOS"));
        personPayments.forEach(p => {
          const methodStr = p.method_label || getPaymentMethodLabel(p.method);
          const amtStr = `R$ ${Number(p.amount || 0).toFixed(2).replace(".", ",")}`;
          lines.push(pad(`  ${methodStr}`, amtStr));
        });
        lines.push("-".repeat(width));
        lines.push(pad("TOTAL PAGO:", `R$ ${pPaid.toFixed(2).replace(".", ",")}`));
        lines.push(pad(pRem === 0 ? "STATUS:" : "SALDO A PAGAR:", pRem === 0 ? "100% QUITADO" : `R$ ${pRem.toFixed(2).replace(".", ",")}`));
      }
    } else {
      lines.push(center("*** PRE-CONTA / CONFERENCIA ***"));
      lines.push("-".repeat(width));
      lines.push(pad(`MESA ${tableNum}`, session?.customer_name ? `Resp: ${session.customer_name}` : ""));
      lines.push(pad(`Data: ${new Date().toLocaleDateString("pt-BR")}`, `Hora: ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`));
      lines.push("=".repeat(width));

      const subtotal = Number(table?.totalConsumed || 0);
      const serviceFee = isFeeEnabled ? (subtotal * feeMultiplier) : 0;
      const totalWithService = subtotal + serviceFee;

      // CONSUMO POR PESSOA
      if (ordersByCustomer.length > 0) {
        lines.push(center("CONSUMO DETALHADO POR PESSOA"));
        lines.push("-".repeat(width));

        ordersByCustomer.forEach((person, idx) => {
          const pSubtotal = Number(person.totalAmount || 0);
          const pService = isFeeEnabled ? (pSubtotal * feeMultiplier) : 0;
          const pTotal = pSubtotal + pService;

          lines.push(`>> ${person.name.toUpperCase()}`);
          (person.items || []).forEach(it => {
            const itemLine = `  ${it.quantity}x ${it.name}`;
            const itemPrice = `R$ ${Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}`;
            lines.push(pad(itemLine.slice(0, 28), itemPrice));
          });
          lines.push(pad("   Subtotal cliente:", `R$ ${pSubtotal.toFixed(2).replace(".", ",")}`));
          if (isFeeEnabled) {
            lines.push(pad(`   c/ ${feeRate}% opcional:`, `R$ ${pTotal.toFixed(2).replace(".", ",")}`));
          }
          if (idx < ordersByCustomer.length - 1) {
            lines.push("- - - - - - - - - - - - - - - - - - - - - -");
          }
        });
        lines.push("=".repeat(width));
      }

      // TOTAIS DA MESA
      lines.push(center("TOTAIS DA MESA"));
      lines.push(pad("SUBTOTAL DE CONSUMO:", `R$ ${subtotal.toFixed(2).replace(".", ",")}`));
      if (isFeeEnabled) {
        lines.push(pad(`TAXA SERVICO (${feeRate}% OPC.):`, `R$ ${serviceFee.toFixed(2).replace(".", ",")}`));
        lines.push("-".repeat(width));
        lines.push(pad(`TOTAL GERAL C/ ${feeRate}%:`, `R$ ${totalWithService.toFixed(2).replace(".", ",")}`));
        lines.push(pad(`TOTAL S/ TAXA (OPC.):`, `R$ ${subtotal.toFixed(2).replace(".", ",")}`));
      } else {
        lines.push("-".repeat(width));
        lines.push(pad("TOTAL GERAL:", `R$ ${subtotal.toFixed(2).replace(".", ",")}`));
      }

      // PAGAMENTOS RECEBIDOS (SE HOUVER)
      const sessionPayments = getSessionPaymentsList(session);
      if (sessionPayments.length > 0) {
        const totalPaid = sessionPayments.reduce((acc, p) => acc + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
        const remaining = Math.max(0, totalWithService - totalPaid);

        lines.push("-".repeat(width));
        lines.push(center("PAGAMENTOS RECEBIDOS"));
        sessionPayments.forEach(p => {
          const timeStr = p.created_at ? new Date(p.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
          const methodStr = p.method_label || getPaymentMethodLabel(p.method);
          const whoStr = p.customer_name ? ` (${p.customer_name})` : "";
          const desc = `${timeStr} ${methodStr}${whoStr}`.slice(0, 24);
          const amtStr = `R$ ${Number(p.amount || 0).toFixed(2).replace(".", ",")}`;
          lines.push(pad(`  ${desc}`, amtStr));
        });
        lines.push("-".repeat(width));
        lines.push(pad("TOTAL JA PAGO:", `R$ ${totalPaid.toFixed(2).replace(".", ",")}`));
        lines.push(pad(remaining === 0 ? "STATUS:" : "SALDO A PAGAR:", remaining === 0 ? "100% QUITADO" : `R$ ${remaining.toFixed(2).replace(".", ",")}`));
      }
      lines.push("-".repeat(width));

      // QUANTO CADA UM PAGA
      if (ordersByCustomer.length > 1) {
        lines.push(center("QUANTO CADA UM PAGA" + (isFeeEnabled ? ` (C/ ${feeRate}%)` : "")));
        ordersByCustomer.forEach(person => {
          const pSubtotal = Number(person.totalAmount || 0);
          const pTotal = isFeeEnabled ? (pSubtotal * (1 + feeMultiplier)) : pSubtotal;
          lines.push(pad(`  ${person.name}:`, `R$ ${pTotal.toFixed(2).replace(".", ",")}`));
        });
        lines.push("-".repeat(width));
      }
    }

    lines.push(center("CONFERENCIA DE MESA"));
    lines.push(center("NAO E DOCUMENTO FISCAL"));
    lines.push(center("OBRIGADO PELA PREFERENCIA!"));
    lines.push("\n\n\n");

    return lines.join("\n");
  };

  // Impressão da Pré-Conta (Direta via Spooler ou Navegador - Toda a Mesa ou Comanda Individual)
  const handlePrintPreBill = async (tableToPrint, filterPerson = null) => {
    const tbl = tableToPrint || currentTable || selectedTable;
    if (!tbl) return;

    const personFilter = filterPerson || preBillFilterPerson || null;

    try {
      setIsPrintingPreBill(true);
      const thermalText = generatePreBillThermalText(tbl, settings, personFilter);

      let printedViaSpooler = false;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 1500);
        const res = await fetch("http://127.0.0.1:9100/print", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rawText: thermalText,
            order: { id: `prebill_${tbl.table_number}${personFilter ? `_${personFilter}` : ""}` },
            storeName: settings?.restaurant_name,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            printedViaSpooler = true;
            toast.success(`Pré-conta ${personFilter ? `da Comanda "${personFilter}" (Mesa ${tbl.table_number})` : `da Mesa ${tbl.table_number}`} impressa com sucesso!`);
          }
        }
      } catch (_err) {
        // Spooler offline, prossegue com janela do navegador
      }

      if (!printedViaSpooler) {
        window.print();
      }
    } catch (err) {
      console.error("Erro ao imprimir pré-conta:", err);
      toast.error("Erro ao imprimir pré-conta.");
    } finally {
      setIsPrintingPreBill(false);
    }
  };

  // Copia resumo por pessoa para colar no WhatsApp (Toda a mesa ou individual)
  const handleCopyPreBillSummary = (tableToCopy, filterPerson = null) => {
    const tbl = tableToCopy || currentTable || selectedTable;
    if (!tbl) return;

    const personFilter = filterPerson || preBillFilterPerson || null;
    const isFeeEnabled = Boolean(tbl?.includeServiceFeeActive);
    const feeRate = Number(settings?.table_service_fee_rate ?? 10);
    const feeMultiplier = feeRate / 100;
    const ordersByCustomer = tbl.ordersByCustomer || [];

    let text = "";

    if (personFilter) {
      const person = ordersByCustomer.find(p => (p.name || "").trim().toLowerCase() === personFilter.trim().toLowerCase()) || {
        name: personFilter,
        items: [],
        totalAmount: 0,
      };
      const pSub = Number(person.totalAmount || 0);
      const pFee = isFeeEnabled ? (pSub * feeMultiplier) : 0;
      const pTotal = pSub + pFee;

      text += `*PRÉ-CONTA INDIVIDUAL: ${person.name.toUpperCase()}*\n`;
      text += `*Mesa ${tbl.table_number}* • ${settings?.restaurant_name || "Restaurante"}\n`;
      text += `${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}\n\n`;

      text += `*ITENS CONSUMIDOS (${person.itemsCount || (person.items || []).length}):*\n`;
      (person.items || []).forEach(it => {
        text += `  • ${it.quantity}x ${it.name} - R$ ${Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}\n`;
      });

      text += `\n*Subtotal Comanda:* R$ ${pSub.toFixed(2).replace(".", ",")}\n`;
      if (isFeeEnabled) {
        text += `*Taxa de Serviço (${feeRate}%):* R$ ${pFee.toFixed(2).replace(".", ",")}\n`;
        text += `*TOTAL DA COMANDA (c/ ${feeRate}%):* R$ ${pTotal.toFixed(2).replace(".", ",")}\n`;
      } else {
        text += `*TOTAL DA COMANDA:* R$ ${pSub.toFixed(2).replace(".", ",")}\n`;
      }

      const allPayments = getSessionPaymentsList(tbl.activeSession);
      const personPayments = allPayments.filter(p => (p.customer_name || "").trim().toLowerCase() === personFilter.trim().toLowerCase());
      if (personPayments.length > 0) {
        const pPaid = personPayments.reduce((acc, p) => acc + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
        const pRem = Math.max(0, pTotal - pPaid);
        text += `\n*PAGAMENTOS EFETUADOS:*\n`;
        personPayments.forEach(p => {
          text += `  • ${p.method_label || getPaymentMethodLabel(p.method)}: R$ ${Number(p.amount || 0).toFixed(2).replace(".", ",")}\n`;
        });
        text += `*Total Já Pago:* R$ ${pPaid.toFixed(2).replace(".", ",")}\n`;
        text += pRem === 0 ? `*Status:* 100% Quitado!\n` : `*Saldo a Pagar:* R$ ${pRem.toFixed(2).replace(".", ",")}\n`;
      }
    } else {
      const subtotal = Number(tbl.totalConsumed || 0);
      const serviceFee = isFeeEnabled ? (subtotal * feeMultiplier) : 0;
      const totalWithService = subtotal + serviceFee;

      text += `*PRÉ-CONTA - MESA ${tbl.table_number}*\n`;
      text += `${settings?.restaurant_name || "Restaurante"}\n`;
      text += `${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}\n\n`;

      if (ordersByCustomer.length > 0) {
        text += `*CONSUMO POR PESSOA:*\n`;
        ordersByCustomer.forEach(p => {
          const pSub = Number(p.totalAmount || 0);
          const pTotal = isFeeEnabled ? (pSub * (1 + feeMultiplier)) : pSub;
          text += `\n*${p.name}* (${p.itemsCount} ${p.itemsCount === 1 ? "item" : "itens"}):\n`;
          (p.items || []).forEach(it => {
            text += `  • ${it.quantity}x ${it.name} - R$ ${Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}\n`;
          });
          text += isFeeEnabled 
            ? `  Subtotal: R$ ${pSub.toFixed(2).replace(".", ",")} | c/ ${feeRate}%: R$ ${pTotal.toFixed(2).replace(".", ",")}\n`
            : `  Subtotal: R$ ${pSub.toFixed(2).replace(".", ",")}\n`;
        });
        text += `\n-------------------------\n`;
      }

      text += `*Subtotal Consumo:* R$ ${subtotal.toFixed(2).replace(".", ",")}\n`;
      if (isFeeEnabled) {
        text += `*Taxa de Serviço (${feeRate}%):* R$ ${serviceFee.toFixed(2).replace(".", ",")}\n`;
        text += `*TOTAL GERAL (c/ ${feeRate}%):* R$ ${totalWithService.toFixed(2).replace(".", ",")}\n`;
        text += `_Total sem taxa (opcional): R$ ${subtotal.toFixed(2).replace(".", ",")}_\n`;
      } else {
        text += `*TOTAL GERAL:* R$ ${subtotal.toFixed(2).replace(".", ",")}\n`;
      }

      const sessionPayments = getSessionPaymentsList(tbl.activeSession);
      if (sessionPayments.length > 0) {
        const totalPaid = sessionPayments.reduce((acc, p) => acc + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
        const remaining = Math.max(0, totalWithService - totalPaid);
        text += `\n*PAGAMENTOS RECEBIDOS:*\n`;
        sessionPayments.forEach(p => {
          const timeStr = p.created_at ? new Date(p.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
          const whoStr = p.customer_name ? ` (${p.customer_name})` : "";
          text += `  • ${timeStr} ${p.method_label || getPaymentMethodLabel(p.method)}${whoStr}: R$ ${Number(p.amount || 0).toFixed(2).replace(".", ",")}\n`;
        });
        text += `*Total Já Pago:* R$ ${totalPaid.toFixed(2).replace(".", ",")}\n`;
        text += remaining === 0 
          ? `*Status da Comanda:* 100% Quitado!\n`
          : `*Saldo Restante a Pagar:* R$ ${remaining.toFixed(2).replace(".", ",")}\n`;
      }

      if (ordersByCustomer.length > 1) {
        text += isFeeEnabled 
          ? `\n*QUANTO CADA UM PAGA (c/ ${feeRate}%):*\n`
          : `\n*QUANTO CADA UM PAGA:*\n`;
        ordersByCustomer.forEach(p => {
          const pTotal = isFeeEnabled ? Number(p.totalAmount || 0) * (1 + feeMultiplier) : Number(p.totalAmount || 0);
          text += `  • ${p.name}: R$ ${pTotal.toFixed(2).replace(".", ",")}\n`;
        });
      }
    }

    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setIsCopiedSummary(true);
      toast.success("Resumo por pessoa copiado! Pronto para colar no WhatsApp.");
      setTimeout(() => setIsCopiedSummary(false), 2500);
    }
  };

  // Quick Release Table (1-click with safety validation)
  const handleQuickReleaseTable = async (tableToRelease, skipCashCheck = false) => {
    const tbl = tableToRelease || currentTable || selectedTable;
    if (!tbl) return;

    if (tbl.remainingBalance > 0) {
      toast.warning(`A Mesa ${tbl.table_number} possui um saldo devedor de R$ ${tbl.remainingBalance.toFixed(2).replace(".", ",")}. Registre os pagamentos até quitar a conta antes de liberar a mesa.`);
      openSettlementModal(tbl);
      return;
    }

    if (!skipCashCheck && !cashSession.isCashDrawerOpen) {
      const refreshed = await cashSession.refreshCashSession();
      if (!refreshed?.isCashDrawerOpen) {
        setPendingCashAction({ type: "release", table: tbl });
        setShowOpenCashModal(true);
        return;
      }
    }

    const ok = await appConfirm({
      title: `Liberar Mesa ${tbl.table_number}?`,
      description: "A conta será encerrada e a mesa voltará a ficar Livre.",
      confirmText: "Liberar Mesa",
      variant: "success",
    });
    if (!ok) {
      return;
    }

    try {
      const activeTenantId = tbl.tenant_id || getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
      const cleanNum = (val) => String(val || "").replace(/^Mesa\s*/i, "").trim().toLowerCase();
      const thisNum = cleanNum(tbl.table_number);
      const targetSessionId = tbl.activeSession?.id;
      const isRealSession = Boolean(targetSessionId && !String(targetSessionId).startsWith("virtual_"));

      // 1. Persistência Atômica no Supabase / Banco ANTES de confirmar sucesso na UI
      if (isSupabaseConfigured() && supabase) {
        if (isRealSession) {
          const { data: closeRes, error: closeErr, offlineQueued } = await runRpcWithOfflineQueue(
            "close_table_session",
            {
              p_tenant_id: activeTenantId,
              p_session_id: targetSessionId,
              p_payment_method: "liberacao_rapida",
              p_payment_details: { quick_release: true },
              p_service_fee: 0,
              p_discount: 0,
            },
            { tenant_id: activeTenantId }
          );
          if (offlineQueued) {
            await RestaurantTable.update(tbl.id, { status: "available", current_session_id: null }).catch(() => {});
            await TableSession.update(targetSessionId, { status: "closed", closed_at: new Date().toISOString() }).catch(() => {});
            toast.warning(`Mesa ${tbl.table_number} liberada offline — será sincronizada ao reconectar.`);
          } else if (closeErr || closeRes?.success === false) {
            throw new Error(closeErr?.message || closeRes?.error || "Falha ao liberar sessão da mesa.");
          }
        } else {
          const updates = [
            supabase
              .from("restaurant_tables")
              .update({ status: "available", current_session_id: null, updated_at: new Date().toISOString() })
              .eq("tenant_id", activeTenantId)
              .eq("table_number", String(tbl.table_number)),
            supabase
              .from("orders")
              .update({ payment_status: "paid", status: "entregue", payment_method: "liberacao_rapida", updated_date: new Date().toISOString() })
              .match({ tenant_id: activeTenantId, table_number: String(tbl.table_number) })
              .neq("status", "cancelado")
              .neq("payment_status", "paid"),
            supabase
              .from("orders")
              .update({ payment_status: "paid", status: "entregue", payment_method: "liberacao_rapida", updated_date: new Date().toISOString() })
              .match({ tenant_id: activeTenantId, table_number: `Mesa ${tbl.table_number}` })
              .neq("status", "cancelado")
              .neq("payment_status", "paid"),
          ];
          if (tbl.id) {
            updates.push(
              supabase
                .from("restaurant_tables")
                .update({ status: "available", current_session_id: null, updated_at: new Date().toISOString() })
                .eq("id", tbl.id)
            );
          }
          await Promise.all(updates);
        }
      } else {
        // Fallback offline / localStorage
        if (tbl.id) {
          await RestaurantTable.update(tbl.id, { status: "available", current_session_id: null }).catch(() => {});
        }
        if (isRealSession) {
          await TableSession.update(targetSessionId, { status: "closed", closed_at: new Date().toISOString(), payment_method: "liberacao_rapida" }).catch(() => {});
        }
        if (tbl.tableOrders && tbl.tableOrders.length > 0) {
          await Promise.all(
            tbl.tableOrders.map(ord =>
              Order.update(ord.id, { status: "entregue", payment_status: "paid", payment_method: "liberacao_rapida" }).catch(() => {})
            )
          );
        }
      }

      // 2. Invalidação imediata de cache antes de atualizar UI e recarregar
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");

      // 3. Atualização da UI após confirmação real no banco
      setIsSettlementModalOpen(false);
      setIsComandaDrawerOpen(false);
      setSelectedTable(null);
      setSelectedSession(null);

      setTables(prev => prev.map(t => (t.id === tbl.id || cleanNum(t.table_number) === thisNum) ? { ...t, status: "available", current_session_id: null } : t));
      setSessions(prev => prev.filter(s => !(s.table_id === tbl.id || (cleanNum(s.table_number) === thisNum && (s.status === 'open' || s.status === 'bill_requested')))));
      setOrders(prev => prev.map(o => (cleanNum(o.table_number) === thisNum || (targetSessionId && o.table_session_id === targetSessionId)) ? { ...o, payment_status: "paid", status: "entregue" } : o));

      toast.success(`Mesa ${tbl.table_number} liberada com sucesso!`);

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
        window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
        window.dispatchEvent(new CustomEvent("db_event_orders", { detail: { type: "update" } }));
      }

      await loadAllData(false);
    } catch (err) {
      console.error("Erro ao liberar mesa:", err);
      toast.error(err?.message || "Erro ao liberar mesa. Tente novamente.");
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      await loadAllData(false);
    }
  };

  const initializeSettlementModal = (current) => {
    setSelectedTable(current);
    setSelectedSession(current.activeSession || null);
    const shouldIncludeFee = Boolean(current.includeServiceFeeActive);
    setIncludeServiceFee(shouldIncludeFee);
    setDiscountAmount(0);
    setShowDiscountField(false);

    const subtotal = current.totalConsumed || 0;
    const feeMultiplier = serviceFeeRate / 100;
    const feeVal = shouldIncludeFee ? (subtotal * feeMultiplier) : 0;
    const tot = subtotal + feeVal;
    const sessionPayments = getSessionPaymentsList(current.activeSession);
    const paid = sessionPayments.reduce((sum, p) => sum + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
    const rem = Math.max(0, tot - paid);

    setPartialPaymentAmount(rem > 0 ? rem : 0);
    setPartialPayerName("");
    setPartialNotes("");
    setCashGiven("");
    setPaymentMethod("dinheiro");
    setSettleCustomerPhone(current.activeSession?.customer_phone || "");
    setSettleCustomerName(current.activeSession?.customer_name || "");
    setSettleCustomerData(null);
    setUseCashbackOnSettle(false);
    setPartialComandaSelections({});
    setIsSettlementModalOpen(true);
  };

  // Abrir Modal de Recebimento com inicialização correta de saldo e trava de caixa fechado
  const openSettlementModal = async (table) => {
    const current = table || currentTable || selectedTable;
    if (!current) return;

    if (!cashSession.isCashDrawerOpen) {
      const refreshed = await cashSession.refreshCashSession();
      if (!refreshed?.isCashDrawerOpen) {
        setPendingCashAction({ type: "settle", table: current });
        setShowOpenCashModal(true);
        return;
      }
    }

    setSettlingComanda(null);
    initializeSettlementModal(current);
  };

  // Abrir Modal de Pagamento para uma Comanda Específica da Mesa (Saída Antecipada / Quitação Individual)
  const openComandaSettlement = async (person) => {
    const current = currentTable || selectedTable;
    if (!current || !person) return;

    if (!cashSession.isCashDrawerOpen) {
      const refreshed = await cashSession.refreshCashSession();
      if (!refreshed?.isCashDrawerOpen) {
        setPendingCashAction({ type: "settle_comanda", table: current, person });
        setShowOpenCashModal(true);
        return;
      }
    }

    setSettlingComanda(person);
    setIncludeServiceFee(Boolean(current.includeServiceFeeActive));
    setDiscountAmount(0);
    setShowDiscountField(false);

    const pRem = Number(person.remainingAmount || 0);
    setPartialPaymentAmount(pRem > 0 ? pRem : 0);
    setPartialPayerName(person.name);
    setPartialNotes(`Quitação da Comanda ${person.name}`);
    setCashGiven("");
    setPaymentMethod("dinheiro");
    setSettleCustomerPhone("");
    setSettleCustomerName(person.name || "");
    setSettleCustomerData(null);
    setUseCashbackOnSettle(false);
    setPartialComandaSelections({});
    setIsSettlementModalOpen(true);
  };

  // Abrir Modal de Criação de Nova Comanda
  const handleOpenAddComandaModal = () => {
    const effectiveTable = currentTable || selectedTable;
    if (!effectiveTable) return;
    const existing = (effectiveTable.ordersByCustomer || []).map(p => p.name);
    const nextName = getNextComandaName(existing);
    setNewComandaName("");
    setSuggestedComandaName(nextName);
    setIsAddComandaModalOpen(true);
  };

  // Criar Nova Comanda na Mesa
  const handleAddComanda = async (e) => {
    e?.preventDefault();
    const effectiveTable = currentTable || selectedTable;
    if (!effectiveTable) return;
    const savedComandas = Array.isArray(effectiveTable.activeSession?.payment_details?.comandas)
      ? effectiveTable.activeSession.payment_details.comandas
      : [];
    const existing = [
      ...(effectiveTable.ordersByCustomer || []).map(p => p.name),
      ...savedComandas,
    ];
    const rawName = newComandaName.trim() || suggestedComandaName || getNextComandaName(existing);
    const finalName = resolveUniqueComandaName(rawName, existing);

    try {
      const targetSession = effectiveTable.activeSession;
      const activeTenantId = effectiveTable.tenant_id || getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
      if (targetSession && !String(targetSession.id).startsWith("virtual_")) {
        if (isSupabaseConfigured() && supabase) {
          try {
            const { error: comandaErr } = await runRpcWithOfflineQueue(
              "create_table_comanda",
              {
                p_session_id: targetSession.id,
                p_name: finalName,
                p_tenant_id: activeTenantId,
              },
              { tenant_id: activeTenantId }
            );
            if (comandaErr) console.warn("create_table_comanda RPC:", comandaErr);
          } catch (err) {
            console.warn("create_table_comanda RPC:", err);
          }
        }

        const currentComandas = Array.isArray(targetSession.payment_details?.comandas)
          ? targetSession.payment_details.comandas
          : [];
        if (!currentComandas.some(c => c.toLowerCase() === finalName.toLowerCase())) {
          const updatedComandas = [...currentComandas, finalName];
          const updatedDetails = {
            ...(typeof targetSession.payment_details === "object" && !Array.isArray(targetSession.payment_details) ? targetSession.payment_details : {}),
            comandas: updatedComandas,
          };
          if (isSupabaseConfigured() && supabase) {
            try {
              await supabase.from("table_sessions").update({
                payment_details: updatedDetails,
                updated_at: new Date().toISOString(),
              }).eq("id", targetSession.id);
            } catch (_err) {}
          }
          await TableSession.update(targetSession.id, { payment_details: updatedDetails }).catch(() => {});
        }
      }

      setQuickOrderPersonName(finalName);
      setIsAddComandaModalOpen(false);
      setIsAddItemModalOpen(true);
      toast.success(`Comanda "${finalName}" adicionada à Mesa ${effectiveTable.table_number}!`);
      loadAllData(false);
    } catch (err) {
      console.error("Erro ao adicionar comanda:", err);
      toast.error("Erro ao adicionar comanda.");
    }
  };

  // Abrir Pré-Conta de Comanda Individual
  const handleOpenIndividualPreBill = (person) => {
    setPreBillFilterPerson(person?.name || null);
    setIsPrintPreBillOpen(true);
  };

  // Registrar Pagamento Parcial / Amortização da Mesa (Mantém mesa aberta)
  const handleRegisterPartialPayment = async () => {
    const tbl = currentTable || selectedTable;
    if (!tbl) return;

    const enteredAmount = Number(partialPaymentAmount);
    if (!enteredAmount || isNaN(enteredAmount) || enteredAmount <= 0) {
      toast.error("Informe um valor válido maior que zero.");
      return;
    }

    const subtotal = tbl.totalConsumed || 0;
    const feeMultiplier = serviceFeeRate / 100;
    const serviceFeeValue = (includeServiceFee && isServiceFeeEnabled) ? (subtotal * feeMultiplier) : 0;
    const discountVal = Number(discountAmount) || 0;
    const totalAmount = Math.max(0, subtotal + serviceFeeValue - discountVal);

    const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
    const cleanNum = (val) => String(val || "").replace(/^Mesa\s*/i, "").trim().toLowerCase();
    const thisNum = cleanNum(tbl.table_number);
    let targetSession = tbl.activeSession;
    let targetSessionId = targetSession?.id;

    // Se a sessão for virtual ou inexistente, garante sessão atômica via open_table_session (FOR UPDATE)
    if (!targetSessionId || String(targetSessionId).startsWith("virtual_")) {
      try {
        if (isSupabaseConfigured() && supabase) {
          const { data: rpcSess, error: sessErr } = await supabase.rpc("open_table_session", {
            p_tenant_id: activeTenantId,
            p_table_id: tbl.id,
            p_customer_name: tbl.activeSession?.customer_name || `Mesa ${tbl.table_number}`,
            p_customer_phone: tbl.activeSession?.customer_phone || null,
            p_people_count: 1,
          });

          if (rpcSess?.success && rpcSess?.session) {
            targetSession = rpcSess.session;
            targetSessionId = rpcSess.session.id;
          } else if (sessErr) {
            console.warn("Erro ao abrir sessão atômica para pagamento parcial:", sessErr);
          }
        }
      } catch (e) {
        console.warn("Fallback ao criar sessão:", e);
      }

      if (!targetSessionId || String(targetSessionId).startsWith("virtual_")) {
        const localSess = await TableSession.create({
          tenant_id: activeTenantId,
          table_id: tbl.id,
          table_number: String(tbl.table_number),
          customer_name: tbl.activeSession?.customer_name || `Mesa ${tbl.table_number}`,
          customer_phone: tbl.activeSession?.customer_phone || "",
          people_count: 1,
          status: "open",
          opened_at: new Date().toISOString(),
          subtotal: subtotal,
        });
        targetSession = localSess;
        targetSessionId = localSess.id;
      }
    }

    const existingPayments = getSessionPaymentsList(targetSession);
    const priorPaidTotal = existingPayments.reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
    const remainingToPay = Math.max(0, totalAmount - priorPaidTotal);

    if (enteredAmount > (remainingToPay + 0.01)) {
      toast.error(`O valor digitado (R$ ${enteredAmount.toFixed(2).replace(".", ",")}) excede o saldo restante de R$ ${remainingToPay.toFixed(2).replace(".", ",")}.`);
      return;
    }

    try {
      setIsRegisteringPartial(true);

      const paymentId = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanPartialPhone = String(settleCustomerPhone || "").replace(/\D/g, "");
      const payerNameResolved =
        partialPayerName.trim() ||
        settleCustomerName.trim() ||
        settlingComanda?.name ||
        targetSession?.customer_name ||
        "Cliente Mesa";

      const cbEnabled = Boolean(settings?.cashback_enabled);
      const cbMaxPctRaw = Number(settings?.cashback_max_discount_percentage ?? 50);
      const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
      const availCb = Number(settleCustomerData?.cashback_balance || 0);
      const maxPartialCb = cbEnabled && availCb > 0 && enteredAmount > 0
        ? Math.min(availCb, Math.round(enteredAmount * (effectiveCbMaxPct / 100) * 100) / 100)
        : 0;
      const requestedPartialCb = useCashbackOnSettle ? maxPartialCb : 0;

      let appliedPartialCb = 0;
      let earnedPartialCb = 0;
      let netPartialPaid = enteredAmount;

      if (cbEnabled && cleanPartialPhone.length >= 10 && isSupabaseConfigured() && supabase) {
        const { data: cbRes, error: cbErr } = await supabase.rpc("process_table_partial_cashback", {
          p_tenant_id: activeTenantId,
          p_session_id: targetSessionId,
          p_table_number: String(tbl.table_number || ""),
          p_payment_id: paymentId,
          p_customer_phone: cleanPartialPhone,
          p_customer_name: payerNameResolved,
          p_gross_amount: enteredAmount,
          p_use_cashback: Boolean(useCashbackOnSettle && requestedPartialCb > 0),
          p_cashback_amount: requestedPartialCb,
        });
        if (!cbErr && cbRes?.success) {
          appliedPartialCb = Number(cbRes.cashback_discount || 0);
          earnedPartialCb = Number(cbRes.cashback_earned || 0);
          netPartialPaid = Number(cbRes.net_paid ?? Math.max(0, enteredAmount - appliedPartialCb));
        }
      }

      const cashGivenNum = paymentMethod === "dinheiro" && cashGiven ? Number(cashGiven) : null;
      const changeVal = (cashGivenNum && cashGivenNum > netPartialPaid) ? (cashGivenNum - netPartialPaid) : 0;

      const selectedComandaAllocs =
        !settlingComanda && settlementTab === "shared"
          ? computePartialComandaBreakdown(
              (tbl.ordersByCustomer || [])
                .map((p) => ({
                  id: p.id || null,
                  name: p.name,
                  rem: Number(p.remainingAmount || 0),
                }))
                .filter((p) => p.rem > 0.01),
              partialComandaSelections
            ).allocations.filter((a) => a.payAmt > 0.009)
          : [];

      const newPaymentsList = [];
      if (selectedComandaAllocs.length > 0) {
        let remCbDiscount = appliedPartialCb;
        let remCbEarned = earnedPartialCb;
        let remNet = netPartialPaid;
        selectedComandaAllocs.forEach((alloc, idx) => {
          const isLast = idx === selectedComandaAllocs.length - 1;
          const ratio = enteredAmount > 0 ? alloc.payAmt / enteredAmount : 0;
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

          newPaymentsList.push({
            id: selectedComandaAllocs.length === 1 ? paymentId : `${paymentId}_${idx + 1}`,
            amount: allocNet,
            cashback_discount: allocCbDiscount,
            cashback_earned: allocCbEarned,
            customer_phone: cleanPartialPhone.length >= 10 ? cleanPartialPhone : null,
            method: paymentMethod,
            method_label: getPaymentMethodLabel(paymentMethod),
            customer_name: alloc.name,
            notes: partialNotes.trim() || null,
            cash_given: isLast ? cashGivenNum : null,
            change_amount: isLast ? changeVal : 0,
            created_at: new Date().toISOString(),
          });
        });
      } else {
        newPaymentsList.push({
          id: paymentId,
          amount: netPartialPaid,
          cashback_discount: appliedPartialCb,
          cashback_earned: earnedPartialCb,
          customer_phone: cleanPartialPhone.length >= 10 ? cleanPartialPhone : null,
          method: paymentMethod,
          method_label: getPaymentMethodLabel(paymentMethod),
          customer_name: partialPayerName.trim() || settleCustomerName.trim() || null,
          notes: partialNotes.trim() || null,
          cash_given: cashGivenNum,
          change_amount: changeVal,
          created_at: new Date().toISOString(),
        });
      }
      const newPayment = newPaymentsList[0];

      let authoritativeSessionObj = null;

      // Persistência profissional via process_table_payment ou fallback compatível
      if (isSupabaseConfigured() && supabase && targetSessionId && !String(targetSessionId).startsWith("virtual_")) {
        // Mapeia comandas envolvidas no rateio
        const sessionComandas = comandas.filter(c => c.table_session_id === targetSessionId);
        let allocations = [];

        if (settlementTab === "shared" && Object.keys(sharedAllocations).length > 0) {
          allocations = Object.entries(sharedAllocations)
            .filter(([_, amt]) => Number(amt) > 0)
            .map(([cId, amt]) => ({
              comanda_id: cId,
              amount: Number(amt),
            }));
        } else if (settlingComanda) {
          let cId = settlingComanda.id;
          if (!cId) {
            const found = sessionComandas.find(c => c.name.toLowerCase() === settlingComanda.name.toLowerCase());
            cId = found?.id;
          }
          if (cId) {
            allocations = [{ comanda_id: cId, amount: enteredAmount }];
          }
        } else if (sessionComandas.length === 1) {
          allocations = [{ comanda_id: sessionComandas[0].id, amount: enteredAmount }];
        }

        if (allocations.length > 0 && Math.abs(allocations.reduce((s, a) => s + a.amount, 0) - enteredAmount) < 0.01) {
          const idempotencyKey = `pay_client_${targetSessionId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const { data: rpcProcRes, error: rpcProcErr } = await supabase.rpc("process_table_payment", {
            p_session_id: targetSessionId,
            p_tenant_id: activeTenantId,
            p_amount: enteredAmount,
            p_payment_method: paymentMethod,
            p_allocations: allocations,
            p_idempotency_key: idempotencyKey,
            p_paid_by_name: partialPayerName.trim() || null,
          });

          if (rpcProcErr) {
            console.warn("RPC process_table_payment retornou erro, tentando fallback:", rpcProcErr);
          }
        }

        // Continua com add_table_session_partial_payment para sincronizar payment_details atomicamente
        for (const payItem of newPaymentsList) {
          const { data: rpcPayRes, error: rpcPayErr } = await supabase.rpc("add_table_session_partial_payment", {
            p_session_id: targetSessionId,
            p_payment: payItem,
            p_service_fee_included: includeServiceFee,
            p_discount: discountVal,
          });

          if (rpcPayErr || !rpcPayRes?.success) {
            throw new Error(rpcPayErr?.message || rpcPayRes?.error || "Erro ao registrar pagamento parcial no servidor.");
          }
          authoritativeSessionObj = rpcPayRes.session;
        }
      } else {
        const updatedPayments = [...existingPayments, ...newPaymentsList];
        const updatedPaymentDetails = {
          ...(typeof targetSession?.payment_details === "object" && !Array.isArray(targetSession.payment_details) ? targetSession.payment_details : {}),
          payments: updatedPayments,
          service_fee_included: includeServiceFee,
          discount: discountVal,
        };
        authoritativeSessionObj = {
          ...(targetSession || {}),
          id: targetSessionId,
          table_id: tbl.id,
          table_number: String(tbl.table_number),
          status: "open",
          payment_details: updatedPaymentDetails,
        };
        if (targetSessionId) {
          await TableSession.update(targetSessionId, { payment_details: updatedPaymentDetails }).catch(() => {});
        }
      }

      const authPayments = getSessionPaymentsList(authoritativeSessionObj);
      const authPaidTotal = authPayments.reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
      const newRemaining = Math.max(0, totalAmount - authPaidTotal);

      setSessions(prev => {
        const found = prev.some(s => s.id === targetSessionId || (tbl.id && s.table_id === tbl.id) || cleanNum(s.table_number) === thisNum);
        if (found) {
          return prev.map(s => (s.id === targetSessionId || (tbl.id && s.table_id === tbl.id) || cleanNum(s.table_number) === thisNum) ? {
            ...s,
            ...authoritativeSessionObj,
          } : s);
        }
        return [authoritativeSessionObj, ...prev];
      });

      setSelectedSession(authoritativeSessionObj);
      setSelectedTable(prev => prev ? { ...prev, activeSession: authoritativeSessionObj } : null);

      if (settlingComanda) {
        toast.success(`Comanda "${settlingComanda.name}" de R$ ${enteredAmount.toFixed(2).replace(".", ",")} quitada com sucesso! A Mesa ${tbl.table_number} continua aberta.`);
        setSettlingComanda(null);
      } else if (newRemaining <= 0.01) {
        toast.success(`Pagamento de R$ ${enteredAmount.toFixed(2).replace(".", ",")} registrado! Mesa 100% quitada.`);
      } else {
        toast.success(`Pagamento de R$ ${enteredAmount.toFixed(2).replace(".", ",")} recebido! Resta a pagar: R$ ${newRemaining.toFixed(2).replace(".", ",")}.`);
      }

      if (newPayment.cashback_earned > 0) {
        toast.info(`🎁 +R$ ${Number(newPayment.cashback_earned).toFixed(2).replace(".", ",")} de cashback creditado na parcela!`);
      }

      setIsSettlementModalOpen(false);
      setPartialPaymentAmount(newRemaining > 0 ? newRemaining : 0);
      setPartialPayerName("");
      setPartialNotes("");
      setCashGiven(0);
      setUseCashbackOnSettle(false);
      setSettleCustomerData(null);
      setPartialComandaSelections({});

      invalidateCache("table_sessions");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
      }
    } catch (err) {
      console.error("Erro ao registrar pagamento parcial:", err);
      toast.error("Erro ao registrar pagamento parcial.");
    } finally {
      setIsRegisteringPartial(false);
    }
  };

  // Estornar / Remover Pagamento Parcial
  const handleRemovePartialPayment = async (paymentId) => {
    const tbl = currentTable || selectedTable;
    if (!tbl) return;

    const cleanNum = (val) => String(val || "").replace(/^Mesa\s*/i, "").trim().toLowerCase();
    const thisNum = cleanNum(tbl.table_number);
    const targetSession = tbl.activeSession;
    const targetSessionId = targetSession?.id;
    if (!targetSessionId) return;

    try {
      let authoritativeSessionObj = null;
      const existingPaymentsBefore = getSessionPaymentsList(targetSession);
      const removedPaymentObj = existingPaymentsBefore.find(p => p.id === paymentId);

      if (isSupabaseConfigured() && supabase && !String(targetSessionId).startsWith("virtual_")) {
        const { data: rpcRemRes, error: rpcRemErr } = await supabase.rpc("remove_table_session_partial_payment", {
          p_session_id: targetSessionId,
          p_payment_id: String(paymentId),
          p_service_fee_included: includeServiceFee,
          p_discount: Number(discountAmount) || 0,
        });

        if (rpcRemErr || !rpcRemRes?.success) {
          toast.error(rpcRemErr?.message || rpcRemRes?.error || "Erro ao estornar pagamento parcial.");
          return;
        }
        authoritativeSessionObj = rpcRemRes.session;
      } else {
        const existingPayments = getSessionPaymentsList(targetSession);
        const updatedPayments = existingPayments.filter(p => p.id !== paymentId);
        const updatedPaymentDetails = {
          ...(typeof targetSession?.payment_details === "object" && !Array.isArray(targetSession.payment_details) ? targetSession.payment_details : {}),
          payments: updatedPayments,
          service_fee_included: includeServiceFee,
          discount: Number(discountAmount) || 0,
        };
        authoritativeSessionObj = {
          ...targetSession,
          payment_details: updatedPaymentDetails,
        };
        await TableSession.update(targetSessionId, { payment_details: updatedPaymentDetails }).catch(() => {});
      }

      if (
        removedPaymentObj?.customer_phone &&
        (Number(removedPaymentObj.cashback_discount || 0) > 0 || Number(removedPaymentObj.cashback_earned || 0) > 0) &&
        isSupabaseConfigured() &&
        supabase
      ) {
        await supabase
          .rpc("revert_table_partial_cashback", {
            p_tenant_id: getActiveTenantId(),
            p_customer_phone: removedPaymentObj.customer_phone,
            p_cashback_discount: Number(removedPaymentObj.cashback_discount || 0),
            p_cashback_earned: Number(removedPaymentObj.cashback_earned || 0),
            p_table_number: String(tbl.table_number || ""),
            p_payment_id: String(paymentId),
          })
          .catch((e) => console.warn("revert_table_partial_cashback:", e));
      }

      setSessions(prev => prev.map(s => (s.id === targetSessionId || (tbl.id && s.table_id === tbl.id) || cleanNum(s.table_number) === thisNum) ? {
        ...s,
        ...authoritativeSessionObj,
      } : s));

      setSelectedSession(authoritativeSessionObj);
      setSelectedTable(prev => prev ? { ...prev, activeSession: authoritativeSessionObj } : null);

      toast.info("Pagamento parcial estornado.");
      invalidateCache("table_sessions");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
      }
    } catch (err) {
      console.error("Erro ao estornar pagamento parcial:", err);
      toast.error("Erro ao estornar pagamento parcial.");
    }
  };

  // Close Session & Liquidate Bill (com suporte a múltiplos pagamentos combinados)
  const handleFinalizeSettlement = async () => {
    const tbl = currentTable || selectedTable;
    if (!tbl) return;

    try {
      setIsClosingSession(true);
      const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
      const cleanNum = (val) => String(val || "").replace(/^Mesa\s*/i, "").trim().toLowerCase();
      const thisNum = cleanNum(tbl.table_number);
      let targetSession = selectedSession || tbl.activeSession;
      let targetSessionId = targetSession?.id;
      const isRealSession = targetSessionId && !String(targetSessionId).startsWith("virtual_");

      const subtotal = tbl.totalConsumed || 0;
      const feeMultiplier = serviceFeeRate / 100;
      const serviceFeeValue = (includeServiceFee && isServiceFeeEnabled) ? (subtotal * feeMultiplier) : 0;
      const discountVal = Number(discountAmount) || 0;
      const baseTotal = Math.max(0, subtotal + serviceFeeValue - discountVal);

      // Pagamentos parciais já registrados
      const priorPayments = getSessionPaymentsList(targetSession);
      const priorPaidTotal = priorPayments.reduce((s, p) => s + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
      const remainingBeforeCashback = Math.max(0, baseTotal - priorPaidTotal);

      const cbEnabled = Boolean(settings?.cashback_enabled);
      const cbMaxPctRaw = Number(settings?.cashback_max_discount_percentage ?? 50);
      const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
      const availCb = Number(settleCustomerData?.cashback_balance || 0);
      const maxCb = cbEnabled && availCb > 0 && remainingBeforeCashback > 0
        ? Math.min(availCb, Math.round(remainingBeforeCashback * (effectiveCbMaxPct / 100) * 100) / 100)
        : 0;
      const appliedCashback = useCashbackOnSettle ? maxCb : 0;
      const totalAmount = Math.max(0, baseTotal - appliedCashback);
      const remainingToSettle = Math.max(0, remainingBeforeCashback - appliedCashback);

      // Se ainda resta saldo e o operador está finalizando a mesa, registra a última parcela
      const allFinalPayments = [...priorPayments];
      if (remainingToSettle > 0) {
        const cashGivenNum = paymentMethod === "dinheiro" && cashGiven ? Number(cashGiven) : null;
        const changeVal = (cashGivenNum && cashGivenNum > remainingToSettle) ? (cashGivenNum - remainingToSettle) : 0;

        const finalPaymentRecord = {
          id: `pay_${Date.now()}_final`,
          amount: remainingToSettle,
          method: paymentMethod,
          method_label: getPaymentMethodLabel(paymentMethod),
          customer_name: partialPayerName.trim() || null,
          notes: partialNotes.trim() || null,
          cash_given: cashGivenNum,
          change_amount: changeVal,
          created_at: new Date().toISOString(),
        };
        allFinalPayments.push(finalPaymentRecord);
      }

      // Determina método de pagamento final (único ou múltiplo)
      const uniqueMethods = [...new Set(allFinalPayments.map(p => p.method))];
      let finalPaymentMethod = paymentMethod;
      if (uniqueMethods.length > 1) {
        finalPaymentMethod = "multiplo";
      } else if (uniqueMethods.length === 1) {
        finalPaymentMethod = uniqueMethods[0];
      }

      const finalPaymentDetails = {
        cash_given: paymentMethod === "dinheiro" && cashGiven ? Number(cashGiven) : null,
        service_fee_included: includeServiceFee,
        discount: discountVal,
        payments: allFinalPayments,
      };

      let closeResultData = null;
      // 1. Persistência Atômica no Supabase / RPC ANTES de confirmar sucesso na UI
      if (isSupabaseConfigured() && supabase) {
        if (isRealSession) {
          // Se houver saldo restante a liquidar, tenta process_table_payment para a última parcela
          if (remainingToSettle > 0) {
            const sessionComandas = comandas.filter(c => c.table_session_id === targetSessionId && c.status === 'open');
            if (sessionComandas.length > 0) {
              const perComanda = (remainingToSettle / sessionComandas.length);
              const autoAllocs = sessionComandas.map((c, idx) => ({
                comanda_id: c.id,
                amount: idx === sessionComandas.length - 1 ? (remainingToSettle - (perComanda * (sessionComandas.length - 1))) : perComanda,
              }));
              try {
                const { error: payErr } = await supabase.rpc("process_table_payment", {
                  p_session_id: targetSessionId,
                  p_tenant_id: activeTenantId,
                  p_amount: remainingToSettle,
                  p_payment_method: paymentMethod,
                  p_allocations: autoAllocs,
                  p_idempotency_key: `pay_final_${targetSessionId}_${Date.now()}`,
                  p_paid_by_name: partialPayerName.trim() || null,
                });
                if (payErr) console.warn("process_table_payment final:", payErr);
              } catch (err) {
                console.warn("process_table_payment final:", err);
              }
            }
          }

          // Fecha sessão, pedidos, comandas e libera a mesa física atomicamente
          const cleanSettlePhone = String(settleCustomerPhone || "").replace(/\D/g, "");
          const { data: closeRes, error: closeErr, offlineQueued } = await runRpcWithOfflineQueue(
            "close_table_session",
            {
              p_tenant_id: activeTenantId,
              p_session_id: targetSessionId,
              p_payment_method: finalPaymentMethod,
              p_payment_details: finalPaymentDetails,
              p_service_fee: serviceFeeValue,
              p_discount: discountVal,
              p_customer_phone: cleanSettlePhone.length >= 10 ? cleanSettlePhone : null,
              p_customer_name: settleCustomerName.trim() || targetSession?.customer_name || null,
              p_use_cashback: Boolean(useCashbackOnSettle && appliedCashback > 0),
              p_cashback_amount: appliedCashback,
              p_cashback_base_amount: remainingBeforeCashback,
            },
            { tenant_id: activeTenantId }
          );
          closeResultData = closeRes;

          if (offlineQueued) {
            await RestaurantTable.update(tbl.id, { status: "available", current_session_id: null }).catch(() => {});
            await TableSession.update(targetSessionId, { status: "closed", closed_at: new Date().toISOString() }).catch(() => {});
          } else if (closeErr || closeRes?.success === false) {
            throw new Error(closeErr?.message || closeRes?.error || "Erro ao fechar a sessão da mesa.");
          }
        } else {
          const updates = [
            supabase
              .from("restaurant_tables")
              .update({ status: "available", current_session_id: null, updated_at: new Date().toISOString() })
              .eq("tenant_id", activeTenantId)
              .eq("table_number", String(tbl.table_number)),
            supabase
              .from("orders")
              .update({ payment_status: "paid", status: "entregue", payment_method: finalPaymentMethod, updated_date: new Date().toISOString() })
              .match({ tenant_id: activeTenantId, table_number: String(tbl.table_number) })
              .neq("status", "cancelado")
              .neq("payment_status", "paid"),
            supabase
              .from("orders")
              .update({ payment_status: "paid", status: "entregue", payment_method: finalPaymentMethod, updated_date: new Date().toISOString() })
              .match({ tenant_id: activeTenantId, table_number: `Mesa ${tbl.table_number}` })
              .neq("status", "cancelado")
              .neq("payment_status", "paid"),
          ];
          if (tbl.id) {
            updates.push(
              supabase
                .from("restaurant_tables")
                .update({ status: "available", current_session_id: null, updated_at: new Date().toISOString() })
                .eq("id", tbl.id)
            );
          }
          await Promise.all(updates);
        }
      } else {
        // Fallback offline / localStorage
        if (tbl.id) {
          await RestaurantTable.update(tbl.id, { status: "available", current_session_id: null }).catch(() => {});
        }
        if (isRealSession) {
          await TableSession.update(targetSessionId, {
            status: "closed",
            closed_at: new Date().toISOString(),
            subtotal: subtotal,
            service_fee: serviceFeeValue,
            discount: discountVal,
            total_amount: totalAmount,
            payment_method: finalPaymentMethod,
            payment_details: finalPaymentDetails,
          }).catch(() => {});
        }
        if (tbl.tableOrders && tbl.tableOrders.length > 0) {
          await Promise.all(
            tbl.tableOrders.map(ord =>
              Order.update(ord.id, {
                status: "entregue",
                payment_status: "paid",
                payment_method: finalPaymentMethod,
                ...(!ord.cash_session_id && cashSession.cashDrawerInfo?.sessionId
                  ? { cash_session_id: cashSession.cashDrawerInfo.sessionId }
                  : {}),
              }).catch(() => {})
            )
          );
        }
      }

      // 2. Invalidação imediata de cache antes de atualizar UI e recarregar
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");

      // 3. Atualização da UI após confirmação real no banco
      setIsSettlementModalOpen(false);
      setIsComandaDrawerOpen(false);
      setSelectedTable(null);
      setSelectedSession(null);

      setTables(prev => prev.map(t => (t.id === tbl.id || cleanNum(t.table_number) === thisNum) ? { ...t, status: "available", current_session_id: null } : t));
      setSessions(prev => prev.filter(s => !(s.table_id === tbl.id || (cleanNum(s.table_number) === thisNum && (s.status === 'open' || s.status === 'bill_requested')))));
      setOrders(prev => prev.map(o => (cleanNum(o.table_number) === thisNum || (targetSessionId && o.table_session_id === targetSessionId)) ? { 
        ...o, 
        payment_status: "paid", 
        status: "entregue",
        payment_method: finalPaymentMethod,
      } : o));

      toast.success(`Mesa ${tbl.table_number} liquidada e liberada com sucesso!`);
      if (Number(closeResultData?.cashback_earned || 0) > 0) {
        toast.info(`🎁 +R$ ${Number(closeResultData.cashback_earned).toFixed(2).replace(".", ",")} de cashback creditado ao cliente!`);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
        window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
        window.dispatchEvent(new CustomEvent("db_event_orders", { detail: { type: "update" } }));
      }

      await loadAllData(false);
    } catch (err) {
      console.error("Erro ao fechar mesa:", err);
      toast.error(err?.message || "Erro ao liquidar comanda. Tente novamente.");
      invalidateCache("restaurant_tables");
      invalidateCache("table_sessions");
      invalidateCache("orders");
      await loadAllData(false);
    } finally {
      setIsClosingSession(false);
    }
  };

  // Quick launch to PDV with this table preselected
  const handleLaunchToPDV = (tableNum) => {
    localStorage.setItem("pdv_preselected_table", String(tableNum));
    navigate(createPageUrl("PDV"));
  };

  // Add Item to Quick Cart inside Comanda
  const addToQuickCart = (product) => {
    setQuickCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateQuickCartQty = (productId, delta) => {
    setQuickCart(prev => prev.map(item => {
      if (item.id === productId) {
        const newQty = item.qty + delta;
        return newQty > 0 ? { ...item, qty: newQty } : null;
      }
      return item;
    }).filter(Boolean));
  };

  // Submit Quick Order round to Table
  const handleSubmitQuickOrder = async () => {
    const effectiveTable = currentTable || selectedTable;
    if (quickCart.length === 0 || !effectiveTable) return;

    try {
      setIsSubmittingQuickOrder(true);
      const activeTenantId = getActiveTenantId() || "a0000000-0000-0000-0000-000000000001";
      const totalCart = quickCart.reduce((sum, it) => sum + (Number(it.price) * it.qty), 0);
      const existingComandas = (effectiveTable.ordersByCustomer || []).map(p => p.name);
      const fallbackName = existingComandas.length > 0 ? existingComandas[0] : (effectiveTable.activeSession?.customer_name || "Comanda 1");
      const personName = quickOrderPersonName.trim() || fallbackName;

      const orderData = {
        tenant_id: activeTenantId,
        customer_name: personName,
        customer_phone: effectiveTable.activeSession?.customer_phone || "",
        total_amount: totalCart,
        status: "confirmado",
        payment_method: "comanda_mesa",
        order_type: "dine_in",
        table_number: String(effectiveTable.table_number),
        table_session_id: effectiveTable.activeSession?.id && !String(effectiveTable.activeSession.id).startsWith("virtual_") ? effectiveTable.activeSession.id : null,
        items: stampOrderItemsWithSectors(
          quickCart.map(item => {
            const cat = categories.find(c => c.id === item.category_id || c.id === item.category);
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
          toast.warning(`Sem internet: pedido de ${personName} na Mesa ${effectiveTable.table_number} salvo offline (enviado ao Spooler local).`);
        } else {
          toast.success(`Pedido de ${personName} lançado na Mesa ${effectiveTable.table_number}!`);
        }
      }
      setQuickCart([]);
      setQuickOrderPersonName("");
      setIsAddItemModalOpen(false);
      await loadAllData();
    } catch (err) {
      console.error("Erro ao lançar itens na mesa:", err);
      toast.error("Erro ao lançar itens.");
    } finally {
      setIsSubmittingQuickOrder(false);
    }
  };

  // Base URL for QR Codes
  const origin = typeof window !== "undefined" ? window.location.origin : "https://pedemuleke.com.br";
  const storeSlug = settings?.slug || localStorage.getItem("current_tenant_slug") || "vrumm";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header com Título e Ações Globais */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">Salão & Mesas</h1>
            <Badge variant="outline" className="text-xs font-semibold text-stone-600 bg-stone-50 border-stone-300">
              Controle Local
            </Badge>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">Gestão em tempo real de comandas, pré-contas e consumo de mesas</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={() => setIsQrModalOpen(true)}
            variant="outline"
            className="h-9 rounded-lg border-stone-300 font-semibold text-xs text-stone-700 hover:text-stone-900 hover:bg-stone-50 gap-2 cursor-pointer shadow-2xs"
          >
            <QrCode className="w-3.5 h-3.5 text-stone-600" />
            <span className="hidden sm:inline">QR Codes das Mesas</span>
            <span className="sm:hidden">QR Codes</span>
          </Button>

          <Button
            onClick={() => {
              setAddTableMode("single");
              setNewTableNumber(String(tables.length + 1));
              setIsAddTableModalOpen(true);
            }}
            className="h-9 rounded-lg bg-stone-900 hover:bg-black text-white font-semibold text-xs gap-1.5 cursor-pointer shadow-xs transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Mesa</span>
          </Button>
        </div>
      </div>

      {/* Banner de Status do Caixa (Abertura em 1 clique / Pedidos órfãos) */}
      {(!cashSession.isCashDrawerOpen || cashSession.orphanOrders.length > 0) && (
        <CashSessionBanner
          isLoading={cashSession.isLoadingSession}
          isCashDrawerOpen={cashSession.isCashDrawerOpen}
          cashDrawerInfo={cashSession.cashDrawerInfo}
          orphanOrders={cashSession.orphanOrders}
          onOpenCashClick={() => {
            setPendingCashAction(null);
            setShowOpenCashModal(true);
          }}
          onAttachOrphans={cashSession.attachOrphans}
          compactWhenOpenWithoutOrphans={false}
        />
      )}

      {/* Barra de Filtros, Consumo em Aberto e Busca */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-2xs">
        {/* Tabs de Status */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            onClick={() => setFilterStatus("all")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer",
              filterStatus === "all"
                ? "bg-stone-900 text-white font-semibold shadow-2xs"
                : "text-stone-600 hover:bg-stone-100"
            )}
          >
            Todas ({metrics.total})
          </button>

          <button
            onClick={() => setFilterStatus("available")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5",
              filterStatus === "available"
                ? "bg-emerald-700 text-white font-semibold shadow-2xs"
                : "text-stone-600 hover:bg-stone-100"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
            Livres ({metrics.available})
          </button>

          <button
            onClick={() => setFilterStatus("occupied")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5",
              filterStatus === "occupied"
                ? "bg-amber-600 text-white font-semibold shadow-2xs"
                : "text-stone-600 hover:bg-stone-100"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
            Ocupadas ({metrics.occupied})
          </button>

          <button
            onClick={() => setFilterStatus("bill_requested")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5",
              filterStatus === "bill_requested"
                ? "bg-blue-600 text-white font-semibold shadow-2xs"
                : "text-stone-600 hover:bg-stone-100"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block"></span>
            Pré-Conta ({metrics.billRequested})
          </button>
        </div>

        {/* Consumo em Aberto + Input de Busca */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFilterStatus((prev) => (prev === "occupied" ? "all" : "occupied"))}
            title="Clique para filtrar mesas ocupadas"
            className={cn(
              "h-9 px-3 rounded-lg border flex items-center justify-between sm:justify-start gap-2 text-xs transition-all cursor-pointer shrink-0",
              metrics.totalRevenueOpen > 0
                ? "bg-emerald-50/90 border-emerald-200 text-emerald-900 hover:bg-emerald-100/80"
                : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
            )}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Receipt
                className={cn(
                  "w-3.5 h-3.5 shrink-0",
                  metrics.totalRevenueOpen > 0 ? "text-emerald-700" : "text-stone-400"
                )}
              />
              <span>Em aberto</span>
            </span>
            <span
              className={cn(
                "font-mono tabular-nums font-bold",
                metrics.totalRevenueOpen > 0 ? "text-emerald-800" : "text-stone-600"
              )}
            >
              R$ {metrics.totalRevenueOpen.toFixed(2).replace(".", ",")}
            </span>
          </button>

          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por mesa ou cliente..."
              className="pl-9 h-9 rounded-lg border-stone-200 text-xs bg-stone-50/50 focus:bg-white"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid de Mesas */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#047857]"></div>
          <p className="text-xs font-semibold text-stone-500">Carregando mesas do salão...</p>
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-stone-300 p-12 text-center max-w-lg mx-auto shadow-2xs">
          <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center text-stone-600 mx-auto mb-3">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-stone-900">Nenhuma mesa encontrada</h3>
          <p className="text-xs text-stone-500 mt-1 mb-5">
            {searchQuery 
              ? "Tente buscar por outro número ou limpe o filtro."
              : "Você ainda não possui mesas cadastradas para este estabelecimento."}
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button
              onClick={() => {
                setAddTableMode("batch");
                setIsAddTableModalOpen(true);
              }}
              className="bg-stone-900 hover:bg-black text-white font-semibold text-xs h-9 px-4 rounded-lg gap-2 cursor-pointer shadow-xs"
            >
              <Layers className="w-4 h-4" />
              <span>Gerar 10 Mesas</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
          {filteredTables.map((table) => {
            const isAvailable = table.effectiveStatus === 'available';
            const isOccupied = table.effectiveStatus === 'occupied';
            const isBillRequested = table.effectiveStatus === 'bill_requested';

            return (
              <div
                key={table.id}
                onClick={() => handleTableClick(table)}
                className={cn(
                  "group relative rounded-xl p-4 border transition-all duration-150 cursor-pointer flex flex-col justify-between select-none shadow-2xs hover:shadow-xs",
                  isAvailable && "bg-white border-stone-200 hover:border-emerald-500",
                  isOccupied && "bg-amber-50/40 border-amber-300 hover:border-amber-500",
                  isBillRequested && "bg-blue-50/40 border-blue-300 hover:border-blue-500"
                )}
              >
                {/* Top: Número da mesa e Badge de Status */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">MESA</span>
                      <span className={cn(
                        "text-2xl font-bold font-mono tracking-tight",
                        isAvailable && "text-stone-900 group-hover:text-emerald-700",
                        isOccupied && "text-amber-950",
                        isBillRequested && "text-blue-950"
                      )}>
                        {table.table_number}
                      </span>
                    </div>

                    {/* Status Pill */}
                    <span className={cn(
                      "text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border flex items-center gap-1",
                      isAvailable && "bg-emerald-50 text-emerald-800 border-emerald-300",
                      isOccupied && "bg-amber-100 text-amber-900 border-amber-300",
                      isBillRequested && "bg-blue-100 text-blue-900 border-blue-300"
                    )}>
                      <span className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        isAvailable && "bg-emerald-600",
                        isOccupied && "bg-amber-600",
                        isBillRequested && "bg-blue-600"
                      )}></span>
                      {isAvailable && "Livre"}
                      {isOccupied && "Ocupada"}
                      {isBillRequested && "Pré-Conta"}
                    </span>
                  </div>

                  {/* Detalhes de Ocupação & Cronômetros */}
                  {isAvailable ? (
                    <div className="py-2 space-y-1">
                      <p className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                        <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Mesa Livre</span>
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {table.capacity ? `Capacidade: ${table.capacity} pessoas` : "Pronta para atendimento"}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 py-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 truncate">
                          <User className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                          <span className="truncate">{table.activeSession?.customer_name || "Cliente"}</span>
                        </div>
                        {table.tableDurationText && (
                          <span className="text-[10px] font-bold text-gray-500 bg-white/80 border border-gray-200/80 px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                            <Clock className="w-2.5 h-2.5 text-gray-400" />
                            {table.tableDurationText}
                          </span>
                        )}
                      </div>

                      {/* Badge Inteligente do Último Pedido (Giro de Mesa) */}
                      {table.lastOrderBadge && (
                        <div>
                          <span className={cn(
                            "text-[10px] font-black px-2 py-0.5 rounded-lg border inline-flex items-center gap-1.5 shadow-2xs",
                            table.lastOrderBadge.style
                          )}>
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", table.lastOrderBadge.dot)} />
                            <span>{table.lastOrderBadge.text}</span>
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-gray-500 font-medium">
                        <span className="flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3 text-gray-400" />
                          {table.totalItemsCount} {table.totalItemsCount === 1 ? "item pedido" : "itens pedidos"}
                        </span>
                        {table.ordersByCustomer && table.ordersByCustomer.length > 1 && (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-150">
                            {table.ordersByCustomer.length} clientes
                          </span>
                        )}
                      </div>

                      {/* Prévia das comandas da mesa */}
                      {table.ordersByCustomer && table.ordersByCustomer.length > 0 && (
                        <div className="pt-1.5 border-t border-amber-200/60 space-y-0.5">
                          {table.ordersByCustomer.slice(0, 3).map((person, pIdx) => (
                            <div key={person.id || person.name || pIdx} className="flex items-center justify-between gap-2 text-[11px] text-gray-700 font-medium">
                              <span className="truncate">
                                <span className="font-bold text-amber-900 mr-1">•</span>
                                {person.name}
                              </span>
                              <span className={cn("font-mono text-[10.5px] font-bold shrink-0", person.isPaid ? "text-emerald-700" : "text-stone-700")}>
                                {person.isPaid ? "Pago" : `R$ ${Number(person.totalAmount || 0).toFixed(2).replace(".", ",")}`}
                              </span>
                            </div>
                          ))}
                          {table.ordersByCustomer.length > 3 && (
                            <p className="text-[10px] text-amber-800 font-bold">
                              +{table.ordersByCustomer.length - 3} outra{table.ordersByCustomer.length - 3 > 1 ? "s" : ""} comanda{table.ordersByCustomer.length - 3 > 1 ? "s" : ""}...
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom: Valor Consumido ou Ação de Abrir */}
                <div className="mt-3.5 pt-2.5 border-t border-stone-200/60 flex items-center justify-between">
                  {isAvailable ? (
                    <>
                      <span className="text-[11px] text-emerald-700 font-semibold group-hover:underline flex items-center gap-1">
                        <Plus className="w-3 h-3" />
                        Abrir Mesa
                      </span>
                      <button
                        onClick={(e) => handleDeleteTable(table.id, table.table_number, e)}
                        title="Excluir mesa"
                        className="text-stone-300 hover:text-rose-600 transition-colors p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <div>
                        {table.hasPartialPayments ? (
                          <>
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[9px] uppercase font-semibold text-stone-400">Resta a Pagar</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Pago: R$ {table.paidAmount.toFixed(2).replace(".", ",")}
                              </span>
                            </div>
                            <p className={cn(
                              "text-sm font-bold font-mono",
                              table.remainingBalance === 0 ? "text-emerald-700" : "text-stone-900"
                            )}>
                              {table.remainingBalance === 0 ? "100% Quitado" : `R$ ${table.remainingBalance.toFixed(2).replace(".", ",")}`}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-[9px] uppercase font-semibold text-stone-400">Consumo Aberto</p>
                            <p className="text-sm font-bold font-mono text-stone-900">
                              R$ {table.totalConsumed.toFixed(2).replace(".", ",")}
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <span className={cn(
                          "w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs transition-colors",
                          isOccupied && "bg-amber-200/80 text-amber-900 group-hover:bg-amber-300",
                          isBillRequested && "bg-blue-200/80 text-blue-900 group-hover:bg-blue-300"
                        )}>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DRAWER / MODAL: COMANDA DA MESA (CLEAN & SEPARAÇÃO POR PESSOA) */}
      <Dialog open={isComandaDrawerOpen} onOpenChange={setIsComandaDrawerOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-hidden flex flex-col p-0 rounded-3xl bg-white border border-gray-150 shadow-2xl">
          {currentTable && (
            <>
              {/* Header da Comanda Clean & Arejado */}
              <div className="p-5 sm:p-6 bg-gradient-to-b from-stone-50/70 to-white border-b border-gray-100 flex items-start justify-between relative">
                <div className="space-y-1.5 pr-8">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                      Mesa {currentTable.table_number}
                    </span>
                    <span className={cn(
                      "text-[11px] font-black uppercase tracking-wider px-3 py-0.5 rounded-full border shadow-2xs",
                      currentTable.effectiveStatus === 'bill_requested'
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    )}>
                      {currentTable.effectiveStatus === 'bill_requested' ? '● Pré-Conta Solicitada' : '● Mesa Ocupada'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 font-medium">
                    <span className="flex items-center gap-1 font-bold text-gray-800">
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      {currentTable.activeSession?.customer_name || `Mesa ${currentTable.table_number}`}
                    </span>
                    {currentTable.activeSession?.customer_phone && (
                      <span>• {currentTable.activeSession.customer_phone}</span>
                    )}
                    {currentTable.tableDurationText && (
                      <span className="flex items-center gap-1 font-semibold text-gray-700">
                        • ⏱️ Aberta há {currentTable.tableDurationText}
                      </span>
                    )}
                    {currentTable.lastOrderBadge && (
                      <span className="flex items-center gap-1 font-semibold text-gray-700">
                        • {currentTable.lastOrderBadge.text}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {currentTable.hasPartialPayments ? (
                    <>
                      <p className="text-[10px] uppercase font-black tracking-wider text-amber-600">Resta a Pagar</p>
                      <p className="text-2xl sm:text-3xl font-black text-amber-700 tracking-tight font-mono">
                        R$ {currentTable.remainingBalance.toFixed(2).replace(".", ",")}
                      </p>
                      <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
                        Total: R$ {currentTable.totalConsumed.toFixed(2).replace(".", ",")} • Pago: R$ {currentTable.paidAmount.toFixed(2).replace(".", ",")}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400">Total da Comanda</p>
                      <p className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight font-mono">
                        R$ {currentTable.totalConsumed.toFixed(2).replace(".", ",")}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Barra de Abas da Comanda: Por Pessoa vs Todos os Itens vs Rodadas */}
              <div className="px-5 sm:px-6 py-2.5 bg-gray-50/60 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-gray-200/70 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setComandaViewMode("by_person")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5",
                      comandaViewMode === "by_person"
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    <User className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Por Pessoa ({currentTable.ordersByCustomer?.length || 1})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setComandaViewMode("summary")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5",
                      comandaViewMode === "summary"
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Itens ({currentTable.totalItemsCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setComandaViewMode("rounds")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5",
                      comandaViewMode === "rounds"
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    <Receipt className="w-3.5 h-3.5 text-stone-500" />
                    <span>Rodadas ({currentTable.tableOrders?.length || 0})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleOpenAddComandaModal}
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl bg-white text-stone-800 hover:bg-stone-50 font-bold border border-stone-200 text-xs gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <User className="w-3.5 h-3.5 text-stone-500" />
                    <span>+ Nova Comanda</span>
                  </Button>

                  <Button
                    onClick={() => setIsAddItemModalOpen(true)}
                    size="sm"
                    className="h-8 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold border border-emerald-200 text-xs gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Lançar Itens</span>
                  </Button>

                  <Button
                    onClick={() => handleLaunchToPDV(currentTable.table_number)}
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl font-bold text-xs gap-1.5 cursor-pointer text-gray-700 border-gray-200 hover:bg-gray-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>PDV</span>
                  </Button>
                </div>
              </div>

              {/* Corpo da Comanda */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                {currentTable.tableOrders.length > 0 && comandaViewMode !== "rounds" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 px-3.5 rounded-2xl bg-stone-50 border border-stone-200/80">
                    <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                      <Printer className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>
                        Último pedido: <strong>Rodada #{currentTable.tableOrders.length}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleReprintTableOrder(
                            currentTable.tableOrders[currentTable.tableOrders.length - 1],
                            currentTable.tableOrders.length
                          )
                        }
                        className="h-7 px-2.5 rounded-lg text-[11px] font-bold gap-1.5 bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        Reimprimir Última Rodada
                      </Button>
                      {currentTable.tableOrders.length > 1 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setComandaViewMode("rounds")}
                          className="h-7 px-2 rounded-lg text-[11px] font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
                        >
                          Ver todas ({currentTable.tableOrders.length})
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {currentTable.tableOrders.length === 0 ? (
                  <div className="bg-gray-50 border border-dashed border-gray-200 rounded-3xl p-8 text-center space-y-3">
                    <p className="text-xs text-gray-500 font-medium">Nenhum item lançado ainda nesta mesa.</p>
                    <div className="flex items-center justify-center gap-2">
                      <Button
                        onClick={() => setIsAddItemModalOpen(true)}
                        className="bg-[#047857] hover:bg-[#036348] text-white text-xs font-bold rounded-xl h-8 cursor-pointer gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Lançar Primeiro Item
                      </Button>
                      <Button
                        onClick={handleOpenAddComandaModal}
                        variant="outline"
                        className="bg-white border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-bold rounded-xl h-8 cursor-pointer gap-1.5"
                      >
                        <User className="w-3.5 h-3.5 text-stone-500" />
                        + Nova Comanda
                      </Button>
                    </div>
                  </div>
                ) : comandaViewMode === "by_person" ? (
                  /* ABA 1: CONSUMO SEPARADO POR PESSOA (O QUE CADA UM PEDIU) */
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between pb-1">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-400">
                        Comandas na Mesa ({currentTable.ordersByCustomer?.length || 1})
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={handleOpenAddComandaModal}
                          className="h-6 px-2 rounded-md text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 cursor-pointer gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          Nova Comanda
                        </Button>
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-150 inline-flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-600" />
                          Valores individuais
                        </span>
                      </div>
                    </div>

                    {currentTable.ordersByCustomer?.map((person, pIdx) => {
                      const percent = currentTable.totalConsumed > 0 
                        ? ((person.totalAmount / currentTable.totalConsumed) * 100).toFixed(0) 
                        : 0;

                      const avatarColors = [
                        "bg-emerald-50 text-emerald-800 border-emerald-200",
                        "bg-blue-50 text-blue-800 border-blue-200",
                        "bg-purple-50 text-purple-800 border-purple-200",
                        "bg-amber-50 text-amber-800 border-amber-200",
                        "bg-rose-50 text-rose-800 border-rose-200"
                      ];
                      const avatarStyle = avatarColors[pIdx % avatarColors.length];
                      const initial = (person.name || "C").charAt(0).toUpperCase();

                      return (
                        <div
                          key={pIdx}
                          className={cn(
                            "rounded-2xl border bg-white shadow-2xs overflow-hidden transition-all",
                            person.isPaid
                              ? "border-emerald-200 bg-emerald-50/20"
                              : "border-gray-200/90 hover:border-emerald-300"
                          )}
                        >
                          {/* Cabeçalho da Comanda */}
                          <div className="p-3.5 sm:p-4 bg-stone-50/70 border-b border-gray-150 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm border shadow-2xs", avatarStyle)}>
                                {initial}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-black text-gray-900 text-sm sm:text-base capitalize">
                                    {person.name}
                                  </p>
                                  {person.isPaid ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                                      Quitado ({person.lastPaymentMethod || "Pago"})
                                    </span>
                                  ) : person.totalAmount === 0 ? (
                                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                                      Aberta (0 itens)
                                    </span>
                                  ) : person.paidAmount > 0 ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                      Parcial (Resta R$ {person.remainingAmount.toFixed(2).replace(".", ",")})
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-[11px] text-gray-500 font-medium">
                                  {person.itemsCount} {person.itemsCount === 1 ? "item pedido" : "itens pedidos"} • {percent}% do total da mesa
                                </p>
                              </div>
                            </div>

                            <div className="text-right">
                              <p className={cn("text-base sm:text-lg font-black", person.isPaid ? "text-emerald-700" : "text-stone-900")}>
                                R$ {person.totalAmount.toFixed(2).replace(".", ",")}
                              </p>
                              {currentTable.includeServiceFeeActive && (
                                <p className="text-[10px] text-gray-400 font-medium">
                                  com {serviceFeeRate}%: R$ {(person.totalWithFee).toFixed(2).replace(".", ",")}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Itens deste cliente */}
                          {person.items.length === 0 ? (
                            <div className="p-4 text-center text-xs text-stone-400 font-medium">
                              Nenhum item lançado ainda nesta comanda.
                            </div>
                          ) : (
                            <div className="p-3 divide-y divide-gray-100">
                              {person.items.map((it, itIdx) => (
                                <div key={itIdx} className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-black text-xs border border-emerald-150">
                                      {it.quantity}x
                                    </span>
                                    <div>
                                      <p className="font-bold text-gray-900 text-xs sm:text-sm">{it.name}</p>
                                      {it.quantity > 1 && (
                                        <p className="text-[11px] text-gray-400">R$ {it.unitPrice.toFixed(2).replace(".", ",")} cada</p>
                                      )}
                                      {it.notes && (
                                        <p className="text-[10px] text-amber-700 italic font-medium">Obs: {it.notes}</p>
                                      )}
                                    </div>
                                  </div>
                                  <span className="font-black text-gray-950 text-xs sm:text-sm">
                                    R$ {it.totalPrice.toFixed(2).replace(".", ",")}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Rodapé de Ações da Comanda Individual */}
                          <div className="p-2.5 sm:p-3 bg-stone-50/80 border-t border-gray-150 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {person.itemsCount > 0 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenIndividualPreBill(person)}
                                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold border-gray-200 text-stone-700 hover:text-emerald-700 hover:border-emerald-300 gap-1.5 cursor-pointer bg-white"
                                  title="Imprimir extrato individual desta comanda"
                                >
                                  <Printer className="w-3 h-3 text-emerald-600" />
                                  Pré-Conta
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setQuickOrderPersonName(person.name);
                                  setIsAddItemModalOpen(true);
                                }}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-bold border-gray-200 text-stone-700 hover:bg-stone-100 gap-1.5 cursor-pointer bg-white"
                              >
                                <Plus className="w-3 h-3 text-emerald-600" />
                                Lançar Item
                              </Button>
                            </div>

                            <div>
                              {person.isPaid ? (
                                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 pr-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Quitada
                                </span>
                              ) : person.totalAmount > 0 ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => openComandaSettlement(person)}
                                  className="h-7 px-3 rounded-lg text-[11px] font-black bg-[#047857] hover:bg-[#036348] text-white gap-1.5 cursor-pointer shadow-2xs"
                                >
                                  <CreditCard className="w-3 h-3" />
                                  Cobrar Comanda (R$ {person.remainingAmount.toFixed(2).replace(".", ",")})
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {currentTable.ordersByCustomer?.length === 1 && (
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-amber-900 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span>
                            <strong>Dica:</strong> Separe o consumo criando <strong>Comanda 2</strong>, <strong>Comanda 3</strong> etc. para cobrar cada amigo individualmente!
                          </span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleOpenAddComandaModal}
                          className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer shrink-0"
                        >
                          + Nova Comanda
                        </Button>
                      </div>
                    )}
                  </div>
                ) : comandaViewMode === "summary" ? (
                  /* ABA 2: LISTAGEM DIRETA DO QUE A MESA CONSUMIU (AGRUPADA) */
                  <div className="space-y-2">
                    <p className="text-xs font-black uppercase tracking-wider text-gray-400 mb-2">
                      Lista Detalhada de Consumo da Mesa {currentTable.table_number}
                    </p>
                    {currentTable.aggregatedItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3.5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs hover:border-emerald-300 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-black text-xs flex items-center justify-center shrink-0">
                            {it.quantity}x
                          </span>
                          <div>
                            <p className="font-bold text-gray-900 text-xs sm:text-sm">{it.name}</p>
                            <p className="text-[11px] text-gray-400 font-medium">
                              {it.quantity > 1 
                                ? `${it.quantity} unidades • R$ ${it.unitPrice.toFixed(2).replace(".", ",")} cada` 
                                : `Valor unitário: R$ ${it.unitPrice.toFixed(2).replace(".", ",")}`}
                            </p>
                            {it.notes && (
                              <p className="text-[10px] text-amber-700 italic font-semibold mt-0.5">Obs: {it.notes}</p>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-black text-gray-950 text-sm sm:text-base">
                            R$ {it.totalPrice.toFixed(2).replace(".", ",")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* ABA 3: VISÃO POR RODADAS DE PEDIDO */
                  <div className="space-y-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-black uppercase tracking-wider text-gray-400">
                        Histórico Cronológico de Pedidos (Rodadas)
                      </p>
                      <span className="text-[11px] font-semibold text-stone-500">
                        Reimprima qualquer pedido individualmente
                      </span>
                    </div>
                    {currentTable.tableOrders.map((ord, idx) => {
                      const items = Array.isArray(ord.items) ? ord.items : [];
                      const orderTime = ord.created_date ? new Date(ord.created_date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
                      const personName = (ord.customer_name || "").trim() || `Mesa ${currentTable.table_number}`;

                      return (
                        <div key={ord.id || idx} className="bg-white rounded-2xl p-4 border border-gray-200/90 shadow-2xs space-y-2 hover:border-emerald-200 transition-all">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-gray-600 pb-2.5 border-b border-gray-100">
                            <span className="flex items-center gap-2 text-gray-900 flex-wrap">
                              <span className="w-5 h-5 rounded-md bg-gray-100 text-gray-700 flex items-center justify-center text-[10px] font-black">
                                #{idx + 1}
                              </span>
                              <span className="font-black">Rodada {idx + 1}</span>
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <User className="w-3 h-3" />
                                {personName}
                              </span>
                              {orderTime && <span className="text-gray-400 font-normal">({orderTime})</span>}
                            </span>

                            <div className="flex items-center gap-2.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleReprintTableOrder(ord, idx + 1)}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-bold gap-1.5 border-stone-200 text-stone-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 cursor-pointer"
                                title={`Reimprimir somente a Rodada #${idx + 1} na impressora (Bar/Cozinha)`}
                              >
                                <Printer className="w-3 h-3 text-emerald-700" />
                                <span>Reimprimir Pedido</span>
                              </Button>
                              <span className="text-emerald-700 font-black text-sm">
                                R$ {(Number(ord.total_amount || ord.total || 0)).toFixed(2).replace(".", ",")}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            {items.map((it, itIdx) => (
                              <div key={itIdx} className="flex items-start justify-between text-xs">
                                <div>
                                  <p className="font-semibold text-gray-900">
                                    <span className="text-emerald-700 font-black mr-1.5">{it.quantity || it.qty || 1}x</span>
                                    {it.product_name || it.name}
                                  </p>
                                  {it.notes && (
                                    <p className="text-[11px] text-gray-400 italic">Obs: {it.notes}</p>
                                  )}
                                </div>
                                <span className="font-bold text-gray-800">
                                  R$ {(Number(it.subtotal || ((it.product_price || it.price || 0) * (it.quantity || it.qty || 1)))).toFixed(2).replace(".", ",")}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Resumo da Conta & Divisão por Pessoa */}
                <div className="mt-4 p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-600">
                    <span>Subtotal de Consumo:</span>
                    <span className="font-bold text-gray-900 font-mono">
                      R$ {currentTable.totalConsumed.toFixed(2).replace(".", ",")}
                    </span>
                  </div>

                  {isServiceFeeEnabled && (
                    <div className="flex items-center justify-between text-xs font-medium text-gray-700 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(currentTable.includeServiceFeeActive)}
                          onChange={(e) => setTableServiceFeePref(currentTable, e.target.checked)}
                          className="rounded border-gray-300 text-[#047857] focus:ring-[#047857] cursor-pointer"
                        />
                        <span className={cn(
                          "font-semibold",
                          currentTable.includeServiceFeeActive ? "text-gray-800" : "text-gray-400 line-through"
                        )}>
                          Taxa de Serviço Opcional ({serviceFeeRate}%)
                        </span>
                      </label>
                      <span className={cn(
                        "font-bold font-mono",
                        currentTable.includeServiceFeeActive ? "text-gray-900" : "text-gray-400"
                      )}>
                        {currentTable.includeServiceFeeActive
                          ? `R$ ${(currentTable.totalConsumed * serviceFeeMultiplier).toFixed(2).replace(".", ",")}`
                          : "Dispensada"}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-gray-200 flex items-center justify-between text-sm font-black text-gray-950">
                    <span>Total {currentTable.includeServiceFeeActive ? `com ${serviceFeeRate}%:` : "Final:"}</span>
                    <span className="text-base text-emerald-700 font-mono">
                      R$ {Number(currentTable.totalWithService ?? currentTable.totalConsumed).toFixed(2).replace(".", ",")}
                    </span>
                  </div>

                  {/* Amortizações e Saldo Restante se houver pagamentos parciais */}
                  {currentTable.hasPartialPayments && (
                    <div className="pt-2.5 mt-2 border-t border-dashed border-gray-300 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Total Já Pago ({currentTable.sessionPayments?.length || 0} {currentTable.sessionPayments?.length === 1 ? "parcela" : "parcelas"}):
                        </span>
                        <span className="font-mono font-bold">
                          - R$ {currentTable.paidAmount.toFixed(2).replace(".", ",")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-sm font-bold pt-1 border-t border-gray-200">
                        <span className="text-gray-900">Saldo Restante Devedor:</span>
                        <span className={cn(
                          "font-mono font-bold",
                          currentTable.remainingBalance === 0 ? "text-emerald-700" : "text-amber-900"
                        )}>
                          {currentTable.remainingBalance === 0 ? "100% Quitado" : `R$ ${currentTable.remainingBalance.toFixed(2).replace(".", ",")}`}
                        </span>
                      </div>

                      {/* Extrato compacto de pagamentos */}
                      {currentTable.sessionPayments && currentTable.sessionPayments.length > 0 && (
                        <div className="pt-1.5 space-y-1">
                          {currentTable.sessionPayments.map((p, pIdx) => (
                            <div key={p.id || pIdx} className="flex items-center justify-between text-[11px] text-gray-600">
                              <span className="flex items-center gap-1.5">
                                <span className="font-mono text-gray-400">
                                  {p.created_at ? new Date(p.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""}
                                </span>
                                <span className="font-medium text-gray-800">
                                  {p.method_label || getPaymentMethodLabel(p.method)}
                                </span>
                                {p.customer_name && (
                                  <span className="text-gray-500 italic">({p.customer_name})</span>
                                )}
                              </span>
                              <span className="font-mono font-bold text-gray-900">
                                R$ {Number(p.amount || 0).toFixed(2).replace(".", ",")}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Rodapé com Botões de Ação */}
              <div className="p-4 sm:p-5 bg-white border-t border-gray-150 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button
                    onClick={handleRequestPreBill}
                    variant="outline"
                    className="flex-1 sm:flex-none h-11 rounded-2xl border-gray-200 font-bold text-gray-700 hover:text-emerald-700 hover:border-emerald-300 gap-2 cursor-pointer shadow-2xs"
                  >
                    <Printer className="w-4 h-4 text-emerald-600" />
                    <span>Pré-Conta</span>
                  </Button>

                  <Button
                    onClick={() => handleQuickReleaseTable(currentTable)}
                    variant="outline"
                    className="flex-1 sm:flex-none h-11 rounded-2xl border-amber-200 text-amber-800 hover:bg-amber-50 font-bold gap-1.5 cursor-pointer"
                    title="Libera a mesa imediatamente"
                  >
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Liberar Mesa</span>
                  </Button>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Button
                    onClick={() => setIsComandaDrawerOpen(false)}
                    variant="ghost"
                    className="h-11 rounded-2xl font-bold text-gray-500 hover:text-gray-900 cursor-pointer px-4"
                  >
                    Fechar
                  </Button>

                  <Button
                    onClick={() => openSettlementModal(currentTable)}
                    className="flex-1 sm:flex-none h-11 px-6 rounded-2xl bg-[#047857] hover:bg-[#036348] text-white font-black gap-2 cursor-pointer shadow-sm active:scale-[0.98] transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {currentTable.remainingBalance === 0 && currentTable.hasPartialPayments
                        ? "Finalizar e Liberar Mesa"
                        : (currentTable.hasPartialPayments
                            ? `Receber Mesa (Resta R$ ${currentTable.remainingBalance.toFixed(2).replace(".", ",")})`
                            : "Receber / Abater Mesa")}
                    </span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: ABRIR MESA */}
      <Dialog open={isOpenTableModalOpen} onOpenChange={setIsOpenTableModalOpen}>
        <DialogContent className="max-w-md w-[95vw] rounded-2xl p-5 sm:p-6 bg-white border border-stone-200 shadow-xl">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                <UtensilsCrossed className="w-5 h-5 text-stone-700" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-bold text-stone-900">
                  Abrir Mesa {selectedTable?.table_number}
                </DialogTitle>
                <DialogDescription className="text-xs text-stone-500">
                  Identifique a mesa para iniciar a comanda e lançar pedidos.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={(e) => handleOpenTable(e, false)} className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                Nome do Cliente / Identificação da Comanda (Opcional)
              </label>
              <Input
                value={openCustomerName}
                onChange={(e) => setOpenCustomerName(e.target.value)}
                placeholder={`Ex: João Silva ou Comanda 01`}
                className="h-10 rounded-xl text-sm border-stone-300"
                autoFocus
              />
              <p className="text-[11px] text-stone-400 mt-1">
                Se deixar em branco, criará automaticamente como "Comanda 01".
              </p>
            </div>

            <TableCustomerLinkField
              tenantId={getActiveTenantId() || "a0000000-0000-0000-0000-000000000001"}
              customerName={openCustomerName}
              onChangeName={setOpenCustomerName}
              customerPhone={openCustomerPhone}
              onChangePhone={setOpenCustomerPhone}
            />

            <div className="pt-3 border-t border-stone-200 flex flex-col gap-2">
              <Button
                type="button"
                onClick={(e) => handleOpenTable(e, true)}
                disabled={isOpeningTable}
                className="w-full h-11 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{isOpeningTable ? "Abrindo mesa..." : "Abrir Mesa e Lançar Pedido"}</span>
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpenTableModalOpen(false)}
                  className="h-10 rounded-xl font-medium text-xs text-stone-600 border-stone-300 hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  disabled={isOpeningTable}
                  variant="outline"
                  className="h-10 rounded-xl border-stone-300 text-stone-700 font-semibold text-xs cursor-pointer hover:bg-stone-50"
                >
                  {isOpeningTable ? "Abrindo..." : "Comanda Vazia"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: NOVA COMANDA NA MESA */}
      <Dialog open={isAddComandaModalOpen} onOpenChange={setIsAddComandaModalOpen}>
        <DialogContent className="max-w-md rounded-2xl p-6 bg-white border border-stone-200 shadow-xl">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <User className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-stone-900">
                  Nova Comanda • Mesa {currentTable?.table_number || selectedTable?.table_number}
                </DialogTitle>
                <DialogDescription className="text-xs text-stone-500">
                  Adicione uma nova comanda para esta mesa.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleAddComanda} className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                Nome ou Identificação da Comanda (Opcional)
              </label>
              <Input
                value={newComandaName}
                onChange={(e) => setNewComandaName(e.target.value)}
                placeholder={`Ex: ${suggestedComandaName}, Davi, Ficha 12...`}
                className="h-10 rounded-xl text-sm border-stone-300"
                autoFocus
              />
              <p className="text-[11px] text-stone-500 mt-1">
                Deixe em branco para criar automaticamente como <strong>"{suggestedComandaName}"</strong>.
              </p>
            </div>

            <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddComandaModalOpen(false)}
                className="h-10 rounded-xl font-medium text-xs text-stone-600 border-stone-300 cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
              >
                {newComandaName.trim() ? `Criar "${newComandaName.trim()}"` : `Criar "${suggestedComandaName}"`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: LANÇAR ITENS NA COMANDA */}
      <Dialog open={isAddItemModalOpen} onOpenChange={setIsAddItemModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0 rounded-3xl bg-white border border-gray-200 shadow-2xl">
          <div className="p-4 sm:p-5 bg-stone-50/80 border-b border-gray-150 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#047857] shadow-2xs">
                <Plus className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-black text-gray-950">Lançar Itens na Mesa {currentTable?.table_number || selectedTable?.table_number}</p>
                <p className="text-xs text-gray-400 font-medium">Selecione os produtos e atribua à comanda de quem pediu</p>
              </div>
            </div>
            <button
              onClick={() => setIsAddItemModalOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-gray-200/60 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Barra de Pesquisa, Quem Pediu e Categorias */}
          <div className="p-4 border-b border-gray-150/80 bg-white space-y-2.5">
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Buscar produto pelo nome..."
                  className="pl-9 h-9 rounded-xl text-xs bg-gray-50/70 border-gray-200"
                />
              </div>

              <div className="relative w-full sm:w-72">
                <User className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={quickOrderPersonName}
                  onChange={(e) => setQuickOrderPersonName(e.target.value)}
                  placeholder={`Comanda (padrão: ${currentTable?.ordersByCustomer?.[0]?.name || "Comanda 1"})`}
                  className="pl-9 h-9 rounded-xl text-xs bg-emerald-50/40 border-emerald-200/90 font-medium text-emerald-950 placeholder:text-gray-400 focus:bg-white"
                />
              </div>
            </div>

            {/* Pílulas rápidas de comandas na mesa */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
              <span className="text-[11px] font-bold text-gray-400 shrink-0">Comandas:</span>
              {currentTable?.ordersByCustomer?.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setQuickOrderPersonName(p.name)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border shrink-0 flex items-center gap-1",
                    quickOrderPersonName === p.name
                      ? "bg-[#047857] text-white border-[#047857]"
                      : "bg-gray-100/80 text-gray-700 border-gray-200 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200"
                  )}
                >
                  <User className="w-3 h-3 text-stone-500" />
                  <span>{p.name}</span>
                  {p.isPaid && <span className="text-[9px] text-emerald-600 font-semibold">(pago)</span>}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  const existing = (currentTable?.ordersByCustomer || []).map(p => p.name);
                  const nextName = getNextComandaName(existing);
                  setQuickOrderPersonName(nextName);
                  toast.info(`Selecionado para criar "${nextName}"`);
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-dashed border-emerald-300 text-emerald-700 hover:bg-emerald-50 transition-all cursor-pointer shrink-0 flex items-center gap-1"
                title="Gera a próxima comanda sequencial automática"
              >
                <Plus className="w-3 h-3" />
                + {getNextComandaName((currentTable?.ordersByCustomer || []).map(p => p.name))}
              </button>
            </div>

            {/* Categorias */}
            <div className="flex items-center gap-1 overflow-x-auto pt-1 pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all",
                  selectedCategory === "all" ? "bg-[#047857] text-white shadow-2xs" : "bg-gray-100 text-gray-600 hover:bg-gray-200/70"
                )}
              >
                Todos
              </button>
              {categories.map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all",
                    selectedCategory === cat.id ? "bg-[#047857] text-white shadow-2xs" : "bg-gray-100 text-gray-600 hover:bg-gray-200/70"
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {products
              .filter(p => {
                if (p.available === false) return false;
                if (selectedCategory !== "all" && p.category_id !== selectedCategory && p.category !== selectedCategory) return false;
                if (itemSearch.trim() && !p.name.toLowerCase().includes(itemSearch.toLowerCase())) return false;
                return true;
              })
              .map(prod => {
                const inCart = quickCart.find(it => it.id === prod.id);

                return (
                  <div
                    key={prod.id}
                    onClick={() => addToQuickCart(prod)}
                    className="p-3 rounded-2xl border border-gray-200 hover:border-emerald-400 bg-white hover:bg-emerald-50/20 transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <p className="font-bold text-xs text-gray-900 leading-tight">{prod.name}</p>
                      {prod.description && (
                        <p className="text-[11px] text-gray-400 line-clamp-1 mt-0.5">{prod.description}</p>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between">
                      <span className="font-black text-xs text-emerald-700">
                        R$ {Number(prod.price || 0).toFixed(2).replace(".", ",")}
                      </span>

                      {inCart ? (
                        <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center">
                          {inCart.qty}
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-700 font-bold text-xs flex items-center justify-center hover:bg-emerald-600 hover:text-white transition-colors">
                          +
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Carrinho Rápido Selecionado */}
          {quickCart.length > 0 && (
            <div className="p-4 bg-emerald-50 border-t border-emerald-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-950">
                  Itens Selecionados ({quickCart.reduce((s, it) => s + it.qty, 0)})
                </span>
                <span className="text-sm font-black text-emerald-700">
                  R$ {quickCart.reduce((s, it) => s + (Number(it.price) * it.qty), 0).toFixed(2).replace(".", ",")}
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {quickCart.map(it => (
                  <div key={it.id} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-emerald-200 shrink-0 text-xs">
                    <span className="font-bold text-gray-900">{it.name}</span>
                    <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => updateQuickCartQty(it.id, -1)}
                        className="w-4 h-4 flex items-center justify-center font-black text-gray-600 hover:text-red-600"
                      >
                        -
                      </button>
                      <span className="font-black text-xs px-1">{it.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQuickCartQty(it.id, 1)}
                        className="w-4 h-4 flex items-center justify-center font-black text-gray-600 hover:text-emerald-600"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 mt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setQuickCart([])}
                  className="rounded-xl text-xs font-bold"
                >
                  Limpar
                </Button>
                <Button
                  onClick={handleSubmitQuickOrder}
                  disabled={isSubmittingQuickOrder}
                  className="bg-[#047857] hover:bg-[#036348] text-white rounded-xl text-xs font-bold h-9 px-4 gap-1.5 cursor-pointer shadow-sm"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Enviar para Cozinha/Bar</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: FECHAMENTO / RECEBIMENTO DE CONTA */}
      <Dialog open={isSettlementModalOpen} onOpenChange={(open) => { setIsSettlementModalOpen(open); if (!open) setSettlingComanda(null); }}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl p-6 bg-white border border-stone-200 shadow-xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                <Receipt className="w-5 h-5 text-stone-700" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-stone-900">
                  {settlingComanda 
                    ? `Cobrar Comanda "${settlingComanda.name}" • Mesa ${selectedTable?.table_number}`
                    : `Receber Mesa ${selectedTable?.table_number}`}
                </DialogTitle>
                <DialogDescription className="text-xs text-stone-500">
                  {settlingComanda
                    ? `Recebimento individual da comanda de ${settlingComanda.name}. A mesa continuará aberta no salão para as demais comandas.`
                    : "Amortização parcial, múltiplos meios de pagamento e encerramento de comanda."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {(() => {
            const modalTable = currentTable || selectedTable;
            if (!modalTable) return null;

            const isSingleComanda = Boolean(settlingComanda);
            const subtotal = isSingleComanda ? Number(settlingComanda.totalAmount || 0) : (modalTable.totalConsumed || 0);
            const feeMultiplier = serviceFeeRate / 100;
            const serviceFeeValue = (includeServiceFee && isServiceFeeEnabled) ? (subtotal * feeMultiplier) : 0;
            const discountVal = Number(discountAmount) || 0;
            const totalBeforeCashback = Math.max(0, subtotal + serviceFeeValue - discountVal);

            const allSessionPayments = getSessionPaymentsList(modalTable.activeSession);
            const sessionPayments = isSingleComanda 
              ? allSessionPayments.filter(p => (p.customer_name || "").trim().toLowerCase() === (settlingComanda.name || "").trim().toLowerCase())
              : allSessionPayments;
            const totalPaidSoFar = sessionPayments.reduce((acc, p) => acc + (Number(p.amount) || 0) + (Number(p.cashback_discount) || 0), 0);
            const remainingBeforeCashback = Math.max(0, totalBeforeCashback - totalPaidSoFar);
            const enteredAmtForCb = Number(partialPaymentAmount) || 0;
            const isPartialPreview = isSingleComanda || (enteredAmtForCb > 0 && enteredAmtForCb < (remainingBeforeCashback - 0.01));
            const cashbackBaseAmt = isPartialPreview ? enteredAmtForCb : remainingBeforeCashback;

            const cbEnabled = Boolean(settings?.cashback_enabled);
            const cbRate = Number(settings?.cashback_rate || 0);
            const cbMaxPctRaw = Number(settings?.cashback_max_discount_percentage ?? 50);
            const effectiveCbMaxPct = cbMaxPctRaw <= 0 || cbMaxPctRaw >= 100 ? 100 : cbMaxPctRaw;
            const availCb = Number(settleCustomerData?.cashback_balance || 0);
            const maxCbDiscount = cbEnabled && availCb > 0 && cashbackBaseAmt > 0
              ? Math.min(availCb, Math.round(cashbackBaseAmt * (effectiveCbMaxPct / 100) * 100) / 100)
              : 0;
            const appliedCbDiscount = useCashbackOnSettle ? maxCbDiscount : 0;
            const totalAccount = Math.max(0, totalBeforeCashback - (isPartialPreview ? 0 : appliedCbDiscount));
            const remainingToPay = Math.max(0, remainingBeforeCashback - (isPartialPreview ? 0 : appliedCbDiscount));
            const netCbBase = Math.max(0, cashbackBaseAmt - appliedCbDiscount);
            const cleanSettleDigits = String(settleCustomerPhone || "").replace(/\D/g, "");
            const estimatedCbEarned = cbEnabled && cbRate > 0 && cleanSettleDigits.length >= 10 && netCbBase > 0
              ? Math.round(netCbBase * (cbRate / 100) * 100) / 100
              : 0;
            const isAccountFullyPaid = totalPaidSoFar >= (totalAccount - 0.01) && totalAccount > 0;

            const enteredAmount = Number(partialPaymentAmount) || 0;
            const _isPartialLowerThanRemaining = enteredAmount > 0 && enteredAmount < (remainingToPay - 0.01);

            return (
              <div className="space-y-4 mt-1">
                {/* Abas de Pagamento (Individual, Compartilhado, Divisão por Pessoas) */}
                {!isSingleComanda && modalTable.ordersByCustomer && modalTable.ordersByCustomer.length > 1 && (
                  <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSettlementTab("individual")}
                      className={cn(
                        "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                        settlementTab === "individual" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600 hover:text-stone-900"
                      )}
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Individual / Geral</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettlementTab("shared");
                        const openList = (modalTable.ordersByCustomer || [])
                          .map((p) => ({ id: p.id || null, name: p.name, rem: Number(p.remainingAmount || 0) }))
                          .filter((p) => p.rem > 0.01);
                        const hasAny = openList.some((c) => partialComandaSelections[c.name]?.selected);
                        if (!hasAny && openList.length > 0) {
                          const first = openList[0];
                          const nextSel = { [first.name]: { selected: true, mode: "full", amount: first.rem } };
                          setPartialComandaSelections(nextSel);
                          setPartialPaymentAmount(first.rem);
                          if (first.id) setSharedAllocations({ [first.id]: first.rem });
                        }
                      }}
                      className={cn(
                        "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                        settlementTab === "shared" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600 hover:text-stone-900"
                      )}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Por Comanda</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettlementTab("split")}
                      className={cn(
                        "flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                        settlementTab === "split" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600 hover:text-stone-900"
                      )}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Divisão de Conta</span>
                    </button>
                  </div>
                )}

                {/* 1. Resumo Financeiro da Comanda */}
                <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-stone-600">
                    <span>{isSingleComanda ? `Subtotal da Comanda (${settlingComanda.name}):` : "Subtotal de Consumo:"}</span>
                    <span className="font-mono font-semibold text-stone-900">
                      R$ {subtotal.toFixed(2).replace(".", ",")}
                    </span>
                  </div>

                  {isServiceFeeEnabled && (
                    <div className="flex items-center justify-between pt-1 border-t border-stone-200">
                      <label className="flex items-center gap-2 cursor-pointer text-stone-700 select-none">
                        <input
                          type="checkbox"
                          checked={includeServiceFee}
                          onChange={(e) => setTableServiceFeePref(modalTable, e.target.checked)}
                          className="rounded border-stone-300 text-[#047857] focus:ring-[#047857]"
                        />
                        <span className="font-medium">Taxa de serviço opcional ({serviceFeeRate}%)</span>
                      </label>
                      <span className="font-mono font-semibold text-stone-900">
                        R$ {serviceFeeValue.toFixed(2).replace(".", ",")}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-stone-200">
                    {showDiscountField || discountAmount > 0 ? (
                      <>
                        <span className="text-stone-600 font-medium">Desconto / Cortesia da Loja:</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-stone-400 font-mono text-xs">R$</span>
                          <CurrencyInput
                            value={discountAmount}
                            onValueChange={(num) => setDiscountAmount(num)}
                            withPrefix={false}
                            placeholder="0,00"
                            className="w-24 h-7 text-xs text-right font-mono rounded-lg bg-white border-stone-300"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => { setDiscountAmount(0); setShowDiscountField(false); }}
                            className="text-stone-400 hover:text-stone-600 p-1 text-xs cursor-pointer inline-flex items-center justify-center rounded"
                            title="Remover desconto"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowDiscountField(true)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 underline hover:no-underline cursor-pointer inline-flex items-center gap-1.5 py-0.5 transition-colors"
                      >
                        <span>+ Conceder desconto / cortesia do restaurante</span>
                      </button>
                    )}
                  </div>

                  {appliedCbDiscount > 0 && (
                    <div className="flex items-center justify-between pt-1 text-emerald-700 font-semibold">
                      <span>Cashback Utilizado:</span>
                      <span className="font-mono">- R$ {appliedCbDiscount.toFixed(2).replace(".", ",")}</span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-stone-300 flex items-center justify-between font-bold text-stone-900">
                    <span>{isSingleComanda ? `Total da Comanda (${settlingComanda.name}):` : "Total da Comanda:"}</span>
                    <span className="font-mono text-sm">
                      R$ {totalAccount.toFixed(2).replace(".", ",")}
                    </span>
                  </div>

                  {totalPaidSoFar > 0 && (
                    <>
                      <div className="flex items-center justify-between pt-1 text-emerald-800 font-medium">
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Total Já Amortizado ({sessionPayments.length} {sessionPayments.length === 1 ? "parcela" : "parcelas"}):
                        </span>
                        <span className="font-mono font-bold">
                          - R$ {totalPaidSoFar.toFixed(2).replace(".", ",")}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-stone-300 flex items-center justify-between">
                        <span className="font-bold text-stone-900">Saldo Restante a Pagar:</span>
                        <span className={cn(
                          "font-mono text-base font-bold",
                          remainingToPay === 0 ? "text-emerald-700" : "text-amber-900"
                        )}>
                          {remainingToPay === 0 ? "100% Quitado" : `R$ ${remainingToPay.toFixed(2).replace(".", ",")}`}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* 1.5 Cliente (WhatsApp / CRM & Cashback) */}
                <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
                  <TableCustomerLinkField
                    tenantId={getActiveTenantId()}
                    customerName={settleCustomerName}
                    onChangeName={setSettleCustomerName}
                    customerPhone={settleCustomerPhone}
                    onChangePhone={setSettleCustomerPhone}
                    onCustomerResolved={(c) => {
                      setSettleCustomerData(c);
                      if (!c) setUseCashbackOnSettle(false);
                    }}
                    allowNameInput
                    autoLookupKey={isSettlementModalOpen ? `${modalTable.activeSession?.id || modalTable.id}_${settlingComanda?.name || "all"}` : null}
                  />

                  {cbEnabled && maxCbDiscount > 0 && (
                    <label className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer">
                      <span className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                        <input
                          type="checkbox"
                          checked={useCashbackOnSettle}
                          onChange={(e) => {
                            const nextChecked = e.target.checked;
                            setUseCashbackOnSettle(nextChecked);
                            if (!isPartialPreview) {
                              const nextRem = Math.max(0, remainingBeforeCashback - (nextChecked ? maxCbDiscount : 0));
                              setPartialPaymentAmount(nextRem);
                            }
                          }}
                          className="rounded border-emerald-400 text-[#047857] focus:ring-[#047857]"
                        />
                        <span>Usar saldo de cashback (R$ {availCb.toFixed(2).replace(".", ",")})</span>
                      </span>
                      <span className="text-xs font-black text-[#047857] shrink-0">
                        - R$ {maxCbDiscount.toFixed(2).replace(".", ",")}
                      </span>
                    </label>
                  )}

                  {estimatedCbEarned > 0 && (
                    <p className="text-[11px] font-bold text-[#047857] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isPartialPreview
                          ? `Esta parcela vai gerar + R$ ${estimatedCbEarned.toFixed(2).replace(".", ",")} de cashback`
                          : `Esta conta vai gerar + R$ ${estimatedCbEarned.toFixed(2).replace(".", ",")} de cashback para o cliente`}
                      </span>
                    </p>
                  )}
                </div>

                {/* 2. Histórico Auditável de Recebimentos da Mesa */}
                {sessionPayments.length > 0 && (
                  <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-stone-700 uppercase tracking-wide flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-stone-500" />
                        Histórico de Recebimentos ({sessionPayments.length})
                      </p>
                      <span className="text-[11px] font-mono font-semibold text-emerald-700">
                        Pago: R$ {totalPaidSoFar.toFixed(2).replace(".", ",")}
                      </span>
                    </div>

                    <div className="divide-y divide-stone-100 max-h-36 overflow-y-auto pr-1">
                      {sessionPayments.map((p, idx) => (
                        <div key={p.id || idx} className="py-1.5 flex items-center justify-between text-xs group">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-stone-400">
                              {p.created_at ? new Date(p.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 text-[11px] font-medium border border-stone-200">
                              {p.method_label || getPaymentMethodLabel(p.method)}
                            </span>
                            {p.customer_name && (
                              <span className="text-stone-600 font-medium truncate max-w-[120px]">
                                {p.customer_name}
                              </span>
                            )}
                            {p.change_amount > 0 && (
                              <span className="text-[10px] text-stone-400">
                                (troco R$ {Number(p.change_amount).toFixed(2).replace(".", ",")})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-stone-900">
                              R$ {Number(p.amount || 0).toFixed(2).replace(".", ",")}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePartialPayment(p.id)}
                              title="Estornar recebimento"
                              className="text-stone-300 hover:text-rose-600 p-1 rounded transition-colors cursor-pointer opacity-70 group-hover:opacity-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Formulário de Novo Recebimento (se ainda houver saldo a pagar) */}
                {remainingToPay > 0 ? (
                  <div className="space-y-3 pt-1">
                    {/* CONTEÚDO DA ABA POR COMANDA (MESMO FLUXO DO APP GARÇOM) */}
                    {!isSingleComanda && settlementTab === "shared" && (() => {
                      const openComandasList = (modalTable.ordersByCustomer || [])
                        .map((p) => ({
                          id: p.id || null,
                          name: p.name,
                          rem: Number(p.remainingAmount || 0),
                        }))
                        .filter((p) => p.rem > 0.01);
                      return (
                        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                          <TablePartialComandasSelector
                            openComandas={openComandasList}
                            selections={partialComandaSelections}
                            onChangeSelections={(nextSel) => {
                              setPartialComandaSelections(nextSel);
                              const { allocations, totalGross } = computePartialComandaBreakdown(openComandasList, nextSel);
                              setPartialPaymentAmount(totalGross);
                              const nextAllocs = {};
                              allocations.forEach((a) => {
                                if (a.id && a.payAmt > 0) nextAllocs[a.id] = a.payAmt;
                              });
                              setSharedAllocations(nextAllocs);
                            }}
                            appliedCashbackDiscount={appliedCbDiscount}
                          />
                        </div>
                      );
                    })()}

                    {/* CONTEÚDO DA ABA DIVISÃO DE CONTA */}
                    {!isSingleComanda && settlementTab === "split" && (
                      <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-stone-600" />
                            Calculadora de Divisão Igualitária
                          </p>
                          <span className="text-[11px] font-mono text-stone-500">
                            {splitParts}x de <strong>R$ {(remainingToPay / splitParts).toFixed(2).replace(".", ",")}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-stone-600">Dividir conta em:</span>
                          {[2, 3, 4, 5, 6].map(n => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => {
                                setSplitParts(n);
                                setPartialPaymentAmount(Number((remainingToPay / n).toFixed(2)));
                              }}
                              className={cn(
                                "w-8 h-8 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                                splitParts === n ? "bg-stone-900 border-stone-900 text-white" : "bg-white border-stone-200 text-stone-700 hover:bg-stone-100"
                              )}
                            >
                              {n}x
                            </button>
                          ))}
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPartialPaymentAmount(Number((remainingToPay / splitParts).toFixed(2)))}
                          className="w-full text-xs font-bold h-8 border-stone-300 text-stone-700 bg-white hover:bg-stone-50"
                        >
                          Usar Parcela de R$ {(remainingToPay / splitParts).toFixed(2).replace(".", ",")} como Valor a Receber
                        </Button>
                      </div>
                    )}

                    {/* Atalhos Rápidos de Valor */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-stone-700">
                          {isSingleComanda ? `Valor a Receber de ${settlingComanda.name}` : "Valor a Receber Agora"}
                        </label>
                        <button
                          type="button"
                          onClick={() => setPartialPaymentAmount(remainingToPay)}
                          className="text-[11px] font-semibold text-[#047857] hover:underline cursor-pointer"
                        >
                          Quitar Saldo Restante (R$ {remainingToPay.toFixed(2).replace(".", ",")})
                        </button>
                      </div>

                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-mono text-sm z-10 pointer-events-none">
                          R$
                        </span>
                        <CurrencyInput
                          value={partialPaymentAmount}
                          onValueChange={(num) => setPartialPaymentAmount(num)}
                          withPrefix={false}
                          placeholder={remainingToPay.toFixed(2).replace(".", ",")}
                          className="pl-9 h-10 rounded-xl font-mono text-sm font-bold text-stone-900 border-stone-300 bg-white"
                        />
                      </div>

                      {/* Pílulas de consumo por pessoa para atalho instantâneo (somente se cobrança geral da mesa) */}
                      {!isSingleComanda && modalTable.ordersByCustomer && modalTable.ordersByCustomer.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="text-[10px] text-stone-400 uppercase font-semibold">Atalhos por pessoa:</span>
                          {modalTable.ordersByCustomer.map((p, idx) => {
                            const pSub = Number(p.totalAmount || 0);
                            const pTot = (includeServiceFee && isServiceFeeEnabled) ? pSub * (1 + feeMultiplier) : pSub;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setPartialPaymentAmount(Math.min(remainingToPay, pTot));
                                  setPartialPayerName(p.name);
                                }}
                                className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <User className="w-3 h-3 text-stone-500" />
                                <span>{p.name} (R$ {pTot.toFixed(2).replace(".", ",")})</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Forma de Pagamento */}
                    <div>
                      <label className="text-xs font-bold text-stone-700 block mb-1.5">
                        Forma de Pagamento
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {PAYMENT_METHODS.map(m => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setPaymentMethod(m.id)}
                            className={cn(
                              "h-10 rounded-xl font-medium text-xs flex items-center justify-center gap-2 border transition-all cursor-pointer",
                              paymentMethod === m.id
                                ? "bg-stone-900 border-stone-900 text-white font-bold shadow-xs"
                                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                            )}
                          >
                            <m.icon className="w-3.5 h-3.5" />
                            <span>{m.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Troco se Dinheiro */}
                    {paymentMethod === "dinheiro" && (
                      <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                        <label className="text-xs font-semibold text-stone-700 block">
                          Valor em Dinheiro Entregue pelo Cliente
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-mono text-xs z-10 pointer-events-none">
                            R$
                          </span>
                          <CurrencyInput
                            value={cashGiven}
                            onValueChange={(num) => setCashGiven(num)}
                            withPrefix={false}
                            placeholder="0,00"
                            className="pl-8 h-9 rounded-lg font-mono text-xs border-stone-300 bg-white"
                          />
                        </div>
                        {cashGiven && Number(cashGiven) > enteredAmount && (
                          <p className="text-xs font-bold text-emerald-800">
                            Troco a devolver: R$ {(Number(cashGiven) - enteredAmount).toFixed(2).replace(".", ",")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Banner quando tudo já está pago */
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-emerald-950">
                        {isSingleComanda ? `Comanda "${settlingComanda.name}" 100% quitada!` : "Comanda 100% quitada!"}
                      </p>
                      <p className="text-[11px] text-emerald-800 mt-0.5">
                        {isSingleComanda 
                          ? "Todos os pagamentos desta comanda foram recebidos com sucesso. A mesa continuará aberta no salão para as demais comandas."
                          : "Todos os pagamentos foram registrados com sucesso. Clique abaixo para finalizar o turno da mesa e liberá-la no salão."}
                      </p>
                    </div>
                  </div>
                )}

                {/* Rodapé de Botões de Ação */}
                <div className="pt-3 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setIsSettlementModalOpen(false); setSettlingComanda(null); }}
                    className="w-full sm:w-auto h-10 rounded-xl font-medium text-xs text-stone-600 border-stone-300 cursor-pointer"
                  >
                    Voltar
                  </Button>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    {isSingleComanda ? (
                      remainingToPay === 0 || isAccountFullyPaid ? (
                        <Button
                          type="button"
                          onClick={() => { setIsSettlementModalOpen(false); setSettlingComanda(null); }}
                          className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          Comanda 100% Quitada (Concluir)
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          onClick={handleRegisterPartialPayment}
                          disabled={isRegisteringPartial}
                          className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          {isRegisteringPartial ? "Recebendo..." : `Receber Comanda (${settlingComanda.name}) R$ ${(enteredAmount > 0 ? enteredAmount : remainingToPay).toFixed(2).replace(".", ",")}`}
                        </Button>
                      )
                    ) : (
                      /* Regra Estrita de Segurança Financeira: só libera a mesa se o valor restante for quitado */
                      remainingToPay === 0 || isAccountFullyPaid ? (
                        <Button
                          onClick={handleFinalizeSettlement}
                          disabled={isClosingSession}
                          className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          {isClosingSession ? "Finalizando..." : "Finalizar e Liberar Mesa"}
                        </Button>
                      ) : enteredAmount > 0 && enteredAmount < (remainingToPay - 0.01) ? (
                        /* Pagamento Parcial: a mesa NÃO PODE ser liberada com saldo pendente */
                        <Button
                          type="button"
                          onClick={handleRegisterPartialPayment}
                          disabled={isRegisteringPartial || isClosingSession}
                          className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          {isRegisteringPartial ? "Abatendo..." : `Abater R$ ${enteredAmount.toFixed(2).replace(".", ",")} (Mesa continua aberta)`}
                        </Button>
                      ) : (
                        /* Pagamento Total do Restante: quita 100% e libera a mesa */
                        <Button
                          onClick={handleFinalizeSettlement}
                          disabled={isClosingSession || isRegisteringPartial}
                          className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shadow-xs"
                        >
                          {isClosingSession ? "Recebendo..." : `Receber R$ ${remainingToPay.toFixed(2).replace(".", ",")} e Liberar Mesa`}
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* MODAL: PRÉ-CONTA / CONFERÊNCIA TÉRMICA (MODELO IMPRESSO) */}
      <Dialog open={isPrintPreBillOpen} onOpenChange={(open) => { setIsPrintPreBillOpen(open); if (!open) setPreBillFilterPerson(null); }}>
        <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto p-5 sm:p-6 bg-white border border-gray-300 shadow-2xl rounded-2xl font-mono text-xs">
          {(() => {
            const preBillTable = currentTable || selectedTable;
            if (!preBillTable) return null;

            const ordersByCustomer = preBillTable.ordersByCustomer || [];
            const isFeeEnabled = Boolean(preBillTable?.includeServiceFeeActive);
            const feeRate = Number(settings?.table_service_fee_rate ?? 10);
            const feeMultiplier = feeRate / 100;
            const session = preBillTable.activeSession;

            const filteredPersonData = preBillFilterPerson
              ? ordersByCustomer.find(p => (p.name || '').trim().toLowerCase() === preBillFilterPerson.trim().toLowerCase())
              : null;

            const isIndividual = Boolean(filteredPersonData);
            const displaySubtotal = isIndividual ? Number(filteredPersonData.totalAmount || 0) : Number(preBillTable.totalConsumed || 0);
            const displayServiceFee = isFeeEnabled ? (displaySubtotal * feeMultiplier) : 0;
            const displayTotalWithService = displaySubtotal + displayServiceFee;

            const allSessionPayments = getSessionPaymentsList(session);
            const relevantPayments = isIndividual
              ? allSessionPayments.filter(p => (p.customer_name || '').trim().toLowerCase() === filteredPersonData.name.trim().toLowerCase())
              : allSessionPayments;
            const totalPaid = relevantPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
            const remaining = Math.max(0, displayTotalWithService - totalPaid);

            return (
              <div className="space-y-3 text-gray-900">
                {/* Seletor de visualização rápida: Toda a Mesa ou Comanda Individual */}
                {ordersByCustomer.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-gray-200 scrollbar-none font-sans">
                    <button
                      type="button"
                      onClick={() => setPreBillFilterPerson(null)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                        !preBillFilterPerson
                          ? "bg-stone-900 text-white shadow-2xs"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      )}
                    >
                      Toda a Mesa
                    </button>
                    {ordersByCustomer.map((p, idx) => {
                      const isSelected = (preBillFilterPerson || '').trim().toLowerCase() === (p.name || '').trim().toLowerCase();
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPreBillFilterPerson(p.name)}
                          className={cn(
                            "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1",
                            isSelected
                              ? "bg-[#047857] text-white shadow-2xs"
                              : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                          )}
                        >
                          <User className="w-3 h-3 text-stone-500" />
                          <span>{p.name}</span>
                          {p.isPaid ? <span className="text-[10px] text-emerald-600 font-bold">(pago)</span> : null}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Cabeçalho do Cupom Impresso */}
                <div className="text-center space-y-1 border-b border-dashed border-gray-400 pb-3">
                  <p className="font-bold text-base tracking-wide uppercase text-gray-950">
                    {settings?.restaurant_name || "RESTAURANTE"}
                  </p>
                  <p className="text-[11px] font-bold text-gray-600 uppercase tracking-widest">
                    {isIndividual ? `*** PRÉ-CONTA INDIVIDUAL: ${filteredPersonData.name.toUpperCase()} ***` : "*** PRÉ-CONTA / CONFERÊNCIA ***"}
                  </p>
                  <p className="text-sm font-black text-gray-900">
                    MESA {preBillTable.table_number} {isIndividual ? `• Comanda ${filteredPersonData.name}` : (session?.customer_name ? `• ${session.customer_name}` : "")}
                  </p>
                  <p className="text-[10px] text-gray-500">
                    {new Date().toLocaleDateString("pt-BR")} às {new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>

                {/* ITENS CONSUMIDOS (Individual ou Geral) */}
                {isIndividual ? (
                  <div className="space-y-1 border-b border-dashed border-gray-400 pb-3">
                    <p className="text-[10px] font-bold uppercase text-gray-500 pb-0.5">
                      ITENS DE {filteredPersonData.name.toUpperCase()} ({filteredPersonData.itemsCount || (filteredPersonData.items || []).length}):
                    </p>
                    {(filteredPersonData.items || []).length === 0 ? (
                      <p className="text-gray-400 italic text-[11px]">Nenhum item lançado ainda.</p>
                    ) : (
                      (filteredPersonData.items || []).map((it, idx) => (
                        <div key={idx} className="flex justify-between text-[11px] text-gray-800">
                          <span>{it.quantity}x {it.name}</span>
                          <span>R$ {Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}</span>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <>
                    {/* DETALHAMENTO DO CONSUMO POR PESSOA NO CUPOM */}
                    {ordersByCustomer.length > 0 && (
                      <div className="space-y-2 border-b border-dashed border-gray-400 pb-3">
                        <p className="text-[11px] font-black uppercase text-center tracking-wider text-gray-700">
                          - - - CONSUMO POR PESSOA - - -
                        </p>

                        {ordersByCustomer.map((person, pIdx) => {
                          const pSubtotal = Number(person.totalAmount || 0);

                          return (
                            <div key={pIdx} className="space-y-1">
                              <div className="flex justify-between font-black text-xs text-gray-950 border-b border-dotted border-gray-300 pb-0.5">
                                <span>{person.name.toUpperCase()} ({person.itemsCount}):</span>
                                <span>R$ {pSubtotal.toFixed(2).replace(".", ",")}</span>
                              </div>

                              <div className="pl-2 space-y-0.5 text-gray-700 text-[11px]">
                                {(person.items || []).map((it, itIdx) => (
                                  <div key={itIdx} className="flex justify-between">
                                    <span>{it.quantity}x {it.name}</span>
                                    <span>R$ {Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}</span>
                                  </div>
                                ))}
                              </div>

                              {isFeeEnabled && (
                                <div className="flex justify-between text-[10px] text-emerald-800 font-bold pl-2 pt-0.5">
                                  <span>c/ {feeRate}% opcional:</span>
                                  <span>R$ {(pSubtotal * (1 + feeMultiplier)).toFixed(2).replace(".", ",")}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* ITENS TOTAIS DA MESA */}
                    <div className="space-y-1 border-b border-dashed border-gray-400 pb-3">
                      <p className="text-[10px] font-bold uppercase text-gray-500 pb-0.5">
                        ITENS CONSUMIDOS NA MESA:
                      </p>
                      {preBillTable.aggregatedItems.map((it, idx) => (
                        <div key={idx} className="flex justify-between text-[11px] text-gray-800">
                          <span>{it.quantity}x {it.name}</span>
                          <span>R$ {Number(it.totalPrice || 0).toFixed(2).replace(".", ",")}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* TOTAIS DO CUPOM IMPRESSO */}
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between font-bold text-gray-900">
                    <span>{isIndividual ? `SUBTOTAL (${filteredPersonData.name}):` : "SUBTOTAL:"}</span>
                    <span>R$ {displaySubtotal.toFixed(2).replace(".", ",")}</span>
                  </div>

                  {isFeeEnabled && (
                    <div className="flex justify-between text-gray-700">
                      <span>TAXA DE SERVIÇO ({feeRate}% OPC.):</span>
                      <span>R$ {displayServiceFee.toFixed(2).replace(".", ",")}</span>
                    </div>
                  )}

                  <div className="flex justify-between font-black text-sm pt-1.5 border-t border-dashed border-gray-400 text-gray-950">
                    <span>{isIndividual ? `TOTAL (${filteredPersonData.name}):` : "TOTAL GERAL:"}</span>
                    <span>R$ {displayTotalWithService.toFixed(2).replace(".", ",")}</span>
                  </div>
                  {isFeeEnabled && (
                    <div className="flex justify-between text-[11px] text-gray-500">
                      <span>Total s/ taxa (opcional):</span>
                      <span>R$ {displaySubtotal.toFixed(2).replace(".", ",")}</span>
                    </div>
                  )}

                  {/* Pagamentos parciais recebidos */}
                  {relevantPayments.length > 0 && (
                    <div className="pt-2 border-t border-dashed border-gray-400 space-y-1">
                      <p className="text-[10px] font-black uppercase text-gray-600">PAGAMENTOS RECEBIDOS:</p>
                      {relevantPayments.map((p, idx) => (
                        <div key={idx} className="flex justify-between text-[11px] text-gray-700">
                          <span>• {p.method_label || getPaymentMethodLabel(p.method)}{p.customer_name ? ` (${p.customer_name})` : ""}:</span>
                          <span>R$ {Number(p.amount || 0).toFixed(2).replace(".", ",")}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-bold text-xs pt-1 border-t border-dotted border-gray-300">
                        <span>TOTAL JÁ PAGO:</span>
                        <span>R$ {totalPaid.toFixed(2).replace(".", ",")}</span>
                      </div>
                      <div className="flex justify-between font-black text-xs text-amber-900">
                        <span>SALDO RESTANTE:</span>
                        <span>{remaining === 0 ? "100% QUITADO" : `R$ ${remaining.toFixed(2).replace(".", ",")}`}</span>
                      </div>
                    </div>
                  )}

                  {/* QUANTO CADA UM PAGA (somente na visualização geral) */}
                  {!isIndividual && ordersByCustomer.length > 1 && (
                    <div className="pt-2 border-t border-dotted border-gray-300 space-y-0.5">
                      <p className="text-[10px] font-black uppercase text-gray-600">
                        DIVISÃO POR PESSOA {isFeeEnabled ? `(COM ${feeRate}%):` : ":"}
                      </p>
                      {ordersByCustomer.map((p, idx) => {
                        const pTotal = isFeeEnabled ? Number(p.totalAmount || 0) * (1 + feeMultiplier) : Number(p.totalAmount || 0);
                        return (
                          <div key={idx} className="flex justify-between text-[11px] font-bold text-emerald-900">
                            <span>• {p.name}:</span>
                            <span>R$ {pTotal.toFixed(2).replace(".", ",")}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <p className="text-[10px] text-center text-gray-400 pt-3 border-t border-dashed border-gray-400 uppercase tracking-wider">
                  NÃO É DOCUMENTO FISCAL • OBRIGADO PELA PREFERÊNCIA!
                </p>

                {/* Botões de Ação */}
                <div className="pt-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 font-sans">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleCopyPreBillSummary(preBillTable, preBillFilterPerson)}
                    className="h-9 px-3 rounded-xl border-gray-300 font-bold text-xs gap-1.5 text-gray-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {isCopiedSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-gray-500" />
                        <span>Copiar WhatsApp</span>
                      </>
                    )}
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setIsPrintPreBillOpen(false)}
                      className="h-9 px-3 rounded-xl font-bold text-xs cursor-pointer"
                    >
                      Fechar
                    </Button>

                    <Button
                      onClick={() => handlePrintPreBill(preBillTable, preBillFilterPerson)}
                      disabled={isPrintingPreBill}
                      className="h-9 px-4 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{isPrintingPreBill ? "Enviando..." : "Imprimir"}</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* MODAL: QR CODES DAS MESAS PARA IMPRESSÃO */}
      <Dialog open={isQrModalOpen} onOpenChange={setIsQrModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 bg-white border border-gray-200 shadow-2xl">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <div>
              <DialogTitle className="text-xl font-black text-gray-950 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#047857]" />
                <span>QR Codes das Mesas (Displays de Mesa)</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-gray-500 mt-0.5">
                Imprima e coloque nos displays ou totens das mesas para que os clientes façam pedidos com o celular.
              </DialogDescription>
            </div>

            <Button
              onClick={() => window.print()}
              className="h-9 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs gap-1.5 cursor-pointer shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Displays</span>
            </Button>
          </div>

          {/* Grid de Displays para Recorte / Impressão */}
          {tablesWithSessions.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-semibold text-gray-800">Nenhuma mesa cadastrada ainda</p>
              <p className="text-xs text-gray-500">
                Cadastre suas mesas em <strong>+ Nova Mesa</strong> para gerar os QR Codes automaticamente.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 pt-4 print:grid-cols-2 print:gap-8">
              {tablesWithSessions.map(table => {
                const qrUrl = `${origin}/${storeSlug}/menu?mesa=${table.table_number}`;

                return (
                  <div
                    key={table.id}
                    className="rounded-3xl border-2 border-dashed border-gray-300 p-6 flex flex-col items-center text-center bg-white shadow-2xs print:border-solid print:border-gray-900"
                  >
                    <p className="text-xs font-black uppercase tracking-wider text-gray-500">
                      {settings?.restaurant_name || "PedeMuleke"}
                    </p>

                    <h3 className="text-3xl font-black text-gray-950 mt-1 mb-3">
                      Mesa {table.table_number}
                    </h3>

                    <div className="p-3 bg-white rounded-2xl border border-gray-200 shadow-xs mb-3">
                      <QRCodeCanvas
                        value={qrUrl}
                        size={160}
                        level="H"
                        includeMargin={false}
                      />
                    </div>

                    <p className="text-xs font-bold text-gray-900 leading-tight">
                      Aponte a câmera do celular
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      {(settings?.table_qr_visual_only === true || settings?.payment_methods?.table_qr_visual_only === true)
                        ? "Consulte nosso cardápio digital atualizado"
                        : "Faça seu pedido diretamente da mesa sem esperar garçom!"}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL UNIFICADO: NOVA MESA (1 MESA OU VÁRIAS EM LOTE) */}
      <Dialog open={isAddTableModalOpen} onOpenChange={setIsAddTableModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6 bg-white border border-gray-200 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-gray-950">Cadastrar Mesas</DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Adicione uma mesa específica ou gere várias mesas de uma vez para o seu salão.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200 mt-1">
            <button
              type="button"
              onClick={() => setAddTableMode("single")}
              className={cn(
                "py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                addTableMode === "single"
                  ? "bg-white text-stone-900 shadow-2xs"
                  : "text-stone-600 hover:text-stone-900"
              )}
            >
              1 Mesa
            </button>
            <button
              type="button"
              onClick={() => setAddTableMode("batch")}
              className={cn(
                "py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                addTableMode === "batch"
                  ? "bg-white text-stone-900 shadow-2xs"
                  : "text-stone-600 hover:text-stone-900"
              )}
            >
              Várias (em lote)
            </button>
          </div>

          {addTableMode === "single" ? (
            <form onSubmit={handleAddTable} className="space-y-4 mt-2">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Número ou Identificador da Mesa *
                </label>
                <Input
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  placeholder="Ex: 11, 12, 13..."
                  className="h-10 rounded-xl text-sm"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Capacidade (Pessoas)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="50"
                  value={newTableCapacity}
                  onChange={(e) => setNewTableCapacity(e.target.value)}
                  className="h-10 rounded-xl text-sm"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddTableModalOpen(false)}
                  className="h-10 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isAddingTable}
                  className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer shadow-sm"
                >
                  {isAddingTable ? "Salvando..." : "Criar Mesa"}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4 mt-2">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  Quantidade de Mesas para Gerar (1 até N)
                </label>
                <div className="flex items-center gap-2">
                  {[5, 10, 15, 20, 30].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setBatchCount(cnt)}
                      className={cn(
                        "flex-1 h-9 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                        Number(batchCount) === cnt
                          ? "bg-[#047857] text-white border-[#047857]"
                          : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                      )}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <label htmlFor="batch-table-count" className="text-xs font-semibold text-gray-600 whitespace-nowrap">
                    Ou digite a quantidade exata:
                  </label>
                  <Input
                    id="batch-table-count"
                    type="number"
                    min={1}
                    max={200}
                    placeholder="Ex: 12"
                    value={batchCount}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        setBatchCount("");
                        return;
                      }
                      const parsed = parseInt(raw, 10);
                      if (!Number.isNaN(parsed)) {
                        setBatchCount(Math.min(200, Math.max(1, parsed)));
                      }
                    }}
                    className="h-9 w-28 rounded-xl text-center font-bold"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-2">
                  Mesas que já existem não são duplicadas; apenas as faltantes serão criadas.
                </p>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddTableModalOpen(false)}
                  className="h-10 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleBatchGenerate}
                  disabled={isGeneratingBatch || !batchCount || Number(batchCount) < 1}
                  className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer shadow-sm"
                >
                  {isGeneratingBatch
                    ? "Gerando..."
                    : `Gerar ${Number(batchCount) || 0} ${Number(batchCount) === 1 ? "Mesa" : "Mesas"}`}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Abertura de Caixa em 1 Clique para Recebimento de Comandas */}
      <OpenCashModal
        isOpen={showOpenCashModal}
        onClose={() => {
          setShowOpenCashModal(false);
          setPendingCashAction(null);
        }}
        currentOperator={cashSession.cashDrawerInfo?.operator}
        orphanOrders={cashSession.orphanOrders}
        reasonBanner={
          pendingCashAction
            ? "Para receber ou encerrar a comanda desta mesa com segurança no caixa, abra o turno agora."
            : null
        }
        onConfirmOpen={async (payload) => {
          const res = await cashSession.openCashSession(payload);
          const pending = pendingCashAction;
          setPendingCashAction(null);
          if (pending?.type === "settle" && pending?.table) {
            initializeSettlementModal(pending.table);
          } else if (pending?.type === "release" && pending?.table) {
            handleQuickReleaseTable(pending.table, true);
          }
          return res;
        }}
      />
    </div>
  );
}
