/**
 * reportExportBuilder.js
 * 
 * Utilitário puro e modular para compilação, formatação e exportação
 * de relatórios executivos em formatos A4 (PDF vetorial) e Planilhas CSV (Excel).
 */

import { getBrasiliaParts, formatInBrasilia } from "./dateTime";

/**
 * Normaliza e compila os dados dos pedidos conforme o modelo de relatório solicitado.
 */
export function buildReportData({
  orders = [],
  sessions = [],
  reportType = "financial", // "financial" | "orders" | "products" | "cancellations" | "peak_hours" | "kardex" | "ingredients_consumption" | "losses" | "purchases_nfe" | "dre" | "accounting_cmv" | "stock_inventory"
  dateRange = { start: new Date(), end: new Date() },
  options = {
    includePayments: true,
    includeServiceFee: true,
    includeCancellations: true,
    includeChannels: true,
  },
  tenantSettings = {},
  storeName = "PedeMuleke",
  extraData = {},
}) {
  const startMs = new Date(dateRange.start).getTime();
  const endMs = new Date(dateRange.end).getTime();

  // Filtra pedidos dentro da janela de datas
  const periodOrders = orders.filter((order) => {
    if (!order.created_date && !order.created_at) return false;
    const t = new Date(order.created_date || order.created_at).getTime();
    return t >= startMs && t <= endMs;
  });

  const validOrders = periodOrders.filter((o) => o.status !== "cancelado");
  const canceledOrders = periodOrders.filter((o) => o.status === "cancelado");

  // Totais globais
  let totalNetRevenue = 0;
  let totalDiscounts = 0;
  let totalDeliveryFee = 0;

  validOrders.forEach((o) => {
    const netAmt = Number(o.total_amount ?? o.total ?? 0) || 0;
    const disc = Number(o.discount_amount || 0) + Number(o.cashback_discount || 0);
    const fee = Number(o.delivery_fee || 0);

    totalNetRevenue += netAmt;
    totalDiscounts += disc;
    totalDeliveryFee += fee;
  });

  const totalGrossRevenue = totalNetRevenue + totalDiscounts;

  const totalCanceledRevenue = canceledOrders.reduce(
    (sum, o) => sum + (Number(o.total_amount ?? o.total ?? 0) || 0),
    0
  );
  const totalOrdersCount = validOrders.length;
  const canceledOrdersCount = canceledOrders.length;
  const averageTicket = totalOrdersCount > 0 ? totalNetRevenue / totalOrdersCount : 0;

  // 1. Distribuição de Métodos de Pagamento
  const methodMap = {
    pix: { label: "Pix", count: 0, revenue: 0 },
    cartao_credito: { label: "Cartão de Crédito", count: 0, revenue: 0 },
    cartao_debito: { label: "Cartão de Débito", count: 0, revenue: 0 },
    dinheiro: { label: "Dinheiro", count: 0, revenue: 0 },
    vale_refeicao: { label: "Vale Refeição / Voucher", count: 0, revenue: 0 },
    outros: { label: "Outros / Não Identificado", count: 0, revenue: 0 },
  };

  const normalizeKey = (key) => {
    if (!key) return "outros";
    const k = String(key).toLowerCase().trim();
    if (k.includes("pix") || k === "mercadopago") return "pix";
    if (k.includes("crédito") || k.includes("credito") || k === "credit") return "cartao_credito";
    if (k.includes("débito") || k.includes("debito") || k === "debit") return "cartao_debito";
    if (k.includes("dinheiro") || k === "cash") return "dinheiro";
    if (k.includes("vale") || k.includes("refei") || k.includes("alimenta") || k === "voucher") return "vale_refeicao";
    return "outros";
  };

  validOrders.forEach((o) => {
    const amt = Number(o.total_amount ?? o.total ?? 0) || 0;
    if (amt <= 0) return;

    let detailsPayments = null;
    if (o.payment_details) {
      if (Array.isArray(o.payment_details.payments) && o.payment_details.payments.length > 0) {
        detailsPayments = o.payment_details.payments;
      } else if (Array.isArray(o.payment_details) && o.payment_details.length > 0) {
        detailsPayments = o.payment_details;
      }
    }

    if (detailsPayments && detailsPayments.length > 0) {
      detailsPayments.forEach((p) => {
        const pAmt = Number(p.amount) || 0;
        if (pAmt <= 0) return;
        const norm = normalizeKey(p.method);
        methodMap[norm].revenue += pAmt;
        methodMap[norm].count += 1;
      });
    } else {
      const norm = normalizeKey(o.payment_method);
      methodMap[norm].revenue += amt;
      methodMap[norm].count += 1;
    }
  });

  const paymentMethodsList = Object.entries(methodMap)
    .filter(([_, data]) => data.revenue > 0 || data.count > 0)
    .map(([key, data]) => {
      const percentage = totalGrossRevenue > 0 ? (data.revenue / totalGrossRevenue) * 100 : 0;
      const avg = data.count > 0 ? data.revenue / data.count : 0;
      return {
        id: key,
        label: data.label,
        count: data.count,
        revenue: data.revenue,
        percentage: Number(percentage.toFixed(1)),
        averageTicket: Number(avg.toFixed(2)),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // 2. Canais de Venda (Delivery vs Balcão vs Salão/Mesas)
  const channelMap = {
    delivery: { label: "Delivery", count: 0, revenue: 0 },
    takeaway: { label: "Retirada no Balcão", count: 0, revenue: 0 },
    table: { label: "Consumo no Salão / Mesas", count: 0, revenue: 0 },
  };

  const isBalcaoOrder = (o) => {
    const ot = String(o.order_type || "").toLowerCase();
    const dt = String(o.delivery_type || "").toLowerCase();
    const tn = String(o.table_number || "").trim().toLowerCase();
    return (
      tn === "balcão" ||
      tn === "balcao" ||
      ["takeaway", "retirada", "pickup", "balcao", "balcão", "counter"].includes(ot) ||
      ["takeaway", "retirada", "pickup"].includes(dt)
    );
  };

  validOrders.forEach((o) => {
    const amt = Number(o.total_amount ?? o.total ?? 0) || 0;
    const isBalcao = isBalcaoOrder(o);
    const isMesa = !isBalcao && Boolean(o.table_number || o.table_session_id || o.order_type === "table" || o.order_type === "mesa");

    if (isMesa) {
      channelMap.table.revenue += amt;
      channelMap.table.count += 1;
    } else if (isBalcao) {
      channelMap.takeaway.revenue += amt;
      channelMap.takeaway.count += 1;
    } else {
      channelMap.delivery.revenue += amt;
      channelMap.delivery.count += 1;
    }
  });

  const channelsList = Object.entries(channelMap)
    .filter(([_, data]) => data.revenue > 0 || data.count > 0)
    .map(([key, data]) => ({
      id: key,
      label: data.label,
      count: data.count,
      revenue: data.revenue,
      percentage: totalGrossRevenue > 0 ? Number(((data.revenue / totalGrossRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 3. Curva ABC de Produtos Mais Vendidos
  const productMap = new Map();
  validOrders.forEach((o) => {
    const items = Array.isArray(o.items) ? o.items : [];
    items.forEach((it) => {
      const key = it.product_id || it.product_name || it.name || "Item";
      const name = it.product_name || it.name || "Item";
      const category = it.category_name || it.category || "Geral";
      const qty = Math.max(1, Number(it.quantity || it.qty || 1));
      const unitPrice = Number(it.product_price ?? it.price ?? 0);
      const subtotal = Number(it.subtotal ?? (unitPrice * qty));

      if (productMap.has(key)) {
        const prev = productMap.get(key);
        prev.quantity += qty;
        prev.revenue += subtotal;
      } else {
        productMap.set(key, {
          id: key,
          name,
          category,
          quantity: qty,
          revenue: subtotal,
        });
      }
    });
  });

  const productsList = Array.from(productMap.values())
    .map((p) => ({
      ...p,
      averageUnitPrice: p.quantity > 0 ? p.revenue / p.quantity : 0,
      percentage: totalGrossRevenue > 0 ? Number(((p.revenue / totalGrossRevenue) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // 4. Extrato Individual de Pedidos (Ordenados por Data)
  const ordersDetailedList = validOrders
    .map((o) => {
      const dt = new Date(o.created_date || o.created_at || Date.now());
      const isBalcao = isBalcaoOrder(o);
      const isMesa = !isBalcao && Boolean(o.table_number || o.table_session_id || o.order_type === "table" || o.order_type === "mesa");
      const canal = isBalcao
        ? "Balcão"
        : isMesa
          ? `Mesa ${String(o.table_number || "").replace(/^Mesa\s*/i, "")}`
          : "Delivery";
      const orderNum = o.order_number || o.id?.slice(-6) || "—";
      const total = Number(o.total_amount ?? o.total ?? 0);
      const taxa = Number(o.delivery_fee ?? o.service_fee ?? 0);
      const subtotal = Math.max(0, total - taxa);
      const rawItems = Array.isArray(o.items) ? o.items : [];
      const itemsSummary =
        rawItems
          .map((it) => `${Number(it.quantity ?? it.qty ?? 1)}x ${it.product_name || it.name || it.title || "Item"}`)
          .join(", ") || "—";

      return {
        id: o.id,
        orderNumber: String(orderNum),
        dateTimeFormatted: formatInBrasilia(dt, { includeSeconds: false }),
        customerName: o.customer_name || "Cliente Balcão",
        customerPhone: o.customer_phone || "",
        channel: canal,
        itemsSummary,
        paymentMethod: o.payment_method || "Dinheiro",
        subtotal,
        fee: taxa,
        total,
      };
    })
    .sort((a, b) => b.dateTimeFormatted.localeCompare(a.dateTimeFormatted));

  // 5. Auditoria de Cancelamentos & Descontos
  const cancellationsList = [];
  periodOrders.forEach((o) => {
    const dt = new Date(o.created_date || o.created_at || Date.now());
    const orderNum = String(o.order_number || o.id?.slice(-6) || "—");
    const dtStr = formatInBrasilia(dt, { includeSeconds: false });
    const disc = Number(o.discount_amount || 0) + Number(o.cashback_discount || 0);
    const total = Number(o.total_amount ?? o.total ?? 0);
    if (o.status === "cancelado" || o.status === "canceled") {
      cancellationsList.push({
        id: `${o.id}-cancel`,
        orderNumber: orderNum,
        dateTimeFormatted: dtStr,
        customerName: o.customer_name || "Cliente Balcão",
        auditType: "Cancelamento",
        reason: o.cancel_reason || o.cancellation_reason || o.notes || "Sem motivo registrado",
        operator: o.waiter_name || "Painel / Caixa",
        amount: total,
      });
    } else if (disc > 0) {
      cancellationsList.push({
        id: `${o.id}-disc`,
        orderNumber: orderNum,
        dateTimeFormatted: dtStr,
        customerName: o.customer_name || "Cliente Balcão",
        auditType: "Desconto / Cupom",
        reason: o.coupon_code ? `Cupom: ${o.coupon_code}` : Number(o.cashback_discount || 0) > 0 ? "Cashback aplicado" : "Desconto manual",
        operator: o.waiter_name || "Painel / Caixa",
        amount: disc,
      });
    }
  });
  cancellationsList.sort((a, b) => b.dateTimeFormatted.localeCompare(a.dateTimeFormatted));

  // 6. Mapa de Horários de Pico & Dias da Semana
  const hourBuckets = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    label: `${String(h).padStart(2, "0")}:00 - ${String(h).padStart(2, "0")}:59`,
    count: 0,
    revenue: 0,
  }));
  const DAY_NAMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const dayBuckets = DAY_NAMES.map((name, idx) => ({
    dayIndex: idx,
    label: name,
    count: 0,
    revenue: 0,
  }));

  validOrders.forEach((o) => {
    const dt = new Date(o.created_date || o.created_at || Date.now());
    const parts = getBrasiliaParts(dt);
    const amt = Number(o.total_amount ?? o.total ?? 0) || 0;
    const h = Number(parts.hour ?? dt.getHours());
    if (hourBuckets[h]) {
      hourBuckets[h].count += 1;
      hourBuckets[h].revenue += amt;
    }
    const dow = new Date(parts.year, parts.month - 1, parts.day).getDay();
    if (dayBuckets[dow]) {
      dayBuckets[dow].count += 1;
      dayBuckets[dow].revenue += amt;
    }
  });

  const peakHoursList = hourBuckets
    .filter((b) => b.count > 0)
    .map((b) => ({
      ...b,
      averageTicket: b.count > 0 ? b.revenue / b.count : 0,
      percentage: totalNetRevenue > 0 ? Number(((b.revenue / totalNetRevenue) * 100).toFixed(1)) : 0,
    }));

  const dayOfWeekList = dayBuckets.map((b) => ({
    ...b,
    averageTicket: b.count > 0 ? b.revenue / b.count : 0,
    percentage: totalNetRevenue > 0 ? Number(((b.revenue / totalNetRevenue) * 100).toFixed(1)) : 0,
  }));

  // 7. Relatórios ERP de Estoque (Kardex, Consumo, Quebras, Compras NF-e)
  const stockMovements = Array.isArray(extraData.stockMovements) ? extraData.stockMovements : [];
  const productsMap = extraData.productsMap || {};

  const kardexList = stockMovements;
  const lossesList = stockMovements.filter((m) =>
    ["adjustment", "loss"].includes(String(m.movement_type || "").toLowerCase())
  );
  const purchasesNfeList = stockMovements.filter((m) =>
    ["entry", "nfe_entry"].includes(String(m.movement_type || "").toLowerCase())
  );

  const consumptionMap = {};
  stockMovements.forEach((m) => {
    const pid = m.product_id;
    if (!pid) return;
    if (!consumptionMap[pid]) {
      const prod = productsMap[pid] || {};
      consumptionMap[pid] = {
        productId: pid,
        name: m.product_name || prod.name || "Item",
        unit: m.unit || prod.unit || "UN",
        isIngredient: Boolean(m.is_ingredient ?? prod.is_ingredient),
        entriesQty: 0,
        salesQty: 0,
        lossQty: 0,
        consumedCost: 0,
        purchasedCost: 0,
        currentStock: Number(prod.stock_qty ?? 0),
      };
    }
    const mt = String(m.movement_type || "").toLowerCase();
    const qty = Number(m.quantity || 0);
    const cost = Number(m.total_cost || 0);
    if (mt === "entry" || mt === "nfe_entry" || mt === "conversion_in") {
      consumptionMap[pid].entriesQty += Math.abs(qty);
      consumptionMap[pid].purchasedCost += cost;
    } else if (mt === "sale" || mt === "recipe_sale" || mt === "conversion_out") {
      consumptionMap[pid].salesQty += Math.abs(qty);
      consumptionMap[pid].consumedCost += cost;
    } else if (mt === "adjustment" || mt === "loss") {
      consumptionMap[pid].lossQty += qty;
    }
  });

  const ingredientsConsumptionList = Object.values(consumptionMap).sort(
    (a, b) => b.consumedCost - a.consumedCost || b.salesQty - a.salesQty
  );

  const generatedAtFormatted = formatInBrasilia(new Date(), { includeSeconds: true });
  const periodLabel = `De ${formatInBrasilia(dateRange.start, { includeTime: false })} até ${formatInBrasilia(dateRange.end, { includeTime: false })}`;

  return {
    reportType,
    storeName: tenantSettings?.restaurant_name || storeName || "PedeMuleke",
    cnpj: tenantSettings?.cnpj || tenantSettings?.document || null,
    address: tenantSettings?.address ? `${tenantSettings.address}${tenantSettings.city ? ` - ${tenantSettings.city}` : ""}` : null,
    generatedAtFormatted,
    periodLabel,
    dateRange,
    options,
    summary: {
      totalGrossRevenue,
      totalDiscounts,
      netRevenue: totalNetRevenue,
      totalOrdersCount,
      canceledOrdersCount,
      totalCanceledRevenue,
      averageTicket,
      totalDeliveryFee,
    },
    paymentMethodsList,
    channelsList,
    productsList,
    ordersDetailedList,
    cancellationsList,
    peakHoursList,
    dayOfWeekList,
    kardexList,
    ingredientsConsumptionList,
    lossesList,
    purchasesNfeList,
    dreData: extraData.dreData || null,
    cmvRows: Array.isArray(extraData.cmvRows) ? extraData.cmvRows : [],
    inventoryRows: Array.isArray(extraData.inventoryRows) ? extraData.inventoryRows : [],
  };
}

/**
 * Sanitiza células CSV contra CSV Formula Injection (=, +, -, @, \t, \r) e escapa aspas duplas.
 */
function sanitizeCsvCell(value) {
  let str = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Dispara o download de uma planilha em formato .CSV compatível com Excel brasileiro.
 */
export function exportReportToCSV(reportData, customFilename = null) {
  if (!reportData) return;

  const {
    storeName,
    reportType,
    periodLabel,
    summary,
    paymentMethodsList,
    productsList,
    ordersDetailedList,
    cancellationsList = [],
    peakHoursList = [],
    dayOfWeekList = [],
    kardexList = [],
    ingredientsConsumptionList = [],
    lossesList = [],
    purchasesNfeList = [],
    dreData = null,
  } = reportData;
  const cleanName = String(storeName || "loja").toLowerCase().replace(/[^a-z0-9]/g, "_");
  const filename = customFilename || `relatorio_${reportType}_${cleanName}_${new Date().toISOString().slice(0, 10)}.csv`;

  const lines = [];

  // Cabeçalho do CSV
  lines.push(sanitizeCsvCell(`${storeName} - Relatório Gerencial`));
  lines.push(sanitizeCsvCell(`Período: ${periodLabel}`));
  lines.push(sanitizeCsvCell(`Data de Emissão: ${reportData.generatedAtFormatted}`));
  lines.push("");

  // Resumo Financeiro
  lines.push('"DEMONSTRATIVO DE FATURAMENTO"');
  lines.push(`"(+) Faturamento Bruto (Cardápio + Taxas)";${sanitizeCsvCell(`R$ ${summary.totalGrossRevenue.toFixed(2).replace(".", ",")}`)}`);
  lines.push(`"(-) Descontos Concedidos (Cupons/Promoções)";${sanitizeCsvCell(`- R$ ${(summary.totalDiscounts || 0).toFixed(2).replace(".", ",")}`)}`);
  lines.push(`"(=) Faturamento Líquido Efetivo";${sanitizeCsvCell(`R$ ${summary.netRevenue.toFixed(2).replace(".", ",")}`)}`);
  lines.push(`"Total de Pedidos Concluídos";${sanitizeCsvCell(summary.totalOrdersCount)}`);
  lines.push(`"Ticket Médio Líquido";${sanitizeCsvCell(`R$ ${summary.averageTicket.toFixed(2).replace(".", ",")}`)}`);
  lines.push(`"Taxas de Entrega Arrecadadas";${sanitizeCsvCell(`R$ ${(summary.totalDeliveryFee || 0).toFixed(2).replace(".", ",")}`)}`);
  lines.push(`"Pedidos Cancelados";${sanitizeCsvCell(summary.canceledOrdersCount)}`);
  lines.push(`"Receita Perdida por Cancelamentos";${sanitizeCsvCell(`- R$ ${summary.totalCanceledRevenue.toFixed(2).replace(".", ",")}`)}`);
  lines.push("");

  if (reportType === "financial" || reportType === "all") {
    lines.push('"DISTRIBUIÇÃO POR MÉTODO DE PAGAMENTO"');
    lines.push('"Canal";"Qtd. Transações";"Faturamento Total (R$)";"% Representatividade";"Ticket Médio (R$)"');
    paymentMethodsList.forEach((m) => {
      lines.push(
        [
          sanitizeCsvCell(m.label),
          sanitizeCsvCell(m.count),
          sanitizeCsvCell(`R$ ${m.revenue.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`${m.percentage}%`),
          sanitizeCsvCell(`R$ ${m.averageTicket.toFixed(2).replace(".", ",")}`),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "products" || reportType === "all") {
    lines.push('"CURVA ABC - PRODUTOS MAIS VENDIDOS"');
    lines.push('"Produto";"Categoria";"Qtd. Vendida";"Faturamento (R$)";"% Participação"');
    productsList.forEach((p) => {
      lines.push(
        [
          sanitizeCsvCell(p.name),
          sanitizeCsvCell(p.category),
          sanitizeCsvCell(p.quantity),
          sanitizeCsvCell(`R$ ${p.revenue.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`${p.percentage}%`),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "orders" || reportType === "all") {
    lines.push('"EXTRATO OPERACIONAL DE PEDIDOS"');
    lines.push('"Pedido #";"Data / Hora";"Cliente";"Canal";"Itens do Pedido";"Forma de Pagamento";"Subtotal (R$)";"Taxa (R$)";"Total Líquido (R$)"');
    ordersDetailedList.forEach((o) => {
      lines.push(
        [
          sanitizeCsvCell(o.orderNumber),
          sanitizeCsvCell(o.dateTimeFormatted),
          sanitizeCsvCell(o.customerName),
          sanitizeCsvCell(o.channel),
          sanitizeCsvCell(o.itemsSummary || "—"),
          sanitizeCsvCell(o.paymentMethod),
          sanitizeCsvCell(`R$ ${o.subtotal.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${o.fee.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${o.total.toFixed(2).replace(".", ",")}`),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "cancellations") {
    lines.push('"AUDITORIA DE CANCELAMENTOS E DESCONTOS"');
    lines.push('"Pedido #";"Data / Hora";"Tipo";"Cliente";"Responsável";"Motivo / Cupom";"Valor (R$)"');
    cancellationsList.forEach((c) => {
      lines.push(
        [
          sanitizeCsvCell(c.orderNumber),
          sanitizeCsvCell(c.dateTimeFormatted),
          sanitizeCsvCell(c.auditType),
          sanitizeCsvCell(c.customerName),
          sanitizeCsvCell(c.operator),
          sanitizeCsvCell(c.reason),
          sanitizeCsvCell(`R$ ${Number(c.amount || 0).toFixed(2).replace(".", ",")}`),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "peak_hours") {
    lines.push('"VENDAS POR FAIXA HORÁRIA (MAPA DE PICO)"');
    lines.push('"Faixa Horária";"Qtd. Pedidos";"Faturamento (R$)";"Ticket Médio (R$)";"% Participação"');
    peakHoursList.forEach((h) => {
      lines.push(
        [
          sanitizeCsvCell(h.label),
          sanitizeCsvCell(h.count),
          sanitizeCsvCell(`R$ ${h.revenue.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${h.averageTicket.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`${h.percentage}%`),
        ].join(";")
      );
    });
    lines.push("");
    lines.push('"VENDAS POR DIA DA SEMANA"');
    lines.push('"Dia";"Qtd. Pedidos";"Faturamento (R$)";"Ticket Médio (R$)";"% Participação"');
    dayOfWeekList.forEach((d) => {
      lines.push(
        [
          sanitizeCsvCell(d.label),
          sanitizeCsvCell(d.count),
          sanitizeCsvCell(`R$ ${d.revenue.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${d.averageTicket.toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(`${d.percentage}%`),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "kardex") {
    lines.push('"KARDEX - EXTRATO DE MOVIMENTAÇÕES DE ESTOQUE"');
    lines.push('"Data / Hora";"Item / Insumo";"Tipo";"Quantidade";"Unidade";"Custo Unit. (R$)";"Valor Total (R$)";"Observação"');
    kardexList.forEach((m) => {
      lines.push(
        [
          sanitizeCsvCell(m.dateTimeFormatted),
          sanitizeCsvCell(m.product_name),
          sanitizeCsvCell(m.movement_label),
          sanitizeCsvCell(Number(m.quantity || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(m.unit),
          sanitizeCsvCell(`R$ ${Number(m.unit_cost || 0).toFixed(4).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${Number(m.total_cost || 0).toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(m.notes || "—"),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "ingredients_consumption") {
    lines.push('"CONSUMO DE INSUMOS E COMPRAS NO PERÍODO"');
    lines.push('"Item / Insumo";"Tipo";"Unidade";"Entradas (+)";"Saídas / Vendas (-)";"Ajustes";"Custo Consumido (R$)";"Saldo Atual"');
    ingredientsConsumptionList.forEach((item) => {
      lines.push(
        [
          sanitizeCsvCell(item.name),
          sanitizeCsvCell(item.isIngredient ? "Insumo" : "Produto"),
          sanitizeCsvCell(item.unit),
          sanitizeCsvCell(Number(item.entriesQty || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(Number(item.salesQty || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(Number(item.lossQty || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(`R$ ${Number(item.consumedCost || 0).toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(Number(item.currentStock || 0).toFixed(3).replace(".", ",")),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "losses") {
    lines.push('"QUEBRAS, PERDAS E DIVERGÊNCIAS DE BALANÇO"');
    lines.push('"Data / Hora";"Item / Insumo";"Tipo";"Diferença";"Unidade";"Impacto Financeiro (R$)";"Observação"');
    lossesList.forEach((m) => {
      lines.push(
        [
          sanitizeCsvCell(m.dateTimeFormatted),
          sanitizeCsvCell(m.product_name),
          sanitizeCsvCell(m.movement_label),
          sanitizeCsvCell(Number(m.quantity || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(m.unit),
          sanitizeCsvCell(`R$ ${Number(m.total_cost || 0).toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(m.notes || "—"),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "purchases_nfe") {
    lines.push('"HISTÓRICO DE COMPRAS E NOTAS FISCAIS (NF-e)"');
    lines.push('"Data / Hora";"Item / Insumo";"Origem";"Quantidade";"Unidade";"Custo Unit. (R$)";"Total Pago (R$)";"Nota / Fornecedor"');
    purchasesNfeList.forEach((m) => {
      lines.push(
        [
          sanitizeCsvCell(m.dateTimeFormatted),
          sanitizeCsvCell(m.product_name),
          sanitizeCsvCell(m.movement_label),
          sanitizeCsvCell(Number(m.quantity || 0).toFixed(3).replace(".", ",")),
          sanitizeCsvCell(m.unit),
          sanitizeCsvCell(`R$ ${Number(m.unit_cost || 0).toFixed(4).replace(".", ",")}`),
          sanitizeCsvCell(`R$ ${Number(m.total_cost || 0).toFixed(2).replace(".", ",")}`),
          sanitizeCsvCell(m.notes || "—"),
        ].join(";")
      );
    });
    lines.push("");
  }

  if (reportType === "dre" && dreData) {
    lines.push('"DRE GERENCIAL MENSAL (DEMONSTRATIVO DE RESULTADO)"');
    lines.push('"Conta";"Valor (R$)";"% sobre Receita"');
    lines.push(`"(+) Faturamento Bruto";${sanitizeCsvCell(`R$ ${dreData.grossRevenue.toFixed(2).replace(".", ",")}`)};"100%"`);
    lines.push(`"(-) Descontos / Cupons";${sanitizeCsvCell(`- R$ ${dreData.discounts.toFixed(2).replace(".", ",")}`)};""`);
    lines.push(`"(=) Receita Líquida de Vendas";${sanitizeCsvCell(`R$ ${dreData.netSalesRevenue.toFixed(2).replace(".", ",")}`)};"100%"`);
    lines.push(`"(-) CMV (Custo da Mercadoria Vendida)";${sanitizeCsvCell(`- R$ ${dreData.totalCmv.toFixed(2).replace(".", ",")}`)};""`);
    lines.push(`"(=) Lucro Bruto";${sanitizeCsvCell(`R$ ${dreData.grossProfit.toFixed(2).replace(".", ",")}`)};"${dreData.grossMarginPct}%"`);
    lines.push(`"(+) Outras Receitas (Financeiro)";${sanitizeCsvCell(`R$ ${dreData.otherIncomes.toFixed(2).replace(".", ",")}`)};""`);
    lines.push(`"(-) Despesas Operacionais (Financeiro)";${sanitizeCsvCell(`- R$ ${dreData.totalExpenses.toFixed(2).replace(".", ",")}`)};""`);
    dreData.expensesByCategory.forEach((cat) => {
      lines.push(`"   • ${cat.category}";${sanitizeCsvCell(`- R$ ${cat.amount.toFixed(2).replace(".", ",")}`)};"${cat.percentage}%"`);
    });
    lines.push(`"(=) Lucro Líquido Operacional";${sanitizeCsvCell(`R$ ${dreData.netProfit.toFixed(2).replace(".", ",")}`)};"${dreData.netMarginPct}%"`);
    lines.push("");
  }

  // BOM UTF-8 (\uFEFF) para forçar o Excel a reconhecer caracteres acentuados
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Dispara a impressão A4 nativa de alta fidelidade vetorial do elemento visualizado.
 */
export function triggerA4Print(elementId = "report-printable-area") {
  const printElement = document.getElementById(elementId);
  if (!printElement) {
    window.print();
    return;
  }

  // Cria iframe isolado invisível para não interferir na tela do app
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="utf-8" />
      <title>Relatório Gerencial</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 12mm 10mm 12mm 10mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          margin: 0;
          padding: 0;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #1c1917;
          background: #ffffff;
          font-size: 11px;
          line-height: 1.4;
        }
        .page-container {
          width: 100%;
          max-width: 190mm;
          margin: 0 auto;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 8px;
          margin-bottom: 14px;
          font-size: 10px;
        }
        th, td {
          padding: 5px 7px;
          border-bottom: 1px solid #e7e5e4;
        }
        th {
          background-color: #f5f5f4 !important;
          color: #44403c;
          text-transform: uppercase;
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.5px;
        }
        tr:nth-child(even) td {
          background-color: #fafaf9 !important;
        }
        .font-mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-bold { font-weight: 700; }
        .avoid-break { page-break-inside: avoid; }
      </style>
    </head>
    <body>
      <div class="page-container">
        ${printElement.innerHTML}
      </div>
    </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 1500);
  }, 400);
}

function triggerCsvDownload(lines, filename) {
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatBrNumber(value, decimals = 2) {
  return Number(value || 0).toFixed(decimals).replace(".", ",");
}

/**
 * Exporta o Relatorio Contabil de CMV e Faturamento por produto (com NCM/CEST/CFOP/CSOSN) para Excel/CSV.
 */
export function exportAccountingCmvToCSV(rows, { storeName = "Loja", startDate = "", endDate = "" } = {}) {
  const cleanName = String(storeName || "loja").toLowerCase().replace(/[^a-z0-9]/g, "_");
  const filename = `relatorio_contabil_cmv_${cleanName}_${startDate || "inicio"}_a_${endDate || "hoje"}.csv`;

  const lines = [];
  lines.push(sanitizeCsvCell(`${storeName} - Relatório Contábil de Vendas & CMV`));
  lines.push(sanitizeCsvCell(`Período: ${startDate || "-"} até ${endDate || "-"}`));
  lines.push(sanitizeCsvCell(`Emissão: ${new Date().toLocaleString("pt-BR")}`));
  lines.push("");

  const headers = [
    "Código",
    "Produto",
    "SKU",
    "EAN/Barras",
    "NCM",
    "CEST",
    "CFOP",
    "CSOSN",
    "Origem",
    "Unidade",
    "Controla Estoque",
    "Qtd Vendida",
    "Valor Vendido (R$)",
    "Custo Unitário (R$)",
    "CMV Total (R$)",
    "Lucro Bruto (R$)",
    "Margem (%)",
    "Estoque Atual",
  ];
  lines.push(headers.map(sanitizeCsvCell).join(";"));

  let sumRevenue = 0;
  let sumCmv = 0;
  let sumProfit = 0;

  for (const row of rows || []) {
    sumRevenue += Number(row.gross_revenue || 0);
    sumCmv += Number(row.total_cmv || 0);
    sumProfit += Number(row.gross_profit || 0);

    lines.push(
      [
        row.product_id,
        row.product_name,
        row.sku || "",
        row.barcode || "",
        row.ncm || "",
        row.cest || "",
        row.cfop || "",
        row.csosn || "",
        row.origin ?? 0,
        row.unit || "UN",
        row.track_stock ? "Sim" : "Não",
        formatBrNumber(row.qty_sold, 3),
        formatBrNumber(row.gross_revenue, 2),
        formatBrNumber(row.unit_cost, 4),
        formatBrNumber(row.total_cmv, 2),
        formatBrNumber(row.gross_profit, 2),
        formatBrNumber(row.margin_pct, 2),
        formatBrNumber(row.current_stock_qty, 3),
      ]
        .map(sanitizeCsvCell)
        .join(";")
    );
  }

  lines.push("");
  lines.push(
    [
      "",
      "TOTAIS DO PERÍODO",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      formatBrNumber(sumRevenue, 2),
      "",
      formatBrNumber(sumCmv, 2),
      formatBrNumber(sumProfit, 2),
      sumRevenue > 0 ? formatBrNumber((sumProfit / sumRevenue) * 100, 2) : "0,00",
      "",
    ]
      .map(sanitizeCsvCell)
      .join(";")
  );

  triggerCsvDownload(lines, filename);
}

/**
 * Exporta a Posicao Valorizada de Estoque / Inventario (Bloco H) para Excel/CSV.
 */
export function exportStockInventoryToCSV(rows, { storeName = "Loja" } = {}) {
  const cleanName = String(storeName || "loja").toLowerCase().replace(/[^a-z0-9]/g, "_");
  const todayStr = new Date().toISOString().slice(0, 10);
  const filename = `inventario_estoque_${cleanName}_${todayStr}.csv`;

  const lines = [];
  lines.push(sanitizeCsvCell(`${storeName} - Posição Valorizada de Estoque / Inventário (Bloco H)`));
  lines.push(sanitizeCsvCell(`Data de Corte: ${new Date().toLocaleString("pt-BR")}`));
  lines.push("");

  const headers = [
    "Código",
    "Produto",
    "SKU",
    "EAN/Barras",
    "NCM",
    "CEST",
    "CFOP",
    "CSOSN",
    "Origem",
    "Unidade",
    "Controla Estoque",
    "Saldo Atual",
    "Estoque Mínimo",
    "Custo Unitário (R$)",
    "Valor Total Custo (R$)",
    "Preço Venda (R$)",
    "Valor Potencial Venda (R$)",
  ];
  lines.push(headers.map(sanitizeCsvCell).join(";"));

  let totalCost = 0;
  let totalRetail = 0;

  for (const row of rows || []) {
    totalCost += Number(row.total_cost_value || 0);
    totalRetail += Number(row.total_retail_value || 0);

    lines.push(
      [
        row.product_id,
        row.product_name,
        row.sku || "",
        row.barcode || "",
        row.ncm || "",
        row.cest || "",
        row.cfop || "",
        row.csosn || "",
        row.origin ?? 0,
        row.unit || "UN",
        row.track_stock ? "Sim" : "Não",
        formatBrNumber(row.stock_qty, 3),
        formatBrNumber(row.min_stock_qty, 3),
        formatBrNumber(row.unit_cost, 4),
        formatBrNumber(row.total_cost_value, 2),
        formatBrNumber(row.sale_price, 2),
        formatBrNumber(row.total_retail_value, 2),
      ]
        .map(sanitizeCsvCell)
        .join(";")
    );
  }

  lines.push("");
  lines.push(
    [
      "",
      "TOTAL VALORIZADO DO INVENTÁRIO",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      formatBrNumber(totalCost, 2),
      "",
      formatBrNumber(totalRetail, 2),
    ]
      .map(sanitizeCsvCell)
      .join(";")
  );

  triggerCsvDownload(lines, filename);
}


