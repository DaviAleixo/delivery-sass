/**
 * Serviço de Integração com Mercado Pago (via Supabase Edge Function)
 * Utiliza as credenciais próprias de cada restaurante.
 */

import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://jqwtnzdsaivbjudvjhld.supabase.co";
const MP_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/mercadopago`;

async function getAdminAuthHeaders() {
  const headers = { "Content-Type": "application/json" };
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }
    } catch {}
  }
  return headers;
}

/**
 * Valida o Access Token do restaurante junto ao Mercado Pago
 */
export async function testMercadoPagoCredentials(accessToken, tenantId = null) {
  if (!accessToken || (!accessToken.startsWith("APP_USR-") && !accessToken.startsWith("TEST-"))) {
    return {
      success: false,
      error: "O Access Token deve iniciar com APP_USR- ou TEST-",
    };
  }

  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify({
        action: "test_credentials",
        accessToken: accessToken.trim(),
        tenantId,
      }),
    });

    const data = await res.json();
    return data;
  } catch (err) {
    console.error("[Mercado Pago Service] Erro ao testar credenciais:", err);
    return {
      success: false,
      error: err.message || "Erro de conexão ao testar credenciais",
    };
  }
}

/**
 * Gera uma cobrança PIX para um pedido usando o token da loja
 */
export async function createPixPayment({
  orderId,
  orderNumber,
  amount,
  description,
  payerEmail,
  payerName,
  payerPhone,
}) {
  if (!orderId) {
    return { success: false, error: "Identificador do pedido ausente" };
  }

  const cleanPhone = String(payerPhone || "").replace(/\D/g, "");
  const fallbackEmail = cleanPhone && cleanPhone.length >= 10
    ? `pix.${cleanPhone}@vruum.com.br`
    : "pix.cliente@vruum.com.br";

  const isValidEmail = (e) =>
    typeof e === "string" &&
    !e.endsWith(".internal") &&
    !e.endsWith(".local") &&
    /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(e.trim());

  const safeEmail = isValidEmail(payerEmail) ? payerEmail.trim().toLowerCase() : fallbackEmail;

  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_pix_payment",
        orderId,
        orderNumber,
        amount,
        description,
        payerEmail: safeEmail,
        payerName,
        payerPhone: cleanPhone,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        error: data.error || "Falha ao gerar cobrança PIX",
      };
    }

    return data;
  } catch (err) {
    console.error("[Mercado Pago Service] Erro ao criar PIX:", err);
    return {
      success: false,
      error: err.message || "Erro ao conectar com o serviço de PIX",
    };
  }
}

/**
 * Consulta se o pagamento PIX foi aprovado (Polling a cada 3s no checkout)
 */
export async function checkPaymentStatus({ paymentId, orderId }) {
  if (!paymentId || !orderId) return { status: "pending", isApproved: false };

  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "check_payment_status",
        paymentId,
        orderId,
      }),
    });

    if (!res.ok) return { status: "pending", isApproved: false };
    return await res.json();
  } catch (err) {
    return { status: "pending", isApproved: false };
  }
}

/**
 * Realiza o estorno de um pagamento PIX junto ao Mercado Pago
 */
export async function refundPixPayment({ paymentId, amount, orderId = null, tenantId = null, idempotencyKey = null }) {
  if (!paymentId) {
    return {
      success: false,
      error: "Payment ID do Mercado Pago é obrigatório para o estorno",
    };
  }

  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify({
        action: "refund_payment",
        paymentId,
        orderId,
        tenantId,
        idempotencyKey: idempotencyKey || undefined,
        amount: amount ? Number(amount) : undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        error: data.error || "Falha ao processar estorno no Mercado Pago",
        details: data,
      };
    }

    return data;
  } catch (err) {
    console.error("[Mercado Pago Service] Erro ao estornar PIX:", err);
    return {
      success: false,
      error: err.message || "Erro de conexão ao estornar pagamento no Mercado Pago",
    };
  }
}

export async function createTablePixPayment({ tenantId, sessionId, tableNumber, amount, payerName, payerEmail }) {
  if (!tenantId || !amount || Number(amount) <= 0) {
    return { success: false, error: "Dados da mesa inválidos para PIX" };
  }
  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify({
        action: "create_table_pix_payment",
        tenantId,
        sessionId,
        tableNumber,
        amount,
        payerName,
        payerEmail,
      }),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      return { success: false, error: data.error || "Falha ao gerar PIX da mesa" };
    }
    return data;
  } catch (err) {
    return { success: false, error: err.message || "Erro ao conectar com o serviço de PIX" };
  }
}

export async function checkTablePixStatus({ paymentId, tenantId }) {
  if (!paymentId || !tenantId) return { status: "pending", isApproved: false };
  try {
    const res = await fetch(MP_FUNCTION_URL, {
      method: "POST",
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify({
        action: "check_table_pix_status",
        paymentId,
        tenantId,
      }),
    });
    if (!res.ok) return { status: "pending", isApproved: false };
    return await res.json();
  } catch {
    return { status: "pending", isApproved: false };
  }
}
