import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Boxes,
  Plus,
  RefreshCw,
  Search,
  AlertTriangle,
  PackageCheck,
  TrendingUp,
  ArrowDownCircle,
  ArrowUpCircle,
  SlidersHorizontal,
  History,
  DollarSign,
  FileCode2,
  Layers,
  FlaskConical,
  Trash2,
  ArrowRightLeft,
  Pencil,
  MoreHorizontal,
  ClipboardList,
  ClipboardCheck,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { useTenant } from "@/lib/TenantContext";
import { useAuth } from "@/lib/AuthContext";
import NfeXmlImportModal from "@/components/admin/NfeXmlImportModal";
import ProductRecipeModal from "@/components/admin/ProductRecipeModal";
import IngredientFormModal from "@/components/admin/IngredientFormModal";
import IngredientConvertModal from "@/components/admin/IngredientConvertModal";
import ShoppingListModal from "@/components/admin/ShoppingListModal";
import InventoryCountModal from "@/components/admin/InventoryCountModal";
import {
  fetchStockDashboardData,
  fetchProductRecipes,
  registerStockEntry,
  registerStockAdjustment,
  toggleProductStockTracking,
  toggleProductAutoPause,
  deleteIngredientProduct,
} from "@/services/stockService";

function formatMoney(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;
}

function formatQty(val, unit = "UN") {
  const num = Number(val || 0);
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, "");
  return `${formatted} ${unit}`;
}

