import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, Plus, Trash2, Play, Pause } from "lucide-react";
import { toast } from "sonner";
import { parseBRLToNumber } from "@/utils/moneyMask";
import {
  fetchRecurringRules,
  createRecurringRule,
  toggleRecurringRule,
  deleteRecurringRule,
  generateDueRecurringEntries,
} from "@/services/financialService";

const CATEGORIES = [
  "Aluguel / Condomínio",
  "Fornecedores / Estoque",
  "Salários / Equipe",
  "Água / Luz / Internet",
  "Sistemas / Assinaturas",
  "Impostos / Contador",
  "Manutenção / Limpeza",
  "Outras Despesas",
];

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatMoney(val) {
  const num = Number(val || 0);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

export default function FinancialRecurringModal({
  open,
  onOpenChange,
  tenantId,
  banksList = [],
  todayKey = "",
  onSuccess,
}) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Formulário de nova recorrência
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Aluguel / Condomínio");
  const [amountStr, setAmountStr] = useState("");
  const [dayOfMonth, setDayOfMonth] = useState("10");
  const [bankId, setBankId] = useState("");
  const [saving, setSaving] = useState(false);

  const currentMonthKey = todayKey ? todayKey.slice(0, 7) : new Date().toISOString().slice(0, 7);

  const loadRules = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const data = await fetchRecurringRules(tenantId);
      setRules(data);
    } catch (err) {
      toast.error(err?.message || "Erro ao carregar recorrências.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (open) {
      loadRules();
      const defBank = banksList.find((b) => b.is_default) || banksList[0];
      if (defBank?.id) setBankId(defBank.id);
    }
  }, [open, loadRules, banksList]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const amt = parseBRLToNumber(amountStr);
    if (!description.trim() || amt <= 0) {
      toast.error("Informe descrição e valor maior que zero.");
      return;
    }
    setSaving(true);
    try {
      await createRecurringRule({
        tenantId,
        entryType: "expense",
        description: description.trim(),
        category,
        amount: amt,
        accountCode: bankId ? "bank" : "safe",
        bankAccountId: bankId || null,
        dayOfMonth: Number(dayOfMonth || 10),
      });
      setDescription("");
      setAmountStr("");
      toast.success("Conta fixa recorrente cadastrada!");
      await loadRules();
    } catch (err) {
      toast.error(err?.message || "Erro ao cadastrar recorrência.");
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateMonth = async () => {
    setGenerating(true);
    try {
      const res = await generateDueRecurringEntries(tenantId, currentMonthKey);
      if (res.created > 0) {
        toast.success(`${res.created} conta(s) fixa(s) gerada(s) em Contas a Pagar!`);
        await loadRules();
        if (onSuccess) await onSuccess();
      } else {
        toast.info("Todas as contas fixas ativas já foram geradas para este mês.");
      }
    } catch (err) {
      toast.error(err?.message || "Erro ao gerar contas do mês.");
    } finally {
      setGenerating(false);
    }
  };

  const handleToggle = async (rule) => {
    try {
      await toggleRecurringRule({
        tenantId,
        ruleId: rule.id,
        isActive: !rule.is_active,
      });
      await loadRules();
    } catch (err) {
      toast.error(err?.message || "Erro ao atualizar status.");
    }
  };

  const handleDelete = async (rule) => {
    try {
      await deleteRecurringRule({ tenantId, ruleId: rule.id });
      toast.success("Recorrência removida.");
      await loadRules();
    } catch (err) {
      toast.error(err?.message || "Erro ao excluir recorrência.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-5 rounded-xl bg-white border border-stone-200">
        <DialogHeader className="pb-3 border-b border-stone-100">
          <DialogTitle className="text-base font-bold text-stone-900 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#047857]" />
            Contas Fixas &amp; Lançamentos Recorrentes
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-lg p-3">
            <p className="text-xs text-stone-600">
              Cadastre despesas mensais (Aluguel, Internet, Contador, Salários) e gere os boletos do mês em 1 clique sem duplicar.
            </p>
            <Button
              type="button"
              size="sm"
              disabled={generating || rules.length === 0}
              onClick={handleGenerateMonth}
              className="h-8 px-3 text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white shrink-0 cursor-pointer"
            >
              {generating
                ? "Gerando..."
                : `Gerar Mês (${currentMonthKey.split("-").reverse().join("/")})`}
            </Button>
          </div>

          {/* Lista de regras */}
          <div className="border border-stone-200 rounded-lg divide-y divide-stone-100 overflow-hidden">
            {loading ? (
              <div className="p-6 text-center text-xs text-stone-400">Carregando...</div>
            ) : rules.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-400">
                Nenhuma conta fixa cadastrada ainda. Adicione abaixo!
              </div>
            ) : (
              rules.map((r) => (
                <div
                  key={r.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-stone-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-stone-900 truncate">
                        {r.description}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] px-1.5 py-0 ${
                          r.is_active
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-stone-100 text-stone-500 border-stone-200"
                        }`}
                      >
                        {r.is_active ? `Todo dia ${r.day_of_month}` : "Pausada"}
                      </Badge>
                      {r.last_generated_month === currentMonthKey && (
                        <span className="text-[10px] text-emerald-700 font-medium">
                          ✓ Gerada este mês
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-stone-400">{r.category}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold font-mono tabular-nums text-rose-700">
                      {formatMoney(r.amount)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => handleToggle(r)}
                      className="h-7 w-7 text-stone-500 hover:text-stone-900 cursor-pointer"
                      title={r.is_active ? "Pausar" : "Ativar"}
                    >
                      {r.is_active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(r)}
                      className="h-7 w-7 text-stone-400 hover:text-rose-700 cursor-pointer"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Nova recorrência */}
          <form onSubmit={handleCreate} className="border border-stone-200 rounded-lg p-3.5 bg-stone-50/50 space-y-3">
            <h4 className="text-xs font-bold text-stone-800">Adicionar Nova Conta Fixa</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label className="text-[11px] text-stone-600">Descrição</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Internet Fibra / Contador"
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <div>
                <Label className="text-[11px] text-stone-600">Categoria</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-8 rounded-md border border-stone-200 bg-white px-2 text-xs mt-1"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[11px] text-stone-600">Valor Mensal (R$)</Label>
                <CurrencyInput
                  value={amountStr}
                  onChange={setAmountStr}
                  placeholder="0,00"
                  className="h-8 text-xs mt-1 bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-[11px] text-stone-600">Dia Venc. (1-28)</Label>
                  <Input
                    type="number"
                    min="1"
                    max="28"
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(e.target.value)}
                    className="h-8 text-xs mt-1 bg-white"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-stone-600">Conta</Label>
                  <select
                    value={bankId}
                    onChange={(e) => setBankId(e.target.value)}
                    className="w-full h-8 rounded-md border border-stone-200 bg-white px-2 text-xs mt-1"
                  >
                    <option value="">Cofre</option>
                    {banksList.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-8 px-3 text-xs font-semibold bg-stone-900 hover:bg-black text-white gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {saving ? "Salvando..." : "Adicionar Recorrência"}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
