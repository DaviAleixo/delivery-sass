import React, { useState, useEffect, useMemo, useCallback } from "react";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";
import { Order } from "@/entities/Order";
import { Category } from "@/entities/Category";
import { Product } from "@/entities/Product";
import { ProductionSector } from "@/entities/ProductionSector";
import { Settings } from "@/entities/Settings";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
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
  Utensils,
  RefreshCw,
  LogOut,
  Search,
  Plus,
  Minus,
  Send,
  ArrowLeft,
  UserCheck,
  Clock,
  ShoppingBag,
  Users,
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

  // Views: "tables" | "table_detail" | "catalog"
  const [viewMode, setViewMode] = useState("tables");
  const [filterStatus, setFilterStatus] = useState("all"); // all | available | occupied
  const [tableSearch, setTableSearch] = useState("");

  // Selected table & open table dialog
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [openModalTable, setOpenModalTable] = useState(null);
  const [openCustomerName, setOpenCustomerName] = useState("");
  const [isOpeningTable, setIsOpeningTable] = useState(false);

  // Catalog & cart state
  const [selectedComandaName, setSelectedComandaName] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("all");
  const [productSearch, setProductSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAllData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [tbls, sess, ords, cats, prods, sectors, sets] = await Promise.all([
        RestaurantTable.list("table_number").catch(() => []),
        TableSession.filter({ status: "open" }).catch(() => []),
        Order.list("-created_date", 250).catch(() => []),
        Category.list("order_index").catch(() => []),
        Product.filter({ available: true }).catch(() => []),
        ProductionSector.list("order_index").catch(() => []),
        Settings.list().catch(() => []),
      ]);

      setTables(Array.isArray(tbls) ? tbls : []);
      setSessions(Array.isArray(sess) ? sess : []);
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

  // Realtime sync com Salão & Mesas / KDS / Caixa
  useEffect(() => {
    if (!isSupabaseConfigured() || !supabase || !activeTenantId) return;

    const channel = supabase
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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTenantId, loadAllData]);

  const enrichedTables = useMemo(() => {
    return [...tables]
      .sort((a, b) => (parseInt(a.table_number, 10) || 0) - (parseInt(b.table_number, 10) || 0))
      .map((tbl) => {
        const activeSession = sessions.find(
          (s) =>
            s.status === "open" &&
            (s.table_id === tbl.id || String(s.table_number) === String(tbl.table_number))
        );
        const tableOrders = orders.filter((o) => {
          if (o.status === "cancelado") return false;
          if (activeSession && o.table_session_id === activeSession.id) return true;
          if (!activeSession && tbl.status === "occupied" && String(o.table_number) === String(tbl.table_number) && o.order_type === "dine_in") {
            return true;
          }
          return false;
        });
        const total = tableOrders.reduce(
          (acc, o) => acc + (Number(o.total_amount ?? o.total ?? 0) || 0),
          0
        );
        const isOccupied = tbl.status === "occupied" || Boolean(activeSession);
        return {
          ...tbl,
          isOccupied,
          activeSession: activeSession || null,
          tableOrders,
          total,
        };
      });
  }, [tables, sessions, orders]);

  const selectedTable = useMemo(
    () => enrichedTables.find((t) => t.id === selectedTableId) || null,
    [enrichedTables, selectedTableId]
  );

  const filteredTables = useMemo(() => {
    return enrichedTables.filter((t) => {
      if (filterStatus === "available" && t.isOccupied) return false;
      if (filterStatus === "occupied" && !t.isOccupied) return false;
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
    setSelectedComandaName(tbl.activeSession?.customer_name || "Comanda 01");
    setViewMode("table_detail");
  };

  const handleConfirmOpenTable = async (e) => {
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
            p_label: initialComanda,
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
      setViewMode("catalog");
    } catch (err) {
      console.error("[WaiterPage] Erro ao abrir mesa:", err);
      toast.error("Não foi possível abrir a mesa.");
    } finally {
      setIsOpeningTable(false);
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

  return (
    <div className="min-h-screen bg-[#F7F9F8] flex flex-col pb-24">
      {/* Header Mobile-First */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {viewMode !== "tables" ? (
            <button
              type="button"
              onClick={() => {
                if (viewMode === "catalog") setViewMode("table_detail");
                else setViewMode("tables");
              }}
              className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-stone-700" />
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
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
            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 truncate">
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
        <main className="p-4 space-y-4 max-w-2xl mx-auto w-full">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Buscar mesa ou cliente..."
              className="pl-10 h-11 rounded-2xl bg-white border-stone-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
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
                  "h-9 rounded-xl text-xs font-bold transition-colors border cursor-pointer",
                  filterStatus === tab.id
                    ? "bg-[#047857] text-white border-[#047857]"
                    : "bg-white text-stone-600 border-stone-200"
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
                    "p-4 rounded-2xl border text-left transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between min-h-[120px] shadow-2xs",
                    tbl.isOccupied
                      ? "bg-amber-50/90 border-amber-300 hover:border-amber-400"
                      : "bg-white border-emerald-200 hover:border-emerald-400"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-lg font-black text-stone-900 leading-none">
                      Mesa {tbl.table_number}
                    </span>
                    <Badge
                      className={cn(
                        "text-[10px] font-bold px-2 py-0.5 border-0",
                        tbl.isOccupied
                          ? "bg-amber-200/80 text-amber-900"
                          : "bg-emerald-100 text-emerald-800"
                      )}
                    >
                      {tbl.isOccupied ? "Ocupada" : "Livre"}
                    </Badge>
                  </div>

                  <div className="mt-3">
                    {tbl.isOccupied ? (
                      <>
                        <p className="text-xs font-semibold text-stone-700 truncate">
                          {tbl.activeSession?.customer_name || "Comanda aberta"}
                        </p>
                        <p className="text-base font-black text-stone-950 mt-0.5 tabular-nums">
                          R$ {tbl.total.toFixed(2).replace(".", ",")}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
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

      {/* VIEW 2: DETALHE DA MESA */}
      {viewMode === "table_detail" && selectedTable && (
        <main className="p-4 space-y-4 max-w-2xl mx-auto w-full">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-stone-500">Total consumido</p>
                <p className="text-2xl font-black text-stone-950 tabular-nums">
                  R$ {selectedTable.total.toFixed(2).replace(".", ",")}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  setCart([]);
                  setViewMode("catalog");
                }}
                className="h-11 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Lançar Itens
              </Button>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <label className="text-xs font-bold text-stone-700 block mb-1.5">
                Comanda / Pessoa na Mesa
              </label>
              <Input
                value={selectedComandaName}
                onChange={(e) => setSelectedComandaName(e.target.value)}
                placeholder="Ex: João, Comanda 01..."
                className="h-10 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 px-1">
              Pedidos lançados ({selectedTable.tableOrders.length})
            </h2>
            {selectedTable.tableOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
                Nenhum item lançado nesta mesa ainda.
              </div>
            ) : (
              selectedTable.tableOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-stone-800">
                      <span>{ord.customer_name || "Comanda"}</span>
                      {ord.waiter_name && (
                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                          Garçom: {ord.waiter_name}
                        </Badge>
                      )}
                    </div>
                    <span className="font-black text-stone-900 tabular-nums">
                      R$ {(Number(ord.total_amount ?? ord.total ?? 0) || 0).toFixed(2).replace(".", ",")}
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
              ))
            )}
          </div>
        </main>
      )}

      {/* VIEW 3: CATÁLOGO RÁPIDO MOBILE */}
      {viewMode === "catalog" && selectedTable && (
        <main className="p-4 space-y-3 max-w-2xl mx-auto w-full">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-900">
              Comanda: <strong>{selectedComandaName || "Comanda 01"}</strong>
            </span>
            <span className="text-emerald-700 font-medium">Garçom: {waiterName}</span>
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

          <div className="space-y-2">
            {filteredProducts.map((prod) => {
              const inCart = cart.find((c) => c.id === prod.id);
              return (
                <div
                  key={prod.id}
                  className="bg-white rounded-2xl border border-stone-200 p-3 flex flex-col gap-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-stone-900 truncate">{prod.name}</p>
                      <p className="text-xs font-extrabold text-emerald-700 tabular-nums">
                        R$ {(Number(prod.price) || 0).toFixed(2).replace(".", ",")}
                      </p>
                    </div>

                    {inCart ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, -1)}
                          className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-4 h-4 text-stone-700" />
                        </button>
                        <span className="w-6 text-center text-sm font-black tabular-nums">
                          {inCart.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, 1)}
                          className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => addProductToCart(prod)}
                        className="h-9 px-3.5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs cursor-pointer shrink-0"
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
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-stone-500">
                {cartCount} {cartCount === 1 ? "item" : "itens"} para Mesa {selectedTable?.table_number}
              </p>
              <p className="text-base font-black text-stone-950 tabular-nums">
                R$ {cartTotal.toFixed(2).replace(".", ",")}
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
          <form onSubmit={handleConfirmOpenTable} className="space-y-4 mt-2">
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
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenModalTable(null)}
                className="h-10 rounded-xl font-bold cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isOpeningTable}
                className="h-10 px-5 rounded-xl bg-[#047857] hover:bg-[#036348] text-white font-bold cursor-pointer"
              >
                {isOpeningTable ? "Abrindo..." : "Abrir e Lançar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
