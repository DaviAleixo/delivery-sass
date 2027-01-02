import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Plus,
  RefreshCw,
  Save,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { startOfMonth, endOfMonth } from "date-fns";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { parseBankStatementFile } from "@/utils/bankStatementParser";
import {
  DEFAULT_CARD_RULES,
  createFinancialEntry,
  fetchReconcilableEntries,
  toggleEntryReconciled,
  fetchCardRules,
  upsertCardRule,
} from "@/services/financialService";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatMoney(val) {
  const num = Number(val || 0);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

export default function FinancialReconciliationTab({ tenantId, banksList = [] }) {
  const [subMode, setSubMode] = useState("bank"); // "bank" | "cards"
  const [isLoading, setIsLoading] = useState(false);

  // Conciliação Bancária
  const [entries, setEntries] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "pending" | "reconciled"
  const [searchTerm, setSearchTerm] = useState("");
  const [togglingId, setTogglingId] = useState(null);
  const [statementResult, setStatementResult] = useState(null); // { fileName, totalTx, matchedIds, unmatchedTxs }
  const [batchReconciling, setBatchReconciling] = useState(false);
  const [creatingBankTxId, setCreatingBankTxId] = useState(null);
  const fileInputRef = useRef(null);

  // Taxas de Cartão & Repasse
  const [cardRules, setCardRules] = useState(DEFAULT_CARD_RULES);
  const [savingCards, setSavingCards] = useState(false);
  const [monthOrders, setMonthOrders] = useState([]);

  const bankNameMap = useMemo(() => {
    const map = { drawer: "Gaveta PDV", safe: "Cofre", bank: "Banco" };
    for (const b of banksList) {
      if (b.id) map[b.id] = b.name;
    }
    return map;
  }, [banksList]);

  const loadReconciliationData = useCallback(async () => {
    if (!tenantId || !isSupabaseConfigured() || !supabase) return;
    setIsLoading(true);
    try {
      const now = new Date();
      const start = startOfMonth(now);
      const end = endOfMonth(now);

      const [entriesRes, rulesRes, ordersRes] = await Promise.all([
        fetchReconcilableEntries(tenantId),
        fetchCardRules(tenantId),
        supabase
          .from("orders")
          .select("id, total_amount, total, payment_method, status, created_date")
          .eq("tenant_id", tenantId)
          .gte("created_date", start.toISOString())
          .lte("created_date", end.toISOString())
          .limit(3000),
      ]);

      setEntries(entriesRes);
      if (rulesRes.length > 0) {
        const merged = DEFAULT_CARD_RULES.map((def) => {
          const found = rulesRes.find((r) => r.method_key === def.method_key);
          return found ? { ...def, ...found } : def;
        });
        setCardRules(merged);
      } else {
        setCardRules(DEFAULT_CARD_RULES);
      }
      setMonthOrders(ordersRes.data || []);
    } catch (err) {
      console.error("[FinancialReconciliationTab]", err);
      toast.error(err?.message || "Erro ao carregar conciliação.");
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadReconciliationData();
  }, [loadReconciliationData]);

  const handleToggleReconciled = async (entry) => {
    setTogglingId(entry.id);
    try {
      const updated = await toggleEntryReconciled({
        tenantId,
        entryId: entry.id,
        reconciled: !entry.is_reconciled,
      });
      setEntries((prev) =>
        prev.map((it) =>
          it.id === entry.id
            ? { ...it, is_reconciled: updated.is_reconciled, reconciled_at: updated.reconciled_at }
            : it
        )
      );
      toast.success(
        updated.is_reconciled ? "Lançamento conciliado!" : "Conciliação desmarcada."
      );
    } catch (err) {
      toast.error(err?.message || "Erro ao atualizar conciliação.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleStatementFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      const txs = parseBankStatementFile(file.name, content);
      if (txs.length === 0) {
        toast.warning("Nenhuma transação encontrada no arquivo. Verifique se é um .OFX ou .CSV válido.");
        return;
      }

      const usedEntryIds = new Set();
      const matchedIds = [];
      const unmatchedTxs = [];
      for (const tx of txs) {
        const txMs = new Date(`${tx.date}T12:00:00`).getTime();
        const match = entries.find((entry) => {
          if (entry.is_reconciled || usedEntryIds.has(entry.id)) return false;
          if (entry.entry_type !== tx.type) return false;
          if (Math.abs(Number(entry.amount || 0) - tx.amount) >= 0.02) return false;
          const entryDate = (entry.paid_at || entry.due_date || "").slice(0, 10);
          if (!entryDate) return true;
          const entryMs = new Date(`${entryDate}T12:00:00`).getTime();
          const diffDays = Math.abs(txMs - entryMs) / (1000 * 60 * 60 * 24);
          return diffDays <= 4;
        });
        if (match) {
          usedEntryIds.add(match.id);
          matchedIds.push(match.id);
        } else {
          unmatchedTxs.push(tx);
        }
      }

      setStatementResult({
        fileName: file.name,
        totalTx: txs.length,
        matchedIds,
        unmatchedTxs,
      });

      if (matchedIds.length > 0 && unmatchedTxs.length > 0) {
        toast.success(
          `${matchedIds.length} lançamento(s) encontrado(s) e ${unmatchedTxs.length} movimentação(ões) do banco para lançar.`
        );
      } else if (matchedIds.length > 0) {
        toast.success(`${matchedIds.length} lançamento(s) encontrado(s) no extrato para conciliar!`);
      } else {
        toast.info(
          `Extrato lido (${txs.length} linhas): nenhuma pendência bateu automaticamente, mas você pode lançar as diferenças abaixo.`
        );
      }
    } catch (err) {
      toast.error(err?.message || "Erro ao ler arquivo de extrato.");
    }
  };

  const handleBatchReconcile = async () => {
    if (!statementResult?.matchedIds?.length) return;
    setBatchReconciling(true);
    try {
      for (const entryId of statementResult.matchedIds) {
        await toggleEntryReconciled({ tenantId, entryId, reconciled: true });
      }
      const matchedSet = new Set(statementResult.matchedIds);
      const nowIso = new Date().toISOString();
      setEntries((prev) =>
        prev.map((it) =>
          matchedSet.has(it.id) ? { ...it, is_reconciled: true, reconciled_at: nowIso } : it
        )
      );
      toast.success(`${statementResult.matchedIds.length} lançamento(s) conciliado(s) com o extrato!`);
      setStatementResult((prev) =>
        prev?.unmatchedTxs?.length ? { ...prev, matchedIds: [] } : null
      );
    } catch (err) {
      toast.error(err?.message || "Erro ao conciliar em lote.");
    } finally {
      setBatchReconciling(false);
    }
  };

  const handleCreateFromBankTx = async (tx) => {
    if (!tenantId || !tx) return;
    setCreatingBankTxId(tx.id);
    try {
      const defaultBank = banksList.find((b) => b.is_default) || banksList[0] || null;
      const created = await createFinancialEntry({
        tenantId,
        entryType: tx.type,
        description: tx.description || "Movimentação bancária (OFX)",
        category: tx.type === "expense" ? "Taxas Bancárias / Outros" : "Outras Receitas",
        amount: tx.amount,
        accountCode: "bank",
        accountId: defaultBank?.id || null,
        status: "paid",
        dueDate: tx.date,
        sourceType: "bank_ofx",
      });

      const createdId = created?.entry?.id || created?.id;
      if (createdId) {
        await toggleEntryReconciled({ tenantId, entryId: createdId, reconciled: true });
      }

      setStatementResult((prev) => {
        if (!prev) return null;
        const remaining = (prev.unmatchedTxs || []).filter((item) => item.id !== tx.id);
        return remaining.length === 0 && (!prev.matchedIds || prev.matchedIds.length === 0)
          ? null
          : { ...prev, unmatchedTxs: remaining };
      });
      await loadReconciliationData();
      toast.success("Movimentação lançada no financeiro e conciliada!");
    } catch (err) {
      toast.error(err?.message || "Erro ao lançar movimentação do extrato.");
    } finally {
      setCreatingBankTxId(null);
    }
  };

  const handleSaveCardRules = async () => {
    setSavingCards(true);
    try {
      for (const r of cardRules) {
        await upsertCardRule({
          tenantId,
          methodKey: r.method_key,
          label: r.label,
          feePercent: r.fee_percent,
          settlementDays: r.settlement_days,
        });
      }
      toast.success("Taxas de cartão e prazos de repasse salvos!");
    } catch (err) {
      toast.error(err?.message || "Erro ao salvar taxas.");
    } finally {
      setSavingCards(false);
    }
  };

  const bankMetrics = useMemo(() => {
    let reconciledCount = 0;
    let pendingCount = 0;
    let reconciledNet = 0;
    let pendingNet = 0;

    for (const e of entries) {
      const amt = Number(e.amount || 0);
      const signed = e.entry_type === "expense" ? -amt : e.entry_type === "income" ? amt : 0;
      if (e.is_reconciled) {
        reconciledCount += 1;
        reconciledNet += signed;
      } else {
        pendingCount += 1;
        pendingNet += signed;
      }
    }
    const total = reconciledCount + pendingCount;
    const pct = total > 0 ? Math.round((reconciledCount / total) * 100) : 0;
    return { reconciledCount, pendingCount, reconciledNet, pendingNet, pct };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter === "reconciled" && !e.is_reconciled) return false;
      if (statusFilter === "pending" && e.is_reconciled) return false;
      if (!q) return true;
      return (
        String(e.description || "").toLowerCase().includes(q) ||
        String(e.category || "").toLowerCase().includes(q)
      );
    });
  }, [entries, statusFilter, searchTerm]);

  // Previsão de Cartões no mês atual
  const cardSettlementSummary = useMemo(() => {
    const valid = monthOrders.filter(
      (o) => o.status !== "cancelado" && o.status !== "canceled"
    );
    const buckets = { pix: 0, debito: 0, credito: 0, vr: 0 };

    for (const o of valid) {
      const amt = Number(o.total_amount ?? o.total ?? 0);
      const pm = String(o.payment_method || "").toLowerCase();
      if (pm.includes("pix")) buckets.pix += amt;
      else if (pm.includes("deb")) buckets.debito += amt;
      else if (pm.includes("vr") || pm.includes("vale") || pm.includes("refe")) buckets.vr += amt;
      else if (pm.includes("cred") || pm.includes("cart")) buckets.credito += amt;
    }

    const rows = cardRules.map((r) => {
      const gross = buckets[r.method_key] || 0;
      const feePct = Number(r.fee_percent || 0);
      const feeAmt = (gross * feePct) / 100;
      const net = Math.max(0, gross - feeAmt);
      return { ...r, gross, feeAmt, net };
    });

    const totalGross = rows.reduce((s, r) => s + r.gross, 0);
    const totalFee = rows.reduce((s, r) => s + r.feeAmt, 0);
    const totalNet = rows.reduce((s, r) => s + r.net, 0);

    return { rows, totalGross, totalFee, totalNet };
  }, [monthOrders, cardRules]);

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Sub-navegação limpa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-stone-200 rounded-xl p-3 shadow-2xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubMode("bank")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subMode === "bank"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            Conciliação Bancária
          </button>
          <button
            type="button"
            onClick={() => setSubMode("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subMode === "cards"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Taxas de Cartão &amp; Repasse
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subMode === "bank" && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".ofx,.csv,.txt"
                onChange={handleStatementFile}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 text-xs gap-1.5 border-emerald-200 bg-emerald-50/70 text-[#047857] hover:bg-emerald-100 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Importar Extrato (.OFX / .CSV)
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadReconciliationData}
            className="h-8 text-xs gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {subMode === "bank" && statementResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-emerald-950">
              <strong>Extrato {statementResult.fileName}:</strong> {statementResult.totalTx} movimentação(ões) lidas •{" "}
              <strong>{statementResult.matchedIds.length}</strong> correspondência(s) encontrada(s) •{" "}
              <strong>{statementResult.unmatchedTxs?.length || 0}</strong> nova(s) do banco
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {statementResult.matchedIds.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={batchReconciling}
                  onClick={handleBatchReconcile}
                  className="h-8 px-3 text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
                >
                  {batchReconciling
                    ? "Conciliando..."
                    : `Conciliar ${statementResult.matchedIds.length} item(ns)`}
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setStatementResult(null)}
                className="h-7 w-7 text-emerald-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {statementResult.unmatchedTxs?.length > 0 && (
            <div className="bg-white border border-emerald-200/80 rounded-lg divide-y divide-stone-100 overflow-hidden">
              <div className="px-3 py-2 bg-stone-50/80 text-[11px] font-semibold text-stone-600">
                Movimentações do extrato ainda não registradas no seu sistema (ex: tarifas, Pix avulso):
              </div>
              {statementResult.unmatchedTxs.map((tx) => {
                const isExp = tx.type === "expense";
                const formattedDate = tx.date ? tx.date.split("-").reverse().join("/") : "—";
                return (
                  <div
                    key={tx.id}
                    className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[11px] text-stone-500 shrink-0">
                        {formattedDate}
                      </span>
                      <span className="font-medium text-stone-800 truncate">{tx.description}</span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          isExp ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {isExp ? "-" : "+"}
                        {formatMoney(tx.amount)}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={creatingBankTxId === tx.id}
                        onClick={() => handleCreateFromBankTx(tx)}
                        className="h-7 px-2.5 text-[11px] font-semibold gap-1 border-emerald-300 text-[#047857] hover:bg-emerald-50 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        {creatingBankTxId === tx.id ? "Lançando..." : "Lançar e Conciliar"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subMode === "bank" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Conferidos (Conciliados)
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {bankMetrics.reconciledCount} lançamento(s)
              </p>
              <span className="text-[11px] text-stone-400">
                {bankMetrics.pct}% do histórico conferido
              </span>
            </Card>
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Pendentes de Conferência
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {bankMetrics.pendingCount} lançamento(s)
              </p>
              <span className="text-[11px] text-stone-400">
                Compare com o extrato do banco e marque ✓
              </span>
            </Card>
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Saldo Líquido Conciliado
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-1">
                {formatMoney(bankMetrics.reconciledNet)}
              </p>
              <span className="text-[11px] text-stone-400">
                Soma dos itens já batidos com o banco
              </span>
            </Card>
          </div>

          <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-3.5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar lançamento..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex items-center gap-1">
                {[
                  { id: "all", label: "Todos" },
                  { id: "pending", label: "Pendentes" },
                  { id: "reconciled", label: "Conciliados" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      statusFilter === f.id
                        ? "bg-stone-900 text-white"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/70 text-stone-500 uppercase text-[10px]">
                    <th className="text-left py-2.5 px-4">Data</th>
                    <th className="text-left py-2.5 px-4">Descrição</th>
                    <th className="text-left py-2.5 px-4">Conta</th>
                    <th className="text-right py-2.5 px-4">Valor</th>
                    <th className="text-right py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-stone-400">
                        Nenhum lançamento encontrado neste filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => {
                      const isExp = entry.entry_type === "expense";
                      const dateStr = (entry.paid_at || entry.due_date || "").slice(0, 10);
                      const formattedDate = dateStr ? dateStr.split("-").reverse().join("/") : "—";
                      const accLabel =
                        bankNameMap[entry.account_id] ||
                        bankNameMap[entry.account_code] ||
                        entry.account_code;

                      return (
                        <tr key={entry.id} className="hover:bg-stone-50/70">
                          <td className="py-2.5 px-4 font-mono text-stone-600 whitespace-nowrap">
                            {formattedDate}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-stone-900 block">
                              {entry.description}
                            </span>
                            <span className="text-[11px] text-stone-400">{entry.category}</span>
                          </td>
                          <td className="py-2.5 px-4 text-stone-700">{accLabel}</td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                              isExp ? "text-rose-700" : "text-emerald-700"
                            }`}
                          >
                            {isExp ? "-" : "+"}
                            {formatMoney(entry.amount)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <Button
                              type="button"
                              size="sm"
                              disabled={togglingId === entry.id}
                              variant={entry.is_reconciled ? "outline" : "default"}
                              onClick={() => handleToggleReconciled(entry)}
                              title={
                                entry.is_reconciled
                                  ? "Clique para desfazer a conferência"
                                  : "Marcar manualmente como conferido com o extrato do banco"
                              }
                              className={`h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer ${
                                entry.is_reconciled
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                  : "bg-stone-900 hover:bg-black text-white"
                              }`}
                            >
                              {entry.is_reconciled ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  Conciliado
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3" />
                                  Marcar conferido
                                </>
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Vendido em Cartão/Pix (Mês)
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-1">
                {formatMoney(cardSettlementSummary.totalGross)}
              </p>
            </Card>
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                Taxas Estimadas (MDR)
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                -{formatMoney(cardSettlementSummary.totalFee)}
              </p>
            </Card>
            <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Líquido Real a Receber
              </span>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
                {formatMoney(cardSettlementSummary.totalNet)}
              </p>
            </Card>
          </div>

          <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  Taxas da Maquininha &amp; Prazos de Repasse
                </h3>
                <p className="text-xs text-stone-500">
                  Configure a taxa (%) cobrada pela operadora e em quantos dias o dinheiro cai no banco
                </p>
              </div>
              <Button
                type="button"
                disabled={savingCards}
                onClick={handleSaveCardRules}
                className="h-8 px-3 text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingCards ? "Salvando..." : "Salvar Taxas"}
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/70 text-stone-500 uppercase text-[10px]">
                    <th className="text-left py-2.5 px-4">Meio de Pagamento</th>
                    <th className="text-right py-2.5 px-4">Taxa (%)</th>
                    <th className="text-right py-2.5 px-4">Repasse (D+)</th>
                    <th className="text-right py-2.5 px-4">Bruto no Mês</th>
                    <th className="text-right py-2.5 px-4">Taxa R$</th>
                    <th className="text-right py-2.5 px-4">Líquido a Cair</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {cardSettlementSummary.rows.map((row) => (
                    <tr key={row.method_key} className="hover:bg-stone-50/60">
                      <td className="py-2.5 px-4 font-semibold text-stone-900">{row.label}</td>
                      <td className="py-2.5 px-4 text-right">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="30"
                          value={row.fee_percent}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCardRules((prev) =>
                              prev.map((r) =>
                                r.method_key === row.method_key ? { ...r, fee_percent: val } : r
                              )
                            );
                          }}
                          className="h-7 w-20 text-right text-xs ml-auto font-mono"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          max="90"
                          value={row.settlement_days}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCardRules((prev) =>
                              prev.map((r) =>
                                r.method_key === row.method_key ? { ...r, settlement_days: val } : r
                              )
                            );
                          }}
                          className="h-7 w-16 text-right text-xs ml-auto font-mono"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-stone-700">
                        {formatMoney(row.gross)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-rose-700">
                        -{formatMoney(row.feeAmt)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-800">
                        {formatMoney(row.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
