import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Banknote,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { addMonths, subMonths, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { parseBRLToNumber } from "@/utils/moneyMask";
import {
  PAYROLL_FREQUENCIES,
  fetchEmployeesPayroll,
  upsertEmployee,
  archiveEmployee,
  issueEmployeeAdvance,
  generateMonthlyPayroll,
  markFinancialEntryPaid,
} from "@/services/financialService";

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatMoney(val) {
  const num = Number(val || 0);
  return brlFormatter.format(Number.isFinite(num) ? num : 0);
}

const ROLE_SUGGESTIONS = [
  "Garçom",
  "Cozinha / Chapeiro",
  "Auxiliar de Cozinha",
  "Caixa / Balcão",
  "Gerente",
  "Entregador / Motoboy",
  "Limpeza",
];

export default function FinancialPayrollTab({
  tenantId,
  banksList = [],
  costCenters = [],
  todayKey = "",
  onPayrollChange,
}) {
  const [monthAnchor, setMonthAnchor] = useState(() => new Date());
  const monthKey = format(monthAnchor, "yyyy-MM");
  const monthLabel = format(monthAnchor, "MMMM / yyyy", { locale: ptBR });

  const [isLoading, setIsLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [payrollEntries, setPayrollEntries] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [payingEntryId, setPayingEntryId] = useState(null);

  // Modal: Cadastro / Edição de Colaborador
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState(null);
  const [empUserId, setEmpUserId] = useState("");
  const [empName, setEmpName] = useState("");
  const [empRole, setEmpRole] = useState("Garçom");
  const [empFreq, setEmpFreq] = useState("monthly");
  const [empPayDay, setEmpPayDay] = useState("5");
  const [empSalaryStr, setEmpSalaryStr] = useState("R$ 0,00");
  const [empPixKey, setEmpPixKey] = useState("");
  const [empCostCenterId, setEmpCostCenterId] = useState("");
  const [empBankId, setEmpBankId] = useState("");
  const [empSaving, setEmpSaving] = useState(false);

  // Modal: Lançar Vale / Adiantamento
  const [advanceModalEmp, setAdvanceModalEmp] = useState(null);
  const [advAmountStr, setAdvAmountStr] = useState("R$ 0,00");
  const [advAccountKey, setAdvAccountKey] = useState("drawer");
  const [advPaidAt, setAdvPaidAt] = useState(() => todayKey || format(new Date(), "yyyy-MM-dd"));
  const [advNotes, setAdvNotes] = useState("");
  const [advSaving, setAdvSaving] = useState(false);

  const loadPayroll = useCallback(async () => {
    if (!tenantId) return;
    setIsLoading(true);
    try {
      const res = await fetchEmployeesPayroll(tenantId, monthKey);
      setEmployees(res.employees);
      setAdvances(res.advances);
      setPayrollEntries(res.payrollEntries);
      setAdminUsers(res.adminUsers);
    } catch (err) {
      console.error("[FinancialPayrollTab]", err);
      toast.error(err?.message || "Erro ao carregar folha de pagamento.");
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, monthKey]);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  const costCenterMap = useMemo(() => {
    const map = {};
    for (const cc of costCenters) {
      map[cc.id] = cc.name;
    }
    return map;
  }, [costCenters]);

  const rows = useMemo(() => {
    return employees.map((emp) => {
      const empAdvances = advances.filter((a) => a.employee_id === emp.id);
      const totalAdvances = empAdvances.reduce((s, a) => s + Number(a.amount || 0), 0);
      const baseSalary = Number(emp.base_salary || 0);
      const netSalary = Math.max(0, baseSalary - totalAdvances);
      const entry = payrollEntries.find((e) => e.source_id === emp.id) || null;
      return {
        ...emp,
        baseSalary,
        totalAdvances,
        netSalary,
        payrollEntry: entry,
      };
    });
  }, [employees, advances, payrollEntries]);

  const summary = useMemo(() => {
    let gross = 0;
    let totalAdv = 0;
    let totalNet = 0;
    let ungeneratedCount = 0;
    for (const r of rows) {
      gross += r.baseSalary;
      totalAdv += r.totalAdvances;
      totalNet += r.netSalary;
      if (r.netSalary > 0 && !r.payrollEntry) ungeneratedCount += 1;
    }
    return { gross, totalAdv, totalNet, ungeneratedCount };
  }, [rows]);

  const openNewEmployeeModal = () => {
    const defBank = banksList.find((b) => b.is_default) || banksList[0];
    setEditingEmpId(null);
    setEmpUserId("");
    setEmpName("");
    setEmpRole("Garçom");
    setEmpFreq("monthly");
    setEmpPayDay("5");
    setEmpSalaryStr("R$ 0,00");
    setEmpPixKey("");
    setEmpCostCenterId("");
    setEmpBankId(defBank?.id || "");
    setEmpModalOpen(true);
  };

  const openEditEmployeeModal = (emp) => {
    setEditingEmpId(emp.id);
    setEmpUserId(emp.admin_user_id || "");
    setEmpName(emp.name || "");
    setEmpRole(emp.role_title || "Colaborador");
    setEmpFreq(emp.payment_frequency || "monthly");
    setEmpPayDay(String(emp.pay_day || 5));
    setEmpSalaryStr(formatMoney(emp.base_salary || 0));
    setEmpPixKey(emp.pix_key || "");
    setEmpCostCenterId(emp.cost_center_id || "");
    setEmpBankId(emp.default_account_id || "");
    setEmpModalOpen(true);
  };

  const handleSelectAdminUser = (uid) => {
    setEmpUserId(uid);
    if (!uid) return;
    const u = adminUsers.find((item) => item.id === uid);
    if (!u) return;
    if (!empName.trim()) {
      setEmpName(u.username);
    }
    const roleMap = {
      garcom: "Garçom",
      garcom_chefe: "Garçom Chefe",
      caixa: "Caixa / Balcão",
      gerente: "Gerente",
      cozinha: "Cozinha",
      admin: "Administrador",
    };
    if (roleMap[u.role]) setEmpRole(roleMap[u.role]);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    if (!empName.trim()) {
      toast.error("Informe o nome do colaborador.");
      return;
    }
    setEmpSaving(true);
    try {
      await upsertEmployee({
        tenantId,
        id: editingEmpId,
        adminUserId: empUserId || null,
        name: empName,
        roleTitle: empRole,
        pixKey: empPixKey,
        paymentFrequency: empFreq,
        baseSalary: Number(parseBRLToNumber(empSalaryStr)),
        payDay: Number(empPayDay || 5),
        costCenterId: empCostCenterId || null,
        defaultAccountId: empBankId || null,
      });
      toast.success(editingEmpId ? "Colaborador atualizado!" : "Colaborador cadastrado!");
      setEmpModalOpen(false);
      await loadPayroll();
    } catch (err) {
      toast.error(err?.message || "Erro ao salvar colaborador.");
    } finally {
      setEmpSaving(false);
    }
  };

  const handleDeleteEmployee = async (emp) => {
    if (!window.confirm(`Remover "${emp.name}" da folha ativa?`)) return;
    try {
      await archiveEmployee({ tenantId, employeeId: emp.id });
      toast.success("Colaborador removido da folha.");
      await loadPayroll();
    } catch (err) {
      toast.error(err?.message || "Erro ao remover colaborador.");
    }
  };

  const handleOpenAdvanceModal = (emp) => {
    setAdvanceModalEmp(emp);
    setAdvAmountStr("R$ 0,00");
    setAdvAccountKey("drawer");
    setAdvPaidAt(todayKey || format(new Date(), "yyyy-MM-dd"));
    setAdvNotes("");
  };

  const handleSubmitAdvance = async (e) => {
    e.preventDefault();
    if (!advanceModalEmp) return;
    const amt = Number(parseBRLToNumber(advAmountStr));
    if (amt <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    setAdvSaving(true);
    try {
      const isBank = advAccountKey.startsWith("bank:");
      const accountCode = isBank ? "bank" : advAccountKey;
      const accountId = isBank ? advAccountKey.slice(5) : null;

      await issueEmployeeAdvance({
        tenantId,
        employee: advanceModalEmp,
        competenceMonth: monthKey,
        amount: amt,
        accountCode,
        accountId,
        paidAt: advPaidAt,
        notes: advNotes,
      });
      toast.success(`Vale de ${formatMoney(amt)} lançado no financeiro!`);
      setAdvanceModalEmp(null);
      await loadPayroll();
      onPayrollChange?.();
    } catch (err) {
      toast.error(err?.message || "Erro ao lançar vale.");
    } finally {
      setAdvSaving(false);
    }
  };

  const handleGeneratePayroll = async () => {
    setGenerating(true);
    try {
      const res = await generateMonthlyPayroll({ tenantId, monthKey });
      const count = Number(res?.generated_count || 0);
      if (count > 0) {
        toast.success(
          `${count} salário(s) gerado(s) no Contas a Pagar (${formatMoney(res?.total_net)})!`
        );
      } else {
        toast.info("Todos os salários deste mês já foram gerados ou estão zerados.");
      }
      await loadPayroll();
      onPayrollChange?.();
    } catch (err) {
      toast.error(err?.message || "Erro ao gerar folha do mês.");
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickPaySalary = async (row) => {
    if (!row?.payrollEntry?.id) return;
    setPayingEntryId(row.payrollEntry.id);
    try {
      const defBank = banksList.find((b) => b.is_default) || banksList[0];
      await markFinancialEntryPaid({
        tenantId,
        entryId: row.payrollEntry.id,
        accountCode: "bank",
        accountId: row.default_account_id || defBank?.id || null,
      });
      toast.success(`Salário de ${row.name} marcado como pago!`);
      await loadPayroll();
      onPayrollChange?.();
    } catch (err) {
      toast.error(err?.message || "Erro ao dar baixa no salário.");
    } finally {
      setPayingEntryId(null);
    }
  };

  const handleCopyPix = (pixKey) => {
    if (!pixKey) return;
    navigator.clipboard?.writeText(pixKey);
    toast.success("Chave Pix copiada!");
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Barra Superior */}
      <div className="bg-white border border-stone-200 rounded-xl px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#047857]" />
            Equipe &amp; Folha de Pagamento
          </h2>
          <p className="text-xs text-stone-500">
            Cadastre salários, lance vales/adiantamentos e envie a folha direto para o Contas a Pagar e DRE.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-stone-100 rounded-lg p-1 border border-stone-200">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMonthAnchor((d) => subMonths(d, 1))}
              className="h-7 w-7 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-xs font-bold text-stone-800 px-2 min-w-[130px] text-center capitalize">
              {monthLabel}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMonthAnchor((d) => addMonths(d, 1))}
              className="h-7 w-7 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openNewEmployeeModal}
            className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Novo Colaborador
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={generating || summary.ungeneratedCount === 0}
            onClick={handleGeneratePayroll}
            className="h-8 px-3 text-xs font-semibold gap-1.5 bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
          >
            <CalendarCheck2 className="w-3.5 h-3.5" />
            {generating
              ? "Gerando..."
              : summary.ungeneratedCount > 0
                ? `Gerar Folha (${summary.ungeneratedCount})`
                : "Folha Gerada ✓"}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={loadPayroll}
            className="h-8 w-8 cursor-pointer"
            title="Atualizar folha"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Folha Bruta Mensal
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-1">
            {formatMoney(summary.gross)}
          </p>
          <span className="text-[11px] text-stone-400">
            {rows.length} colaborador(es) ativo(s)
          </span>
        </Card>

        <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Vales / Adiantamentos no Mês
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            -{formatMoney(summary.totalAdv)}
          </p>
          <span className="text-[11px] text-stone-400">
            Abatidos automaticamente na folha líquida
          </span>
        </Card>

        <Card className="p-4 bg-white border border-stone-200 rounded-xl shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Líquido Restante na Folha
          </span>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatMoney(summary.totalNet)}
          </p>
          <span className="text-[11px] text-stone-400">
            Salário base menos vales já pagos
          </span>
        </Card>
      </div>

      {/* Tabela de Colaboradores */}
      <Card className="bg-white border border-stone-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/70 text-stone-500 uppercase text-[10px]">
                <th className="text-left py-2.5 px-4">Colaborador</th>
                <th className="text-left py-2.5 px-4">Regime / Pgto</th>
                <th className="text-left py-2.5 px-4">Chave Pix</th>
                <th className="text-right py-2.5 px-4">Salário Base</th>
                <th className="text-right py-2.5 px-4">Vales</th>
                <th className="text-right py-2.5 px-4">Líquido</th>
                <th className="text-center py-2.5 px-4">Folha ({monthKey})</th>
                <th className="text-right py-2.5 px-4">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-stone-400">
                    Nenhum colaborador cadastrado ainda. Clique em{" "}
                    <strong className="text-stone-700">Novo Colaborador</strong> para começar.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const freqLabel =
                    PAYROLL_FREQUENCIES.find((f) => f.id === row.payment_frequency)?.label ||
                    "Mensal";
                  const ccName = row.cost_center_id ? costCenterMap[row.cost_center_id] : null;
                  const linkedUser = row.admin_user_id
                    ? adminUsers.find((u) => u.id === row.admin_user_id)
                    : null;
                  const entry = row.payrollEntry;

                  return (
                    <tr key={row.id} className="hover:bg-stone-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-stone-900">{row.name}</span>
                          {linkedUser && (
                            <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[9px] px-1.5 py-0 font-mono">
                              @{linkedUser.username}
                            </Badge>
                          )}
                          {ccName && (
                            <Badge className="bg-stone-100 text-stone-600 border-stone-200 text-[9px] px-1.5 py-0">
                              {ccName}
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-400">{row.role_title}</span>
                      </td>
                      <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                        {freqLabel} • Dia {String(row.pay_day || 5).padStart(2, "0")}
                      </td>
                      <td className="py-3 px-4">
                        {row.pix_key ? (
                          <button
                            type="button"
                            onClick={() => handleCopyPix(row.pix_key)}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-700 hover:text-[#047857] cursor-pointer"
                            title="Copiar chave Pix"
                          >
                            <span className="truncate max-w-[140px]">{row.pix_key}</span>
                            <Copy className="w-3 h-3 shrink-0 text-stone-400" />
                          </button>
                        ) : (
                          <span className="text-stone-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-stone-700 whitespace-nowrap">
                        {formatMoney(row.baseSalary)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                        {row.totalAdvances > 0 ? `-${formatMoney(row.totalAdvances)}` : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-stone-900 whitespace-nowrap">
                        {formatMoney(row.netSalary)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {!entry ? (
                          <Badge className="bg-stone-100 text-stone-500 border-stone-200 text-[10px]">
                            Não gerado
                          </Badge>
                        ) : entry.status === "paid" ? (
                          <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Pago
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={payingEntryId === entry.id}
                            onClick={() => handleQuickPaySalary(row)}
                            className="h-6 px-2.5 text-[10px] font-semibold bg-stone-900 hover:bg-black text-white cursor-pointer"
                          >
                            {payingEntryId === entry.id ? "Pagando..." : "Pagar Salário"}
                          </Button>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenAdvanceModal(row)}
                            className="h-7 px-2 text-[11px] font-semibold gap-1 border-amber-200 text-amber-800 hover:bg-amber-50 cursor-pointer"
                            title="Lançar vale / adiantamento"
                          >
                            <Banknote className="w-3 h-3" />
                            Vale
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditEmployeeModal(row)}
                            className="h-7 w-7 text-stone-500 hover:text-stone-900 cursor-pointer"
                            title="Editar colaborador"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteEmployee(row)}
                            className="h-7 w-7 text-stone-400 hover:text-rose-700 cursor-pointer"
                            title="Remover colaborador"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Cadastro / Edição de Colaborador */}
      <Dialog open={empModalOpen} onOpenChange={setEmpModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white p-5 rounded-xl border border-stone-200">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-stone-900">
              {editingEmpId ? "Editar Colaborador" : "Novo Colaborador na Folha"}
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Vincule a um usuário do painel ou cadastre qualquer funcionário da equipe.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEmployee} className="space-y-3.5 py-1">
            {adminUsers.length > 0 && (
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">
                  Vincular Usuário do Painel (opcional)
                </Label>
                <select
                  value={empUserId}
                  onChange={(e) => handleSelectAdminUser(e.target.value)}
                  className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs text-stone-800"
                >
                  <option value="">Sem login no painel (ex: cozinha, limpeza)</option>
                  {adminUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.username} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Nome Completo *</Label>
                <Input
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Cargo / Função</Label>
                <Input
                  list="payroll-role-suggestions"
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  placeholder="Ex: Garçom, Cozinha..."
                  className="h-9 text-xs"
                />
                <datalist id="payroll-role-suggestions">
                  {ROLE_SUGGESTIONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Regime</Label>
                <select
                  value={empFreq}
                  onChange={(e) => setEmpFreq(e.target.value)}
                  className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs text-stone-800"
                >
                  {PAYROLL_FREQUENCIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Dia do Pgto</Label>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={empPayDay}
                  onChange={(e) => setEmpPayDay(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Salário Base</Label>
                <CurrencyInput
                  value={empSalaryStr}
                  onChange={(e) => setEmpSalaryStr(e.target.value)}
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-stone-700">
                Chave Pix do Colaborador (opcional)
              </Label>
              <Input
                value={empPixKey}
                onChange={(e) => setEmpPixKey(e.target.value)}
                placeholder="CPF, telefone, e-mail ou chave aleatória"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">
                  Centro de Custo (opcional)
                </Label>
                <select
                  value={empCostCenterId}
                  onChange={(e) => setEmpCostCenterId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs text-stone-800"
                >
                  <option value="">Sem centro de custo</option>
                  {costCenters.map((cc) => (
                    <option key={cc.id} value={cc.id}>
                      {cc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">
                  Conta de Saída Padrão
                </Label>
                <select
                  value={empBankId}
                  onChange={(e) => setEmpBankId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs text-stone-800"
                >
                  {banksList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEmpModalOpen(false)}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={empSaving}
                className="bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
              >
                {empSaving ? "Salvando..." : editingEmpId ? "Salvar Alterações" : "Cadastrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Lançar Vale / Adiantamento */}
      <Dialog
        open={Boolean(advanceModalEmp)}
        onOpenChange={(v) => !v && setAdvanceModalEmp(null)}
      >
        <DialogContent className="w-[95vw] sm:max-w-md bg-white p-5 rounded-xl border border-stone-200">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-stone-900">
              Lançar Vale / Adiantamento
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Colaborador: <strong>{advanceModalEmp?.name}</strong> • O valor sai do caixa agora e
              abate do salário de {monthKey}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitAdvance} className="space-y-3.5 py-1">
            <div className="bg-stone-50 border border-stone-200 rounded-lg p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-stone-500 block text-[11px]">Saldo líquido atual</span>
                <strong className="font-mono text-sm text-stone-900">
                  {formatMoney(advanceModalEmp?.netSalary || 0)}
                </strong>
              </div>
              <div className="text-right">
                <span className="text-stone-500 block text-[11px]">Vales no mês</span>
                <strong className="font-mono text-amber-700">
                  {formatMoney(advanceModalEmp?.totalAdvances || 0)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Valor do Vale *</Label>
                <CurrencyInput
                  value={advAmountStr}
                  onChange={(e) => setAdvAmountStr(e.target.value)}
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-stone-700">Data do Pagamento</Label>
                <Input
                  type="date"
                  value={advPaidAt}
                  onChange={(e) => setAdvPaidAt(e.target.value)}
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-stone-700">Saiu de qual conta?</Label>
              <select
                value={advAccountKey}
                onChange={(e) => setAdvAccountKey(e.target.value)}
                className="w-full h-9 rounded-lg border border-stone-200 bg-white px-2.5 text-xs text-stone-800"
              >
                <option value="drawer">Gaveta (PDV)</option>
                <option value="safe">Cofre</option>
                {banksList.map((b) => (
                  <option key={b.id} value={`bank:${b.id}`}>
                    Banco: {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px] font-semibold text-stone-700">
                Observação (opcional)
              </Label>
              <Input
                value={advNotes}
                onChange={(e) => setAdvNotes(e.target.value)}
                placeholder="Ex: Vale quinzenal / passagem"
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAdvanceModalEmp(null)}
                className="cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={advSaving}
                className="bg-[#047857] hover:bg-[#036348] text-white cursor-pointer"
              >
                {advSaving ? "Lançando..." : "Confirmar Vale"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
