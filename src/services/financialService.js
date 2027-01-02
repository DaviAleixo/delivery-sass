import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { UUID_REGEX, resolveLoggedOperatorName } from "@/utils/cashSessionService";

export const FINANCIAL_CATEGORIES = [
  "Fornecedores / Insumos",
  "Embalagens",
  "Gás / Energia / Água",
  "Aluguel / Condomínio",
  "Equipe / Motoboys",
  "Marketing / Sistemas",
  "Impostos / Taxas",
  "Manutenção",
  "Retirada / Pró-labore",
  "Outros",
];

export const ACCOUNT_LABELS = {
  drawer: "Gaveta (PDV)",
  safe: "Cofre",
  bank: "Banco / Conta",
};

function assertSupabaseTenant(tenantId) {
  if (!isSupabaseConfigured() || !supabase || !UUID_REGEX.test(String(tenantId || ""))) {
    throw new Error("Loja ou conexão Supabase não configurada.");
  }
}

export async function fetchFinancialOverview(tenantId, { startDate, endDate } = {}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("get_financial_overview", {
    p_tenant_id: tenantId,
    p_start_date: startDate || undefined,
    p_end_date: endDate || undefined,
  });
  if (error) throw error;
  return {
    accounts: data?.accounts || {
      drawer: { balance: 0, is_open: false },
      safe: { balance: 0 },
      bank: { balance: 0 },
    },
    summary: data?.summary || {
      income_total: 0,
      expense_total: 0,
      net_total: 0,
      pending_expense_total: 0,
    },
    entries: Array.isArray(data?.entries) ? data.entries : [],
  };
}

export const FINANCIAL_PAYMENT_METHODS = [
  { id: "pix", label: "Pix" },
  { id: "boleto", label: "Boleto" },
  { id: "dinheiro", label: "Dinheiro" },
  { id: "cartao_credito", label: "Cartão de Crédito" },
  { id: "cartao_debito", label: "Cartão de Débito" },
  { id: "transferencia", label: "Transferência / TED" },
  { id: "debito_automatico", label: "Débito Automático" },
];

export const FINANCIAL_PAYMENT_METHOD_LABELS = Object.fromEntries(
  FINANCIAL_PAYMENT_METHODS.map((m) => [m.id, m.label])
);

export function suggestPaymentMethod(accountCode, sourceType = "manual") {
  if (sourceType === "nfe_xml") return "boleto";
  if (accountCode === "drawer" || accountCode === "safe") return "dinheiro";
  return "pix";
}