function formatDateTime(iso) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const MOVEMENT_BADGE = {
  entry: { label: "Entrada", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  sale: { label: "Venda", className: "bg-blue-100 text-blue-800 border-blue-200" },
  loss: { label: "Perda", className: "bg-red-100 text-red-800 border-red-200" },
  adjustment: { label: "Ajuste", className: "bg-amber-100 text-amber-800 border-amber-200" },
};

export default function Stock() {
  const { tenant, tenantId } = useTenant();
  const { user } = useAuth();
  const activeTenantId =
    tenantId ||
    tenant?.id ||
    user?.tenant_id ||
    (typeof window !== "undefined" ? localStorage.getItem("current_tenant_id") : null) ||
    "a0000000-0000-0000-0000-000000000001";

  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    totalTrackedProducts: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    alertCount: 0,
    totalInventoryCostValue: 0,
    totalRetailValue: 0,
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // all | tracked | alert | untracked
  const [movementFilter, setMovementFilter] = useState("all"); // all | entries | sales | losses
  const [activeTab, setActiveTab] = useState("balances");

  // Modal de Importacao XML
  const [xmlModalOpen, setXmlModalOpen] = useState(false);

  // Modal de Ficha Tecnica (Composicao)
  const [recipes, setRecipes] = useState([]);
  const [recipeModalProduct, setRecipeModalProduct] = useState(null);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState(null);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [convertSourceId, setConvertSourceId] = useState("");
  const [shoppingListModalOpen, setShoppingListModalOpen] = useState(false);
  const [inventoryCountModalOpen, setInventoryCountModalOpen] = useState(false);

  // Modal de Entrada
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [entryForm, setEntryForm] = useState({
    productId: "",
    quantity: "1",
    conversionFactor: "1",
    unitCost: "",
    notes: "",
    updateCost: true,
    createFinancialEntry: false,
    financialStatus: "paid",
    accountCode: "bank",
    dueDate: new Date().toISOString().slice(0, 10),
  });

  // Modal de Perda / Ajuste
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    productId: "",
    mode: "loss",
    quantity: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    if (!activeTenantId) return;
    setLoading(true);
    try {
      const [data, recipeRows] = await Promise.all([
        fetchStockDashboardData(activeTenantId),
        fetchProductRecipes(activeTenantId).catch(() => []),
      ]);
      setProducts(data.products);
      setMovements(data.movements);
      setSummary(data.summary);
      setRecipes(recipeRows || []);
    } catch (err) {
      console.error("[Stock] Erro ao carregar dados:", err);
      toast.error(err.message || "Erro ao carregar dados de estoque.");
    } finally {
      setLoading(false);
    }
  }, [activeTenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const productMap = useMemo(() => {
    const map = new Map();
    for (const p of products) map.set(String(p.id), p);
    return map;
  }, [products]);

  const recipesByProduct = useMemo(() => {
    const map = new Map();
    for (const r of recipes) {
      const key = String(r.parent_product_id);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    return map;
  }, [recipes]);

  const sellingProducts = useMemo(
    () => products.filter((p) => !p.is_ingredient),
    [products]
  );

  const ingredientProducts = useMemo(
    () => products.filter((p) => p.is_ingredient),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return sellingProducts.filter((p) => {
      if (filterMode === "tracked" && !p.track_stock) return false;
      if (filterMode === "untracked" && p.track_stock) return false;
      if (filterMode === "alert") {
        if (!p.track_stock) return false;
        const isAlert = p.stock_qty <= 0 || (p.min_stock_qty > 0 && p.stock_qty <= p.min_stock_qty);
        if (!isAlert) return false;
      }
      if (!term) return true;
      return (
        (p.name || "").toLowerCase().includes(term) ||
        (p.barcode || "").toLowerCase().includes(term) ||
        (p.ncm || "").toLowerCase().includes(term)
      );
    });
  }, [sellingProducts, searchTerm, filterMode]);

  const filteredIngredients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return ingredientProducts.filter((p) => {
      if (!term) return true;
      return (
        (p.name || "").toLowerCase().includes(term) ||
        (p.unit || "").toLowerCase().includes(term)
      );
    });
  }, [ingredientProducts, searchTerm]);

  const filteredMovements = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return movements.filter((mov) => {
      if (movementFilter === "entries" && !["xml_entry", "manual_entry"].includes(mov.movement_type)) {
        return false;
      }
      if (movementFilter === "sales" && mov.movement_type !== "sale") {
        return false;
      }
      if (movementFilter === "losses" && !["loss", "adjustment"].includes(mov.movement_type)) {
        return false;
      }
      if (!term) return true;
      const prod = productMap.get(String(mov.product_id));
      return (
        (prod?.name || "").toLowerCase().includes(term) ||
        (mov.notes || "").toLowerCase().includes(term)
      );
    });
  }, [movements, movementFilter, searchTerm, productMap]);

  const handleDeleteIngredient = async (ing) => {
    if (!activeTenantId || !ing) return;
    try {
      await deleteIngredientProduct(activeTenantId, ing.id);
      toast.success(`Insumo "${ing.name}" removido.`);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Não foi possível remover este insumo (pode estar em uso em alguma ficha).");
    }
  };

  const openEntryModal = (product = null) => {
    const defaultProd = product || products.find((p) => p.track_stock) || products[0] || null;
    const hasPack = Boolean(defaultProd?.purchase_unit && defaultProd?.purchase_qty > 0);
    const defaultFactor = hasPack ? String(defaultProd.purchase_qty) : "1";
    const defaultCost =
      defaultProd && defaultProd.cost_price > 0
        ? hasPack
          ? (defaultProd.cost_price * defaultProd.purchase_qty).toFixed(2)
          : String(defaultProd.cost_price)
        : "";
    setEntryForm({
      productId: defaultProd ? String(defaultProd.id) : "",
      quantity: "1",
      conversionFactor: defaultFactor,
      unitCost: defaultCost,
      notes: "",
      updateCost: true,
      createFinancialEntry: false,
      financialStatus: "paid",
      accountCode: "bank",
      dueDate: new Date().toISOString().slice(0, 10),
    });
    setEntryModalOpen(true);
  };

  const openAdjustModal = (product, defaultMode = "loss") => {
    setAdjustForm({
      productId: String(product.id),
      mode: defaultMode,
      quantity: defaultMode === "set_balance" ? String(product.stock_qty) : "",
      notes: "",
    });
    setAdjustModalOpen(true);
  };

  const handleToggleAutoPause = async (product) => {
    if (!activeTenantId) return;
    const nextValue = !product.auto_pause_when_zero;
    try {
      await toggleProductAutoPause(activeTenantId, product.id, nextValue);
      toast.success(
        nextValue
          ? `"${product.name}" será pausado automaticamente se zerar.`
          : `Pausa automática desativada para "${product.name}".`
      );
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao alterar pausa automática.");
    }
  };

  const handleToggleTracking = async (product) => {
    if (!activeTenantId) return;
    const nextValue = !product.track_stock;
    try {
      await toggleProductStockTracking(activeTenantId, product.id, nextValue);
      toast.success(
        nextValue
          ? `Controle de estoque ativado para "${product.name}".`
          : `Controle de estoque desativado para "${product.name}".`
      );
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao alterar controle de estoque.");
    }
  };

  const entryPreview = useMemo(() => {
    const qty = Math.max(0, Number(entryForm.quantity) || 0);
    const factor = Math.max(0, Number(entryForm.conversionFactor) || 1);
    const rawUnitCost = Math.max(0, Number(entryForm.unitCost) || 0);
    const effectiveQty = qty * factor;
    const totalCost = qty * rawUnitCost;
    const effectiveUnitCost = factor > 0 ? rawUnitCost / factor : rawUnitCost;
    return { effectiveQty, totalCost, effectiveUnitCost };
  }, [entryForm]);

  const handleEntrySubmit = async (e) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setEntrySubmitting(true);
    try {
      const res = await registerStockEntry({
        tenantId: activeTenantId,
        productId: entryForm.productId,
        quantity: Number(entryForm.quantity),
        conversionFactor: Number(entryForm.conversionFactor) || 1,
        unitCost: Number(entryForm.unitCost) || 0,
        notes: entryForm.notes,
        updateCost: entryForm.updateCost,
        createFinancialEntry: entryForm.createFinancialEntry,
        financialStatus: entryForm.financialStatus,
        accountCode: entryForm.accountCode,
        dueDate: entryForm.dueDate,
        operatorName: user?.email || user?.name || "Admin",
      });
      toast.success(
        `Entrada registrada! Novo saldo: ${res?.new_stock_qty ?? "-"}` +
          (entryForm.createFinancialEntry ? " (despesa lançada no Financeiro)" : "")
      );
      setEntryModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao registrar entrada de estoque.");
    } finally {
      setEntrySubmitting(false);
    }
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!activeTenantId) return;
    setAdjustSubmitting(true);
    try {
      const res = await registerStockAdjustment({
        tenantId: activeTenantId,
        productId: adjustForm.productId,
        mode: adjustForm.mode,
        quantity: Number(adjustForm.quantity),
        notes: adjustForm.notes,
      });
      toast.success(`Saldo atualizado para ${res?.new_stock_qty ?? "-"}.`);
      setAdjustModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao registrar ajuste de estoque.");
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const selectedEntryProduct = productMap.get(String(entryForm.productId));
  const selectedAdjustProduct = productMap.get(String(adjustForm.productId));

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 flex items-center gap-2">
            <Boxes className="w-6 h-6 text-stone-700 shrink-0" />
            <span>Estoque &amp; Custos (CMV)</span>
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Controle de saldos, insumos, fichas técnicas e CMV em tempo real.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <Button
            size="icon"
            variant="outline"
            onClick={loadData}
            disabled={loading}
            className="h-9 w-9 border-stone-200 text-stone-600 hover:bg-stone-50"
            title="Atualizar dados"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-9 border-stone-200 text-stone-700 hover:bg-stone-50 gap-1.5"
              >
                <span>Ferramentas</span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem
                onClick={() => setShoppingListModalOpen(true)}
                className="cursor-pointer gap-2 text-xs"
              >
                <ClipboardList className="w-3.5 h-3.5 text-stone-500" />
                Lista de Compras
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setInventoryCountModalOpen(true)}
                className="cursor-pointer gap-2 text-xs"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-stone-500" />
                Balanço / Inventário
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setConvertSourceId("");
                  setConvertModalOpen(true);
                }}
                className="cursor-pointer gap-2 text-xs"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-stone-500" />
                Converter / Produzir Insumo
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            className="h-9 border-stone-200 text-stone-700 hover:bg-stone-50"
            onClick={() => setXmlModalOpen(true)}
          >
            <FileCode2 className="w-4 h-4 mr-1.5 text-stone-500" />
            Importar XML
          </Button>
          <Button
            className="h-9 bg-emerald-700 hover:bg-emerald-800 text-white"
            onClick={() => openEntryModal(null)}
            disabled={products.length === 0}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Nova Entrada
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase flex items-center justify-between">
              Itens Controlados
              <PackageCheck className="w-4 h-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{summary.totalTrackedProducts}</div>
            <p className="text-xs text-gray-500 mt-1">de {summary.totalProducts} produtos cadastrados</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase flex items-center justify-between">
              Alertas de Reposição
              <AlertTriangle className={`w-4 h-4 ${summary.alertCount > 0 ? "text-amber-500" : "text-gray-400"}`} />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary.alertCount > 0 ? "text-amber-600" : "text-gray-900"}`}>
              {summary.alertCount}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {summary.outOfStockCount} zerado(s) • {summary.lowStockCount} baixo(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase flex items-center justify-between">
              Capital em Estoque (Custo)
              <DollarSign className="w-4 h-4 text-blue-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{formatMoney(summary.totalInventoryCostValue)}</div>
            <p className="text-xs text-gray-500 mt-1">Baseado no custo unitário (CMV)</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase flex items-center justify-between">
              Potencial de Venda
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{formatMoney(summary.totalRetailValue)}</div>
            <p className="text-xs text-gray-500 mt-1">Valor estimado ao preço de cardápio</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="balances" className="gap-2">
            <Boxes className="w-4 h-4" />
            Produtos do Cardápio ({sellingProducts.length})
          </TabsTrigger>
          <TabsTrigger value="ingredients" className="gap-2">
            <FlaskConical className="w-4 h-4" />
            Insumos / Matéria-Prima ({ingredientProducts.length})
          </TabsTrigger>
          <TabsTrigger value="movements" className="gap-2">
            <History className="w-4 h-4" />
            Movimentações ({movements.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="balances" className="space-y-4">
          {/* Filtros */}
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, SKU ou código de barras..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: "Todos" },
                { key: "tracked", label: "Controlados" },
                { key: "alert", label: `Em Alerta (${summary.alertCount})` },
                { key: "untracked", label: "Sem Controle" },
              ].map((opt) => (
                <Button
                  key={opt.key}
                  size="sm"
                  variant={filterMode === opt.key ? "default" : "outline"}
                  onClick={() => setFilterMode(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Tabela */}
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b text-gray-600 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Produto</th>
                    <th className="text-center px-3 py-3 font-semibold">Controlar</th>
                    <th className="text-right px-3 py-3 font-semibold">Saldo Atual</th>
                    <th className="text-right px-3 py-3 font-semibold">Mínimo</th>
                    <th className="text-right px-3 py-3 font-semibold">Custo Unit.</th>
                    <th className="text-right px-3 py-3 font-semibold">Total Custo</th>
                    <th className="text-right px-3 py-3 font-semibold">Margem Est.</th>
                    <th className="text-right px-4 py-3 font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-gray-500">
                        {loading ? "Carregando estoque..." : "Nenhum produto encontrado para este filtro."}
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((product) => {
                      const isZero = product.track_stock && product.stock_qty <= 0;
                      const isLow =
                        product.track_stock &&
                        !isZero &&
                        product.min_stock_qty > 0 &&
                        product.stock_qty <= product.min_stock_qty;

                      const stockValue = Math.max(0, product.stock_qty) * Math.max(0, product.cost_price);
                      const marginPct =
                        product.price > 0 && product.cost_price > 0
                          ? ((product.price - product.cost_price) / product.price) * 100
                          : null;

                      return (
                        <tr key={product.id} className="hover:bg-gray-50/70">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900">{product.name}</div>
                            <div className="text-xs text-gray-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span>Unidade: {product.unit}</span>
                              {product.barcode && <span>• EAN: {product.barcode}</span>}
                              {product.ncm && <span>• NCM: {product.ncm}</span>}
                              {product.track_stock && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleAutoPause(product)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                                    product.auto_pause_when_zero
                                      ? "bg-stone-900 text-white border-stone-900"
                                      : "bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100"
                                  }`}
                                  title="Oculta automaticamente do cardápio digital quando o saldo chegar a 0"
                                >
                                  {product.auto_pause_when_zero ? "Pausa ao zerar: ON" : "Pausar ao zerar"}
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-center">
                            <Switch
                              checked={product.track_stock}
                              onCheckedChange={() => handleToggleTracking(product)}
                            />
                          </td>

                          <td className="px-3 py-3 text-right">
                            {product.track_stock ? (
                              <Badge
                                variant="outline"
                                className={
                                  isZero
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : isLow
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }
                              >
                                {formatQty(product.stock_qty, product.unit)}
                              </Badge>
                            ) : (
                              <span className="text-xs text-gray-400">Não controlado</span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right text-gray-600">
                            {product.min_stock_qty > 0 ? formatQty(product.min_stock_qty, product.unit) : "-"}
                          </td>

                          <td className="px-3 py-3 text-right font-medium text-gray-800">
                            {product.cost_price > 0 ? formatMoney(product.cost_price) : "-"}
                          </td>

                          <td className="px-3 py-3 text-right text-gray-700">
                            {product.track_stock && stockValue > 0 ? formatMoney(stockValue) : "-"}
                          </td>

                          <td className="px-3 py-3 text-right">
                            {marginPct !== null ? (
                              <span
                                className={`text-xs font-semibold ${
                                  marginPct >= 50
                                    ? "text-emerald-700"
                                    : marginPct >= 25
                                    ? "text-blue-700"
                                    : "text-amber-700"
                                }`}
                              >
                                {marginPct.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">-</span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                onClick={() => openEntryModal(product)}
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5 mr-1" />
                                Entrada
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-gray-700"
                                onClick={() => openAdjustModal(product, "loss")}
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5 mr-1" />
                                Ajuste
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className={`h-8 px-2.5 ${
                                  (recipesByProduct.get(String(product.id))?.length || 0) > 0
                                    ? "text-blue-700 border-blue-200 bg-blue-50/60 hover:bg-blue-50"
                                    : "text-gray-700"
                                }`}
                                onClick={() => setRecipeModalProduct(product)}
                                title="Definir insumos consumidos na venda deste produto"
                              >
                                <Layers className="w-3.5 h-3.5 mr-1" />
                                {(recipesByProduct.get(String(product.id))?.length || 0) > 0
                                  ? `Ficha (${recipesByProduct.get(String(product.id)).length})`
                                  : "Ficha"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ingredients" className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3 justify-between items-start md:items-center">
            <div className="relative flex-1 max-w-md w-full">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar insumo (ex: Cachaça, Limão, Açúcar)..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setConvertSourceId("");
                  setConvertModalOpen(true);
                }}
                className="gap-2 border-stone-200 text-stone-700 bg-white hover:bg-stone-50"
              >
                <ArrowRightLeft className="w-4 h-4 text-stone-500" />
                Converter / Produzir
              </Button>
              <Button
                onClick={() => {
                  setEditingIngredient(null);
                  setIngredientModalOpen(true);
                }}
                className="gap-2 bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                <Plus className="w-4 h-4" />
                Novo Insumo
              </Button>
            </div>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b text-gray-600 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Insumo / Matéria-Prima</th>
                    <th className="text-left px-3 py-3 font-semibold">Embalagem</th>
                    <th className="text-center px-3 py-3 font-semibold">Controlar</th>
                    <th className="text-right px-3 py-3 font-semibold">Saldo Atual</th>
                    <th className="text-right px-3 py-3 font-semibold">Mínimo</th>
                    <th className="text-right px-3 py-3 font-semibold">Custo Unit.</th>
                    <th className="text-right px-3 py-3 font-semibold">Total em Estoque</th>
                    <th className="text-right px-4 py-3 font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredIngredients.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-gray-500">
                        {loading
                          ? "Carregando insumos..."
                          : "Nenhum insumo cadastrado ainda. Clique em \"Novo Insumo\" para cadastrar Cachaça, Limão, Açúcar, Gelo, etc."}
                      </td>
                    </tr>
                  ) : (
                    filteredIngredients.map((ing) => {
                      const isZero = ing.track_stock && ing.stock_qty <= 0;
                      const isLow =
                        ing.track_stock &&
                        !isZero &&
                        ing.min_stock_qty > 0 &&
                        ing.stock_qty <= ing.min_stock_qty;
                      const stockValue = Math.max(0, ing.stock_qty) * Math.max(0, ing.cost_price);

                      return (
                        <tr key={ing.id} className="hover:bg-stone-50/70">
                          <td className="px-4 py-3">
                            <div className="font-medium text-stone-900 flex items-center gap-1.5">
                              <span>{ing.name}</span>
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-stone-100 text-stone-700 border border-stone-200">
                                {ing.unit}
                              </span>
                            </div>
                            <div className="text-xs text-stone-500 mt-0.5">
                              Uso interno (não aparece no cardápio)
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {ing.purchase_unit && ing.purchase_qty > 0 ? (
                              <span className="text-xs text-stone-700 font-medium">
                                1 {ing.purchase_unit} = {Number(ing.purchase_qty).toLocaleString("pt-BR")} {ing.unit}
                              </span>
                            ) : (
                              <span className="text-xs text-stone-400">-</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <Switch
                              checked={ing.track_stock}
                              onCheckedChange={() => handleToggleTracking(ing)}
                            />
                          </td>
                          <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                            {ing.track_stock ? (
                              <div>
                                <span
                                  className={
                                    isZero
                                      ? "text-red-600"
                                      : isLow
                                      ? "text-amber-600"
                                      : "text-stone-900"
                                  }
                                >
                                  {ing.stock_qty.toLocaleString("pt-BR")} {ing.unit}
                                </span>
                                {ing.purchase_unit && ing.purchase_qty > 0 && (
                                  <div className="text-[11px] font-normal text-stone-500">
                                    ≈ {(ing.stock_qty / ing.purchase_qty).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}{" "}
                                    {ing.purchase_unit}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-400 font-normal">Desativado</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right text-stone-600 whitespace-nowrap">
                            {ing.min_stock_qty > 0 ? `${ing.min_stock_qty} ${ing.unit}` : "-"}
                          </td>
                          <td className="px-3 py-3 text-right text-stone-700 whitespace-nowrap">
                            {ing.cost_price > 0
                              ? `R$ ${Number(ing.cost_price).toFixed(4).replace(".", ",")}/${ing.unit}`
                              : "-"}
                          </td>
                          <td className="px-3 py-3 text-right font-medium text-stone-900 whitespace-nowrap">
                            {ing.track_stock ? formatMoney(stockValue) : "-"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-xs gap-1 border-stone-200 text-stone-700 hover:bg-stone-50"
                                onClick={() => openEntryModal(ing)}
                                title="Registrar entrada de compra"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5 text-stone-500" />
                                Entrada
                              </Button>

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                                    title="Mais opções"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setEditingIngredient(ing);
                                      setIngredientModalOpen(true);
                                    }}
                                    className="cursor-pointer gap-2 text-xs"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-stone-500" />
                                    Editar insumo e embalagem
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => openAdjustModal(ing, "loss")}
                                    className="cursor-pointer gap-2 text-xs"
                                  >
                                    <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500" />
                                    Ajustar saldo / perda
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setConvertSourceId(String(ing.id));
                                      setConvertModalOpen(true);
                                    }}
                                    className="cursor-pointer gap-2 text-xs"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 text-stone-500" />
                                    Converter / Produzir
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteIngredient(ing)}
                                    className="cursor-pointer gap-2 text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Remover insumo
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements" className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por produto ou observação..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: "Todas" },
                { key: "entries", label: "Compras / Entradas" },
                { key: "sales", label: "Vendas / Saídas" },
                { key: "losses", label: "Perdas / Ajustes" },
              ].map((opt) => (
                <Button
                  key={opt.key}
                  size="sm"
                  variant={movementFilter === opt.key ? "default" : "outline"}
                  onClick={() => setMovementFilter(opt.key)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b text-gray-600 text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold">Data</th>
                    <th className="text-left px-3 py-3 font-semibold">Tipo</th>
                    <th className="text-left px-3 py-3 font-semibold">Produto</th>
                    <th className="text-right px-3 py-3 font-semibold">Quantidade</th>
                    <th className="text-right px-3 py-3 font-semibold">Custo Unit.</th>
                    <th className="text-right px-3 py-3 font-semibold">Total</th>
                    <th className="text-left px-4 py-3 font-semibold">Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-gray-500">
                        Nenhuma movimentação encontrada para este filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((mov) => {
                      const prod = productMap.get(String(mov.product_id));
                      const badge = MOVEMENT_BADGE[mov.movement_type] || MOVEMENT_BADGE.adjustment;
                      const isPositive = mov.quantity > 0;

                      return (
                        <tr key={mov.id} className="hover:bg-gray-50/70">
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                            {formatDateTime(mov.created_at)}
                          </td>
                          <td className="px-3 py-3">
                            <Badge variant="outline" className={badge.className}>
                              {badge.label}
                            </Badge>
                          </td>
                          <td className="px-3 py-3 font-medium text-gray-900">
                            {prod?.name || `Produto #${mov.product_id}`}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-semibold whitespace-nowrap ${
                              isPositive ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {isPositive ? "+" : ""}
                            {formatQty(mov.quantity, prod?.unit || "UN")}
                          </td>
                          <td className="px-3 py-3 text-right text-gray-600">
                            {mov.unit_cost > 0 ? formatMoney(mov.unit_cost) : "-"}
                          </td>
                          <td className="px-3 py-3 text-right text-gray-700 font-medium">
                            {mov.total_cost > 0 ? formatMoney(mov.total_cost) : "-"}
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">
                            {mov.notes || mov.reference_type || "-"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal: Entrada de Estoque */}
      <Dialog open={entryModalOpen} onOpenChange={setEntryModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-stone-900">
              <ArrowUpCircle className="w-5 h-5 text-stone-600" />
              Registrar Entrada de Estoque
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEntrySubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Produto</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={entryForm.productId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const nextProd = productMap.get(String(nextId));
                  const hasPack = Boolean(nextProd?.purchase_unit && nextProd?.purchase_qty > 0);
                  const nextFactor = hasPack ? String(nextProd.purchase_qty) : "1";
                  const nextCost =
                    nextProd && nextProd.cost_price > 0
                      ? hasPack
                        ? (nextProd.cost_price * nextProd.purchase_qty).toFixed(2)
                        : String(nextProd.cost_price)
                      : "";
                  setEntryForm((prev) => ({
                    ...prev,
                    productId: nextId,
                    conversionFactor: nextFactor,
                    unitCost: nextCost,
                  }));
                }}
                required
              >
                <option value="">Selecione um produto...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatQty(p.stock_qty, p.unit)})
                  </option>
                ))}
              </select>
            </div>

            {selectedEntryProduct?.purchase_unit && selectedEntryProduct?.purchase_qty > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-50 border border-stone-200 p-2.5">
                <span className="text-[11px] font-semibold text-stone-700">Modo de entrada:</span>
                <button
                  type="button"
                  onClick={() =>
                    setEntryForm((prev) => ({
                      ...prev,
                      conversionFactor: String(selectedEntryProduct.purchase_qty),
                      unitCost:
                        selectedEntryProduct.cost_price > 0
                          ? (selectedEntryProduct.cost_price * selectedEntryProduct.purchase_qty).toFixed(2)
                          : prev.unitCost,
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                    Number(entryForm.conversionFactor) === Number(selectedEntryProduct.purchase_qty)
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  Por {selectedEntryProduct.purchase_unit} ({Number(selectedEntryProduct.purchase_qty).toLocaleString("pt-BR")} {selectedEntryProduct.unit})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEntryForm((prev) => ({
                      ...prev,
                      conversionFactor: "1",
                      unitCost:
                        selectedEntryProduct.cost_price > 0
                          ? String(selectedEntryProduct.cost_price)
                          : prev.unitCost,
                    }))
                  }
                  className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                    Number(entryForm.conversionFactor) === 1
                      ? "bg-stone-900 text-white border-stone-900"
                      : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  Avulso em {selectedEntryProduct.unit} (1x)
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Qtd. Comprada</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={entryForm.quantity}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, quantity: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>
                  {selectedEntryProduct?.purchase_unit &&
                  Number(entryForm.conversionFactor) === Number(selectedEntryProduct.purchase_qty)
                    ? `Cada ${selectedEntryProduct.purchase_unit} tem (${selectedEntryProduct?.unit || "UN"})`
                    : `Qtd. por embalagem (${selectedEntryProduct?.unit || "UN"})`}
                </Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={entryForm.conversionFactor}
                  onChange={(e) => setEntryForm((prev) => ({ ...prev, conversionFactor: e.target.value }))}
                  title="Ex.: 1000 para 1 pacote de 1000 g, 12 para caixa com 12"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Custo pago (por qtd.)</Label>
                <CurrencyInput
                  placeholder="R$ 0,00"
                  value={entryForm.unitCost}
                  onValueChange={(num) =>
                    setEntryForm((prev) => ({ ...prev, unitCost: num > 0 ? String(num) : "" }))
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-gray-500 mr-1">Atalhos de embalagem:</span>
              {[
                { label: "1x", val: "1" },
                { label: "1000x (KG→g / L→ml)", val: "1000" },
                { label: "965x (Garrafa)", val: "965" },
                { label: "750x (Garrafa)", val: "750" },
                { label: "12x (Cx/Dz)", val: "12" },
              ].map((chip) => (
                <button
                  key={chip.val}
                  type="button"
                  onClick={() => setEntryForm((prev) => ({ ...prev, conversionFactor: chip.val }))}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border cursor-pointer transition-colors ${
                    String(entryForm.conversionFactor) === chip.val
                      ? "bg-stone-900 border-stone-900 text-white"
                      : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="rounded-lg bg-stone-50 border border-stone-200 p-3 text-xs text-stone-900 space-y-1">
              <div className="flex justify-between">
                <span>Entrada efetiva no estoque:</span>
                <strong>
                  +{formatQty(entryPreview.effectiveQty, selectedEntryProduct?.unit || "UN")}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Custo unitário por {selectedEntryProduct?.unit || "UN"}:</span>
                <strong>
                  {entryPreview.effectiveUnitCost > 0 && entryPreview.effectiveUnitCost < 1
                    ? `R$ ${entryPreview.effectiveUnitCost.toFixed(4).replace(".", ",")}`
                    : formatMoney(entryPreview.effectiveUnitCost)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Total da compra:</span>
                <strong>{formatMoney(entryPreview.totalCost)}</strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Observação / Nota</Label>
              <Input
                placeholder="Ex.: Compra fornecedor, NF 1042..."
                value={entryForm.notes}
                onChange={(e) => setEntryForm((prev) => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <div className="space-y-2.5 pt-1 border-t">
              <label className="flex items-center justify-between text-sm cursor-pointer">
                <span>Atualizar custo unitário (CMV) do produto</span>
                <Switch
                  checked={entryForm.updateCost}
                  onCheckedChange={(checked) => setEntryForm((prev) => ({ ...prev, updateCost: checked }))}
                />
              </label>

              <label className="flex items-center justify-between text-sm cursor-pointer">
                <span>Lançar despesa no Financeiro</span>
                <Switch
                  checked={entryForm.createFinancialEntry}
                  onCheckedChange={(checked) =>
                    setEntryForm((prev) => ({ ...prev, createFinancialEntry: checked }))
                  }
                />
              </label>

              {entryForm.createFinancialEntry && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 bg-gray-50 p-3 rounded-lg border">
                  <div className="space-y-1">
                    <Label className="text-xs">Status</Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                      value={entryForm.financialStatus}
                      onChange={(e) => setEntryForm((prev) => ({ ...prev, financialStatus: e.target.value }))}
                    >
                      <option value="paid">Pago agora</option>
                      <option value="pending">A pagar (Pendente)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Conta</Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                      value={entryForm.accountCode}
                      onChange={(e) => setEntryForm((prev) => ({ ...prev, accountCode: e.target.value }))}
                    >
                      <option value="bank">Banco / Pix</option>
                      <option value="safe">Cofre</option>
                      <option value="drawer">Gaveta</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Vencimento</Label>
                    <Input
                      type="date"
                      className="h-9 text-xs"
                      value={entryForm.dueDate}
                      onChange={(e) => setEntryForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                    />
                  </div>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEntryModalOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={entrySubmitting || !entryForm.productId}
              >
                {entrySubmitting ? "Salvando..." : "Confirmar Entrada"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Perda / Ajuste de Saldo */}
      <Dialog open={adjustModalOpen} onOpenChange={setAdjustModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowDownCircle className="w-5 h-5 text-amber-600" />
              Perda ou Ajuste de Saldo
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            {selectedAdjustProduct && (
              <div className="rounded-lg bg-gray-50 border p-3 text-sm">
                <div className="font-semibold text-gray-900">{selectedAdjustProduct.name}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  Saldo atual: <strong>{formatQty(selectedAdjustProduct.stock_qty, selectedAdjustProduct.unit)}</strong>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Tipo de Movimentação</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={adjustForm.mode}
                onChange={(e) => setAdjustForm((prev) => ({ ...prev, mode: e.target.value }))}
              >
                <option value="loss">Registrar Perda / Quebra (Subtrair do saldo)</option>
                <option value="set_balance">Ajuste de Balanço (Definir saldo exato)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>
                {adjustForm.mode === "loss"
                  ? `Quantidade perdida (${selectedAdjustProduct?.unit || "UN"})`
                  : `Novo saldo contado (${selectedAdjustProduct?.unit || "UN"})`}
              </Label>
              <Input
                type="number"
                step="0.001"
                min={adjustForm.mode === "loss" ? "0.001" : "0"}
                value={adjustForm.quantity}
                onChange={(e) => setAdjustForm((prev) => ({ ...prev, quantity: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Motivo / Observação</Label>
              <Input
                placeholder="Ex.: Validade vencida, quebra na cozinha, balanço mensal..."
                value={adjustForm.notes}
                onChange={(e) => setAdjustForm((prev) => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={adjustSubmitting}>
                {adjustSubmitting ? "Salvando..." : "Salvar Ajuste"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <NfeXmlImportModal
        open={xmlModalOpen}
        onOpenChange={setXmlModalOpen}
        tenantId={activeTenantId}
        products={products}
        operatorName={user?.email || user?.name || "Admin"}
        onSuccess={loadData}
      />

      <ProductRecipeModal
        open={Boolean(recipeModalProduct)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setRecipeModalProduct(null);
        }}
        tenantId={activeTenantId}
        product={recipeModalProduct}
        allProducts={products}
        existingItems={
          recipeModalProduct ? recipesByProduct.get(String(recipeModalProduct.id)) || [] : []
        }
        onSuccess={loadData}
      />

      <IngredientFormModal
        open={ingredientModalOpen}
        onOpenChange={(isOpen) => {
          setIngredientModalOpen(isOpen);
          if (!isOpen) setEditingIngredient(null);
        }}
        tenantId={activeTenantId}
        editIngredient={editingIngredient}
        onCreated={loadData}
      />

      <IngredientConvertModal
        open={convertModalOpen}
        onOpenChange={setConvertModalOpen}
        tenantId={activeTenantId}
        ingredients={ingredientProducts}
        defaultSourceId={convertSourceId}
        onSuccess={loadData}
      />

      <ShoppingListModal
        open={shoppingListModalOpen}
        onOpenChange={setShoppingListModalOpen}
        products={products}
      />

      <InventoryCountModal
        open={inventoryCountModalOpen}
        onOpenChange={setInventoryCountModalOpen}
        tenantId={activeTenantId}
        products={products}
        operatorName={user?.email || user?.name || "Admin"}
        onSuccess={loadData}
      />
    </div>
  );
}
