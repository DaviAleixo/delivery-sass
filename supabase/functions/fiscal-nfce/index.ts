import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  upsertFocusCompany,
  emitFocusNfce,
  checkFocusNfce,
  cancelFocusNfce,
} from "./focusNfeAdapter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: any, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function mapPaymentMethodToSefaz(method: string): string {
  const m = String(method || "").toLowerCase();
  if (m.includes("dinheiro") || m === "cash") return "01";
  if (m.includes("credito") || m.includes("crédito") || m === "credit") return "03";
  if (m.includes("debito") || m.includes("débito") || m === "debit") return "04";
  if (m.includes("pix")) return "17";
  if (m.includes("vale") || m.includes("voucher") || m.includes("vr") || m.includes("va")) return "10";
  return "99";
}

async function authorizeTenantUser(req: Request, supabaseAdmin: any, tenantId: string) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Autenticação obrigatória.");

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
  if (userErr || !userData?.user) throw new Error("Sessão inválida.");

  const { data: member } = await supabaseAdmin
    .from("tenant_admins")
    .select("tenant_id, role, is_active")
    .eq("user_id", userData.user.id)
    .eq("is_active", true)
    .maybeSingle();

  const isSuperAdmin = member?.role === "super_admin";
  const isTenantAdmin = member?.tenant_id === tenantId;
  if (!isSuperAdmin && !isTenantAdmin) {
    throw new Error("Acesso negado para esta loja.");
  }

  return userData.user;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Supabase env vars missing" }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();
    const { action, tenantId } = body || {};

    if (!tenantId) {
      return jsonResponse({ error: "tenantId obrigatório." }, 400);
    }

    await authorizeTenantUser(req, supabaseAdmin, tenantId);

    const { data: config, error: cfgErr } = await supabaseAdmin
      .from("tenant_fiscal_configs")
      .select("*")
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (cfgErr) throw new Error(cfgErr.message);

    // 1. Sincronizar empresa e certificado A1 na Focus NFe
    if (action === "sync_company") {
      if (!config) {
        return jsonResponse({ error: "Salve a configuração fiscal antes de sincronizar." }, 400);
      }

      const masterToken = Deno.env.get("FOCUS_NFE_MASTER_TOKEN") || "";
      const syncResult = await upsertFocusCompany({
        masterToken,
        config,
        pfxBase64: body.pfxBase64 || null,
        pfxPassword: body.pfxPassword || null,
      });

      const updatePayload: Record<string, any> = {
        focus_company_id: syncResult.focus_company_id,
        focus_token_homolog: syncResult.focus_token_homolog,
        focus_token_prod: syncResult.focus_token_prod,
        certificate_valid_until: syncResult.certificate_valid_until,
        updated_at: new Date().toISOString(),
      };
      if (body.pfxBase64 && body.pfxPassword) {
        updatePayload.certificate_uploaded = true;
      }

      const { data: updated, error: updErr } = await supabaseAdmin
        .from("tenant_fiscal_configs")
        .update(updatePayload)
        .eq("tenant_id", tenantId)
        .select("*")
        .single();

      if (updErr) throw new Error(updErr.message);
      return jsonResponse({ success: true, config: updated });
    }

    if (!config || !config.fiscal_enabled) {
      return jsonResponse({ error: "Módulo fiscal não está ativado para esta loja." }, 400);
    }

    const environment = config.environment || "homologacao";
    const isSimulation = environment === "simulacao";
    const companyToken =
      environment === "producao" ? config.focus_token_prod : config.focus_token_homolog;

    if (!isSimulation && !companyToken) {
      return jsonResponse(
        {
          error: `Token de ${environment} não encontrado. Sincronize a empresa na aba Fiscal das Configurações.`,
        },
        400
      );
    }

    // 2. Emitir NFC-e para um pedido
    if (action === "emit_nfce") {
      const { orderId, customerCpf } = body;
      if (!orderId) return jsonResponse({ error: "orderId obrigatório." }, 400);

      const { data: order, error: orderErr } = await supabaseAdmin
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .eq("tenant_id", tenantId)
        .single();

      if (orderErr || !order) {
        return jsonResponse({ error: "Pedido não encontrado." }, 404);
      }

      const rawItems = Array.isArray(order.items) ? order.items : [];
      if (rawItems.length === 0) {
        return jsonResponse({ error: "Pedido sem itens para emitir NFC-e." }, 400);
      }

      const productIds = rawItems
        .map((it: any) => String(it.product_id || it.id || "").trim())
        .filter(Boolean);

      const { data: dbProducts } = await supabaseAdmin
        .from("products")
        .select("id, name, unit, ncm, cest, cfop, csosn, origin, cst_pis, aliq_pis, cst_cofins, aliq_cofins")
        .eq("tenant_id", tenantId)
        .in("id", productIds);

      const prodMap = new Map<string, any>();
      for (const p of dbProducts || []) prodMap.set(String(p.id), p);

      const isSimples = Number(config.regime_tributario || 1) !== 3;
      const itemsPayload = rawItems.map((it: any, idx: number) => {
        const prod = prodMap.get(String(it.product_id || it.id || "")) || {};
        const qty = Number(it.quantity ?? it.qty ?? 1) || 1;
        const totalItem = Number(it.total ?? it.subtotal ?? Number(it.price || 0) * qty);
        const unitPrice = qty > 0 ? Number((totalItem / qty).toFixed(4)) : 0;

        const itemObj: Record<string, any> = {
          numero_item: idx + 1,
          codigo_produto: String(prod.id || it.product_id || it.id || `ITEM-${idx + 1}`),
          descricao: String(prod.name || it.name || "Produto").slice(0, 120),
          codigo_ncm: String(prod.ncm || "21069090").replace(/\D/g, "").padEnd(8, "0").slice(0, 8),
          cfop: String(prod.cfop || "5102").replace(/\D/g, "") || "5102",
          unidade_comercial: prod.unit || "UN",
          quantidade_comercial: qty,
          valor_unitario_comercial: unitPrice,
          valor_bruto: Number(totalItem.toFixed(2)),
          unidade_tributavel: prod.unit || "UN",
          quantidade_tributavel: qty,
          valor_unitario_tributavel: unitPrice,
          icms_origem: Number(prod.origin ?? 0),
          icms_situacao_tributaria: String(prod.csosn || (isSimples ? "102" : "00")),
          pis_situacao_tributaria: String(prod.cst_pis || (isSimples ? "49" : "01")),
          cofins_situacao_tributaria: String(prod.cst_cofins || (isSimples ? "49" : "01")),
        };

        if (prod.cest) itemObj.cest = String(prod.cest).replace(/\D/g, "");
        if (Number(prod.aliq_pis || 0) > 0) itemObj.pis_aliquota_porcentual = Number(prod.aliq_pis);
        if (Number(prod.aliq_cofins || 0) > 0) itemObj.cofins_aliquota_porcentual = Number(prod.aliq_cofins);

        return itemObj;
      });

      const totalOrder = Number(order.total_amount ?? order.total ?? 0);
      const deliveryFee = Number(order.delivery_fee || 0);
      const discount = Number(order.discount_amount ?? order.discount ?? 0) + Number(order.cashback_discount || 0);
      const referenceId = `pm_nfce_${order.id}_${Date.now()}`;

      const nfcePayload: Record<string, any> = {
        data_emissao: new Date().toISOString(),
        presenca_comprador: order.order_type === "delivery" ? 4 : 1,
        modalidade_frete: 9,
        local_destino: 1,
        finalidade_emissao: 1,
        natureza_operacao: "VENDA AO CONSUMIDOR",
        items: itemsPayload,
        formas_pagamento: [
          {
            forma_pagamento: mapPaymentMethodToSefaz(order.payment_method),
            valor_pagamento: Number(totalOrder.toFixed(2)),
          },
        ],
      };

      if (deliveryFee > 0) nfcePayload.valor_frete = Number(deliveryFee.toFixed(2));
      if (discount > 0) nfcePayload.valor_desconto = Number(discount.toFixed(2));

      const cleanCpf = String(customerCpf || "").replace(/\D/g, "");
      if (cleanCpf.length === 11) {
        nfcePayload.cpf_destinatario = cleanCpf;
      }

      const result = isSimulation
        ? {
            status: "authorized",
            invoice_number: Number(config.nfce_next_number || 1),
            serie: Number(config.nfce_serie || 1),
            access_key: `31${new Date().toISOString().slice(2, 4)}${new Date().toISOString().slice(5, 7)}${String(config.cnpj || "00000000000100").replace(/\D/g, "").padEnd(14, "0").slice(0, 14)}65${String(config.nfce_serie || 1).padStart(3, "0")}${String(config.nfce_next_number || 1).padStart(9, "0")}1${String(Date.now()).slice(-9)}`.slice(0, 44),
            protocol: `SIM${String(Date.now()).slice(-12)}`,
            xml_url: null,
            danfe_url: null,
            qrcode_url: null,
            error_message: null,
            raw_response: { simulated: true, payload: nfcePayload },
          }
        : await emitFocusNfce({
            companyToken,
            environment,
            referenceId,
            payload: nfcePayload,
          });

      const { data: invoiceRow, error: invErr } = await supabaseAdmin
        .from("fiscal_invoices")
        .insert({
          tenant_id: tenantId,
          order_id: String(order.id),
          model: "65",
          environment,
          provider: "focus_nfe",
          reference_id: referenceId,
          status: result.status,
          invoice_number: result.invoice_number,
          serie: result.serie || Number(config.nfce_serie || 1),
          access_key: result.access_key,
          protocol: result.protocol,
          xml_url: result.xml_url,
          danfe_url: result.danfe_url,
          qrcode_url: result.qrcode_url,
          error_message: result.error_message,
          raw_response: result.raw_response,
        })
        .select("*")
        .single();

      if (invErr) throw new Error(invErr.message);

      if (result.status === "authorized" || result.status === "processing") {
        await supabaseAdmin
          .from("tenant_fiscal_configs")
          .update({
            nfce_next_number: Number(config.nfce_next_number || 1) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("tenant_id", tenantId);
      }

      return jsonResponse({ success: result.status !== "error", invoice: invoiceRow });
    }

    // 3. Consultar status de uma NFC-e em processamento
    if (action === "check_nfce") {
      const { invoiceId } = body;
      const { data: inv, error: invErr } = await supabaseAdmin
        .from("fiscal_invoices")
        .select("*")
        .eq("id", invoiceId)
        .eq("tenant_id", tenantId)
        .single();

      if (invErr || !inv) return jsonResponse({ error: "Nota fiscal não encontrada." }, 404);

      const result = await checkFocusNfce({
        companyToken,
        environment: inv.environment,
        referenceId: inv.reference_id,
      });

      const { data: updated, error: updErr } = await supabaseAdmin
        .from("fiscal_invoices")
        .update({
          status: result.status,
          invoice_number: result.invoice_number ?? inv.invoice_number,
          serie: result.serie ?? inv.serie,
          access_key: result.access_key ?? inv.access_key,
          protocol: result.protocol ?? inv.protocol,
          xml_url: result.xml_url ?? inv.xml_url,
          danfe_url: result.danfe_url ?? inv.danfe_url,
          qrcode_url: result.qrcode_url ?? inv.qrcode_url,
          error_message: result.error_message,
          raw_response: result.raw_response,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inv.id)
        .select("*")
        .single();

      if (updErr) throw new Error(updErr.message);
      return jsonResponse({ success: true, invoice: updated });
    }

    // 4. Cancelar NFC-e autorizada
    if (action === "cancel_nfce") {
      const { invoiceId, justificativa } = body;
      if (!justificativa || String(justificativa).trim().length < 15) {
        return jsonResponse({ error: "Justificativa precisa ter pelo menos 15 caracteres." }, 400);
      }

      const { data: inv, error: invErr } = await supabaseAdmin
        .from("fiscal_invoices")
        .select("*")
        .eq("id", invoiceId)
        .eq("tenant_id", tenantId)
        .single();

      if (invErr || !inv) return jsonResponse({ error: "Nota fiscal não encontrada." }, 404);

      const result = await cancelFocusNfce({
        companyToken,
        environment: inv.environment,
        referenceId: inv.reference_id,
        justificativa: String(justificativa).trim(),
      });

      const { data: updated, error: updErr } = await supabaseAdmin
        .from("fiscal_invoices")
        .update({
          status: result.status,
          raw_response: result.raw_response,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inv.id)
        .select("*")
        .single();

      if (updErr) throw new Error(updErr.message);
      return jsonResponse({ success: true, invoice: updated });
    }

    return jsonResponse({ error: `Ação desconhecida: ${action}` }, 400);
  } catch (err: any) {
    console.error("[fiscal-nfce] Error:", err);
    return jsonResponse({ error: err?.message || "Erro interno no módulo fiscal." }, 400);
  }
});