export async function createFinancialEntry({
  tenantId,
  entryType,
  description,
  category = "Outros",
  amount,
  accountCode = "safe",
  targetAccountCode = null,
  status = "paid",
  dueDate = null,
  operatorName = null,
  notes = "",
  sourceType = "manual",
  sourceId = null,
  idempotencyKey = null,
  accountId = null,
  targetAccountId = null,
  paymentMethod = null,
  docNumber = null,
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("create_financial_entry", {
    p_tenant_id: tenantId,
    p_entry_type: entryType,
    p_description: description,
    p_category: category,
    p_amount: Number(amount || 0),
    p_account_code: accountCode,
    p_target_account_code: targetAccountCode,
    p_status: status,
    p_due_date: dueDate || undefined,
    p_operator_name: operatorName || resolveLoggedOperatorName(),
    p_notes: notes || "",
    p_source_type: sourceType || "manual",
    p_source_id: sourceId || null,
    p_idempotency_key: idempotencyKey || null,
    p_account_id: accountId || null,
    p_target_account_id: targetAccountId || null,
    p_payment_method: paymentMethod || null,
    p_doc_number: docNumber || null,
  });
  if (error) throw error;
  return data;
}

export async function markFinancialEntryPaid({
  tenantId,
  entryId,
  accountCode = null,
  accountId = null,
  paymentMethod = null,
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("mark_financial_entry_paid", {
    p_tenant_id: tenantId,
    p_entry_id: entryId,
    p_account_code: accountCode || null,
    p_account_id: accountId || null,
    p_payment_method: paymentMethod || null,
  });
  if (error) throw error;
  return data;
}

export async function deleteFinancialEntry({ tenantId, entryId }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("delete_financial_entry", {
    p_tenant_id: tenantId,
    p_entry_id: entryId,
  });
  if (error) throw error;
  return data;
}

export async function fetchPayablesReceivablesOverview(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("get_payables_receivables_overview", {
    p_tenant_id: tenantId,
  });
  if (error) throw error;
  return {
    today: data?.today || null,
    kpis: data?.kpis || {
      overdue_payable_total: 0,
      overdue_payable_count: 0,
      due_today_payable_total: 0,
      due_today_payable_count: 0,
      upcoming_30d_payable_total: 0,
      upcoming_30d_payable_count: 0,
      pending_receivable_total: 0,
      pending_receivable_count: 0,
    },
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

export async function createFinancialInstallments({
  tenantId,
  entryType,
  description,
  counterparty = "",
  category = "Outros",
  amount,
  accountCode = "bank",
  firstDueDate = null,
  installments = 1,
  markFirstPaid = false,
  operatorName = null,
  notes = "",
  accountId = null,
}) {
  assertSupabaseTenant(tenantId);
  const validDueDate = firstDueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(firstDueDate))
    ? String(firstDueDate)
    : null;
  const validAccountId = accountId && UUID_REGEX.test(String(accountId)) ? String(accountId) : null;

  const { data, error } = await supabase.rpc("create_financial_installments", {
    p_tenant_id: tenantId,
    p_entry_type: entryType,
    p_description: description,
    p_counterparty: counterparty || "",
    p_category: category,
    p_amount: Number(amount || 0),
    p_account_code: accountCode,
    p_first_due_date: validDueDate,
    p_installments: Math.max(1, Math.min(24, Number(installments || 1))),
    p_mark_first_paid: Boolean(markFirstPaid),
    p_operator_name: operatorName || resolveLoggedOperatorName(),
    p_notes: notes || "",
    p_account_id: validAccountId,
  });
  if (error) throw error;
  return data;
}

/**
 * Busca a última sessão de caixa fechada para sugerir o troco inicial na abertura.
 * Respeita blind_closing: se o último turno foi fechado em modo cego e não informou
 * troco retido explícito, sugere apenas o initial_float padrão sem expor o contado.
 */
export async function fetchLastClosedFloatSuggestion(tenantId) {
  if (!isSupabaseConfigured() || !supabase || !UUID_REGEX.test(String(tenantId || ""))) {
    return null;
  }
  const { data, error } = await supabase
    .from("cash_sessions")
    .select("id, closed_at, initial_float, counted_cash, retained_float, collected_to_safe, blind_closing")
    .eq("tenant_id", tenantId)
    .eq("status", "closed")
    .order("closed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  if (data.retained_float !== null && data.retained_float !== undefined) {
    return {
      amount: Number(data.retained_float || 0),
      source: "retained_float",
      label: "Troco deixado na gaveta no último fechamento",
      closedAt: data.closed_at,
    };
  }

  if (!data.blind_closing && data.counted_cash !== null && data.counted_cash !== undefined) {
    return {
      amount: Number(data.counted_cash || 0),
      source: "counted_cash",
      label: "Saldo contado no último fechamento",
      closedAt: data.closed_at,
    };
  }

  return {
    amount: Number(data.initial_float || 100),
    source: "initial_float",
    label: "Troco inicial padrão do último turno",
    closedAt: data.closed_at,
  };
}

export const BANK_ACCOUNT_KINDS = [
  { id: "checking", label: "Conta Corrente (Banco)" },
  { id: "digital", label: "Conta Pagamento / Digital" },
  { id: "acquirer", label: "Maquininha / App (Repasse)" },
  { id: "savings", label: "Reserva / Poupança" },
];

export const BRAZILIAN_BANKS = [
  { code: "380", name: "PicPay", cnpj: "22896431000110", kind: "digital" },
  { code: "260", name: "Nubank", cnpj: "18236120000158", kind: "digital" },
  { code: "341", name: "Itaú Unibanco", cnpj: "60701190000104", kind: "checking" },
  { code: "001", name: "Banco do Brasil", cnpj: "00000000000191", kind: "checking" },
  { code: "237", name: "Bradesco", cnpj: "60746948000112", kind: "checking" },
  { code: "104", name: "Caixa Econômica Federal", cnpj: "00360305000104", kind: "checking" },
  { code: "033", name: "Santander", cnpj: "90400888000142", kind: "checking" },
  { code: "077", name: "Banco Inter", cnpj: "00416968000101", kind: "digital" },
  { code: "323", name: "Mercado Pago", cnpj: "10573521000191", kind: "digital" },
  { code: "290", name: "PagBank / PagSeguro", cnpj: "08561701000101", kind: "acquirer" },
  { code: "197", name: "Stone Pagamentos", cnpj: "16501555000157", kind: "acquirer" },
  { code: "403", name: "Cora", cnpj: "34052649000178", kind: "digital" },
  { code: "756", name: "Sicoob", cnpj: "02038232000164", kind: "checking" },
  { code: "748", name: "Sicredi", cnpj: "01181521000155", kind: "checking" },
];

export function formatCnpj(raw) {
  const d = String(raw || "").replace(/\D/g, "").slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export function formatBankAgency(raw) {
  const clean = String(raw || "")
    .toUpperCase()
    .replace(/[^0-9X]/g, "")
    .slice(0, 5);
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

export function formatBankAccountNumber(raw) {
  const clean = String(raw || "")
    .toUpperCase()
    .replace(/[^0-9X]/g, "")
    .slice(0, 12);
  if (clean.length <= 1) return clean;
  return `${clean.slice(0, -1)}-${clean.slice(-1)}`;
}

export async function createBankAccount({
  tenantId,
  name,
  accountKind = "checking",
  initialBalance = 0,
  isDefault = false,
  bankCode = null,
  institutionCnpj = null,
  agency = null,
  accountNumber = null,
  initialBalanceDate = null,
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("create_financial_bank_account", {
    p_tenant_id: tenantId,
    p_name: name,
    p_account_kind: accountKind,
    p_initial_balance: Number(initialBalance || 0),
    p_is_default: Boolean(isDefault),
    p_bank_code: bankCode || null,
    p_institution_cnpj: institutionCnpj || null,
    p_agency: agency || null,
    p_account_number: accountNumber || null,
    p_initial_balance_date: initialBalanceDate || null,
  });
  if (error) throw error;
  return data;
}

export async function updateBankAccount({
  tenantId,
  accountId,
  name,
  accountKind = null,
  isDefault = null,
  bankCode = null,
  institutionCnpj = null,
  agency = null,
  accountNumber = null,
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("update_financial_bank_account", {
    p_tenant_id: tenantId,
    p_account_id: accountId,
    p_name: name,
    p_account_kind: accountKind,
    p_is_default: isDefault,
    p_bank_code: bankCode,
    p_institution_cnpj: institutionCnpj,
    p_agency: agency,
    p_account_number: accountNumber,
  });
  if (error) throw error;
  return data;
}

export async function archiveBankAccount({ tenantId, accountId }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("archive_financial_bank_account", {
    p_tenant_id: tenantId,
    p_account_id: accountId,
  });
  if (error) throw error;
  return data;
}

export async function updateFinancialAccountName({ tenantId, code, name }) {
  if (!tenantId) throw new Error("Loja não identificada.");
  const { data, error } = await supabase.rpc("update_financial_account_name", {
    p_tenant_id: tenantId,
    p_code: code,
    p_name: name,
  });
  if (error) throw error;
  return data;
}

// --- FASE 2: CONCILIAÇÃO BANCÁRIA, TAXAS DE CARTÃO & RECORRÊNCIAS ---

export async function fetchReconcilableEntries(tenantId, { startDate, endDate } = {}) {
  assertSupabaseTenant(tenantId);
  let query = supabase
    .from("financial_entries")
    .select(
      "id, entry_type, status, description, category, amount, account_code, account_id, due_date, paid_at, is_reconciled, reconciled_at, counterparty"
    )
    .eq("tenant_id", tenantId)
    .eq("status", "paid")
    .order("paid_at", { ascending: false })
    .limit(500);

  if (startDate) query = query.gte("due_date", startDate);
  if (endDate) query = query.lte("due_date", endDate);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function toggleEntryReconciled({ tenantId, entryId, reconciled }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_entries")
    .update({
      is_reconciled: Boolean(reconciled),
      reconciled_at: reconciled ? new Date().toISOString() : null,
    })
    .eq("id", entryId)
    .eq("tenant_id", tenantId)
    .select("id, is_reconciled, reconciled_at")
    .single();
  if (error) throw error;
  return data;
}

export const DEFAULT_CARD_RULES = [
  { method_key: "pix", label: "PIX (Maquininha / Online)", fee_percent: 0.99, settlement_days: 0 },
  { method_key: "debito", label: "Cartão de Débito", fee_percent: 1.49, settlement_days: 1 },
  { method_key: "credito", label: "Cartão de Crédito", fee_percent: 3.49, settlement_days: 30 },
  { method_key: "vr", label: "Vale-Refeição / Alimentação", fee_percent: 6.5, settlement_days: 30 },
];

export async function fetchCardRules(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_card_rules")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("method_key", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertCardRule({
  tenantId,
  methodKey,
  label,
  feePercent,
  settlementDays,
  targetAccountCode = "bank",
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_card_rules")
    .upsert(
      {
        tenant_id: tenantId,
        method_key: methodKey,
        label,
        fee_percent: Number(feePercent || 0),
        settlement_days: Number(settlementDays || 0),
        target_account_code: targetAccountCode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,method_key" }
    )
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function fetchRecurringRules(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_recurring_rules")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("day_of_month", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createRecurringRule({
  tenantId,
  entryType = "expense",
  description,
  category = "Outras Despesas",
  amount,
  accountCode = "bank",
  bankAccountId = null,
  dayOfMonth = 10,
  counterparty = null,
}) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_recurring_rules")
    .insert({
      tenant_id: tenantId,
      entry_type: entryType,
      description: String(description || "").trim(),
      category,
      amount: Number(amount || 0),
      account_code: accountCode,
      bank_account_id: bankAccountId || null,
      day_of_month: Math.min(28, Math.max(1, Number(dayOfMonth || 10))),
      counterparty: counterparty || null,
      is_active: true,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function toggleRecurringRule({ tenantId, ruleId, isActive }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_recurring_rules")
    .update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() })
    .eq("id", ruleId)
    .eq("tenant_id", tenantId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteRecurringRule({ tenantId, ruleId }) {
  assertSupabaseTenant(tenantId);
  const { error } = await supabase
    .from("financial_recurring_rules")
    .delete()
    .eq("id", ruleId)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

export async function generateDueRecurringEntries(tenantId, targetMonthKey) {
  assertSupabaseTenant(tenantId);
  const rules = await fetchRecurringRules(tenantId);
  const pendingRules = rules.filter(
    (r) => r.is_active && r.last_generated_month !== targetMonthKey
  );
  if (pendingRules.length === 0) return { created: 0 };

  let created = 0;
  for (const r of pendingRules) {
    const dayStr = String(Math.min(28, Math.max(1, Number(r.day_of_month || 10)))).padStart(2, "0");
    const dueDate = `${targetMonthKey}-${dayStr}`;
    await createFinancialEntry({
      tenantId,
      entryType: r.entry_type,
      description: `${r.description} (Fixa ${targetMonthKey.split("-").reverse().join("/")})`,
      category: r.category,
      amount: Number(r.amount || 0),
      accountCode: r.account_code || "bank",
      accountId: r.bank_account_id || null,
      status: "pending",
      dueDate,
      counterparty: r.counterparty || null,
      sourceType: "recurring",
      sourceId: r.id,
    });
    await supabase
      .from("financial_recurring_rules")
      .update({ last_generated_month: targetMonthKey, updated_at: new Date().toISOString() })
      .eq("id", r.id)
      .eq("tenant_id", tenantId);
    created += 1;
  }

  return { created };
}

// --- FASE 3: CENTROS DE CUSTO, PLANO DE CONTAS, ORÇAMENTO & AUDITORIA ---

export async function fetchCostCenters(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_cost_centers")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createCostCenter({ tenantId, name }) {
  assertSupabaseTenant(tenantId);
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Informe o nome do centro de custo.");
  const { data, error } = await supabase
    .from("financial_cost_centers")
    .insert({ tenant_id: tenantId, name: trimmed, is_active: true })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCostCenter({ tenantId, id }) {
  assertSupabaseTenant(tenantId);
  const { error } = await supabase
    .from("financial_cost_centers")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

export async function assignEntryCostCenter({ tenantId, entryId, costCenterId }) {
  assertSupabaseTenant(tenantId);
  if (!entryId || !costCenterId) return;
  const { error } = await supabase
    .from("financial_entries")
    .update({ cost_center_id: costCenterId })
    .eq("id", entryId)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

export async function fetchCustomCategories(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_categories")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createCustomCategory({ tenantId, name, entryType = "expense" }) {
  assertSupabaseTenant(tenantId);
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Informe o nome da categoria.");
  const { data, error } = await supabase
    .from("financial_categories")
    .insert({ tenant_id: tenantId, name: trimmed, entry_type: entryType })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCustomCategory({ tenantId, id }) {
  assertSupabaseTenant(tenantId);
  const { error } = await supabase
    .from("financial_categories")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

// --- EQUIPE & FOLHA DE PAGAMENTO ---

export const PAYROLL_FREQUENCIES = [
  { id: "monthly", label: "Mensal" },
  { id: "biweekly", label: "Quinzenal" },
  { id: "weekly", label: "Semanal" },
  { id: "daily", label: "Diária / Freelancer" },
];

export async function fetchEmployeesPayroll(tenantId, monthKey) {
  assertSupabaseTenant(tenantId);
  const [y, m] = String(monthKey || "").split("-").map(Number);
  const startStr = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const endStr = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const [empRes, advRes, entriesRes, usersRes] = await Promise.all([
    supabase
      .from("financial_employees")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("financial_employee_advances")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("competence_month", monthKey)
      .order("paid_at", { ascending: false }),
    supabase
      .from("financial_entries")
      .select("id, source_id, status, amount, due_date, paid_at, account_id, account_code")
      .eq("tenant_id", tenantId)
      .eq("source_type", "payroll")
      .gte("due_date", startStr)
      .lte("due_date", endStr),
    supabase
      .from("admin_users")
      .select("id, username, role, active")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .order("username", { ascending: true }),
  ]);

  if (empRes.error) throw empRes.error;
  if (advRes.error) throw advRes.error;
  if (entriesRes.error) throw entriesRes.error;

  return {
    employees: empRes.data || [],
    advances: advRes.data || [],
    payrollEntries: entriesRes.data || [],
    adminUsers: usersRes.data || [],
  };
}

export async function upsertEmployee({
  tenantId,
  id = null,
  adminUserId = null,
  name,
  roleTitle = "Colaborador",
  pixKey = null,
  paymentFrequency = "monthly",
  baseSalary = 0,
  payDay = 5,
  costCenterId = null,
  defaultAccountId = null,
}) {
  assertSupabaseTenant(tenantId);
  const payload = {
    tenant_id: tenantId,
    admin_user_id: adminUserId || null,
    name: String(name || "").trim(),
    role_title: String(roleTitle || "Colaborador").trim(),
    pix_key: pixKey ? String(pixKey).trim() : null,
    payment_frequency: paymentFrequency || "monthly",
    base_salary: Number(baseSalary || 0),
    pay_day: Math.min(28, Math.max(1, Number(payDay || 5))),
    cost_center_id: costCenterId || null,
    default_account_id: defaultAccountId || null,
    updated_at: new Date().toISOString(),
  };

  if (id) {
    const { data, error } = await supabase
      .from("financial_employees")
      .update(payload)
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("financial_employees")
    .insert(payload)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function archiveEmployee({ tenantId, employeeId }) {
  assertSupabaseTenant(tenantId);
  const { error } = await supabase
    .from("financial_employees")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", employeeId)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

export async function issueEmployeeAdvance({
  tenantId,
  employee,
  competenceMonth,
  amount,
  accountCode = "drawer",
  accountId = null,
  paidAt,
  notes = "",
}) {
  assertSupabaseTenant(tenantId);
  const cleanAmount = Number(amount || 0);
  if (cleanAmount <= 0) throw new Error("Informe um valor maior que zero para o vale.");

  const createdEntry = await createFinancialEntry({
    tenantId,
    entryType: "expense",
    description: notes.trim()
      ? `Vale (${notes.trim()}) - ${employee.name}`
      : `Vale / Adiantamento - ${employee.name}`,
    category: "Salários / Equipe",
    amount: cleanAmount,
    accountCode,
    accountId: accountId || null,
    status: "paid",
    dueDate: paidAt,
    counterparty: employee.name,
    costCenterId: employee.cost_center_id || null,
    sourceType: "payroll_advance",
    sourceId: employee.id,
    paymentMethod: suggestPaymentMethod(accountCode, "payroll_advance"),
  });

  const entryId = createdEntry?.entry?.id || createdEntry?.id || null;
  const { data, error } = await supabase
    .from("financial_employee_advances")
    .insert({
      tenant_id: tenantId,
      employee_id: employee.id,
      competence_month: competenceMonth,
      amount: cleanAmount,
      notes: notes.trim() || null,
      financial_entry_id: entryId,
      paid_at: paidAt,
    })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function generateMonthlyPayroll({ tenantId, monthKey }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase.rpc("generate_monthly_payroll", {
    p_tenant_id: tenantId,
    p_month_key: monthKey,
  });
  if (error) throw error;
  return data;
}


export async function fetchBudgets(tenantId) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_budgets")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("category", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function upsertBudget({ tenantId, category, monthlyLimit }) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_budgets")
    .upsert(
      {
        tenant_id: tenantId,
        category,
        monthly_limit: Math.max(0, Number(monthlyLimit || 0)),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,category" }
    )
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBudget({ tenantId, id }) {
  assertSupabaseTenant(tenantId);
  const { error } = await supabase
    .from("financial_budgets")
    .delete()
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) throw error;
}

export async function fetchFinancialAuditLogs(tenantId, limit = 100) {
  assertSupabaseTenant(tenantId);
  const { data, error } = await supabase
    .from("financial_audit_logs")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}



