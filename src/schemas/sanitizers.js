import { parseBRLToNumber } from "@/utils/moneyMask";

/**
 * Sanitiza rigorosamente dados de pedido para garantir tipos primitivos perfeitos
 * antes de serem persistidos no Supabase ou LocalStorage.
 */
export function sanitizeOrderData(rawOrder = {}) {
  const parseNum = (val, fallback = 0) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(2));
    if (typeof val === "string") {
      const parsed = parseBRLToNumber(val);
      if (!isNaN(parsed)) return Number(parsed.toFixed(2));
    }
    return fallback;
  };

  const cleanItems = Array.isArray(rawOrder.items)
    ? rawOrder.items.map((item, idx) => {
        const itemPrice = parseNum(item.price ?? item.product_price);
        const itemQty = Math.max(1, parseInt(item.quantity, 10) || 1);
        const itemSubtotal = parseNum(item.subtotal ?? (itemPrice * itemQty));

        return {
          id: item.id || `item_${idx}_${Date.now()}`,
          product_id: item.product_id ? String(item.product_id) : undefined,
          product_name: String(item.product_name || item.name || "Item sem nome").trim(),
          name: String(item.name || item.product_name || "Item sem nome").trim(),
          category_id: item.category_id ? String(item.category_id) : null,
          category_name: item.category_name ? String(item.category_name).trim() : (item.category ? String(item.category).trim() : null),
          sector_id: item.sector_id ? String(item.sector_id) : null,
          sector_name: item.sector_name ? String(item.sector_name).trim() : null,
          price: itemPrice,
          product_price: itemPrice,
          quantity: itemQty,
          subtotal: itemSubtotal,
          size_id: item.size_id || item.pizza_size_id || null,
          pizza_size_id: item.pizza_size_id || item.size_id || null,
          pizza_flavors: Array.isArray(item.pizza_flavors) ? item.pizza_flavors : [],
          additionals: Array.isArray(item.additionals)
            ? item.additionals.map((ad) => ({
                id: ad.id,
                name: String(ad.name || "").trim(),
                price: parseNum(ad.price),
              }))
            : [],
          complements: Array.isArray(item.complements) ? item.complements : [],
          notes: item.notes ? String(item.notes).trim() : "",
        };
      })
    : [];

  const subtotal = parseNum(rawOrder.subtotal, cleanItems.reduce((acc, it) => acc + it.subtotal, 0));
  const deliveryFee = parseNum(rawOrder.delivery_fee, 0);
  const discountAmount = parseNum(rawOrder.discount_amount, 0);
  const totalAmount = parseNum(rawOrder.total_amount ?? rawOrder.total, Math.max(0, subtotal - discountAmount + deliveryFee));

  return {
    ...rawOrder,
    customer_name: String(rawOrder.customer_name || "Cliente").trim(),
    customer_phone: String(rawOrder.customer_phone || "-").trim(),
    customer_email: rawOrder.customer_email ? String(rawOrder.customer_email).trim() : "",
    order_type: ["delivery", "balcao", "pickup", "mesa", "dine_in"].includes(rawOrder.order_type)
      ? rawOrder.order_type
      : "delivery",
    table_number: rawOrder.table_number ? String(rawOrder.table_number).trim() : null,
    table_session_id: (rawOrder.table_session_id && typeof rawOrder.table_session_id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawOrder.table_session_id.trim()))
      ? rawOrder.table_session_id.trim()
      : null,
    cash_session_id: (rawOrder.cash_session_id && typeof rawOrder.cash_session_id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawOrder.cash_session_id.trim()))
      ? rawOrder.cash_session_id.trim()
      : null,
    customer_address: rawOrder.customer_address ? String(rawOrder.customer_address).trim() : null,
    delivery_address: rawOrder.delivery_address ? String(rawOrder.delivery_address).trim() : null,
    payment_method: String(rawOrder.payment_method || "dinheiro").toLowerCase().trim(),
    change_for: rawOrder.change_for ? parseNum(rawOrder.change_for) : null,
    notes: rawOrder.notes ? String(rawOrder.notes).trim() : "",
    coupon_code: rawOrder.coupon_code ? String(rawOrder.coupon_code).trim().toUpperCase() : null,
    subtotal,
    delivery_fee: deliveryFee,
    discount_amount: discountAmount,
    total_amount: totalAmount,
    total: totalAmount,
    items: cleanItems,
    status: rawOrder.status ? String(rawOrder.status).toLowerCase().trim() : "pendente",
    print_status: ["pending", "printing", "printed", "failed"].includes(rawOrder.print_status)
      ? rawOrder.print_status
      : "pending",
    printed_at: rawOrder.printed_at ? new Date(rawOrder.printed_at).toISOString() : null,
    print_count: typeof rawOrder.print_count === "number" ? rawOrder.print_count : 0,
  };
}

