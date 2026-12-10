import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function requireSuperAdmin(req: Request, supabase: any) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Autenticação obrigatória.");

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData?.user) throw new Error("Token de sessão inválido.");

  const { data: member } = await supabase
    .from("tenant_admins")
    .select("tenant_id, role, is_active")
    .eq("user_id", userData.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!member || member.role !== "super_admin") {
    throw new Error("Acesso negado: restrito ao SuperAdmin.");
  }
  return member;
}

function sanitizeTenant(tenant: Record<string, any>) {
  const clone = { ...tenant };
  if (clone.payment_methods && typeof clone.payment_methods === "object") {
    const pm = { ...clone.payment_methods };
    if ("mp_access_token" in pm) pm.mp_access_token = pm.mp_access_token ? "[REDACTED]" : null;
    clone.payment_methods = pm;
  }
  return clone;
}

async function fetchTenantRows(supabase: any, table: string, tenantId: string) {
  const pageSize = 1000;
  let from = 0;
  const all: any[] = [];
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("tenant_id", tenantId)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`Erro ao ler '${table}': ${error.message}`);
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

async function upsertTenantRows(supabase: any, table: string, rows: any[], tenantId: string) {
  const safeRows = (rows || []).filter((r) => r && r.tenant_id === tenantId);
  if (safeRows.length === 0) return 0;

  const batchSize = 200;
  for (let i = 0; i < safeRows.length; i += batchSize) {
    const chunk = safeRows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict: "id" });
    if (error) throw new Error(`Erro ao restaurar '${table}': ${error.message}`);
  }
  return safeRows.length;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await requireSuperAdmin(req, supabase);

    const body = await req.json();
    const action = body?.action;
    const tenantId = body?.tenant_id;

    if (!tenantId) {
      return jsonResponse({ error: "tenant_id é obrigatório." }, 400);
    }

    if (action === "export") {
      const { data: tenant, error: tenantErr } = await supabase
        .from("tenants")
        .select("*")
        .eq("id", tenantId)
        .maybeSingle();

      if (tenantErr || !tenant) {
        return jsonResponse({ error: "Empresa não encontrada." }, 404);
      }

      const [
        categories,
        products,
        complementGroups,
        complementItems,
        productComplementGroups,
        productAdditionals,
        coupons,
        orders,
        orderItems,
        productionSectors,
        printJobs,
        shiftClosings,
        restaurantTables,
        tableSessions,
        cashbackWallets,
        cashbackTx,
      ] = await Promise.all([
        fetchTenantRows(supabase, "categories", tenantId),
        fetchTenantRows(supabase, "products", tenantId),
        fetchTenantRows(supabase, "complement_groups", tenantId),
        fetchTenantRows(supabase, "complement_items", tenantId),
        fetchTenantRows(supabase, "product_complement_groups", tenantId),
        fetchTenantRows(supabase, "product_additionals", tenantId),
        fetchTenantRows(supabase, "coupons", tenantId),
        fetchTenantRows(supabase, "orders", tenantId),
        fetchTenantRows(supabase, "order_items", tenantId),
        fetchTenantRows(supabase, "production_sectors", tenantId),
        fetchTenantRows(supabase, "print_jobs", tenantId),
        fetchTenantRows(supabase, "shift_closings", tenantId),
        fetchTenantRows(supabase, "restaurant_tables", tenantId),
        fetchTenantRows(supabase, "table_sessions", tenantId),
        fetchTenantRows(supabase, "customer_cashback_wallets", tenantId),
        fetchTenantRows(supabase, "customer_cashback_transactions", tenantId),
      ]);

      const now = new Date();
      const dateKey = now.toISOString().slice(0, 10);
      const backupPayload = {
        tenant_info: sanitizeTenant(tenant),
        exported_at: now.toISOString(),
        date_key: dateKey,
        cardapio: {
          categorias: categories,
          produtos: products,
          grupos_complementos: complementGroups,
          itens_complementos: complementItems,
          vinculos_complementos: productComplementGroups,
          adicionais: productAdditionals,
          cupons: coupons,
        },
        operacao: {
          pedidos: orders,
          itens_pedido: orderItems,
          setores_producao: productionSectors,
          jobs_impressao: printJobs,
          mesas: restaurantTables,
          sessoes_mesa: tableSessions,
          fechamentos_caixa: shiftClosings,
          carteiras_cashback: cashbackWallets,
          transacoes_cashback: cashbackTx,
        },
        metricas_resumo: {
          total_produtos: products.length,
          total_pedidos: orders.length,
        },
      };

      return jsonResponse({ success: true, backup: backupPayload });
    }

    if (action === "restore") {
      const backup = body?.backup;
      const includeOrders = Boolean(body?.include_orders);

      if (!backup?.tenant_info?.id) {
        return jsonResponse({ error: "Arquivo de backup inválido (tenant_info.id ausente)." }, 400);
      }
      if (backup.tenant_info.id !== tenantId) {
        return jsonResponse(
          {
            error: `Arquivo pertence a outra empresa (${backup.tenant_info.name || backup.tenant_info.slug}). Selecione o backup correto desta loja.`,
          },
          400
        );
      }

      const cardapio = backup.cardapio || {};
      const operacao = backup.operacao || {};
      const restoredCounts: Record<string, number> = {};

      const catalogSteps: Array<[string, any[]]> = [
        ["production_sectors", operacao.setores_producao],
        ["categories", cardapio.categorias],
        ["products", cardapio.produtos],
        ["complement_groups", cardapio.grupos_complementos],
        ["complement_items", cardapio.itens_complementos],
        ["product_complement_groups", cardapio.vinculos_complementos],
        ["product_additionals", cardapio.adicionais],
        ["coupons", cardapio.cupons],
        ["restaurant_tables", operacao.mesas],
      ];

      for (const [table, rows] of catalogSteps) {
        restoredCounts[table] = await upsertTenantRows(supabase, table, rows, tenantId);
      }

      if (includeOrders) {
        const orderSteps: Array<[string, any[]]> = [
          ["table_sessions", operacao.sessoes_mesa],
          ["orders", operacao.pedidos],
          ["order_items", operacao.itens_pedido],
          ["shift_closings", operacao.fechamentos_caixa],
          ["customer_cashback_wallets", operacao.carteiras_cashback],
          ["customer_cashback_transactions", operacao.transacoes_cashback],
        ];
        for (const [table, rows] of orderSteps) {
          restoredCounts[table] = await upsertTenantRows(supabase, table, rows, tenantId);
        }
      }

      return jsonResponse({ success: true, restored_counts: restoredCounts });
    }

    return jsonResponse({ error: "Ação inválida. Use 'export' ou 'restore'." }, 400);
  } catch (err: any) {
    return jsonResponse({ error: err?.message || "Erro interno no backup." }, 400);
  }
});
