import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getOfflineOutboxItems,
  removeOfflineOutboxItem,
  updateOfflineOutboxItem,
  enqueueOfflineRpc,
} from "@/lib/offlineDb";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizePayloadForSync(tableName, rawPayload) {
  const clean = { ...(rawPayload || {}) };
  delete clean._offlineQueued;

  if (tableName === "orders") {
    if (clean.cash_session_id && !UUID_REGEX.test(String(clean.cash_session_id))) {
      clean.cash_session_id = null;
    }
    if (clean.table_session_id && !UUID_REGEX.test(String(clean.table_session_id))) {
      clean.table_session_id = null;
    }
  }
  return clean;
}

let isSyncing = false;
let syncLoopStarted = false;

export function isNetworkError(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  const msg = String(err.message || err.details || err.hint || err || "").toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed") ||
    msg.includes("err_internet_disconnected") ||
    msg.includes("network request failed") ||
    msg.includes("fetch") && msg.includes("error")
  );
}

export async function syncOfflineOutbox(tenantId = null) {
  if (isSyncing) return { synced: 0, remaining: 0, skipped: true };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, remaining: (await getOfflineOutboxItems(tenantId)).length };
  }
  if (!isSupabaseConfigured() || !supabase) {
    return { synced: 0, remaining: 0 };
  }

  isSyncing = true;
  let synced = 0;

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      return { synced: 0, remaining: (await getOfflineOutboxItems(tenantId)).length, needsAuth: true };
    }

    const items = await getOfflineOutboxItems(tenantId);
    const pending = items.filter(
      (it) => it.status === "pending" || it.status === "error" || it.status === "syncing"
    );

    for (const item of pending) {
      await updateOfflineOutboxItem(item.id, { status: "syncing" });
      try {
        if (item.kind === "rpc" && item.rpcName) {
          const { error: rpcError } = await supabase.rpc(item.rpcName, item.rpcParams || {});
          const rpcMsg = String(rpcError?.message || "").toLowerCase();
          const isAlreadyApplied =
            item.rpcName === "open_cash_session" &&
            (rpcMsg.includes("aberto") || rpcMsg.includes("open") || rpcMsg.includes("already"));

          if (!rpcError || isAlreadyApplied) {
            await removeOfflineOutboxItem(item.id);
            synced += 1;
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("db_event_restaurant_tables", { detail: { type: "update" } }));
              window.dispatchEvent(new CustomEvent("db_event_table_sessions", { detail: { type: "update" } }));
              window.dispatchEvent(new CustomEvent("db_event_orders", { detail: { type: "update" } }));
            }
            continue;
          }
          if (isNetworkError(rpcError)) {
            await updateOfflineOutboxItem(item.id, { status: "pending" });
            break;
          }
          console.warn(`[OfflineSync] Erro na RPC ${item.rpcName}:`, rpcError);
          await updateOfflineOutboxItem(item.id, {
            status: "error",
            attempts: (item.attempts || 0) + 1,
            last_error: rpcError.message || `Erro ao sincronizar ${item.rpcName}`,
          });
          continue;
        }

        const targetTable = item.tableName || "orders";
        const cleanPayload = sanitizePayloadForSync(targetTable, item.payload);

        // Se o pedido offline referencia um table_session_id criado localmente antes do sync,
        // resolve o ID real da sessão aberta no servidor para evitar erro P0001.
        if (targetTable === "orders" && cleanPayload.table_session_id && cleanPayload.tenant_id) {
          try {
            const { data: exactSess } = await supabase
              .from("table_sessions")
              .select("id,status")
              .eq("id", cleanPayload.table_session_id)
              .maybeSingle();

            if (!exactSess || exactSess.status !== "open") {
              if (cleanPayload.table_number) {
                const { data: openByTable } = await supabase
                  .from("table_sessions")
                  .select("id")
                  .eq("tenant_id", cleanPayload.tenant_id)
                  .eq("table_number", String(cleanPayload.table_number))
                  .eq("status", "open")
                  .order("opened_at", { ascending: false })
                  .limit(1)
                  .maybeSingle();
                cleanPayload.table_session_id = openByTable?.id || null;
              } else {
                cleanPayload.table_session_id = null;
              }
            }
          } catch {}
        }

        let { data: created, error } = await supabase
          .from(targetTable)
          .insert([cleanPayload])
          .select("id")
          .single();

        // Fallback final se a sessão de mesa tiver sido fechada antes do sync do pedido
        if (error?.code === "P0001" && targetTable === "orders" && cleanPayload.table_session_id) {
          cleanPayload.table_session_id = null;
          const retryRes = await supabase
            .from(targetTable)
            .insert([cleanPayload])
            .select("id")
            .single();
          created = retryRes.data;
          error = retryRes.error;
        }

        // Se 23505 ocorreu por colisão de order_number (e não de id), gera novo order_number e re-tenta
        const errMsg = `${error?.message || ""} ${error?.details || ""}`.toLowerCase();
        if (error?.code === "23505" && targetTable === "orders" && errMsg.includes("order_number")) {
          cleanPayload.order_number = Math.floor(100000 + Math.random() * 899999);
          const retryNumRes = await supabase
            .from(targetTable)
            .insert([cleanPayload])
            .select("id")
            .single();
          created = retryNumRes.data;
          error = retryNumRes.error;
        }

        // 23505 na PK (id) = já sincronizado anteriormente — idempotente
        const isDuplicateId =
          error?.code === "23505" &&
          (`${error?.message || ""} ${error?.details || ""}`.toLowerCase().includes("_pkey") ||
            `${error?.message || ""} ${error?.details || ""}`.toLowerCase().includes("(id)="));

        if (!error || isDuplicateId) {
          await removeOfflineOutboxItem(item.id);
          synced += 1;
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent(`db_event_${targetTable}`, {
                detail: { type: "create", data: { ...item.payload, id: created?.id || item.id } },
              })
            );
          }
          continue;
        }

        if (isNetworkError(error)) {
          await updateOfflineOutboxItem(item.id, { status: "pending" });
          break;
        }

        console.warn(`[OfflineSync] Erro ao inserir em ${targetTable}:`, error);
        await updateOfflineOutboxItem(item.id, {
          status: "error",
          attempts: (item.attempts || 0) + 1,
          last_error: error.message || "Erro ao sincronizar pedido",
        });
      } catch (err) {
        if (isNetworkError(err)) {
          await updateOfflineOutboxItem(item.id, { status: "pending" });
          break;
        }
        await updateOfflineOutboxItem(item.id, {
          status: "error",
          attempts: (item.attempts || 0) + 1,
          last_error: String(err?.message || "Erro inesperado"),
        });
      }
    }

    const remaining = (await getOfflineOutboxItems(tenantId)).length;
    return { synced, remaining };
  } finally {
    isSyncing = false;
  }
}

