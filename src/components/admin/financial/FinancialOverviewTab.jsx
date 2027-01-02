import React, { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  Plus,
  Wallet,
  Vault,
  Landmark,
  Pencil,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { addDays, format } from "date-fns";

export default function FinancialOverviewTab({
  accounts = {},
  summary = {},
  entries = [],
  banksList = [],
  prData = { kpis: {}, items: [] },
  todayKey = "",
  formatMoney,
  onNewEntry,
  onOpenPayables,
  onOpenBanksModal,
}) {
  const availableBalance =
    Number(accounts.safe?.balance || 0) + Number(accounts.bank?.balance || 0);

  // Calcula "Restante do mês" (pendentes do mês atual após hoje) para A Receber e A Pagar (estilo Conta Azul)
  const monthPrefix = todayKey ? todayKey.slice(0, 7) : format(new Date(), "yyyy-MM");

  const {
    receivableRestOfMonth,
    payableRestOfMonth,
    cashflowProjection,
    cashComparisonBars,
  } = useMemo(() => {
    const items = prData.items || [];
    let recMonth = 0;
    let payMonth = 0;

    for (const it of items) {
      if (it.status !== "pending" || !it.due_date) continue;
      if (it.due_date > todayKey && it.due_date.startsWith(monthPrefix)) {
        if (it.entry_type === "income") recMonth += Number(it.amount || 0);
        if (it.entry_type === "expense") payMonth += Number(it.amount || 0);
      }
    }

    // Projeção diária do Fluxo de Caixa para os próximos 15 dias
    const dailyDelta = {};
    let overdueNet = 0;
    for (const it of items) {
      if (it.status !== "pending" || !it.due_date) continue;
      const amt = Number(it.amount || 0);
      const signed = it.entry_type === "income" ? amt : -amt;
      if (it.due_date < todayKey) {
        overdueNet += signed;
      } else {
        dailyDelta[it.due_date] = (dailyDelta[it.due_date] || 0) + signed;
      }
    }

    const baseDate = todayKey ? new Date(`${todayKey}T12:00:00`) : new Date();
    let runningBalance = availableBalance + overdueNet;
    const projection = [];
    for (let i = 0; i < 15; i++) {
      const d = addDays(baseDate, i);
      const key = format(d, "yyyy-MM-dd");
      const label = i === 0 ? "Hoje" : format(d, "dd/MM");
      runningBalance += dailyDelta[key] || 0;
      projection.push({
        dateKey: key,
        label,
        balance: Number(runningBalance.toFixed(2)),
        delta: Number((dailyDelta[key] || 0).toFixed(2)),
      });
    }

    const bars = [
      {
        name: "Entrou",
        value: Number(summary.income_total || 0),
        color: "#047857",
      },
      {
        name: "Saiu",
        value: Number(summary.expense_total || 0),
        color: "#e11d48",
      },
      {
        name: "A Receber",
        value: Number(prData.kpis?.pending_receivable_total || 0),
        color: "#10b981",
      },
      {
        name: "A Pagar",
        value:
          Number(prData.kpis?.overdue_payable_total || 0) +
          Number(prData.kpis?.due_today_payable_total || 0) +
          Number(prData.kpis?.upcoming_30d_payable_total || 0),
        color: "#f43f5e",
      },
    ];

    return {
      receivableRestOfMonth: recMonth,
      payableRestOfMonth: payMonth,
      cashflowProjection: projection,
      cashComparisonBars: bars,
    };
  }, [prData, todayKey, monthPrefix, availableBalance, summary]);

  const kpis = prData.kpis || {};
  const overdueReceivableTotal = (prData.items || [])
    .filter((e) => e.status === "pending" && e.entry_type === "income" && e.due_date && e.due_date < todayKey)
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const dueTodayReceivableTotal = (prData.items || [])
    .filter((e) => e.status === "pending" && e.entry_type === "income" && e.due_date === todayKey)
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. BLOCO SUPERIOR ESTILO CONTA AZUL: A RECEBER | A PAGAR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* A RECEBER */}
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4 text-emerald-700" />
              A receber
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenPayables("receivable")}
                className="text-xs font-medium text-stone-500 hover:text-stone-800 cursor-pointer transition-colors"
              >
                Ver agenda
              </button>
              <button
                type="button"
                onClick={() => onNewEntry("income", "pending")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50/70 text-xs font-semibold text-[#047857] hover:bg-emerald-100/80 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova receita
              </button>
            </div>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenPayables("receivable")}
              className="text-left bg-stone-50/70 hover:bg-stone-100/80 border border-stone-200/80 rounded-lg p-3.5 transition-colors cursor-pointer"
            >
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {formatMoney(overdueReceivableTotal)}
              </p>
              <span className="text-xs font-semibold text-stone-500 mt-1 block">Vencidos</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPayables("receivable")}
              className="text-left bg-stone-50/70 hover:bg-stone-100/80 border border-stone-200/80 rounded-lg p-3.5 transition-colors cursor-pointer"
            >
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {formatMoney(dueTodayReceivableTotal)}
              </p>
              <span className="text-xs font-semibold text-stone-500 mt-1 block">Vencem hoje</span>
              <span className="text-[11px] text-stone-400 mt-0.5 block font-mono tabular-nums">
                Restante do mês: {formatMoney(receivableRestOfMonth)}
              </span>
            </button>
          </div>
        </Card>

        {/* A PAGAR */}
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
              <ArrowDownRight className="w-4 h-4 text-rose-600" />
              A pagar
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenPayables("payable")}
                className="text-xs font-medium text-stone-500 hover:text-stone-800 cursor-pointer transition-colors"
              >
                Ver agenda
              </button>
              <button
                type="button"
                onClick={() => onNewEntry("expense", "pending")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Nova despesa
              </button>
            </div>
          </div>

          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenPayables("overdue")}
              className={`text-left border rounded-lg p-3.5 transition-colors cursor-pointer ${
                Number(kpis.overdue_payable_count || 0) > 0
                  ? "border-rose-200 bg-rose-50/40 hover:bg-rose-50/80"
                  : "bg-stone-50/70 hover:bg-stone-100/80 border-stone-200/80"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-600">
                  {formatMoney(kpis.overdue_payable_total)}
                </p>
                {Number(kpis.overdue_payable_count || 0) > 0 && (
                  <Badge className="bg-rose-600 text-white border-0 text-[10px] px-1.5 py-0">
                    {kpis.overdue_payable_count}
                  </Badge>
                )}
              </div>
              <span className="text-xs font-semibold text-stone-500 mt-1 block">Vencidos</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPayables("payable")}
              className="text-left bg-stone-50/70 hover:bg-stone-100/80 border border-stone-200/80 rounded-lg p-3.5 transition-colors cursor-pointer"
            >
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-600">
                {formatMoney(kpis.due_today_payable_total)}
              </p>
              <span className="text-xs font-semibold text-stone-500 mt-1 block">Vencem hoje</span>
              <span className="text-[11px] text-stone-400 mt-0.5 block font-mono tabular-nums">
                Restante do mês: {formatMoney(payableRestOfMonth)}
              </span>
            </button>
          </div>
        </Card>
      </div>

      {/* 2. GRID 3 COLUNAS ESTILO CONTA AZUL: CONTAS | FLUXO DIÁRIO | REALIZADO VS PREVISTO */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* COLUNA 1: CONTAS FINANCEIRAS */}
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
            <h3 className="text-xs font-bold text-stone-800">Contas financeiras</h3>
            <button
              type="button"
              onClick={onOpenBanksModal}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 hover:text-stone-900 px-2 py-0.5 rounded hover:bg-stone-100 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              Gerenciar
            </button>
          </div>

          <div className="p-4 border-b border-stone-100 bg-stone-50/50 text-center">
            <p
              className={`text-2xl font-bold font-mono tabular-nums ${
                availableBalance >= 0 ? "text-stone-900" : "text-rose-700"
              }`}
            >
              {formatMoney(availableBalance)}
            </p>
            <span className="text-[11px] text-stone-500">
              Saldo total disponível (Cofre + Bancos)
            </span>
          </div>

          <div className="p-3 space-y-2 flex-1 overflow-y-auto max-h-[260px]">
            <div className="flex items-center justify-between rounded-lg border border-stone-200/80 px-3 py-2 bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-stone-800 block truncate">
                    Gaveta (PDV)
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {accounts.drawer?.is_open ? "Caixa Aberto" : "Caixa Fechado"}
                  </span>
                </div>
              </div>
              <span className="text-xs font-bold font-mono tabular-nums text-stone-900 shrink-0">
                {formatMoney(accounts.drawer?.balance)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-stone-200/80 px-3 py-2 bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Vault className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="text-xs font-semibold text-stone-800 block truncate">
                    Cofre (Espécie)
                  </span>
                  <span className="text-[10px] text-stone-400">Guardado na loja</span>
                </div>
              </div>
              <span className="text-xs font-bold font-mono tabular-nums text-emerald-800 shrink-0">
                {formatMoney(accounts.safe?.balance)}
              </span>
            </div>

            {banksList.map((b) => (
              <div
                key={b.id || b.name}
                className="flex items-center justify-between rounded-lg border border-stone-200/80 px-3 py-2 bg-white"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                    <Landmark className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-stone-800 block truncate">
                      {b.name}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {b.is_default ? "Conta Padrão" : "Conta Bancária"}
                    </span>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                    Number(b.balance || 0) < 0 ? "text-rose-700" : "text-stone-900"
                  }`}
                >
                  {formatMoney(b.balance)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* COLUNA 2: FLUXO DE CAIXA DIÁRIO (PROJEÇÃO 15 DIAS) */}
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-stone-800">Fluxo de caixa diário</h3>
              <p className="text-[11px] text-stone-400">Saldo projetado nos próximos 15 dias</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#047857]" />
          </div>

          <div className="p-4 flex-1 flex flex-col justify-center min-h-[250px]">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={cashflowProjection} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="cashflowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#78716c" }}
                  tickLine={false}
                  axisLine={false}
                  interval={2}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#78716c" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`}
                />
                <ReferenceLine y={0} stroke="#e7e5e4" strokeDasharray="3 3" />
                <Tooltip
                  formatter={(value) => [formatMoney(value), "Saldo Projetado"]}
                  labelFormatter={(lbl) => `Dia: ${lbl}`}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e7e5e4",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  stroke="#047857"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#cashflowGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* COLUNA 3: REALIZADO NO MÊS VS PREVISTO */}
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-stone-800">Entradas vs Saídas</h3>
              <p className="text-[11px] text-stone-400">Realizado no mês e previsto (30d)</p>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-center min-h-[250px]">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={cashComparisonBars} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f4" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#78716c" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#78716c" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatMoney(value), "Valor"]}
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e7e5e4",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {cashComparisonBars.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
