import { supabase } from "@/lib/supabase";

/**
 * Busca a configuracao fiscal da loja em tenant_fiscal_configs.
 */
export async function fetchTenantFiscalConfig(tenantId) {
  if (!tenantId) return null;

  const { data, error } = await supabase
    .from("tenant_fiscal_configs")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Erro ao carregar configuracao fiscal.");
  }

  return data || null;
}

/**
 * Salva os dados cadastrais fiscais da loja (CNPJ, IE, CSC, Serie, Endereco).
 */
export async function saveTenantFiscalConfig(tenantId, payload) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");

  const row = {
    tenant_id: tenantId,
    fiscal_enabled: Boolean(payload.fiscal_enabled),
    provider: payload.provider || "focus_nfe",
    environment: ["simulacao", "homologacao", "producao"].includes(payload.environment)
      ? payload.environment
      : "homologacao",
    auto_emit_on_sale: Boolean(payload.auto_emit_on_sale),
    cnpj: String(payload.cnpj || "").replace(/\D/g, ""),
    ie: String(payload.ie || "").replace(/\D/g, ""),
    razao_social: String(payload.razao_social || "").trim(),
    nome_fantasia: String(payload.nome_fantasia || "").trim(),
    regime_tributario: Number(payload.regime_tributario || 1),
    csc_id: String(payload.csc_id || "").trim(),
    csc_token: String(payload.csc_token || "").trim(),
    nfce_serie: Math.max(1, Number(payload.nfce_serie || 1)),
    nfce_next_number: Math.max(1, Number(payload.nfce_next_number || 1)),
    logradouro: String(payload.logradouro || "").trim(),
    numero: String(payload.numero || "").trim(),
    bairro: String(payload.bairro || "").trim(),
    municipio: String(payload.municipio || "").trim(),
    uf: String(payload.uf || "").trim().toUpperCase().slice(0, 2),
    cep: String(payload.cep || "").replace(/\D/g, ""),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("tenant_fiscal_configs")
    .upsert(row, { onConflict: "tenant_id" })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message || "Erro ao salvar configuracao fiscal.");
  }

  return data;
}

async function invokeFiscalFunction(body) {
  const { data, error } = await supabase.functions.invoke("fiscal-nfce", {
    body,
  });

  if (error) {
    throw new Error(error.message || "Falha ao comunicar com modulo fiscal.");
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

/**
 * Sincroniza empresa e Certificado A1 (.pfx) na Focus NFe via Edge Function.
 */
export async function syncFiscalCompanyWithProvider({
  tenantId,
  pfxBase64 = null,
  pfxPassword = null,
}) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  return invokeFiscalFunction({
    action: "sync_company",
    tenantId,
    pfxBase64,
    pfxPassword,
  });
}

/**
 * Gera chave de acesso simulada (44 digitos) e grava NFC-e de demonstracao
 * caso a Edge Function ainda nao esteja publicada no ambiente local.
 */
async function emitSimulatedNfceFallback({ tenantId, orderId, customerCpf = null }) {
  const cfg = await fetchTenantFiscalConfig(tenantId);
  if (!cfg || !cfg.fiscal_enabled) {
    throw new Error("Módulo fiscal não está ativado para esta loja.");
  }
  if (cfg.environment !== "simulacao") {
    throw new Error(
      "Edge Function 'fiscal-nfce' não publicada em Homologação. Use o ambiente 'Simulação' para testar localmente sem deploy."
    );
  }

  const nextNumber = Math.max(1, Number(cfg.nfce_next_number || 1));
  const serie = Math.max(1, Number(cfg.nfce_serie || 1));
  const cleanCnpj = String(cfg.cnpj || "00000000000100").replace(/\D/g, "").padEnd(14, "0").slice(0, 14);
  const now = new Date();
  const aamm = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const accessKey = `31${aamm}${cleanCnpj}65${String(serie).padStart(3, "0")}${String(nextNumber).padStart(9, "0")}1${String(Date.now()).slice(-9)}`.slice(0, 44);
  const referenceId = `pm_sim_nfce_${orderId}_${Date.now()}`;

  const { data: invoice, error: insErr } = await supabase
    .from("fiscal_invoices")
    .insert({
      tenant_id: tenantId,
      order_id: String(orderId),
      model: "65",
      environment: "simulacao",
      provider: "simulacao",
      reference_id: referenceId,
      status: "authorized",
      invoice_number: nextNumber,
      serie,
      access_key: accessKey,
      protocol: `SIM${String(Date.now()).slice(-12)}`,
      raw_response: {
        simulated: true,
        customer_cpf: customerCpf || null,
      },
    })
    .select("*")
    .single();

  if (insErr) {
    throw new Error(insErr.message || "Erro ao registrar NFC-e simulada.");
  }

  await supabase
    .from("tenant_fiscal_configs")
    .update({
      nfce_next_number: nextNumber + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId);

  return { success: true, invoice };
}

/**
 * Emite NFC-e (modelo 65) para um pedido especifico.
 */
export async function emitOrderNfce({ tenantId, orderId, customerCpf = null }) {
  if (!tenantId || !orderId) throw new Error("tenantId e orderId obrigatorios.");
  try {
    return await invokeFiscalFunction({
      action: "emit_nfce",
      tenantId,
      orderId: String(orderId),
      customerCpf,
    });
  } catch (err) {
    const cfg = await fetchTenantFiscalConfig(tenantId).catch(() => null);
    if (cfg?.environment === "simulacao") {
      return emitSimulatedNfceFallback({ tenantId, orderId, customerCpf });
    }
    throw err;
  }
}

/**
 * Atualiza o status de uma NFC-e em processamento.
 */
export async function checkNfceStatus({ tenantId, invoiceId }) {
  if (!tenantId || !invoiceId) throw new Error("tenantId e invoiceId obrigatorios.");
  return invokeFiscalFunction({
    action: "check_nfce",
    tenantId,
    invoiceId,
  });
}

/**
 * Cancela uma NFC-e autorizada (justificativa >= 15 caracteres).
 */
export async function cancelNfce({ tenantId, invoiceId, justificativa }) {
  if (!tenantId || !invoiceId) throw new Error("tenantId e invoiceId obrigatorios.");
  return invokeFiscalFunction({
    action: "cancel_nfce",
    tenantId,
    invoiceId,
    justificativa,
  });
}

/**
 * Lista notas fiscais emitidas pela loja (ou de um pedido especifico).
 */
export async function fetchFiscalInvoices(tenantId, { orderId = null, limit = 50 } = {}) {
  if (!tenantId) return [];

  let query = supabase
    .from("fiscal_invoices")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (orderId) {
    query = query.eq("order_id", String(orderId));
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "Erro ao carregar notas fiscais.");
  }

  return data || [];
}