export function startOfflineSyncLoop() {
  if (syncLoopStarted || typeof window === "undefined") return;
  syncLoopStarted = true;

  const triggerSync = () => {
    const activeTenantId = localStorage.getItem("current_tenant_id") || null;
    syncOfflineOutbox(activeTenantId).catch(() => {});
  };

  window.addEventListener("online", triggerSync);

  window.setInterval(() => {
    if (navigator.onLine) {
      triggerSync();
    }
  }, 15000);
}

/**
 * Executa uma RPC do Supabase ou enfileira automaticamente na fila offline em caso de falha de rede.
 */
export async function runRpcWithOfflineQueue(rpcName, rpcParams, meta = {}) {
  const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
  if (isOfflineNow || !isSupabaseConfigured() || !supabase) {
    const queued = await enqueueOfflineRpc(rpcName, rpcParams, meta);
    return { data: null, error: null, offlineQueued: Boolean(queued) };
  }

  try {
    const { data, error } = await supabase.rpc(rpcName, rpcParams);
    if (error && isNetworkError(error)) {
      const queued = await enqueueOfflineRpc(rpcName, rpcParams, meta);
      return { data: null, error: null, offlineQueued: Boolean(queued) };
    }
    return { data, error, offlineQueued: false };
  } catch (err) {
    if (isNetworkError(err)) {
      const queued = await enqueueOfflineRpc(rpcName, rpcParams, meta);
      return { data: null, error: null, offlineQueued: Boolean(queued) };
    }
    return { data: null, error: err, offlineQueued: false };
  }
}

/**
 * Envia um pedido criado offline diretamente ao Hub Local do Spooler (127.0.0.1:9100)
 * para impressão imediata mesmo sem internet.
 */
export async function dispatchToLocalSpoolerHub(order, options = {}) {
  if (typeof window === "undefined" || !order) return { sent: false };
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), 2500) : null;
  try {
    const res = await fetch("http://127.0.0.1:9100/local-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order, ...options }),
      signal: controller?.signal,
    });
    if (!res.ok) return { sent: false };
    const data = await res.json().catch(() => ({}));
    return { sent: true, ...data };
  } catch {
    return { sent: false };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
