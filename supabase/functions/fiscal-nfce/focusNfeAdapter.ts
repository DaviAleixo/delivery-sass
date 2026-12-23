/**
 * Adapter desacoplado para a API Focus NFe (v2).
 * Para trocar de provedor no futuro (ex: Notaas, PlugNotas), basta criar outro adapter
 * mantendo o mesmo contrato de retorno normalizado.
 */

export interface NormalizedNfceResult {
  status: "processing" | "authorized" | "error" | "canceled";
  invoice_number?: number | null;
  serie?: number | null;
  access_key?: string | null;
  protocol?: string | null;
  xml_url?: string | null;
  danfe_url?: string | null;
  qrcode_url?: string | null;
  error_message?: string | null;
  raw_response?: any;
}

export function getFocusBaseUrl(environment: string): string {
  return environment === "producao"
    ? "https://api.focusnfe.com.br"
    : "https://homologacao.focusnfe.com.br";
}

function buildBasicAuth(token: string): string {
  return `Basic ${btoa(`${token}:`)}`;
}

function normalizeFocusNfceResponse(data: any, baseUrl: string): NormalizedNfceResult {
  const focusStatus = String(data?.status || "").toLowerCase();

  let status: NormalizedNfceResult["status"] = "processing";
  if (focusStatus === "autorizado") status = "authorized";
  else if (focusStatus === "cancelado") status = "canceled";
  else if (focusStatus === "erro_autorizacao" || focusStatus === "denegado") status = "error";

  const resolveUrl = (path?: string | null) => {
    if (!path) return null;
    if (String(path).startsWith("http")) return String(path);
    return `${baseUrl}${String(path).startsWith("/") ? "" : "/"}${path}`;
  };

  return {
    status,
    invoice_number: data?.numero ? Number(data.numero) : null,
    serie: data?.serie ? Number(data.serie) : null,
    access_key: data?.chave_nfe || null,
    protocol: data?.protocolo || null,
    xml_url: resolveUrl(data?.caminho_xml_nota_fiscal),
    danfe_url: resolveUrl(data?.caminho_danfe),
    qrcode_url: data?.qrcode_url || null,
    error_message:
      status === "error"
        ? data?.mensagem_sefaz || data?.mensagem || "Erro ao autorizar NFC-e na SEFAZ."
        : null,
    raw_response: data,
  };
}

