import { format } from "date-fns";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { fetchAccountingCmvReport, fetchStockInventoryReport } from "@/services/stockService";
import { fetchFinancialOverview } from "@/services/financialService";
import { formatInBrasilia } from "@/utils/dateTime";

const toNumber = (val, fallback = 0) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const MOVEMENT_TYPE_LABELS = {
  entry: "Entrada",
  nfe_entry: "Entrada NF-e",
  sale: "Venda",
  recipe_sale: "Ficha Técnica",
  adjustment: "Ajuste / Balanço",
  loss: "Perda / Quebra",
  return: "Estorno",
  conversion_out: "Conversão (Saída)",
  conversion_in: "Conversão (Entrada)",
};

export function getMovementTypeLabel(type) {
  return MOVEMENT_TYPE_LABELS[type] || type || "Movimentação";
}

/**
 * Busca movimentacoes de estoque no periodo + mapa de produtos para Kardex, Consumo, Quebras e Compras NF-e.
 */
export async function fetchStockMovementsForPeriod(tenantId, startDateIso, endDateIso) {
  if (!isSupabaseConfigured() || !supabase || !tenantId) {
    return { movements: [], productsMap: {} };
  }

  const [productsRes, movementsRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, unit, is_ingredient, track_stock, stock_qty, cost_price, price")
      .eq("tenant_id", tenantId),
    supabase
      .from("stock_movements")
      .select("id, product_id, movement_type, quantity, unit_cost, total_cost, reference_type, reference_id, notes, created_by, created_at")
      .eq("tenant_id", tenantId)
      .gte("created_at", startDateIso)
      .lte("created_at", endDateIso)
      .order("created_at", { ascending: false })
      .limit(2000),
  ]);

  if (productsRes.error) throw new Error(productsRes.error.message || "Erro ao buscar produtos.");
  if (movementsRes.error) throw new Error(movementsRes.error.message || "Erro ao buscar movimentações.");

  const productsMap = {};
  for (const p of productsRes.data || []) {
    productsMap[p.id] = {
      id: p.id,
      name: p.name || "Item",
      unit: p.unit || "UN",
      is_ingredient: Boolean(p.is_ingredient),
      track_stock: Boolean(p.track_stock),
      stock_qty: toNumber(p.stock_qty, 0),
      cost_price: toNumber(p.cost_price, 0),
      price: toNumber(p.price, 0),
    };
  }

  const movements = (movementsRes.data || []).map((m) => {
    const prod = productsMap[m.product_id] || {};
    const qty = toNumber(m.quantity, 0);
    const unitCost = toNumber(m.unit_cost, 0);
    const totalCost = toNumber(m.total_cost, Math.abs(qty) * unitCost);
    return {
      ...m,
      product_name: prod.name || "Item removido",
      unit: prod.unit || "UN",
      is_ingredient: Boolean(prod.is_ingredient),
      movement_label: getMovementTypeLabel(m.movement_type),
      quantity: qty,
      unit_cost: unitCost,
      total_cost: totalCost,
      dateTimeFormatted: formatInBrasilia(new Date(m.created_at), { includeSeconds: false }),
    };
  });

  return { movements, productsMap };
}

/**
 * Monta os dados consolidados do DRE Gerencial Mensal (Faturamento - Descontos - CMV - Despesas = Lucro Real).
 */
export async function fetchDreReportData({ tenantId, orders = [], startDate, endDate }) {
  const startStr = format(startDate, "yyyy-MM-dd");
  const endStr = format(endDate, "yyyy-MM-dd");

  const validOrders = (orders || []).filter(
    (o) => o.status !== "cancelado" && o.status !== "canceled"
  );

  const grossRevenue = validOrders.reduce(
    (s, o) => s + toNumber(o.total_amount ?? o.total, 0) + toNumber(o.discount_amount ?? o.discount, 0),
    0
  );
  const discounts = validOrders.reduce(
    (s, o) => s + toNumber(o.discount_amount ?? o.discount, 0),
    0
  );
  const netSalesRevenue = validOrders.reduce(
    (s, o) => s + toNumber(o.total_amount ?? o.total, 0),
    0
  );
  const deliveryFees = validOrders.reduce(
    (s, o) => s + toNumber(o.delivery_fee ?? o.service_fee, 0),
    0
  );

  const [cmvRows, financialData] = await Promise.all([
    fetchAccountingCmvReport(tenantId, startStr, endStr).catch(() => []),
    fetchFinancialOverview(tenantId, {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    }).catch(() => ({ summary: {}, entries: [] })),
  ]);

  const totalCmv = (cmvRows || []).reduce((s, r) => s + toNumber(r.total_cmv, 0), 0);
  const grossProfit = netSalesRevenue - totalCmv;
  const grossMarginPct = netSalesRevenue > 0 ? (grossProfit / netSalesRevenue) * 100 : 0;

  const entries = Array.isArray(financialData?.entries) ? financialData.entries : [];
  const expenseMap = {};
  let totalExpenses = 0;
  let otherIncomes = 0;

  for (const e of entries) {
    const amt = toNumber(e.amount, 0);
    const type = String(e.entry_type || "").toLowerCase();
    if (type === "outflow" || type === "expense" || type === "sangria") {
      totalExpenses += amt;
      const cat = e.category || "Outras Despesas";
      expenseMap[cat] = (expenseMap[cat] || 0) + amt;
    } else if (type === "inflow" || type === "income" || type === "suprimento") {
      // Evita duplicar vendas já somadas pelos pedidos caso o caixa lance suprimento
      if (String(e.source_type || "").toLowerCase() !== "order") {
        otherIncomes += amt;
      }
    }
  }

  const expensesByCategory = Object.entries(expenseMap)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: netSalesRevenue > 0 ? Number(((amount / netSalesRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const netProfit = grossProfit + otherIncomes - totalExpenses;
  const netMarginPct = netSalesRevenue > 0 ? (netProfit / netSalesRevenue) * 100 : 0;

  return {
    grossRevenue,
    discounts,
    netSalesRevenue,
    deliveryFees,
    totalCmv,
    grossProfit,
    grossMarginPct: Number(grossMarginPct.toFixed(1)),
    otherIncomes,
    totalExpenses,
    expensesByCategory,
    netProfit,
    netMarginPct: Number(netMarginPct.toFixed(1)),
    ordersCount: validOrders.length,
  };
}

export { fetchAccountingCmvReport, fetchStockInventoryReport };
