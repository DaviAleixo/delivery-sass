import React, { useState, useMemo, useEffect } from "react";
import {
  FileSpreadsheet,
  Printer,
  Calendar,
  ShoppingBag,
  DollarSign,
  TrendingUp,
  Loader2,
  Boxes,
  Clock,
  AlertTriangle,
  ArrowLeftRight,
  PackageMinus,
  Receipt,
  BarChart3,
  Search,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  subDays,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  startOfDay,
  endOfDay,
  subMonths,
} from "date-fns";
import { formatInBrasilia } from "@/utils/dateTime";
import {
  buildReportData,
  exportReportToCSV,
  exportAccountingCmvToCSV,
  exportStockInventoryToCSV,
} from "@/utils/reportExportBuilder";
import {
  fetchAccountingCmvReport,
  fetchStockInventoryReport,
  fetchStockMovementsForPeriod,
  fetchDreReportData,
} from "@/services/erpReportsService";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import ReportDocumentPreviewModal from "./ReportDocumentPreviewModal";

const PERIOD_PRESETS = [
  { id: "today", label: "Hoje" },
  { id: "yesterday", label: "Ontem" },
  { id: "last_7_days", label: "Últimos 7 dias" },
  { id: "last_30_days", label: "Últimos 30 dias" },
  { id: "this_month", label: "Este Mês" },
  { id: "last_month", label: "Mês Anterior", isRecommended: true },
  { id: "this_year", label: "Este Ano" },
  { id: "custom", label: "Personalizado" },
];

const REPORT_CATEGORIES = [
  { id: "all", label: "Todos" },
  { id: "sales", label: "Vendas & Operação" },
  { id: "stock", label: "Estoque, Compras & CMV" },
  { id: "finance", label: "Financeiro & Resultado" },
];

const REPORT_CATALOG = [
  // Vendas & Operação
  {
    id: "financial",
    category: "sales",
    title: "Balancete de Faturamento & Pagamentos",
    description: "Faturamento bruto, descontos, líquido e distribuição por forma de pagamento e canal.",
    tag: "Fiscal",
    icon: DollarSign,
  },
  {
    id: "orders",
    category: "sales",
    title: "Extrato Operacional de Pedidos",
    description: "Lista pedido a pedido com cliente, canal (Balcão, Mesa, Delivery), itens vendidos e valores.",
    tag: "Auditoria",
    icon: ShoppingBag,
  },
  {
    id: "products",
    category: "sales",
    title: "Ranking do Cardápio & Curva ABC",
    description: "Produtos mais vendidos por quantidade, faturamento e % de representatividade.",
    tag: "Cardápio",
    icon: TrendingUp,
  },
  {
    id: "peak_hours",
    category: "sales",
    title: "Horários de Pico & Dias da Semana",
    description: "Volume de pedidos e faturamento por faixa horária e dia da semana para escala de equipe.",
    tag: "Operação",
    icon: Clock,
  },
  {
    id: "cancellations",
    category: "sales",
    title: "Auditoria de Cancelamentos & Descontos",
    description: "Pedidos cancelados, cupons e descontos concedidos com motivo, operador e valor.",
    tag: "Auditoria",
    icon: AlertTriangle,
  },
  // Estoque, Compras & CMV
  {
    id: "accounting_cmv",
    category: "stock",
    title: "Contabilidade: CMV por Produto",
    description: "NCM, CEST, CFOP, CSOSN, quantidade vendida, custo unitário, CMV total e lucro bruto.",
    tag: "Contábil",
    icon: FileText,
  },
  {
    id: "stock_inventory",
    category: "stock",
    title: "Inventário Valorizado / Bloco H",
    description: "Posição atual do estoque com saldos, custo unitário e valorização para contabilidade.",
    tag: "Bloco H",
    icon: Boxes,
  },
  {
    id: "kardex",
    category: "stock",
    title: "Kardex — Extrato de Movimentações",
    description: "Histórico cronológico de entradas, saídas por venda/ficha técnica, ajustes e estornos.",
    tag: "Estoque",
    icon: ArrowLeftRight,
  },
  {
    id: "ingredients_consumption",
    category: "stock",
    title: "Consumo de Insumos & Compras",
    description: "Total comprado vs. consumido em receitas/vendas por insumo e custo consumido no período.",
    tag: "Insumos",
    icon: PackageMinus,
  },
  {
    id: "losses",
    category: "stock",
    title: "Quebras, Perdas & Divergências de Balanço",
    description: "Ajustes de contagem física, perdas registradas e impacto financeiro no estoque.",
    tag: "Auditoria",
    icon: AlertTriangle,
  },
  {
    id: "purchases_nfe",
    category: "stock",
    title: "Histórico de Compras & Notas Fiscais (NF-e)",
    description: "Entradas de mercadorias por nota fiscal/fornecedor, quantidades e custos unitários.",
    tag: "Compras",
    icon: Receipt,
  },
  // Financeiro & Resultado
  {
    id: "dre",
    category: "finance",
    title: "DRE Gerencial Mensal (Lucro Real)",
    description: "Receita Bruta − Descontos − CMV − Despesas do Financeiro = Lucro Líquido do período.",
    tag: "Resultado",
    icon: BarChart3,
  },
];