export async function upsertFocusCompany({
  masterToken,
  config,
  pfxBase64,
  pfxPassword,
}: {
  masterToken: string;
  config: any;
  pfxBase64?: string | null;
  pfxPassword?: string | null;
}) {
  if (!masterToken) {
    throw new Error(
      "FOCUS_NFE_MASTER_TOKEN não configurado nos Secrets do Supabase."
    );
  }

  const baseUrl = "https://api.focusnfe.com.br";
  const cleanCnpj = String(config.cnpj || "").replace(/\D/g, "");
  if (cleanCnpj.length !== 14) {
    throw new Error("CNPJ inválido (precisa ter 14 dígitos).");
  }

  const body: Record<string, any> = {
    nome: config.razao_social || config.nome_fantasia || "Empresa",
    nome_fantasia: config.nome_fantasia || config.razao_social || "Empresa",
    cnpj: cleanCnpj,
    inscricao_estadual: String(config.ie || "").replace(/\D/g, ""),
    regime_tributario: Number(config.regime_tributario || 1),
    logradouro: config.logradouro || "",
    numero: config.numero || "S/N",
    bairro: config.bairro || "",
    municipio: config.municipio || "",
    uf: String(config.uf || "").toUpperCase(),
    cep: String(config.cep || "").replace(/\D/g, ""),
    habilita_nfce: true,
    serie_nfce_homologacao: Number(config.nfce_serie || 1),
    proximo_numero_nfce_homologacao: Number(config.nfce_next_number || 1),
    serie_nfce_producao: Number(config.nfce_serie || 1),
    proximo_numero_nfce_producao: Number(config.nfce_next_number || 1),
  };

  if (config.csc_id && config.csc_token) {
    body.id_token_nfce_homologacao = String(config.csc_id).trim();
    body.csc_nfce_homologacao = String(config.csc_token).trim();
    body.id_token_nfce_producao = String(config.csc_id).trim();
    body.csc_nfce_producao = String(config.csc_token).trim();
  }

  if (pfxBase64 && pfxPassword) {
    body.arquivo_certificado_base64 = pfxBase64;
    body.senha_certificado = pfxPassword;
  }

  const hasCompanyId = Boolean(config.focus_company_id);
  const endpoint = hasCompanyId
    ? `${baseUrl}/v2/empresas/${encodeURIComponent(config.focus_company_id)}`
    : `${baseUrl}/v2/empresas`;

  const res = await fetch(endpoint, {
    method: hasCompanyId ? "PUT" : "POST",
    headers: {
      Authorization: buildBasicAuth(masterToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.mensagem || data?.erros?.[0]?.mensagem || `Erro Focus NFe (${res.status}) ao sincronizar empresa.`
    );
  }

  return {
    focus_company_id: String(data?.id || config.focus_company_id || cleanCnpj),
    focus_token_homolog: data?.token_homologacao || config.focus_token_homolog || null,
    focus_token_prod: data?.token_producao || config.focus_token_prod || null,
    certificate_valid_until: data?.certificado_valido_ate
      ? String(data.certificado_valido_ate).slice(0, 10)
      : config.certificate_valid_until || null,
  };
}

export async function emitFocusNfce({
  companyToken,
  environment,
  referenceId,
  payload,
}: {
  companyToken: string;
  environment: string;
  referenceId: string;
  payload: Record<string, any>;
}): Promise<NormalizedNfceResult> {
  const baseUrl = getFocusBaseUrl(environment);
  const res = await fetch(
    `${baseUrl}/v2/nfce?ref=${encodeURIComponent(referenceId)}`,
    {
      method: "POST",
      headers: {
        Authorization: buildBasicAuth(companyToken),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 400 && res.status !== 422) {
    throw new Error(data?.mensagem || `Erro Focus NFe (${res.status}) ao emitir NFC-e.`);
  }

  if (!res.ok) {
    return {
      status: "error",
      error_message:
        data?.mensagem ||
        data?.erros?.map((e: any) => e.mensagem).join(" | ") ||
        "Rejeição na validação da NFC-e.",
      raw_response: data,
    };
  }

  return normalizeFocusNfceResponse(data, baseUrl);
}

export async function checkFocusNfce({
  companyToken,
  environment,
  referenceId,
}: {
  companyToken: string;
  environment: string;
  referenceId: string;
}): Promise<NormalizedNfceResult> {
  const baseUrl = getFocusBaseUrl(environment);
  const res = await fetch(
    `${baseUrl}/v2/nfce/${encodeURIComponent(referenceId)}?completa=1`,
    {
      method: "GET",
      headers: {
        Authorization: buildBasicAuth(companyToken),
      },
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.mensagem || `Erro Focus NFe (${res.status}) ao consultar NFC-e.`);
  }

  return normalizeFocusNfceResponse(data, baseUrl);
}

export async function cancelFocusNfce({
  companyToken,
  environment,
  referenceId,
  justificativa,
}: {
  companyToken: string;
  environment: string;
  referenceId: string;
  justificativa: string;
}): Promise<NormalizedNfceResult> {
  const baseUrl = getFocusBaseUrl(environment);
  const res = await fetch(`${baseUrl}/v2/nfce/${encodeURIComponent(referenceId)}`, {
    method: "DELETE",
    headers: {
      Authorization: buildBasicAuth(companyToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ justificativa }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.mensagem || `Erro Focus NFe (${res.status}) ao cancelar NFC-e.`);
  }

  return {
    status: "canceled",
    raw_response: data,
  };
}
