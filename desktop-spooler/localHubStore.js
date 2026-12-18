import fs from "fs";
import path from "path";

const MAX_STORED_ORDERS = 300;

export function createLocalHubStore(hubFilePath) {
  let state = { orders: [] };

  const load = () => {
    try {
      if (fs.existsSync(hubFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(hubFilePath, "utf-8"));
        if (Array.isArray(parsed?.orders)) {
          state = { orders: parsed.orders };
        }
      }
    } catch (_err) {
      state = { orders: [] };
    }
  };

  const save = () => {
    try {
      const dir = path.dirname(hubFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const trimmed = state.orders.slice(-MAX_STORED_ORDERS);
      state.orders = trimmed;
      const tmpPath = `${hubFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf-8");
      fs.renameSync(tmpPath, hubFilePath);
    } catch (err) {
      console.warn("[LocalHub] Erro ao salvar estado local:", err?.message || err);
    }
  };

  load();

  return {
    getAll() {
      return state.orders;
    },
    getById(id) {
      return state.orders.find((o) => String(o.id) === String(id)) || null;
    },
    upsertOrder(order, meta = {}) {
      if (!order || !order.id) return null;
      const existingIdx = state.orders.findIndex((o) => String(o.id) === String(order.id));
      const nowIso = new Date().toISOString();
      if (existingIdx >= 0) {
        state.orders[existingIdx] = {
          ...state.orders[existingIdx],
          ...meta,
          updatedAt: nowIso,
        };
        save();
        return { entry: state.orders[existingIdx], isNew: false };
      }

      const entry = {
        id: String(order.id),
        tenant_id: order.tenant_id || null,
        order_number: order.order_number || String(order.id).slice(-6).toUpperCase(),
        customer_name: order.customer_name || null,
        total_amount: Number(order.total_amount ?? order.total ?? 0),
        printed: Boolean(meta.printed),
        printedAt: meta.printedAt || null,
        printError: meta.printError || null,
        createdAt: nowIso,
        updatedAt: nowIso,
        payload: order,
      };
      state.orders.push(entry);
      save();
      return { entry, isNew: true };
    },
    count() {
      return state.orders.length;
    },
  };
}
