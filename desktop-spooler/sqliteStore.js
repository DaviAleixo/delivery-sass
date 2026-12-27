import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Persistência SQLite local (via sql.js / WebAssembly) para catálogo offline e fila durável (outbox).
 * Evita dependência de compilação nativa C++ no Windows e persiste atomicamente em disco.
 */
export function createSqliteStore(dbFilePath) {
  let db = null;
  let initPromise = null;

  function persistToDisk() {
    if (!db) return;
    const dir = path.dirname(dbFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const data = db.export();
    const buffer = Buffer.from(data);
    const tmpPath = `${dbFilePath}.tmp`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, dbFilePath);
  }

  async function ensureInit() {
    if (db) return db;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const sqlMod = require(path.join(__dirname, "vendor", "sqljs", "sql-wasm.js"));
      const initSqlJs =
        typeof sqlMod === "function"
          ? sqlMod
          : (sqlMod?.default || sqlMod?.initSqlJs || sqlMod);
      const SQL = await initSqlJs({
        locateFile: (file) => path.join(__dirname, "vendor", "sqljs", file),
      });

      if (fs.existsSync(dbFilePath)) {
        const fileBuffer = fs.readFileSync(dbFilePath);
        db = new SQL.Database(fileBuffer);
      } else {
        db = new SQL.Database();
      }

      db.run(`
        CREATE TABLE IF NOT EXISTS catalog_cache (
          tenant_id TEXT NOT NULL,
          table_name TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          PRIMARY KEY (tenant_id, table_name)
        );
        CREATE TABLE IF NOT EXISTS offline_outbox (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'order_insert',
          table_name TEXT,
          rpc_name TEXT,
          payload_json TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT,
          created_at TEXT NOT NULL,
          synced_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_outbox_tenant_status
          ON offline_outbox (tenant_id, status, created_at);
      `);

      persistToDisk();
      return db;
    })();

    return initPromise;
  }

  return {
    dbFilePath,
    async init() {
      await ensureInit();
    },

    async saveCatalog(tenantId, tableName, items) {
      if (!tenantId || !tableName) return false;
      const instance = await ensureInit();
      const stmt = instance.prepare(
        `INSERT INTO catalog_cache (tenant_id, table_name, payload_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(tenant_id, table_name) DO UPDATE SET
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      );
      try {
        stmt.run([
          String(tenantId),
          String(tableName),
          JSON.stringify(Array.isArray(items) ? items : []),
          new Date().toISOString(),
        ]);
      } finally {
        stmt.free();
      }
      persistToDisk();
      return true;
    },

    async getCatalog(tenantId, tableName) {
      if (!tenantId || !tableName) return null;
      const instance = await ensureInit();
      const stmt = instance.prepare(
        `SELECT payload_json FROM catalog_cache WHERE tenant_id = ? AND table_name = ? LIMIT 1`
      );
      try {
        stmt.bind([String(tenantId), String(tableName)]);
        if (!stmt.step()) return null;
        const row = stmt.getAsObject();
        return JSON.parse(row.payload_json || "[]");
      } catch (_e) {
        return null;
      } finally {
        stmt.free();
      }
    },

    async enqueueOutbox(entry) {
      if (!entry || !entry.id) return null;
      const instance = await ensureInit();
      const tenantId = String(entry.tenant_id || "default");
      const createdAt = entry.created_at || new Date().toISOString();
      const stmt = instance.prepare(
        `INSERT INTO offline_outbox (id, tenant_id, kind, table_name, rpc_name, payload_json, status, attempts, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?)
         ON CONFLICT(id) DO NOTHING`
      );
      try {
        stmt.run([
          String(entry.id),
          tenantId,
          String(entry.kind || "order_insert"),
          entry.tableName ? String(entry.tableName) : null,
          entry.rpcName ? String(entry.rpcName) : null,
          JSON.stringify(entry.payload || {}),
          createdAt,
        ]);
      } finally {
        stmt.free();
      }
      persistToDisk();
      return entry;
    },

    async listOutbox(tenantId = null) {
      const instance = await ensureInit();
      const sql = tenantId
        ? `SELECT * FROM offline_outbox WHERE status = 'pending' AND tenant_id = ? ORDER BY created_at ASC`
        : `SELECT * FROM offline_outbox WHERE status = 'pending' ORDER BY created_at ASC`;
      const stmt = instance.prepare(sql);
      const list = [];
      try {
        if (tenantId) stmt.bind([String(tenantId)]);
        while (stmt.step()) {
          const row = stmt.getAsObject();
          list.push({
            id: row.id,
            tenant_id: row.tenant_id,
            kind: row.kind,
            tableName: row.table_name,
            rpcName: row.rpc_name,
            payload: JSON.parse(row.payload_json || "{}"),
            status: row.status,
            attempts: Number(row.attempts || 0),
            last_error: row.last_error || null,
            created_at: row.created_at,
          });
        }
      } finally {
        stmt.free();
      }
      return list;
    },

    async markOutboxSynced(id) {
      if (!id) return false;
      const instance = await ensureInit();
      const stmt = instance.prepare(
        `UPDATE offline_outbox SET status = 'synced', synced_at = ? WHERE id = ?`
      );
      try {
        stmt.run([new Date().toISOString(), String(id)]);
      } finally {
        stmt.free();
      }
      persistToDisk();
      return true;
    },

    async markOutboxFailed(id, errorMessage = "") {
      if (!id) return false;
      const instance = await ensureInit();
      const stmt = instance.prepare(
        `UPDATE offline_outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?`
      );
      try {
        stmt.run([String(errorMessage || "Erro de sincronização"), String(id)]);
      } finally {
        stmt.free();
      }
      persistToDisk();
      return true;
    },

    async getStatus(tenantId = null) {
      const pending = await this.listOutbox(tenantId);
      return {
        sqliteReady: true,
        pendingCount: pending.length,
        dbPath: dbFilePath,
      };
    },
  };
}
