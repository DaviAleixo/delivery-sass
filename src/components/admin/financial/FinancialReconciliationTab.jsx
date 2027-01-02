import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Link2,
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
import { extractOfxBankMetadata, parseBankStatementFile } from "@/utils/bankStatementParser";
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
  const [accountFilter, setAccountFilter] = useState("all"); // "all" | "banks" | "cash" | <bankId>
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "pending" | "reconciled"
  const [searchTerm, setSearchTerm] = useState("");
  const [togglingId, setTogglingId] = useState(null);
  const [statementResult, setStatementResult] = useState(null); // { fileName, rows: [{ tx, matchedEntryId, status }] }
  const [batchReconciling, setBatchReconciling] = useState(false);
  const [creatingBankTxId, setCreatingBankTxId] = useState(null);
  const [reconcilingRowTxId, setReconcilingRowTxId] = useState(null);
  const [linkingTxId, setLinkingTxId] = useState(null);
  const [ofxFilter, setOfxFilter] = useState("all"); // "all" | "matched" | "unmatched"
  const [hoveredEntryId, setHoveredEntryId] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTargetBankId, setImportTargetBankId] = useState("banks");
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

  const matchesAccountFilter = useCallback((entry, filter) => {
    if (!filter || filter === "all") return true;
    if (filter === "banks") return entry.account_code === "bank" || Boolean(entry.account_id);
    if (filter === "cash") {
      return (entry.account_code === "drawer" || entry.account_code === "safe") && !entry.account_id;
    }
    return entry.account_id === filter;
  }, []);

  const openImportModal = () => {
    const preselected =
      accountFilter !== "all" && accountFilter !== "banks" && accountFilter !== "cash"
        ? accountFilter
        : (banksList.find((b) => b.is_default) || banksList[0])?.id || "banks";
    setImportTargetBankId(preselected);
    setImportModalOpen(true);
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

      let activeBankScope = importTargetBankId || "banks";
      let detectedBankName = "";
      if (file.name.toLowerCase().endsWith(".ofx")) {
        const meta = extractOfxBankMetadata(content);
        if (meta.bankId || meta.accountId) {
          const matchedBank = banksList.find((b) => {
            const bCode = String(b.bank_code || "").replace(/^0+/, "");
            const bAcct = String(b.account_number || "").trim();
            return (meta.bankId && bCode === meta.bankId) || (meta.accountId && bAcct && bAcct === meta.accountId);
          });
          if (matchedBank?.id) {
            activeBankScope = matchedBank.id;
            detectedBankName = matchedBank.name;
          }
        }
      }

      const usedEntryIds = new Set();
      let matchedCount = 0;
      const rows = txs.map((tx) => {
        const txMs = new Date(`${tx.date}T12:00:00`).getTime();
        const match = entries.find((entry) => {
          if (!matchesAccountFilter(entry, activeBankScope)) return false;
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
          matchedCount += 1;
          return { tx, matchedEntryId: match.id, status: "matched" };
        }
        return { tx, matchedEntryId: null, status: "unmatched" };
      });

      setAccountFilter(activeBankScope);
      setLinkingTxId(null);
      setStatementResult({
        fileName: file.name,
        targetBankId: activeBankScope,
        rows,
      });

      const unmatchedCount = rows.length - matchedCount;
      const bankNote = detectedBankName ? ` (Banco detectado: ${detectedBankName})` : "";
      if (matchedCount > 0 && unmatchedCount > 0) {
        toast.success(
          `${matchedCount} correspondência(s) encontrada(s) e ${unmatchedCount} item(ns) do banco para revisar${bankNote}.`
        );
      } else if (matchedCount > 0) {
        toast.success(`${matchedCount} correspondência(s) encontrada(s) no extrato${bankNote}!`);
      } else {
        toast.info(
          `Extrato lido (${rows.length} linhas)${bankNote}: revise lado a lado e lance ou vincule os itens.`
        );
      }
    } catch (err) {
      toast.error(err?.message || "Erro ao ler arquivo de extrato.");
    }
  };

  const handleBatchReconcile = async () => {
    const matchedRows = (statementResult?.rows || []).filter(
      (r) => r.status === "matched" && r.matchedEntryId
    );
    if (matchedRows.length === 0) return;
    setBatchReconciling(true);
    try {
      for (const row of matchedRows) {
        await toggleEntryReconciled({ tenantId, entryId: row.matchedEntryId, reconciled: true });
      }
      const matchedSet = new Set(matchedRows.map((r) => r.matchedEntryId));
      const nowIso = new Date().toISOString();
      setEntries((prev) =>
        prev.map((it) =>
          matchedSet.has(it.id) ? { ...it, is_reconciled: true, reconciled_at: nowIso } : it
        )
      );
      setStatementResult((prev) =>
        prev
          ? {
              ...prev,
              rows: prev.rows.map((r) =>
                matchedSet.has(r.matchedEntryId) ? { ...r, status: "reconciled" } : r
              ),
            }
          : null
      );
      toast.success(`${matchedRows.length} lançamento(s) conciliado(s) com o extrato!`);
    } catch (err) {
      toast.error(err?.message || "Erro ao conciliar em lote.");
    } finally {
      setBatchReconciling(false);
    }
  };

  const handleReconcileSinglePair = async (row) => {
    if (!row?.matchedEntryId) return;
    setReconcilingRowTxId(row.tx.id);
    try {
      const updated = await toggleEntryReconciled({
        tenantId,
        entryId: row.matchedEntryId,
        reconciled: true,
      });
      setEntries((prev) =>
        prev.map((it) =>
          it.id === row.matchedEntryId
            ? { ...it, is_reconciled: updated.is_reconciled, reconciled_at: updated.reconciled_at }
            : it
        )
      );
      setStatementResult((prev) =>
        prev
          ? {
              ...prev,
              rows: prev.rows.map((r) =>
                r.tx.id === row.tx.id ? { ...r, status: "reconciled" } : r
              ),
            }
          : null
      );
      toast.success("Par conciliado com o extrato!");
    } catch (err) {
      toast.error(err?.message || "Erro ao conciliar item.");
    } finally {
      setReconcilingRowTxId(null);
    }
  };

  const handleUnlinkPair = (txId) => {
    setStatementResult((prev) =>
      prev
        ? {
            ...prev,
            rows: prev.rows.map((r) =>
              r.tx.id === txId ? { ...r, matchedEntryId: null, status: "unmatched" } : r
            ),
          }
        : null
    );
  };

  const handleLinkExistingEntry = async (txId, entryId) => {
    if (!entryId) return;
    setReconcilingRowTxId(txId);
    try {
      const updated = await toggleEntryReconciled({
        tenantId,
        entryId,
        reconciled: true,
      });
      setEntries((prev) =>
        prev.map((it) =>
          it.id === entryId
            ? { ...it, is_reconciled: updated.is_reconciled, reconciled_at: updated.reconciled_at }
            : it
        )
      );
      setStatementResult((prev) =>
        prev
          ? {
              ...prev,
              rows: prev.rows.map((r) =>
                r.tx.id === txId ? { ...r, matchedEntryId: entryId, status: "reconciled" } : r
              ),
            }
          : null
      );
      setLinkingTxId(null);
      toast.success("Lançamento vinculado e conciliado!");
    } catch (err) {
      toast.error(err?.message || "Erro ao vincular lançamento.");
    } finally {
      setReconcilingRowTxId(null);
    }
  };

  const handleCreateFromBankTx = async (tx) => {
    if (!tenantId || !tx) return;
    setCreatingBankTxId(tx.id);
    try {
      const chosenBankId =
        statementResult?.targetBankId && statementResult.targetBankId !== "banks"
          ? statementResult.targetBankId
          : (banksList.find((b) => b.is_default) || banksList[0])?.id || null;
      const descLower = String(tx.description || "").toLowerCase();
      const inferredPm = descLower.includes("pix")
        ? "pix"
        : descLower.includes("deb")
          ? "cartao_debito"
          : descLower.includes("ted") || descLower.includes("doc")
            ? "transferencia"
            : descLower.includes("boleto")
              ? "boleto"
              : "debito_automatico";
      const created = await createFinancialEntry({
        tenantId,
        entryType: tx.type,
        description: tx.description || "Movimentação bancária (OFX)",
        category: tx.type === "expense" ? "Taxas Bancárias / Outros" : "Outras Receitas",
        amount: tx.amount,
        accountCode: "bank",
        accountId: chosenBankId,
        status: "paid",
        dueDate: tx.date,
        sourceType: "bank_ofx",
        paymentMethod: inferredPm,
      });

      const createdId = created?.entry?.id || created?.id;
      if (createdId) {
        await toggleEntryReconciled({ tenantId, entryId: createdId, reconciled: true });
      }

      await loadReconciliationData();
      setStatementResult((prev) =>
        prev
          ? {
              ...prev,
              rows: prev.rows.map((r) =>
                r.tx.id === tx.id
                  ? { ...r, matchedEntryId: createdId || r.matchedEntryId, status: "reconciled" }
                  : r
              ),
            }
          : null
      );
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

  const accountScopedEntries = useMemo(
    () => entries.filter((e) => matchesAccountFilter(e, accountFilter)),
    [entries, accountFilter, matchesAccountFilter]
  );

  const bankMetrics = useMemo(() => {
    let reconciledCount = 0;
    let pendingCount = 0;
    let reconciledNet = 0;
    let pendingNet = 0;

    for (const e of accountScopedEntries) {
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
  }, [accountScopedEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accountScopedEntries.filter((e) => {
      if (statusFilter === "reconciled" && !e.is_reconciled) return false;
      if (statusFilter === "pending" && e.is_reconciled) return false;
      if (!q) return true;
      return (
        String(e.description || "").toLowerCase().includes(q) ||
        String(e.category || "").toLowerCase().includes(q)
      );
    });
  }, [accountScopedEntries, statusFilter, searchTerm]);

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

        <div className="flex flex-wrap items-center gap-2">
          {subMode === "bank" && (
            <>
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                aria-label="Filtrar por conta financeira"
                className="h-8 rounded-md border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 cursor-pointer focus:outline-none focus:ring-1 focus:ring-stone-400"
              >
                <option value="all">Todas as contas</option>
                <option value="banks">Somente Bancos</option>
                {banksList.map((b) => (
                  <option key={b.id} value={b.id}>
                    Banco: {b.name}
                  </option>
                ))}
                <option value="cash">Gaveta PDV &amp; Cofre</option>
              </select>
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
                onClick={openImportModal}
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

          {statementResult && (() => {
            const rows = statementResult.rows || [];
            const matchedCount = rows.filter((r) => r.status === "matched").length;
            const unmatchedCount = rows.filter((r) => r.status === "unmatched").length;
            const reconciledCount = rows.filter((r) => r.status === "reconciled").length;
            const linkingRow = linkingTxId ? rows.find((r) => r.tx.id === linkingTxId) : null;

            return (
              <div className="space-y-2">
                <div className="bg-white border border-emerald-200 rounded-xl px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-stone-800">
                      Extrato importado: {statementResult.fileName}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {rows.length} movimentação(ões) •{" "}
                      <strong className="text-emerald-700">{matchedCount}</strong> par(es) encontrado(s) •{" "}
                      <strong className="text-amber-700">{unmatchedCount}</strong> sem par •{" "}
                      <strong className="text-stone-700">{reconciledCount}</strong> conciliada(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {matchedCount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={batchReconciling}
                        onClick={handleBatchReconcile}
                        className="h-8 px-3 text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
                      >
                        {batchReconciling
                          ? "Conciliando..."
                          : `Conciliar ${matchedCount} correspondência(s)`}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setStatementResult(null);
                        setLinkingTxId(null);
                        setHoveredEntryId(null);
                      }}
                      className="h-8 px-2.5 text-xs text-stone-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5 mr-1" />
                      Fechar extrato
                    </Button>
                  </div>
                </div>

                {linkingRow && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900">
                    <span>
                      Selecionado no extrato: <strong>{linkingRow.tx.description}</strong> (
                      {formatMoney(linkingRow.tx.amount)}). Clique em{" "}
                      <strong>Vincular aqui</strong> na tabela da direita (Sistema).
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setLinkingTxId(null)}
                      className="h-7 px-2 text-xs text-amber-800 hover:bg-amber-100 cursor-pointer shrink-0"
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}

          {(() => {
            const hasStatement = Boolean(statementResult);
            const rows = statementResult?.rows || [];
            const entryById = new Map(entries.map((e) => [e.id, e]));
            const pairedEntryIds = new Set(rows.map((r) => r.matchedEntryId).filter(Boolean));
            const linkingRow = linkingTxId ? rows.find((r) => r.tx.id === linkingTxId) : null;

            const filteredOfxRows = rows.filter((r) => {
              if (ofxFilter === "matched") return r.status === "matched" || r.status === "reconciled";
              if (ofxFilter === "unmatched") return r.status === "unmatched";
              return true;
            });

            return (
              <div
                className={
                  hasStatement ? "grid grid-cols-1 xl:grid-cols-2 gap-4 items-start" : ""
                }
              >
                {/* TABELA 1 (ESQUERDA): EXTRATO DO BANCO (.OFX / .CSV) */}
                {hasStatement && (
                  <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
                    <div className="p-3.5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-stone-50/50">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-stone-800">
                          Extrato do Banco (.OFX / .CSV)
                        </h3>
                        <Badge className="bg-stone-100 text-stone-700 border-stone-200 text-[10px]">
                          {rows.length}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1">
                        {[
                          { id: "all", label: "Todos" },
                          { id: "matched", label: "Com par" },
                          { id: "unmatched", label: "Sem par" },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setOfxFilter(f.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              ofxFilter === f.id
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
                            <th className="text-left py-2.5 px-3.5">Data</th>
                            <th className="text-left py-2.5 px-3.5">Descrição (Banco)</th>
                            <th className="text-right py-2.5 px-3.5">Valor</th>
                            <th className="text-right py-2.5 px-3.5">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {filteredOfxRows.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-10 text-center text-stone-400">
                                Nenhuma movimentação neste filtro.
                              </td>
                            </tr>
                          ) : (
                            filteredOfxRows.map((row) => {
                              const { tx } = row;
                              const isExp = tx.type === "expense";
                              const txDateFmt = tx.date
                                ? tx.date.split("-").reverse().join("/")
                                : "—";
                              const matchedEntry = row.matchedEntryId
                                ? entryById.get(row.matchedEntryId)
                                : null;
                              const isReconciled =
                                row.status === "reconciled" || matchedEntry?.is_reconciled;
                              const isLinkingThis = linkingTxId === tx.id;

                              return (
                                <tr
                                  key={tx.id}
                                  onMouseEnter={() =>
                                    setHoveredEntryId(row.matchedEntryId || null)
                                  }
                                  onMouseLeave={() => setHoveredEntryId(null)}
                                  className={
                                    isLinkingThis
                                      ? "bg-amber-50/70"
                                      : isReconciled
                                        ? "bg-emerald-50/30"
                                        : "hover:bg-stone-50/70"
                                  }
                                >
                                  <td className="py-2.5 px-3.5 font-mono text-stone-600 whitespace-nowrap align-top">
                                    {txDateFmt}
                                  </td>
                                  <td className="py-2.5 px-3.5 align-top">
                                    <span className="font-semibold text-stone-900 block">
                                      {tx.description}
                                    </span>
                                    {matchedEntry ? (
                                      <span className="text-[11px] text-emerald-700 block mt-0.5">
                                        ↳ Par no sistema: {matchedEntry.description}
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-amber-700 block mt-0.5">
                                        Sem par automático no sistema
                                      </span>
                                    )}
                                  </td>
                                  <td
                                    className={`py-2.5 px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap align-top ${
                                      isExp ? "text-rose-700" : "text-emerald-700"
                                    }`}
                                  >
                                    {isExp ? "-" : "+"}
                                    {formatMoney(tx.amount)}
                                  </td>
                                  <td className="py-2.5 px-3.5 text-right align-middle whitespace-nowrap">
                                    {isReconciled ? (
                                      <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold px-2 py-0.5 gap-1">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Conciliado
                                      </Badge>
                                    ) : matchedEntry ? (
                                      <div className="inline-flex items-center gap-1">
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={reconcilingRowTxId === tx.id}
                                          onClick={() => handleReconcileSinglePair(row)}
                                          className="h-7 px-2.5 text-[11px] font-semibold bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
                                        >
                                          {reconcilingRowTxId === tx.id ? "..." : "Conciliar"}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="icon"
                                          variant="ghost"
                                          title="Desvincular par"
                                          onClick={() => handleUnlinkPair(tx.id)}
                                          className="h-7 w-7 text-stone-400 hover:text-stone-700 cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </Button>
                                      </div>
                                    ) : (
                                      <div className="inline-flex items-center gap-1">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          disabled={creatingBankTxId === tx.id}
                                          onClick={() => handleCreateFromBankTx(tx)}
                                          className="h-7 px-2 text-[11px] font-semibold gap-1 border-emerald-300 text-[#047857] hover:bg-emerald-50 cursor-pointer"
                                        >
                                          <Plus className="w-3 h-3" />
                                          {creatingBankTxId === tx.id ? "..." : "Lançar"}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant={isLinkingThis ? "default" : "ghost"}
                                          onClick={() =>
                                            setLinkingTxId(isLinkingThis ? null : tx.id)
                                          }
                                          title="Vincular a um lançamento na tabela da direita"
                                          className={`h-7 px-2 text-[11px] font-medium gap-1 cursor-pointer ${
                                            isLinkingThis
                                              ? "bg-amber-600 hover:bg-amber-700 text-white"
                                              : "text-stone-600 hover:text-stone-900"
                                          }`}
                                        >
                                          <Link2 className="w-3 h-3" />
                                          {isLinkingThis ? "Cancelar" : "Vincular"}
                                        </Button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}

                {/* TABELA 2 (DIREITA): LANÇAMENTOS NO SISTEMA (PEDEMULEKE) */}
                <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
                  <div className="p-3.5 border-b border-stone-100 space-y-2.5 bg-stone-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-stone-800 whitespace-nowrap">
                        Lançamentos no Sistema
                      </h3>

                      <div className="flex items-center gap-1 shrink-0">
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

                    <div className="relative w-full">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <Input
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Buscar lançamento por descrição ou categoria..."
                        className="h-8 pl-8 text-xs bg-white w-full"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/70 text-stone-500 uppercase text-[10px]">
                          <th className="text-left py-2.5 px-3.5">Data</th>
                          <th className="text-left py-2.5 px-3.5">Descrição</th>
                          <th className="text-left py-2.5 px-3.5">Conta</th>
                          <th className="text-right py-2.5 px-3.5">Valor</th>
                          <th className="text-right py-2.5 px-3.5">Status</th>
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
                            const formattedDate = dateStr
                              ? dateStr.split("-").reverse().join("/")
                              : "—";
                            const accLabel =
                              bankNameMap[entry.account_id] ||
                              bankNameMap[entry.account_code] ||
                              entry.account_code;
                            const isPairedInOfx = pairedEntryIds.has(entry.id);
                            const isHovered = hoveredEntryId === entry.id;
                            const canLinkHere =
                              Boolean(linkingRow) &&
                              !entry.is_reconciled &&
                              entry.entry_type === linkingRow.tx.type;

                            return (
                              <tr
                                key={entry.id}
                                className={
                                  isHovered
                                    ? "bg-emerald-50/70 ring-1 ring-inset ring-emerald-300"
                                    : isPairedInOfx
                                      ? "bg-emerald-50/25 hover:bg-emerald-50/50"
                                      : "hover:bg-stone-50/70"
                                }
                              >
                                <td className="py-2.5 px-3.5 font-mono text-stone-600 whitespace-nowrap">
                                  {formattedDate}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-stone-900">
                                      {entry.description}
                                    </span>
                                    {isPairedInOfx && (
                                      <Badge className="bg-emerald-100 text-emerald-800 border-0 text-[9px] px-1.5 py-0">
                                        OFX
                                      </Badge>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-stone-400">{entry.category}</span>
                                </td>
                                <td className="py-2.5 px-3.5 text-stone-700">{accLabel}</td>
                                <td
                                  className={`py-2.5 px-3.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                    isExp ? "text-rose-700" : "text-emerald-700"
                                  }`}
                                >
                                  {isExp ? "-" : "+"}
                                  {formatMoney(entry.amount)}
                                </td>
                                <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                                  {canLinkHere ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={reconcilingRowTxId === linkingRow.tx.id}
                                      onClick={() =>
                                        handleLinkExistingEntry(linkingRow.tx.id, entry.id)
                                      }
                                      className="h-7 px-2.5 text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white gap-1 cursor-pointer"
                                    >
                                      <Link2 className="w-3 h-3" />
                                      Vincular aqui
                                    </Button>
                                  ) : (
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
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            );
          })()}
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

      <Dialog open={importModalOpen} onOpenChange={setImportModalOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-stone-900">
              Importar Extrato Bancário (.OFX / .CSV)
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Selecione a conta bancária referente a este extrato para cruzar e lançar os valores na conta certa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <label className="text-xs font-semibold text-stone-700 block">
              Conta Bancária do Extrato
            </label>
            <select
              value={importTargetBankId}
              onChange={(e) => setImportTargetBankId(e.target.value)}
              className="w-full h-9 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-800 focus:outline-none focus:ring-1 focus:ring-stone-400"
            >
              {banksList.length > 0 ? (
                <>
                  {banksList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} {b.is_default ? "(Padrão)" : ""}
                    </option>
                  ))}
                  <option value="banks">Todos os bancos cadastrados</option>
                </>
              ) : (
                <option value="banks">Conta Bancária Principal</option>
              )}
            </select>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportModalOpen(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setImportModalOpen(false);
                fileInputRef.current?.click();
              }}
              className="bg-[#047857] hover:bg-[#036348] text-white gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Selecionar arquivo (.OFX / .CSV)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
