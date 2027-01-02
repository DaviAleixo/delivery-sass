import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronRight, ChevronDown, ChevronLeft, RefreshCw } from "lucide-react";
import { startOfMonth, endOfMonth, subMonths, addMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { fetchAccountingCmvReport } from "@/services/stockService";
import { DEFAULT_CARD_RULES, fetchCardRules } from "@/services/financialService";

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function formatDreNum(val) {
  const num = toNum(val);
  return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function FinancialDreTab({ tenantId }) {
  const [monthsCount, setMonthsCount] = useState(3);
  const [endAnchor, setEndAnchor] = useState(() => new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [expanded, setExpanded] = useState({ revenue: false, cardFees: false, expenses: true });
  const [monthlyData, setMonthlyData] = useState([]);

  const monthsList = useMemo(() => {
    const arr = [];
    for (let i = monthsCount - 1; i >= 0; i--) {
      const ref = subMonths(endAnchor, i);
      const start = startOfMonth(ref);
      const end = endOfMonth(ref);
      arr.push({
        key: format(start, "yyyy-MM"),
        label: format(start, "MMMM", { locale: ptBR }).toUpperCase(),
        shortLabel: format(start, "MMM/yy", { locale: ptBR }).toUpperCase(),
        start,
        end,
        startStr: format(start, "yyyy-MM-dd"),
        endStr: format(end, "yyyy-MM-dd"),
      });
    }
    return arr;
  }, [monthsCount, endAnchor]);

  const loadDre = useCallback(async () => {
    if (!tenantId || !isSupabaseConfigured() || !supabase || monthsList.length === 0) return;
    setIsLoading(true);
    try {
      const rangeStart = monthsList[0].start.toISOString();
      const rangeEnd = monthsList[monthsList.length - 1].end.toISOString();

      const [ordersRes, entriesRes, rulesRes, ...cmvResults] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, total_amount, total, discount_amount, discount, cashback_discount, payment_method, status, order_type, table_number, table_session_id, created_date"
          )
          .eq("tenant_id", tenantId)
          .gte("created_date", rangeStart)
          .lte("created_date", rangeEnd)
          .limit(5000),
        supabase
          .from("financial_entries")
          .select("id, entry_type, status, category, amount, source_type, paid_at, due_date")
          .eq("tenant_id", tenantId)
          .eq("status", "paid")
          .gte("due_date", monthsList[0].startStr)
          .lte("due_date", monthsList[monthsList.length - 1].endStr)
          .limit(3000),
        fetchCardRules(tenantId).catch(() => []),
        ...monthsList.map((m) =>
          fetchAccountingCmvReport(tenantId, m.startStr, m.endStr).catch(() => [])
        ),
      ]);

      const orders = ordersRes.data || [];
      const entries = entriesRes.data || [];
      const feePctByMethod = {};
      for (const def of DEFAULT_CARD_RULES) {
        const found = (rulesRes || []).find((r) => r.method_key === def.method_key);
        feePctByMethod[def.method_key] = toNum(found ? found.fee_percent : def.fee_percent);
      }

      const computed = monthsList.map((m, idx) => {
        const monthOrders = orders.filter((o) => {
          if (!o.created_date) return false;
          if (o.status === "cancelado" || o.status === "canceled") return false;
          const k = o.created_date.slice(0, 7);
          return k === m.key;
        });

        let deliveryRev = 0;
        let balcaoRev = 0;
        let tableRev = 0;
        let discounts = 0;
        const cardFeesByMethod = { pix: 0, debito: 0, credito: 0, vr: 0 };

        for (const o of monthOrders) {
          const net = toNum(o.total_amount ?? o.total);
          const disc = toNum(o.discount_amount) + toNum(o.cashback_discount);
          const gross = net + disc;
          discounts += disc;

          const pm = String(o.payment_method || "").toLowerCase();
          if (pm.includes("pix")) {
            cardFeesByMethod.pix += (net * (feePctByMethod.pix || 0)) / 100;
          } else if (pm.includes("deb")) {
            cardFeesByMethod.debito += (net * (feePctByMethod.debito || 0)) / 100;
          } else if (pm.includes("vr") || pm.includes("vale") || pm.includes("refe")) {
            cardFeesByMethod.vr += (net * (feePctByMethod.vr || 0)) / 100;
          } else if (pm.includes("cred") || pm.includes("cart")) {
            cardFeesByMethod.credito += (net * (feePctByMethod.credito || 0)) / 100;
          }

          const ot = String(o.order_type || "").toLowerCase();
          const tn = String(o.table_number || "").trim().toLowerCase();
          const isBalcao =
            tn === "balcão" ||
            tn === "balcao" ||
            ["takeaway", "retirada", "pickup", "balcao", "balcão", "counter"].includes(ot);
          const isMesa =
            !isBalcao &&
            Boolean(o.table_number || o.table_session_id || ot === "table" || ot === "mesa");

          if (isMesa) tableRev += gross;
          else if (isBalcao) balcaoRev += gross;
          else deliveryRev += gross;
        }

        const grossRevenue = deliveryRev + balcaoRev + tableRev;
        const netRevenue = grossRevenue - discounts;

        const cmvRows = Array.isArray(cmvResults[idx]) ? cmvResults[idx] : [];
        const cmv = cmvRows.reduce((s, r) => s + toNum(r.total_cmv), 0);
        const cardFees =
          cardFeesByMethod.pix +
          cardFeesByMethod.debito +
          cardFeesByMethod.credito +
          cardFeesByMethod.vr;
        const grossProfit = netRevenue - cmv - cardFees;

        const monthEntries = entries.filter((e) => {
          const refDate = (e.paid_at || e.due_date || "").slice(0, 7);
          return refDate === m.key;
        });

        const expensesByCat = {};
        let totalExpenses = 0;
        let otherIncome = 0;

        for (const e of monthEntries) {
          const amt = toNum(e.amount);
          if (e.entry_type === "expense") {
            totalExpenses += amt;
            const cat = e.category || "Outras Despesas";
            expensesByCat[cat] = (expensesByCat[cat] || 0) + amt;
          } else if (
            e.entry_type === "income" &&
            String(e.source_type || "").toLowerCase() !== "order"
          ) {
            otherIncome += amt;
          }
        }

        const operatingProfit = grossProfit - totalExpenses;
        const netProfit = operatingProfit + otherIncome;

        return {
          ...m,
          deliveryRev,
          balcaoRev,
          tableRev,
          grossRevenue,
          discounts,
          netRevenue,
          cmv,
          cardFees,
          cardFeesByMethod,
          grossProfit,
          expensesByCat,
          totalExpenses,
          operatingProfit,
          otherIncome,
          netProfit,
        };
      });

      setMonthlyData(computed);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, monthsList]);

  useEffect(() => {
    loadDre();
  }, [loadDre]);

  const allExpenseCategories = useMemo(() => {
    const set = new Set();
    monthlyData.forEach((m) => {
      Object.keys(m.expensesByCat || {}).forEach((c) => set.add(c));
    });
    return Array.from(set).sort();
  }, [monthlyData]);

  const totals = useMemo(() => {
    const sum = (field) => monthlyData.reduce((s, m) => s + toNum(m[field]), 0);
    const expensesByCat = {};
    allExpenseCategories.forEach((c) => {
      expensesByCat[c] = monthlyData.reduce((s, m) => s + toNum(m.expensesByCat?.[c]), 0);
    });
    return {
      deliveryRev: sum("deliveryRev"),
      balcaoRev: sum("balcaoRev"),
      tableRev: sum("tableRev"),
      grossRevenue: sum("grossRevenue"),
      discounts: sum("discounts"),
      netRevenue: sum("netRevenue"),
      cmv: sum("cmv"),
      cardFees: sum("cardFees"),
      cardFeesPix: monthlyData.reduce((s, m) => s + toNum(m.cardFeesByMethod?.pix), 0),
      cardFeesDebito: monthlyData.reduce((s, m) => s + toNum(m.cardFeesByMethod?.debito), 0),
      cardFeesCredito: monthlyData.reduce((s, m) => s + toNum(m.cardFeesByMethod?.credito), 0),
      cardFeesVr: monthlyData.reduce((s, m) => s + toNum(m.cardFeesByMethod?.vr), 0),
      grossProfit: sum("grossProfit"),
      totalExpenses: sum("totalExpenses"),
      operatingProfit: sum("operatingProfit"),
      otherIncome: sum("otherIncome"),
      netProfit: sum("netProfit"),
      expensesByCat,
    };
  }, [monthlyData, allExpenseCategories]);

  const periodRangeLabel =
    monthsList.length > 0
      ? `${monthsList[0].shortLabel} A ${monthsList[monthsList.length - 1].shortLabel}`
      : "";

  const toggle = (key) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Barra de Período estilo Saipos */}
      <div className="bg-white border border-stone-200 rounded-xl px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-stone-900">DRE Gerencial (Demonstrativo de Resultado)</h2>
          <p className="text-xs text-stone-500">
            Visão consolidada de Receitas − Descontos − CMV − Taxas de Cartão − Despesas Pagas = Lucro Real
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 bg-stone-100 rounded-lg p-1 border border-stone-200">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setEndAnchor((d) => subMonths(d, 1))}
              className="h-7 w-7 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-xs font-bold text-stone-800 px-2 min-w-[140px] text-center">
              {monthsCount === 1 ? monthsList[0]?.shortLabel : periodRangeLabel}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setEndAnchor((d) => addMonths(d, 1))}
              className="h-7 w-7 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="inline-flex rounded-lg border border-stone-200 overflow-hidden">
            {[1, 3, 6, 12].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMonthsCount(n)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  monthsCount === n
                    ? "bg-stone-900 text-white"
                    : "bg-white text-stone-600 hover:bg-stone-50"
                }`}
              >
                {n === 1 ? "1 mês" : `${n} meses`}
              </button>
            ))}
          </div>

          {format(endAnchor, "yyyy-MM") !== format(new Date(), "yyyy-MM") && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEndAnchor(new Date())}
              className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
            >
              Mês atual
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={loadDre}
            className="h-8 w-8 cursor-pointer"
            title="Atualizar DRE"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Tabela DRE estilo Saipos */}
      <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/80 text-stone-500 uppercase text-[11px]">
                <th className="text-left py-3 px-4 font-bold min-w-[260px]">Conta</th>
                {monthlyData.map((m) => (
                  <th key={m.key} className="text-right py-3 px-4 font-bold whitespace-nowrap">
                    {m.label}
                  </th>
                ))}
                <th className="text-right py-3 px-4 font-bold bg-stone-100/80 text-stone-800 whitespace-nowrap">
                  TOTAL
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-mono tabular-nums">
              {/* (+) RECEITA OPERACIONAL BRUTA */}
              <tr
                onClick={() => toggle("revenue")}
                className="hover:bg-stone-50 cursor-pointer transition-colors"
              >
                <td className="py-2.5 px-4 font-sans font-bold text-emerald-700 flex items-center gap-1.5">
                  {expanded.revenue ? (
                    <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                  )}
                  <span>(+) RECEITA OPERACIONAL BRUTA</span>
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right font-semibold text-emerald-700">
                    {formatDreNum(m.grossRevenue)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-bold text-emerald-800 bg-stone-50/70">
                  {formatDreNum(totals.grossRevenue)}
                </td>
              </tr>

              {expanded.revenue && (
                <>
                  <tr className="bg-stone-50/40 text-stone-600">
                    <td className="py-2 pl-10 pr-4 font-sans text-[11px]">• Vendas Delivery</td>
                    {monthlyData.map((m) => (
                      <td key={m.key} className="py-2 px-4 text-right text-[11px]">
                        {formatDreNum(m.deliveryRev)}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-[11px] bg-stone-100/50">
                      {formatDreNum(totals.deliveryRev)}
                    </td>
                  </tr>
                  <tr className="bg-stone-50/40 text-stone-600">
                    <td className="py-2 pl-10 pr-4 font-sans text-[11px]">• Vendas PDV / Balcão</td>
                    {monthlyData.map((m) => (
                      <td key={m.key} className="py-2 px-4 text-right text-[11px]">
                        {formatDreNum(m.balcaoRev)}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-[11px] bg-stone-100/50">
                      {formatDreNum(totals.balcaoRev)}
                    </td>
                  </tr>
                  <tr className="bg-stone-50/40 text-stone-600">
                    <td className="py-2 pl-10 pr-4 font-sans text-[11px]">• Vendas Salão / Mesas</td>
                    {monthlyData.map((m) => (
                      <td key={m.key} className="py-2 px-4 text-right text-[11px]">
                        {formatDreNum(m.tableRev)}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-[11px] bg-stone-100/50">
                      {formatDreNum(totals.tableRev)}
                    </td>
                  </tr>
                </>
              )}

              {/* (-) DESCONTOS */}
              <tr>
                <td className="py-2.5 pl-9 pr-4 font-sans font-semibold text-rose-700">
                  (-) DESCONTOS / CUPONS
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right text-rose-700">
                    {formatDreNum(m.discounts)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-semibold text-rose-700 bg-stone-50/70">
                  {formatDreNum(totals.discounts)}
                </td>
              </tr>

              {/* (=) RECEITA LÍQUIDA */}
              <tr className="bg-stone-50/80 font-bold text-stone-900">
                <td className="py-2.5 pl-9 pr-4 font-sans">(=) RECEITA LÍQUIDA</td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right">
                    {formatDreNum(m.netRevenue)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right bg-stone-100/80">
                  {formatDreNum(totals.netRevenue)}
                </td>
              </tr>

              {/* (-) CMV */}
              <tr>
                <td className="py-2.5 pl-9 pr-4 font-sans font-semibold text-rose-700">
                  (-) CUSTO MERCADORIAS VENDIDAS - CMV
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right text-rose-700">
                    {formatDreNum(m.cmv)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-semibold text-rose-700 bg-stone-50/70">
                  {formatDreNum(totals.cmv)}
                </td>
              </tr>

              {/* (-) TAXAS DE CARTÃO / MAQUININHA */}
              <tr
                onClick={() => toggle("cardFees")}
                className="hover:bg-stone-50 cursor-pointer transition-colors"
              >
                <td className="py-2.5 px-4 font-sans font-semibold text-rose-700 flex items-center gap-1.5">
                  {expanded.cardFees ? (
                    <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                  )}
                  <span>(-) TAXAS DE CARTÃO / MAQUININHA (MDR)</span>
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right text-rose-700">
                    {formatDreNum(m.cardFees)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-semibold text-rose-700 bg-stone-50/70">
                  {formatDreNum(totals.cardFees)}
                </td>
              </tr>

              {expanded.cardFees && (
                <>
                  {[
                    { key: "pix", label: "• Pix (Maquininha / Online)", total: totals.cardFeesPix },
                    { key: "debito", label: "• Cartão de Débito", total: totals.cardFeesDebito },
                    { key: "credito", label: "• Cartão de Crédito", total: totals.cardFeesCredito },
                    { key: "vr", label: "• Vale-Refeição / Alimentação", total: totals.cardFeesVr },
                  ].map((item) => (
                    <tr key={item.key} className="bg-stone-50/40 text-stone-600">
                      <td className="py-2 pl-10 pr-4 font-sans text-[11px]">{item.label}</td>
                      {monthlyData.map((m) => (
                        <td key={m.key} className="py-2 px-4 text-right text-[11px]">
                          {formatDreNum(m.cardFeesByMethod?.[item.key])}
                        </td>
                      ))}
                      <td className="py-2 px-4 text-right text-[11px] bg-stone-100/50">
                        {formatDreNum(item.total)}
                      </td>
                    </tr>
                  ))}
                </>
              )}

              {/* (=) LUCRO OPERACIONAL BRUTO */}
              <tr className="bg-stone-50/80 font-bold text-stone-900">
                <td className="py-2.5 pl-9 pr-4 font-sans">(=) LUCRO OPERACIONAL BRUTO</td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right">
                    {formatDreNum(m.grossProfit)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right bg-stone-100/80">
                  {formatDreNum(totals.grossProfit)}
                </td>
              </tr>

              {/* (-) DESPESAS ADMINISTRATIVAS / OPERACIONAIS */}
              <tr
                onClick={() => toggle("expenses")}
                className="hover:bg-stone-50 cursor-pointer transition-colors"
              >
                <td className="py-2.5 px-4 font-sans font-bold text-rose-700 flex items-center gap-1.5">
                  {expanded.expenses ? (
                    <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                  )}
                  <span>(-) DESPESAS OPERACIONAIS / ADMINISTRATIVAS</span>
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right font-semibold text-rose-700">
                    {formatDreNum(m.totalExpenses)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-bold text-rose-700 bg-stone-50/70">
                  {formatDreNum(totals.totalExpenses)}
                </td>
              </tr>

              {expanded.expenses &&
                allExpenseCategories.map((cat) => (
                  <tr key={cat} className="bg-stone-50/40 text-stone-600">
                    <td className="py-2 pl-10 pr-4 font-sans text-[11px]">• {cat}</td>
                    {monthlyData.map((m) => (
                      <td key={m.key} className="py-2 px-4 text-right text-[11px]">
                        {formatDreNum(m.expensesByCat?.[cat] || 0)}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-[11px] bg-stone-100/50">
                      {formatDreNum(totals.expensesByCat[cat] || 0)}
                    </td>
                  </tr>
                ))}

              {/* (+) RECEITA NÃO OPERACIONAL */}
              <tr>
                <td className="py-2.5 pl-9 pr-4 font-sans font-semibold text-emerald-700">
                  (+) OUTRAS RECEITAS NÃO OPERACIONAIS
                </td>
                {monthlyData.map((m) => (
                  <td key={m.key} className="py-2.5 px-4 text-right text-emerald-700">
                    {formatDreNum(m.otherIncome)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-semibold text-emerald-700 bg-stone-50/70">
                  {formatDreNum(totals.otherIncome)}
                </td>
              </tr>

              {/* (=) LUCRO LÍQUIDO DO EXERCÍCIO */}
              <tr className="bg-stone-100/90 border-t-2 border-stone-300 font-bold text-sm">
                <td className="py-3 pl-9 pr-4 font-sans text-stone-900">
                  (=) LUCRO LÍQUIDO DO EXERCÍCIO
                </td>
                {monthlyData.map((m) => (
                  <td
                    key={m.key}
                    className={`py-3 px-4 text-right ${
                      m.netProfit >= 0 ? "text-emerald-800" : "text-rose-700"
                    }`}
                  >
                    {formatDreNum(m.netProfit)}
                  </td>
                ))}
                <td
                  className={`py-3 px-4 text-right bg-stone-200/70 ${
                    totals.netProfit >= 0 ? "text-emerald-900" : "text-rose-700"
                  }`}
                >
                  {formatDreNum(totals.netProfit)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