export function sanitizeOrderUpdateData(rawUpdate = {}) {
  const parseNum = (val, fallback = 0) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(2));
    if (typeof val === "string") {
      const parsed = parseBRLToNumber(val);
      if (!isNaN(parsed)) return Number(parsed.toFixed(2));
    }
    return fallback;
  };

  const sanitized = { ...rawUpdate };

  if (rawUpdate.status !== undefined) {
    sanitized.status = String(rawUpdate.status).toLowerCase().trim();
  }
  if (rawUpdate.customer_name !== undefined) {
    sanitized.customer_name = String(rawUpdate.customer_name).trim();
  }
  if (rawUpdate.customer_phone !== undefined) {
    sanitized.customer_phone = String(rawUpdate.customer_phone).trim();
  }
  if (rawUpdate.delivery_time !== undefined) {
    sanitized.delivery_time = String(rawUpdate.delivery_time).trim();
  }
  if (rawUpdate.notes !== undefined) {
    sanitized.notes = rawUpdate.notes ? String(rawUpdate.notes).trim() : null;
  }
  if (rawUpdate.total_amount !== undefined) {
    sanitized.total_amount = parseNum(rawUpdate.total_amount);
  }
  if (rawUpdate.total !== undefined) {
    sanitized.total = parseNum(rawUpdate.total);
  }
  if (rawUpdate.subtotal !== undefined) {
    sanitized.subtotal = parseNum(rawUpdate.subtotal);
  }
  if (rawUpdate.print_status !== undefined) {
    const valid = ["pending", "printing", "printed", "failed"];
    sanitized.print_status = valid.includes(rawUpdate.print_status) ? rawUpdate.print_status : "pending";
  }
  if (rawUpdate.printed_at !== undefined) {
    sanitized.printed_at = rawUpdate.printed_at ? new Date(rawUpdate.printed_at).toISOString() : null;
  }
  if (rawUpdate.print_count !== undefined) {
    sanitized.print_count = parseInt(rawUpdate.print_count, 10) || 0;
  }

  sanitized.updated_date = new Date().toISOString();
  return sanitized;
}

function sanitizeStockAndFiscalFields(raw = {}, target = {}) {
  const parseQty = (val) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(4));
    if (typeof val === "string") {
      const cleaned = val.trim().replace(",", ".");
      const parsed = Number(cleaned);
      if (!isNaN(parsed)) return Number(parsed.toFixed(4));
    }
    return 0;
  };
  const parseCost = (val) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(4));
    if (typeof val === "string") {
      const parsed = parseBRLToNumber(val);
      if (!isNaN(parsed)) return Number(parsed.toFixed(4));
    }
    return 0;
  };
  const cleanOptText = (val) => {
    if (val === null || val === undefined) return null;
    const trimmed = String(val).trim();
    return trimmed ? trimmed : null;
  };

  if (raw.track_stock !== undefined) target.track_stock = Boolean(raw.track_stock);
  if (raw.unit !== undefined) target.unit = String(raw.unit || "UN").trim().toUpperCase() || "UN";
  if (raw.stock_qty !== undefined) target.stock_qty = parseQty(raw.stock_qty);
  if (raw.min_stock_qty !== undefined) target.min_stock_qty = parseQty(raw.min_stock_qty);
  if (raw.cost_price !== undefined) target.cost_price = parseCost(raw.cost_price);
  if (raw.barcode !== undefined) target.barcode = cleanOptText(raw.barcode);
  if (raw.ncm !== undefined) target.ncm = cleanOptText(raw.ncm);
  if (raw.cest !== undefined) target.cest = cleanOptText(raw.cest);
  if (raw.cfop !== undefined) target.cfop = cleanOptText(raw.cfop);
  if (raw.csosn !== undefined) target.csosn = cleanOptText(raw.csosn);
  if (raw.origin !== undefined) target.origin = cleanOptText(raw.origin) || "0";
  if (raw.cst_pis !== undefined) target.cst_pis = cleanOptText(raw.cst_pis);
  if (raw.aliq_pis !== undefined) target.aliq_pis = parseQty(raw.aliq_pis);
  if (raw.cst_cofins !== undefined) target.cst_cofins = cleanOptText(raw.cst_cofins);
  if (raw.aliq_cofins !== undefined) target.aliq_cofins = parseQty(raw.aliq_cofins);
  if (raw.cst_ibs_cbs !== undefined) target.cst_ibs_cbs = cleanOptText(raw.cst_ibs_cbs);
  if (raw.c_class_trib !== undefined) target.c_class_trib = cleanOptText(raw.c_class_trib);
  return target;
}

