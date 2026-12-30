import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import {
  Target,
  Layers,
  ShieldCheck,
  Plus,
  Trash2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { parseBRLToNumber } from "@/utils/moneyMask";
import { formatInBrasilia } from "@/utils/dateTime";
import {
  fetchCostCenters,
  createCostCenter,
  deleteCostCenter,
  fetchCustomCategories,
  createCustomCategory,
  deleteCustomCategory,
  fetchBudgets,
  upsertBudget,
  deleteBudget,
  fetchFinancialAuditLogs,
} from "@/services/financialService";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatMoney(val) {
  const num = Number(val || 0);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

const ACTION_BADGES = {
  create: { label: "Criado", cls: "bg-stone-100 text-stone-700 border-stone-200" },
  pay: { label: "Pago / Baixado", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  reconcile: { label: "Conciliado", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  update: { label: "Editado", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  delete: { label: "Excluído", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export default function FinancialGovernanceTab({
  tenantId,
  allCategories = [],
  entries = [],
  onStructureChanged,
}) {
  const [subTab, setSubTab] = useState("budgets"); // "budgets" | "structure" | "audit"
  const [isLoading, setIsLoading] = useState(false);

  const [budgets, setBudgets] = useState([]);
  const [costCenters, setCostCenters] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Forms
  const [budgetCategory, setBudgetCategory] = useState(allCategories[0] || "Aluguel / Condomínio");
  const [budgetLimitStr, setBudgetLimitStr] = useState("");
  const [newCostCenter, setNewCostCenter] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState("expense");

  const loadAll = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    try {
      const [bRes, ccRes, catRes, audRes] = await Promise.all([
        fetchBudgets(tenantId),
        fetchCostCenters(tenantId),
        fetchCustomCategories(tenantId),
        fetchFinancialAuditLogs(tenantId, 100),
      ]);
      setBudgets(bRes);
      setCostCenters(ccRes);
      setCustomCategories(catRes);
      setAuditLogs(audRes);
    } catch (err) {
      toast.error(err?.message || "Erro ao carregar governança financeira.");
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Gastos reais por categoria no período atual (entradas pagas)
  const spentByCategory = useMemo(() => {
    const map = {};
    for (const e of entries || []) {
      if (e.entry_type === "expense" && e.status === "paid") {
        const cat = e.category || "Outras Despesas";
        map[cat] = (map[cat] || 0) + Number(e.amount || 0);
      }
    }
    return map;
  }, [entries]);

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    const limit = parseBRLToNumber(budgetLimitStr);
    if (!budgetCategory || limit <= 0) {
      toast.error("Informe categoria e valor da meta maior que zero.");
      return;
    }
    try {
      await upsertBudget({ tenantId, category: budgetCategory, monthlyLimit: limit });
      setBudgetLimitStr("");
      toast.success("Meta de orçamento salva!");
      await loadAll();
    } catch (err) {
      toast.error(err?.message || "Erro ao salvar orçamento.");
    }
  };

  const handleAddCostCenter = async (e) => {
    e.preventDefault();
    if (!newCostCenter.trim()) return;
    try {
      await createCostCenter({ tenantId, name: newCostCenter.trim() });
      setNewCostCenter("");
      toast.success("Centro de custo criado!");
      await loadAll();
      if (onStructureChanged) await onStructureChanged();
    } catch (err) {
      toast.error(err?.message || "Erro ao criar centro de custo.");
    }
  };

  const handleSeedDefaultCostCenters = async () => {
    const defaults = ["Bar", "Cozinha", "Salão", "Delivery", "Administrativo"];
    try {
      for (const name of defaults) {
        if (!costCenters.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
          await createCostCenter({ tenantId, name });
        }
      }
      toast.success("Centros de custo padrão criados!");
      await loadAll();
      if (onStructureChanged) await onStructureChanged();
    } catch (err) {
      toast.error(err?.message || "Erro ao criar centros padrão.");
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await createCustomCategory({
        tenantId,
        name: newCatName.trim(),
        entryType: newCatType,
      });
      setNewCatName("");
      toast.success("Categoria adicionada ao Plano de Contas!");
      await loadAll();
      if (onStructureChanged) await onStructureChanged();
    } catch (err) {
      toast.error(err?.message || "Erro ao criar categoria.");
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Sub-abas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-stone-200 rounded-xl p-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab("budgets")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === "budgets"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            Orçamento (Metas)
          </button>
          <button
            type="button"
            onClick={() => setSubTab("structure")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === "structure"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Centros de Custo &amp; Plano de Contas
          </button>
          <button
            type="button"
            onClick={() => setSubTab("audit")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === "audit"
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Auditoria Financeira
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadAll}
          className="h-8 text-xs gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      {/* 1. ORÇAMENTO FINANCEIRO */}
      {subTab === "budgets" && (
        <div className="space-y-4">
          <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
            <form onSubmit={handleSaveBudget} className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <div className="flex-1">
                <label className="text-[11px] font-semibold text-stone-600 block mb-1">
                  Categoria
                </label>
                <select
                  value={budgetCategory}
                  onChange={(e) => setBudgetCategory(e.target.value)}
                  className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:w-44">
                <label className="text-[11px] font-semibold text-stone-600 block mb-1">
                  Teto / Meta Mensal (R$)
                </label>
                <CurrencyInput
                  value={budgetLimitStr}
                  onChange={setBudgetLimitStr}
                  placeholder="0,00"
                  className="h-9 text-xs"
                />
              </div>
              <Button
                type="submit"
                className="h-9 px-4 text-xs font-semibold bg-[#047857] hover:bg-[#036348] text-white gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Definir Meta
              </Button>
            </form>
          </Card>

          <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-100">
              <h3 className="text-sm font-bold text-stone-900">
                Orçado vs. Realizado (Mês Atual)
              </h3>
              <p className="text-xs text-stone-500">
                Acompanhe se alguma categoria de despesa está perto ou acima do limite planejado
              </p>
            </div>

            {budgets.length === 0 ? (
              <div className="p-10 text-center text-xs text-stone-400">
                Nenhuma meta de orçamento configurada ainda. Defina um teto mensal acima!
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {budgets.map((b) => {
                  const spent = Number(spentByCategory[b.category] || 0);
                  const limit = Number(b.monthly_limit || 0);
                  const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
                  const isOver = pct >= 100;
                  const isWarn = pct >= 80 && pct < 100;

                  return (
                    <div key={b.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-900">{b.category}</span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] px-1.5 py-0 ${
                              isOver
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : isWarn
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
                            }`}
                          >
                            {pct}% utilizado
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono tabular-nums text-stone-700">
                            <strong className={isOver ? "text-rose-700" : "text-stone-900"}>
                              {formatMoney(spent)}
                            </strong>{" "}
                            / {formatMoney(limit)}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteBudget({ tenantId, id: b.id });
                              await loadAll();
                            }}
                            className="text-stone-400 hover:text-rose-700 cursor-pointer"
                            title="Remover meta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isOver
                              ? "bg-rose-600"
                              : isWarn
                                ? "bg-amber-500"
                                : "bg-[#047857]"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 2. CENTROS DE CUSTO & PLANO DE CONTAS */}
      {subTab === "structure" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Centros de Custo */}
          <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-stone-900">Centros de Custo</h3>
                <p className="text-xs text-stone-500">
                  Separe gastos por setor (Bar, Cozinha, Salão, Delivery)
                </p>
              </div>
              {costCenters.length === 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSeedDefaultCostCenters}
                  className="h-7 text-[11px] gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#047857]" />
                  Criar Padrões
                </Button>
              )}
            </div>

            <div className="p-4 space-y-3">
              <form onSubmit={handleAddCostCenter} className="flex gap-2">
                <Input
                  value={newCostCenter}
                  onChange={(e) => setNewCostCenter(e.target.value)}
                  placeholder="Ex: Bar, Cozinha, Marketing..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 px-3 text-xs bg-stone-900 hover:bg-black text-white cursor-pointer"
                >
                  Adicionar
                </Button>
              </form>

              <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
                {costCenters.length === 0 ? (
                  <p className="p-6 text-center text-xs text-stone-400">
                    Nenhum centro de custo cadastrado.
                  </p>
                ) : (
                  costCenters.map((cc) => (
                    <div
                      key={cc.id}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-white"
                    >
                      <span className="font-semibold text-stone-800">{cc.name}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCostCenter({ tenantId, id: cc.id });
                          await loadAll();
                          if (onStructureChanged) await onStructureChanged();
                        }}
                        className="text-stone-400 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>

          {/* Plano de Contas (Categorias Customizadas) */}
          <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-100">
              <h3 className="text-sm font-bold text-stone-900">
                Plano de Contas (Categorias Extras)
              </h3>
              <p className="text-xs text-stone-500">
                Crie classificações personalizadas para aparecerem nos lançamentos e no DRE
              </p>
            </div>

            <div className="p-4 space-y-3">
              <form onSubmit={handleAddCategory} className="flex gap-2">
                <Input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Ex: Pró-labore, Embalagens..."
                  className="h-8 text-xs flex-1"
                />
                <select
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value)}
                  className="h-8 rounded-md border border-stone-200 px-2 text-xs bg-white"
                >
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </select>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 px-3 text-xs bg-stone-900 hover:bg-black text-white cursor-pointer"
                >
                  Adicionar
                </Button>
              </form>

              <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
                {customCategories.length === 0 ? (
                  <p className="p-6 text-center text-xs text-stone-400">
                    Usando apenas as categorias padrão do sistema.
                  </p>
                ) : (
                  customCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-white"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-800">{cat.name}</span>
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1.5 py-0 ${
                            cat.entry_type === "income"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {cat.entry_type === "income" ? "Receita" : "Despesa"}
                        </Badge>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCustomCategory({ tenantId, id: cat.id });
                          await loadAll();
                          if (onStructureChanged) await onStructureChanged();
                        }}
                        className="text-stone-400 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* 3. AUDITORIA FINANCEIRA */}
      {subTab === "audit" && (
        <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-100">
            <h3 className="text-sm font-bold text-stone-900">
              Trilha de Auditoria Financeira (Imutável)
            </h3>
            <p className="text-xs text-stone-500">
              Registro automático de quem criou, pagou, conciliou ou excluiu movimentações financeiras
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/70 text-stone-500 uppercase text-[10px]">
                  <th className="text-left py-2.5 px-4">Data / Hora</th>
                  <th className="text-left py-2.5 px-4">Ação</th>
                  <th className="text-left py-2.5 px-4">Descrição</th>
                  <th className="text-left py-2.5 px-4">Responsável</th>
                  <th className="text-right py-2.5 px-4">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-stone-400">
                      Nenhum evento de auditoria registrado ainda.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => {
                    const badge = ACTION_BADGES[log.action] || {
                      label: log.action,
                      cls: "bg-stone-100 text-stone-700 border-stone-200",
                    };
                    return (
                      <tr key={log.id} className="hover:bg-stone-50/70">
                        <td className="py-2.5 px-4 font-mono text-stone-600 whitespace-nowrap">
                          {formatInBrasilia(new Date(log.created_at), { includeSeconds: false })}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${badge.cls}`}>
                            {badge.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 font-medium text-stone-900">
                          {log.description}
                        </td>
                        <td className="py-2.5 px-4 text-stone-600">{log.actor_name || "Sistema"}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-stone-900">
                          {formatMoney(log.amount)}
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
    </div>
  );
}