export default function ReportsCenterTab({
  orders = [],
  sessions = [],
  tenantSettings = {},
  storeName = "PedeMuleke",
}) {
  const [selectedPeriod, setSelectedPeriod] = useState("this_month");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [periodOrders, setPeriodOrders] = useState(orders);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [compiledReport, setCompiledReport] = useState(null);
  const [loadingAction, setLoadingAction] = useState(null); // `${reportId}:pdf` | `${reportId}:csv`

  const resolveDateRange = () => {
    const today = new Date();
    switch (selectedPeriod) {
      case "today":
        return { start: startOfDay(today), end: endOfDay(today) };
      case "yesterday": {
        const y = subDays(today, 1);
        return { start: startOfDay(y), end: endOfDay(y) };
      }
      case "last_7_days":
        return { start: subDays(today, 6), end: endOfDay(today) };
      case "last_30_days":
        return { start: subDays(today, 29), end: endOfDay(today) };
      case "this_month":
        return { start: startOfMonth(today), end: endOfMonth(today) };
      case "last_month": {
        const lm = subMonths(today, 1);
        return { start: startOfMonth(lm), end: endOfMonth(lm) };
      }
      case "this_year":
        return { start: startOfYear(today), end: endOfYear(today) };
      case "custom":
        return {
          start: customStartDate ? startOfDay(new Date(customStartDate)) : subDays(today, 29),
          end: customEndDate ? endOfDay(new Date(customEndDate)) : endOfDay(today),
        };
      default:
        return { start: startOfMonth(today), end: endOfMonth(today) };
    }
  };

  const dateRange = useMemo(() => resolveDateRange(), [selectedPeriod, customStartDate, customEndDate]);

  const activeTenantId =
    tenantSettings?.tenant_id ||
    tenantSettings?.id ||
    localStorage.getItem("current_tenant_id") ||
    "a0000000-0000-0000-0000-000000000001";

  useEffect(() => {
    let isMounted = true;
    const fetchOrdersForRange = async () => {
      if (isSupabaseConfigured() && supabase) {
        setIsLoadingOrders(true);
        try {
          const { start, end } = dateRange;
          const paged = [];
          const PAGE_SIZE = 1000;
          for (let page = 0; page < 20; page++) {
            const from = page * PAGE_SIZE;
            const to = from + PAGE_SIZE - 1;
            const { data: chunk, error } = await supabase
              .from("orders")
              .select(
                "id, tenant_id, order_number, customer_name, customer_phone, total_amount, total, subtotal, delivery_fee, discount_amount, discount, cashback_discount, coupon_code, cancellation_reason, notes, waiter_name, status, payment_method, order_type, delivery_type, table_number, table_session_id, items, created_date"
              )
              .eq("tenant_id", activeTenantId)
              .gte("created_date", start.toISOString())
              .lte("created_date", end.toISOString())
              .order("created_date", { ascending: false })
              .range(from, to);

            if (error || !Array.isArray(chunk)) break;
            paged.push(...chunk);
            if (chunk.length < PAGE_SIZE) break;
          }

          if (isMounted) setPeriodOrders(paged);
        } catch (err) {
          console.warn("Erro ao buscar pedidos do período para o relatório:", err);
          if (isMounted) setPeriodOrders(orders);
        } finally {
          if (isMounted) setIsLoadingOrders(false);
        }
      } else {
        setPeriodOrders(orders);
      }
    };

    fetchOrdersForRange();
    return () => {
      isMounted = false;
    };
  }, [dateRange, orders, activeTenantId]);

  const summaryPreview = useMemo(() => {
    return buildReportData({
      orders: periodOrders,
      sessions,
      reportType: "financial",
      dateRange,
      tenantSettings,
      storeName,
    }).summary;
  }, [periodOrders, sessions, dateRange, tenantSettings, storeName]);

  const formatMoney = (val) => `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;

  const prepareExtraData = async (reportId) => {
    const startStr = formatInBrasilia(dateRange.start, "yyyy-MM-dd");
    const endStr = formatInBrasilia(dateRange.end, "yyyy-MM-dd");

    if (["kardex", "ingredients_consumption", "losses", "purchases_nfe"].includes(reportId)) {
      const { movements, productsMap } = await fetchStockMovementsForPeriod(
        activeTenantId,
        dateRange.start.toISOString(),
        dateRange.end.toISOString()
      );
      return { stockMovements: movements, productsMap };
    }

    if (reportId === "dre") {
      const dreData = await fetchDreReportData({
        tenantId: activeTenantId,
        orders: periodOrders,
        startDate: dateRange.start,
        endDate: dateRange.end,
      });
      return { dreData };
    }

    if (reportId === "accounting_cmv") {
      const cmvRows = await fetchAccountingCmvReport(activeTenantId, startStr, endStr);
      return { cmvRows };
    }

    if (reportId === "stock_inventory") {
      const inventoryRows = await fetchStockInventoryReport(activeTenantId);
      return { inventoryRows };
    }

    return {};
  };

  const handleRunReport = async (reportId, mode) => {
    setLoadingAction(`${reportId}:${mode}`);
    try {
      const extraData = await prepareExtraData(reportId);

      if (mode === "csv") {
        const startStr = formatInBrasilia(dateRange.start, "yyyy-MM-dd");
        const endStr = formatInBrasilia(dateRange.end, "yyyy-MM-dd");
        if (reportId === "accounting_cmv") {
          exportAccountingCmvToCSV(extraData.cmvRows || [], { storeName, startDate: startStr, endDate: endStr });
          toast.success(`Relatório Contábil & CMV exportado (${(extraData.cmvRows || []).length} itens).`);
          return;
        }
        if (reportId === "stock_inventory") {
          exportStockInventoryToCSV(extraData.inventoryRows || [], { storeName });
          toast.success(`Inventário de estoque exportado (${(extraData.inventoryRows || []).length} produtos).`);
          return;
        }
      }

      const compiled = buildReportData({
        orders: periodOrders,
        sessions,
        reportType: reportId,
        dateRange,
        options: {
          includePayments: true,
          includeServiceFee: true,
          includeCancellations: true,
          includeChannels: true,
        },
        tenantSettings,
        storeName,
        extraData,
      });

      if (mode === "pdf") {
        setCompiledReport(compiled);
        setIsPreviewOpen(true);
      } else {
        exportReportToCSV(compiled);
        toast.success("Planilha Excel (.CSV) gerada com sucesso.");
      }
    } catch (err) {
      console.error("[ReportsCenterTab] Erro ao gerar relatório:", err);
      toast.error(err.message || "Erro ao gerar relatório.");
    } finally {
      setLoadingAction(null);
    }
  };

  const filteredReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return REPORT_CATALOG.filter((r) => {
      if (activeCategory !== "all" && r.category !== activeCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchTerm]);

  const groupedSections = useMemo(() => {
    const groups = [
      { id: "sales", title: "Vendas & Operação" },
      { id: "stock", title: "Estoque, Compras & CMV" },
      { id: "finance", title: "Financeiro & Resultado" },
    ];
    return groups
      .map((g) => ({
        ...g,
        items: filteredReports.filter((r) => r.category === g.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredReports]);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. BARRA DE PERÍODO E RESUMO COMPACTO */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center border border-stone-200 shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">Central de Relatórios Gerenciais & Contábeis</h2>
              <p className="text-xs text-stone-500">
                Período: <span className="font-medium text-stone-800">{formatInBrasilia(dateRange.start, { includeTime: false })}</span> até{" "}
                <span className="font-medium text-stone-800">{formatInBrasilia(dateRange.end, { includeTime: false })}</span>
                {" • "}
                {isLoadingOrders ? (
                  <span>Sincronizando...</span>
                ) : (
                  <span>
                    <strong className="text-stone-800">{summaryPreview.totalOrdersCount}</strong> pedidos ({formatMoney(summaryPreview.netRevenue)})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="relative w-full lg:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar relatório..."
              className="h-9 pl-8 text-xs rounded-lg border-stone-200 bg-stone-50/50 focus:bg-white"
            />
          </div>
        </div>

        {/* Presets de Período */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-100">
          {PERIOD_PRESETS.map((p) => {
            const isActive = selectedPeriod === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPeriod(p.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer",
                  isActive
                    ? "bg-stone-900 text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200/80 hover:text-stone-900"
                )}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {selectedPeriod === "custom" && (
          <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-stone-100">
            <div>
              <Label className="text-[11px] text-stone-500 font-semibold">Data Inicial</Label>
              <Input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-8 text-xs rounded-lg mt-1 w-40"
              />
            </div>
            <div>
              <Label className="text-[11px] text-stone-500 font-semibold">Data Final</Label>
              <Input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-8 text-xs rounded-lg mt-1 w-40"
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. FILTRO POR CATEGORIA */}
      <div className="flex flex-wrap items-center gap-1.5">
        {REPORT_CATEGORIES.map((cat) => {
          const count =
            cat.id === "all"
              ? REPORT_CATALOG.length
              : REPORT_CATALOG.filter((r) => r.category === cat.id).length;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border",
                isActive
                  ? "bg-emerald-50 text-[#047857] border-emerald-200"
                  : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"
              )}
            >
              {cat.label} <span className="opacity-70 ml-1">({count})</span>
            </button>
          );
        })}
      </div>

      {/* 3. DIRETÓRIO LIMPO DE RELATÓRIOS AGRUPADOS */}
      {groupedSections.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-stone-500">
          Nenhum relatório encontrado para "{searchTerm}".
        </div>
      ) : (
        <div className="space-y-5">
          {groupedSections.map((section) => (
            <div key={section.id} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  {section.title}
                </h3>
                <span className="text-[11px] text-stone-400">
                  {section.items.length} relatório(s)
                </span>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100 shadow-2xs overflow-hidden">
                {section.items.map((rep) => {
                  const Icon = rep.icon;
                  const isPdfLoading = loadingAction === `${rep.id}:pdf`;
                  const isCsvLoading = loadingAction === `${rep.id}:csv`;
                  const isBusy = Boolean(loadingAction);

                  return (
                    <div
                      key={rep.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-stone-50/70 transition-colors"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-stone-100 text-stone-700 border border-stone-200/80 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-stone-900">
                              {rep.title}
                            </span>
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold px-1.5 py-0 h-4 text-stone-600 border-stone-200 bg-stone-50"
                            >
                              {rep.tag}
                            </Badge>
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                            {rep.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 sm:pl-4">
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleRunReport(rep.id, "pdf")}
                          className="h-8 px-3 rounded-lg text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white gap-1.5 cursor-pointer"
                        >
                          {isPdfLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Printer className="w-3.5 h-3.5" />
                          )}
                          <span>Visualizar / PDF</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleRunReport(rep.id, "csv")}
                          className="h-8 px-3 rounded-lg text-xs font-semibold text-stone-700 border-stone-200 hover:bg-stone-100 gap-1.5 cursor-pointer"
                        >
                          {isCsvLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                          <span>Excel</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Executivo de Pré-visualização e Impressão A4 */}
      <ReportDocumentPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        reportData={compiledReport}
      />
    </div>
  );
}