export function sanitizeProductUpdateData(rawUpdate = {}) {
  const parseNum = (val, fallback = 0) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(2));
    if (typeof val === "string") {
      const parsed = parseBRLToNumber(val);
      if (!isNaN(parsed)) return Number(parsed.toFixed(2));
    }
    return fallback;
  };

  const sanitized = { ...rawUpdate };

  if (rawUpdate.name !== undefined) {
    sanitized.name = String(rawUpdate.name).trim();
  }
  if (rawUpdate.price !== undefined) {
    sanitized.price = parseNum(rawUpdate.price);
  }
  if (rawUpdate.description !== undefined) {
    sanitized.description = rawUpdate.description ? String(rawUpdate.description).trim() : "";
  }
  if (rawUpdate.available !== undefined) {
    sanitized.available = Boolean(rawUpdate.available);
  }
  if (rawUpdate.popular !== undefined) {
    sanitized.popular = Boolean(rawUpdate.popular);
  }
  if (rawUpdate.category !== undefined) {
    sanitized.category = String(rawUpdate.category).trim();
  }
  if (rawUpdate.image_url !== undefined) {
    sanitized.image_url = String(rawUpdate.image_url).trim();
  }
  if (rawUpdate.sector_id !== undefined) {
    sanitized.sector_id = rawUpdate.sector_id ? String(rawUpdate.sector_id) : null;
  }
  if (rawUpdate.pizza_prices !== undefined) {
    let cleanPizzaPrices = {};
    if (typeof rawUpdate.pizza_prices === "object" && rawUpdate.pizza_prices !== null && !Array.isArray(rawUpdate.pizza_prices)) {
      cleanPizzaPrices = rawUpdate.pizza_prices;
    } else if (typeof rawUpdate.pizza_prices === "string") {
      try {
        const parsed = JSON.parse(rawUpdate.pizza_prices);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          cleanPizzaPrices = parsed;
        }
      } catch {}
    }
    sanitized.pizza_prices = cleanPizzaPrices;
  }

  sanitizeStockAndFiscalFields(rawUpdate, sanitized);
  delete sanitized.updated_at;
  sanitized.updated_date = new Date().toISOString();
  return sanitized;
}

export function sanitizeProductData(rawProduct = {}) {
  const parseNum = (val, fallback = 0) => {
    if (typeof val === "number" && !isNaN(val)) return Number(val.toFixed(2));
    if (typeof val === "string") {
      const parsed = parseBRLToNumber(val);
      if (!isNaN(parsed)) return Number(parsed.toFixed(2));
    }
    return fallback;
  };

  let cleanPizzaPrices = {};
  if (rawProduct.pizza_prices) {
    if (typeof rawProduct.pizza_prices === "object" && rawProduct.pizza_prices !== null && !Array.isArray(rawProduct.pizza_prices)) {
      cleanPizzaPrices = rawProduct.pizza_prices;
    } else if (typeof rawProduct.pizza_prices === "string") {
      try {
        const parsed = JSON.parse(rawProduct.pizza_prices);
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
          cleanPizzaPrices = parsed;
        }
      } catch {}
    }
  }

  const sanitized = {
    ...rawProduct,
    name: String(rawProduct.name || "").trim(),
    description: rawProduct.description ? String(rawProduct.description).trim() : "",
    price: parseNum(rawProduct.price, 0),
    category: rawProduct.category ? String(rawProduct.category).trim() : "",
    category_id: rawProduct.category_id ? String(rawProduct.category_id) : null,
    sector_id: rawProduct.sector_id ? String(rawProduct.sector_id) : null,
    image_url: rawProduct.image_url ? String(rawProduct.image_url).trim() : "",
    available: rawProduct.available !== false,
    popular: Boolean(rawProduct.popular),
    pizza_prices: cleanPizzaPrices,
  };
  sanitizeStockAndFiscalFields(rawProduct, sanitized);
  delete sanitized.updated_at;
  return sanitized;
}

