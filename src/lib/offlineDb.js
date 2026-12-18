/**
 * IndexedDB storage layer for Offline-First Admin & PDV operation.
 * Stores:
 *  - catalog_cache: snapshots of products, categories, complements, sectors, tables, etc. per tenant.
 *  - offline_outbox: orders created while offline, keyed by client-generated UUID for idempotency.
 */

const DB_NAME = "pedemuleke_offline_db";
const DB_VERSION = 1;
const STORE_CATALOG = "catalog_cache";
const STORE_OUTBOX = "offline_outbox";

export const OUTBOX_CHANGED_EVENT = "pedemuleke_outbox_changed";

let dbPromise = null;

function isIndexedDbAvailable() {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openOfflineDb() {
  if (!isIndexedDbAvailable()) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_CATALOG)) {
          const catalogStore = db.createObjectStore(STORE_CATALOG, { keyPath: "cache_key" });
          catalogStore.createIndex("tenant_id", "tenant_id", { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          const outboxStore = db.createObjectStore(STORE_OUTBOX, { keyPath: "id" });
          outboxStore.createIndex("tenant_id", "tenant_id", { unique: false });
          outboxStore.createIndex("status", "status", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        console.warn("[OfflineDB] Falha ao abrir IndexedDB:", req.error);
        resolve(null);
      };
    } catch (err) {
      console.warn("[OfflineDB] IndexedDB indisponível:", err);
      resolve(null);
    }
  });

  return dbPromise;
}

function emitOutboxChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OUTBOX_CHANGED_EVENT));
  }
}

export async function saveOfflineCatalog(tenantId, collection, data) {
  if (!collection || !Array.isArray(data)) return;
  const db = await openOfflineDb();
  if (!db) return;

  const safeTenant = tenantId || "global";
  const cacheKey = `${safeTenant}:${collection}`;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CATALOG, "readwrite");
      const store = tx.objectStore(STORE_CATALOG);
      store.put({
        cache_key: cacheKey,
        tenant_id: safeTenant,
        collection,
        data,
        updated_at: Date.now(),
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getOfflineCatalog(tenantId, collection) {
  if (!collection) return null;
  const db = await openOfflineDb();
  if (!db) return null;

  const safeTenant = tenantId || "global";
  const cacheKey = `${safeTenant}:${collection}`;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CATALOG, "readonly");
      const store = tx.objectStore(STORE_CATALOG);
      const req = store.get(cacheKey);
      req.onsuccess = () => resolve(req.result?.data || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function enqueueOfflineOrder(orderPayload, meta = {}) {
  if (!orderPayload || !orderPayload.id) return null;
  const db = await openOfflineDb();
  if (!db) return null;

  const entry = {
    id: String(orderPayload.id),
    kind: "order_insert",
    tenant_id: orderPayload.tenant_id || meta.tenant_id || "global",
    payload: orderPayload,
    status: "pending",
    attempts: 0,
    last_error: null,
    created_at: new Date().toISOString(),
    ...meta,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      const store = tx.objectStore(STORE_OUTBOX);
      store.put(entry);
      tx.oncomplete = () => {
        emitOutboxChanged();
        resolve(entry);
      };
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function enqueueOfflineRpc(rpcName, rpcParams, meta = {}) {
  if (!rpcName) return null;
  const db = await openOfflineDb();
  if (!db) return null;

  const id =
    meta.id ||
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `rpc_${crypto.randomUUID()}`
      : `rpc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  const entry = {
    id,
    kind: "rpc",
    rpcName,
    rpcParams: rpcParams || {},
    tenant_id: meta.tenant_id || rpcParams?.p_tenant_id || "global",
    status: "pending",
    attempts: 0,
    last_error: null,
    created_at: new Date().toISOString(),
    ...meta,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      const store = tx.objectStore(STORE_OUTBOX);
      store.put(entry);
      tx.oncomplete = () => {
        emitOutboxChanged();
        resolve(entry);
      };
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getOfflineOutboxItems(tenantId = null) {
  const db = await openOfflineDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, "readonly");
      const store = tx.objectStore(STORE_OUTBOX);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? req.result : [];
        const filtered = tenantId
          ? all.filter((item) => item.tenant_id === tenantId)
          : all;
        filtered.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
        resolve(filtered);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function updateOfflineOutboxItem(id, patch) {
  const db = await openOfflineDb();
  if (!db || !id) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      const store = tx.objectStore(STORE_OUTBOX);
      const getReq = store.get(String(id));
      getReq.onsuccess = () => {
        if (!getReq.result) {
          resolve(false);
          return;
        }
        store.put({ ...getReq.result, ...patch });
      };
      tx.oncomplete = () => {
        emitOutboxChanged();
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function removeOfflineOutboxItem(id) {
  const db = await openOfflineDb();
  if (!db || !id) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_OUTBOX, "readwrite");
      const store = tx.objectStore(STORE_OUTBOX);
      store.delete(String(id));
      tx.oncomplete = () => {
        emitOutboxChanged();
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}
