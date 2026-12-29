/**
 * reportsAnalytics.js
 * 
 * Motor analítico puro e desacoplado para a aba de Relatórios:
 * - Agregação cronológica de vendas dia a dia (faturamento e ticket médio)
 * - Agregação de categorias com snapshot histórico e tolerância zero a exclusões
 * - Mapeamento e detecção de horários de pico (00h às 23h BRT)
 */

import { getBrasiliaParts, getBusinessDayParts } from "./dateTime";

/**
 * Agrupa vendas dia a dia no período selecionado (Fuso Brasília e Virada do Dia Comercial)
 * @param {Array} orders Lista de pedidos
 * @param {Date} startDate Data inicial
 * @param {Date} endDate Data final
 * @param {string} cutoffTime Horário de corte do dia comercial (ex: "04:00")
 * @returns {Array} Array de métricas diárias ordenado cronologicamente
 */
export function aggregateDailySales(
  orders = [],
  startDate = null,
  endDate = null,
  cutoffTime = "04:00"
) {
  const dailyMap = new Map();

  // Processa pedidos válidos considerando o horário de virada do dia comercial
  orders.forEach((order) => {
    if (!order.created_date) return;
    const parts = getBusinessDayParts(order.created_date, cutoffTime);
    const dateKey = parts.businessDateKey; // YYYY-MM-DD ajustado pelo corte
    const [bYear, bMonth, bDay] = dateKey.split("-");
    const displayDate = `${bDay}/${bMonth}`;

    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, {
        dateKey,
        displayDate,
        revenue: 0,
        ordersCount: 0,
        canceledRevenue: 0,
        canceledCount: 0,
        totalItemsSold: 0,
      });
    }

    const dayRecord = dailyMap.get(dateKey);
    const amount = Number(order.total_amount ?? order.total ?? 0) || 0;

    if (order.status === "cancelado") {
      dayRecord.canceledRevenue += amount;
      dayRecord.canceledCount += 1;
    } else {
      dayRecord.revenue += amount;
      dayRecord.ordersCount += 1;

      // Conta itens
      if (Array.isArray(order.items)) {
        order.items.forEach((it) => {
          dayRecord.totalItemsSold += Number(it.quantity || 1) || 1;
        });
      }
    }
  });

  // Se datas inicial e final forem fornecidas, podemos preencher dias intermediários com zero
  if (startDate && endDate) {
    const current = new Date(startDate);
    const end = new Date(endDate);
    
    // Limite de segurança de 366 dias para não travar loops
    let safetyCounter = 0;
    while (current <= end && safetyCounter < 370) {
      const parts = getBrasiliaParts(current);
      const key = parts.dateKey;
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          dateKey: key,
          displayDate: `${parts.day}/${parts.month}`,
          revenue: 0,
          ordersCount: 0,
          canceledRevenue: 0,
          canceledCount: 0,
          totalItemsSold: 0,
        });
      }
      current.setDate(current.getDate() + 1);
      safetyCounter++;
    }
  }

  // Ordena por chave YYYY-MM-DD
  const sorted = Array.from(dailyMap.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  return sorted.map((d) => ({
    ...d,
    revenue: Number(d.revenue.toFixed(2)),
    canceledRevenue: Number(d.canceledRevenue.toFixed(2)),
    averageTicket: d.ordersCount > 0 ? Number((d.revenue / d.ordersCount).toFixed(2)) : 0,
  }));
}

/**
 * Agrupa distribuição de receita por categoria com preservação histórica de nomes
 * (Snapshot de Categoria: se a categoria for deletada, mantém o nome original)
 * @param {Array} orders Lista de pedidos
 * @param {Array} categories Lista de categorias ativas (opcional)
 * @param {Array} products Lista de produtos cadastrados (opcional)
 * @returns {Array} Array de categorias ordenadas por faturamento decrescente
 */
export function aggregateCategoryDistribution(orders = [], categories = [], products = []) {
  const categoryNameMap = new Map();
  if (Array.isArray(categories)) {
    categories.forEach((c) => {
      if (c && c.id && c.name) {
        categoryNameMap.set(String(c.id), String(c.name).trim());
      }
    });
  }

  const productCategoryMap = new Map();
  if (Array.isArray(products)) {
    products.forEach((p) => {
      if (p && p.id) {
        const catId = p.category_id || p.category;
        const catName = categoryNameMap.get(String(catId)) || (typeof p.category === "string" ? p.category : null);
        productCategoryMap.set(String(p.id), { catId, catName });
      }
    });
  }

  const grouped = new Map();
  let totalRevenue = 0;

  orders.forEach((order) => {
    // Ignora cancelados
    if (order.status === "cancelado") return;
    if (!Array.isArray(order.items)) return;

    order.items.forEach((item) => {
      if (!item) return;

      // Resolução de Nome por Precedência Histórica:
      // 1. Snapshot direto no item do pedido
      let resolvedName = item.category_name ? String(item.category_name).trim() : null;

      // 2. Se não tinha snapshot, tenta via vínculo do produto cadastrado
      if (!resolvedName && item.product_id) {
        const prodInfo = productCategoryMap.get(String(item.product_id));
        if (prodInfo?.catName) resolvedName = prodInfo.catName;
        else if (prodInfo?.catId && categoryNameMap.has(String(prodInfo.catId))) {
          resolvedName = categoryNameMap.get(String(prodInfo.catId));
        }
      }

      // 3. Tenta via category_id do item se existir
      if (!resolvedName && item.category_id && categoryNameMap.has(String(item.category_id))) {
        resolvedName = categoryNameMap.get(String(item.category_id));
      }

      // 4. Tenta via string legada item.category
      if (!resolvedName && typeof item.category === "string" && item.category.trim()) {
        resolvedName = item.category.trim();
      }

      // 5. Fallback amigável (nunca null ou quebrado)
      if (!resolvedName || resolvedName === "undefined" || resolvedName === "null") {
        resolvedName = "Geral";
      }

      const qty = Math.max(1, Number(item.quantity) || 1);
      const price = Number(item.price ?? item.product_price ?? 0) || 0;
      const subtotal = Number(item.subtotal ?? (price * qty)) || 0;

      totalRevenue += subtotal;

      if (!grouped.has(resolvedName)) {
        grouped.set(resolvedName, {
          name: resolvedName,
          revenue: 0,
          items: 0,
        });
      }

      const record = grouped.get(resolvedName);
      record.revenue += subtotal;
      record.items += qty;
    });
  });

  const result = Array.from(grouped.values()).map((c) => ({
    name: c.name,
    items: c.items,
    revenue: Number(c.revenue.toFixed(2)),
    percentage: totalRevenue > 0 ? Number(((c.revenue / totalRevenue) * 100).toFixed(1)) : 0,
  }));

  // Ordena por maior faturamento
  return result.sort((a, b) => b.revenue - a.revenue);
}

/**
 * Mapeia o volume de pedidos por hora do dia (00h às 23h BRT)
 * @param {Array} orders Lista de pedidos
 * @returns {Object} { hourlyData: Array, peakHourInfo: Object }
 */
export function aggregatePeakHours(orders = []) {
  // Inicializa as 24 horas
  const hoursMap = new Map();
  for (let h = 0; h < 24; h++) {
    const label = `${String(h).padStart(2, "0")}h`;
    const range = `${String(h).padStart(2, "0")}:00 - ${String(h).padStart(2, "0")}:59`;
    hoursMap.set(h, {
      hour: h,
      label,
      range,
      ordersCount: 0,
      revenue: 0,
    });
  }

  orders.forEach((order) => {
    if (order.status === "cancelado") return;
    if (!order.created_date) return;

    const parts = getBrasiliaParts(order.created_date);
    const hour = parts.hour; // 0..23

    if (hoursMap.has(hour)) {
      const rec = hoursMap.get(hour);
      rec.ordersCount += 1;
      rec.revenue += Number(order.total_amount ?? order.total ?? 0) || 0;
    }
  });

  const hourlyData = Array.from(hoursMap.values()).map((h) => ({
    ...h,
    revenue: Number(h.revenue.toFixed(2)),
  }));

  // Identifica o horário de pico
  let peakHourInfo = null;
  let maxOrders = 0;

  hourlyData.forEach((h) => {
    if (h.ordersCount > maxOrders) {
      maxOrders = h.ordersCount;
      peakHourInfo = {
        hour: h.hour,
        label: `${String(h.hour).padStart(2, "0")}:00 às ${String(h.hour + 1).padStart(2, "0")}:00`,
        ordersCount: h.ordersCount,
        revenue: h.revenue,
      };
    }
  });

  // Se não houver pedidos no período
  if (!peakHourInfo) {
    peakHourInfo = {
      hour: 20,
      label: "Sem pedidos no período",
      ordersCount: 0,
      revenue: 0,
    };
  }

  return {
    hourlyData,
    peakHourInfo,
  };
}

/**
 * Agrupa taxas de serviço (% de atendimento/mesa) de forma cronológica com valor acumulado progressivo
 * @param {Array} sessions Lista de sessões de mesa (table_sessions)
 * @param {Array} orders Lista de pedidos (caso haja pedidos com service_fee avulso)
 * @param {Date} startDate Data inicial
 * @param {Date} endDate Data final
 * @param {boolean} isSingleDay Se true, agrega por horário (00h às 23h) para visão intra-turno
 * @returns {Object} { dailyData, totalServiceFee, totalSessionsCount, avgServiceFee, isHourly }
 */
export function aggregateServiceFeeCumulative(
  sessions = [],
  orders = [],
  startDate = null,
  endDate = null,
  isSingleDay = false
) {
  if (isSingleDay) {
    // Agregação horária para o dia (00h às 23h)
    const hoursMap = new Map();
    for (let h = 0; h < 24; h++) {
      hoursMap.set(h, {
        hour: h,
        displayDate: `${String(h).padStart(2, "0")}h`,
        dailyServiceFee: 0,
        sessionsCount: 0,
        subtotalAmount: 0,
      });
    }

    sessions.forEach((session) => {
      const fee = Number(session.service_fee || 0);
      const dateStr = session.closed_at || session.created_at;
      if (!dateStr) return;

      const parts = getBrasiliaParts(dateStr);
      const h = parts.hour;
      if (hoursMap.has(h)) {
        const rec = hoursMap.get(h);
        rec.dailyServiceFee += fee;
        rec.subtotalAmount += Number(session.subtotal || session.total_amount || 0);
        if (fee > 0) rec.sessionsCount += 1;
      }
    });

    const sessionIds = new Set(sessions.map((s) => s.id).filter(Boolean));
    orders.forEach((order) => {
      const fee = Number(order.service_fee || 0);
      if (fee <= 0) return;
      if (order.table_session_id && sessionIds.has(order.table_session_id)) return;
      if (order.status === "cancelado") return;

      const dateStr = order.created_date;
      if (!dateStr) return;

      const parts = getBrasiliaParts(dateStr);
      const h = parts.hour;
      if (hoursMap.has(h)) {
        const rec = hoursMap.get(h);
        rec.dailyServiceFee += fee;
        rec.subtotalAmount += Number(order.subtotal || order.total_amount || 0);
        rec.sessionsCount += 1;
      }
    });

    let runningCumulative = 0;
    let totalSessions = 0;
    const sorted = Array.from(hoursMap.values());
    const dailyData = sorted.map((h) => {
      runningCumulative += h.dailyServiceFee;
      totalSessions += h.sessionsCount;
      return {
        dateKey: `${h.hour}h`,
        displayDate: h.displayDate,
        dailyServiceFee: Number(h.dailyServiceFee.toFixed(2)),
        cumulativeServiceFee: Number(runningCumulative.toFixed(2)),
        sessionsCount: h.sessionsCount,
        subtotalAmount: Number(h.subtotalAmount.toFixed(2)),
      };
    });

    const totalServiceFee = Number(runningCumulative.toFixed(2));
    const avgServiceFee =
      totalSessions > 0 ? Number((totalServiceFee / totalSessions).toFixed(2)) : 0;
    const waivedSessionsCount = sessions.filter(
      (s) => s.status === "closed" && Number(s.service_fee || 0) <= 0
    ).length;

    return {
      dailyData,
      totalServiceFee,
      totalSessionsCount: totalSessions,
      waivedSessionsCount,
      avgServiceFee,
      isHourly: true,
    };
  }

  // Agregação diária padrão (Multi-day)
  const dailyMap = new Map();

  sessions.forEach((session) => {
    const fee = Number(session.service_fee || 0);
    const dateStr = session.closed_at || session.created_at;
    if (!dateStr) return;

    const parts = getBrasiliaParts(dateStr);
    const dateKey = parts.dateKey;

    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, {
        dateKey,
        displayDate: `${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")}`,
        dailyServiceFee: 0,
        sessionsCount: 0,
        subtotalAmount: 0,
      });
    }

    const rec = dailyMap.get(dateKey);
    rec.dailyServiceFee += fee;
    rec.subtotalAmount += Number(session.subtotal || session.total_amount || 0);
    if (fee > 0) rec.sessionsCount += 1;
  });

  const sessionIds = new Set(sessions.map((s) => s.id).filter(Boolean));
  orders.forEach((order) => {
    const fee = Number(order.service_fee || 0);
    if (fee <= 0) return;
    if (order.table_session_id && sessionIds.has(order.table_session_id)) return;
    if (order.status === "cancelado") return;

    const dateStr = order.created_date;
    if (!dateStr) return;

    const parts = getBrasiliaParts(dateStr);
    const dateKey = parts.dateKey;

    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, {
        dateKey,
        displayDate: `${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")}`,
        dailyServiceFee: 0,
        sessionsCount: 0,
        subtotalAmount: 0,
      });
    }

    const rec = dailyMap.get(dateKey);
    rec.dailyServiceFee += fee;
    rec.subtotalAmount += Number(order.subtotal || order.total_amount || 0);
    rec.sessionsCount += 1;
  });

  // Preenche dias sem vendas dentro do intervalo com 0
  if (startDate && endDate) {
    const current = new Date(startDate);
    const end = new Date(endDate);
    let safetyCounter = 0;
    while (current <= end && safetyCounter < 370) {
      const parts = getBrasiliaParts(current);
      const key = parts.dateKey;
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          dateKey: key,
          displayDate: `${String(parts.day).padStart(2, "0")}/${String(parts.month).padStart(2, "0")}`,
          dailyServiceFee: 0,
          sessionsCount: 0,
          subtotalAmount: 0,
        });
      }
      current.setDate(current.getDate() + 1);
      safetyCounter++;
    }
  }

  // Ordena cronologicamente por YYYY-MM-DD
  const sorted = Array.from(dailyMap.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  let runningCumulative = 0;
  let totalSessions = 0;
  const dailyData = sorted.map((d) => {
    runningCumulative += d.dailyServiceFee;
    totalSessions += d.sessionsCount;
    return {
      dateKey: d.dateKey,
      displayDate: d.displayDate,
      dailyServiceFee: Number(d.dailyServiceFee.toFixed(2)),
      cumulativeServiceFee: Number(runningCumulative.toFixed(2)),
      sessionsCount: d.sessionsCount,
      subtotalAmount: Number(d.subtotalAmount.toFixed(2)),
    };
  });

  const totalServiceFee = Number(runningCumulative.toFixed(2));
  const avgServiceFee =
    totalSessions > 0 ? Number((totalServiceFee / totalSessions).toFixed(2)) : 0;
  const waivedSessionsCount = sessions.filter(
    (s) => s.status === "closed" && Number(s.service_fee || 0) <= 0
  ).length;

  return {
    dailyData,
    totalServiceFee,
    totalSessionsCount: totalSessions,
    waivedSessionsCount,
    avgServiceFee,
    isHourly: false,
  };
}

/**
 * Agrega faturamento, volume de transações, ticket médio e % de representatividade por método de pagamento.
 * Suporta pagamentos únicos, pagamentos múltiplos fracionados (ex: mesas amortizadas) e resolução via sessões de mesa.
 * 
 * @param {Array} orders Lista de pedidos do período
 * @param {Array} tableSessions Lista de sessões de mesa fechadas no período
 * @returns {Object} { methods: Array, totalRevenue: number, totalTransactions: number, overallAverageTicket: number, topMethodByRevenue: Object, topMethodByVolume: Object }
 */
export function aggregatePaymentMethodsDistribution(orders = [], tableSessions = []) {
  const methodMap = {
    pix: {
      id: "pix",
      label: "Pix",
      count: 0,
      revenue: 0,
      color: "#059669",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      dotClass: "bg-emerald-500",
      icon: "pix",
    },
    cartao_credito: {
      id: "cartao_credito",
      label: "Cartão de Crédito",
      count: 0,
      revenue: 0,
      color: "#2563eb",
      badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
      dotClass: "bg-blue-500",
      icon: "credit_card",
    },
    cartao_debito: {
      id: "cartao_debito",
      label: "Cartão de Débito",
      count: 0,
      revenue: 0,
      color: "#0284c7",
      badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
      dotClass: "bg-sky-500",
      icon: "credit_card",
    },
    dinheiro: {
      id: "dinheiro",
      label: "Dinheiro",
      count: 0,
      revenue: 0,
      color: "#16a34a",
      badgeClass: "bg-green-50 text-green-800 border-green-200",
      dotClass: "bg-green-500",
      icon: "banknote",
    },
    vale_refeicao: {
      id: "vale_refeicao",
      label: "Vale Refeição / Voucher",
      count: 0,
      revenue: 0,
      color: "#d97706",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-200",
      dotClass: "bg-amber-500",
      icon: "receipt",
    },
    comanda_mesa: {
      id: "comanda_mesa",
      label: "Comanda / Mesa (Aberto)",
      count: 0,
      revenue: 0,
      color: "#7c3aed",
      badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
      dotClass: "bg-violet-500",
      icon: "utensils",
    },
  };

  const normalizeKey = (key) => {
    if (!key) return null;
    const k = String(key).toLowerCase().trim();
    if (k.includes("pix") || k === "mercadopago" || k === "mercado_pago") return "pix";
    if (k.includes("débito") || k.includes("debito") || k === "debit") return "cartao_debito";
    if (
      k.includes("vale") ||
      k.includes("refei") ||
      k.includes("alimenta") ||
      k === "voucher" ||
      k === "vr" ||
      k === "va" ||
      k.includes("sodexo") ||
      k.includes("alelo") ||
      k.includes("ticket") ||
      k.includes("pluxee")
    ) {
      return "vale_refeicao";
    }
    if (
      k.includes("crédito") ||
      k.includes("credito") ||
      k === "credit" ||
      k === "card_delivery" ||
      k === "cartao_entrega" ||
      k.includes("cartao")
    ) {
      return "cartao_credito";
    }
    if (k.includes("dinheiro") || k === "cash" || k === "money") return "dinheiro";
    if (k.includes("comanda") || k.includes("mesa") || k === "pagar_no_caixa" || k === "liberacao_rapida") {
      return "comanda_mesa";
    }
    return null;
  };

  const sessionMap = new Map();
  if (Array.isArray(tableSessions)) {
    tableSessions.forEach((sess) => {
      if (sess?.id) sessionMap.set(sess.id, sess);
    });
  }

  const extractDetailsPayments = (paymentDetails) => {
    if (!paymentDetails) return null;
    if (Array.isArray(paymentDetails.payments) && paymentDetails.payments.length > 0) {
      return paymentDetails.payments;
    }
    if (Array.isArray(paymentDetails) && paymentDetails.length > 0) {
      return paymentDetails;
    }
    if (typeof paymentDetails === "string") {
      try {
        const parsed = JSON.parse(paymentDetails);
        if (Array.isArray(parsed?.payments) && parsed.payments.length > 0) {
          return parsed.payments;
        }
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return null;
  };

  let grandTotalRevenue = 0;
  let grandTotalTransactions = 0;

  orders.forEach((order) => {
    if (order.status === "cancelado") return;
    const orderTotal = Number(order.total_amount ?? order.total ?? 0) || 0;
    if (orderTotal <= 0) return;

    // 1. Verifica se possui múltiplos pagamentos detalhados (ex: mesas e comandas fracionadas)
    const detailsPayments = extractDetailsPayments(order.payment_details);

    if (detailsPayments && detailsPayments.length > 0) {
      // Decompõe cada parcela para o seu método com exatidão
      detailsPayments.forEach((p) => {
        const pAmt = Number(p.amount) || 0;
        if (pAmt <= 0) return;
        const normKey = normalizeKey(p.method);
        if (!normKey || !methodMap[normKey]) return;
        methodMap[normKey].revenue += pAmt;
        methodMap[normKey].count += 1;
        grandTotalRevenue += pAmt;
        grandTotalTransactions += 1;
      });
    } else {
      // Pagamento em método único (com resolução automática de mesa via sessão fechada)
      let normKey = normalizeKey(order.payment_method);

      if (normKey === "comanda_mesa" && order.table_session_id && sessionMap.has(order.table_session_id)) {
        const session = sessionMap.get(order.table_session_id);
        const sessionPayments = extractDetailsPayments(session.payment_details);

        if (sessionPayments && sessionPayments.length > 0) {
          const validSplits = sessionPayments
            .map((p) => ({
              key: normalizeKey(p.method),
              amount: Number(p.amount) || 0,
            }))
            .filter((p) => p.amount > 0 && p.key && methodMap[p.key]);

          const splitsTotal = validSplits.reduce((sum, p) => sum + p.amount, 0);
          if (splitsTotal > 0) {
            validSplits.forEach((split) => {
              const share = orderTotal * (split.amount / splitsTotal);
              methodMap[split.key].revenue += share;
              methodMap[split.key].count += 1;
              grandTotalRevenue += share;
              grandTotalTransactions += 1;
            });
            return;
          }
        }

        const resolvedSessionKey = normalizeKey(session.payment_method);
        if (resolvedSessionKey && resolvedSessionKey !== "comanda_mesa") {
          normKey = resolvedSessionKey;
        }
      }

      if (!normKey || !methodMap[normKey]) return;
      methodMap[normKey].revenue += orderTotal;
      methodMap[normKey].count += 1;
      grandTotalRevenue += orderTotal;
      grandTotalTransactions += 1;
    }
  });

  grandTotalRevenue = Number(grandTotalRevenue.toFixed(2));

  // Converte para lista ordenada por faturamento
  const methodsList = Object.values(methodMap)
    .filter((m) => m.revenue > 0 || m.count > 0)
    .map((m) => {
      const revenue = Number(m.revenue.toFixed(2));
      const percentage = grandTotalRevenue > 0 ? Number(((revenue / grandTotalRevenue) * 100).toFixed(1)) : 0;
      const txPercentage = grandTotalTransactions > 0 ? Number(((m.count / grandTotalTransactions) * 100).toFixed(1)) : 0;
      const averageTicket = m.count > 0 ? Number((revenue / m.count).toFixed(2)) : 0;
      return {
        ...m,
        revenue,
        percentage,
        txPercentage,
        averageTicket,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const topMethodByRevenue = methodsList[0] || null;
  const topMethodByVolume = [...methodsList].sort((a, b) => b.count - a.count)[0] || null;
  const overallAverageTicket = grandTotalTransactions > 0 ? Number((grandTotalRevenue / grandTotalTransactions).toFixed(2)) : 0;

  return {
    methods: methodsList,
    totalRevenue: grandTotalRevenue,
    totalTransactions: grandTotalTransactions,
    overallAverageTicket,
    topMethodByRevenue,
    topMethodByVolume,
  };
}

/**
 * 6. Agregação por Canais de Venda / Origem dos Pedidos (Delivery vs Balcão vs Salão/Mesas)
 * Crucial para restaurantes entenderem a dependência de entrega vs atendimento local.
 *
 * @param {Array} orders Lista de pedidos do período
 * @returns {Object} { channels: Array, totalRevenue: number, totalOrders: number, topChannelByRevenue: Object }
 */
export function aggregateSalesChannels(orders = []) {
  const channelMap = {
    delivery: {
      id: "delivery",
      label: "Delivery (Entrega)",
      count: 0,
      revenue: 0,
      color: "#059669",
      icon: "bike",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    takeaway: {
      id: "takeaway",
      label: "Balcão (Retirada)",
      count: 0,
      revenue: 0,
      color: "#2563eb",
      icon: "store",
      badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    },
    table: {
      id: "table",
      label: "Salão (Mesas / Comandas)",
      count: 0,
      revenue: 0,
      color: "#d97706",
      icon: "utensils",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-200",
    },
  };

  let grandRevenue = 0;
  let grandOrders = 0;

  orders.forEach((o) => {
    if (o.status === "cancelado") return;
    const amt = Number(o.total_amount ?? o.total ?? 0) || 0;
    if (amt < 0) return;

    const isMesa = Boolean(
      o.table_number ||
      o.table_session_id ||
      o.order_type === "table" ||
      o.order_type === "mesa" ||
      o.delivery_type === "table" ||
      o.delivery_type === "mesa"
    );

    const isRetirada = Boolean(
      o.order_type === "takeaway" ||
      o.order_type === "retirada" ||
      o.order_type === "pickup" ||
      o.delivery_type === "takeaway" ||
      o.delivery_type === "retirada" ||
      o.delivery_type === "pickup"
    );

    let channelKey = "delivery";
    if (isMesa) {
      channelKey = "table";
    } else if (isRetirada) {
      channelKey = "takeaway";
    }

    channelMap[channelKey].revenue += amt;
    channelMap[channelKey].count += 1;
    grandRevenue += amt;
    grandOrders += 1;
  });

  grandRevenue = Number(grandRevenue.toFixed(2));

  const channelsList = Object.values(channelMap)
    .filter((c) => c.revenue > 0 || c.count > 0)
    .map((c) => {
      const revenue = Number(c.revenue.toFixed(2));
      const percentage = grandRevenue > 0 ? Number(((revenue / grandRevenue) * 100).toFixed(1)) : 0;
      const ordersPercentage = grandOrders > 0 ? Number(((c.count / grandOrders) * 100).toFixed(1)) : 0;
      const averageTicket = c.count > 0 ? Number((revenue / c.count).toFixed(2)) : 0;

      return {
        ...c,
        revenue,
        percentage,
        ordersPercentage,
        averageTicket,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const topChannelByRevenue = channelsList[0] || null;

  return {
    channels: channelsList,
    totalRevenue: grandRevenue,
    totalOrders: grandOrders,
    topChannelByRevenue,
  };
}

/**
 * 7. Ranking dos Top Produtos Mais Vendidos & Curva ABC
 * Agrega itens comercializados com classificação de representatividade acumulada (A = até 80%, B = 80-95%, C = 95-100%).
 *
 * @param {Array} orders Lista de pedidos do período
 * @param {number} limit Quantidade máxima a retornar (padrão 10)
 * @returns {Object} { topProducts: Array, totalItemsSold: number, totalProductsRevenue: number }
 */
export function aggregateTopProducts(orders = [], limit = 10) {
  const productMap = new Map();
  let totalItemsSold = 0;
  let totalProductsRevenue = 0;

  orders.forEach((o) => {
    if (o.status === "cancelado") return;
    const items = Array.isArray(o.items) ? o.items : [];

    items.forEach((it) => {
      if (!it) return;
      const rawName = it.product_name || it.name || "Item sem nome";
      const name = String(rawName).trim();
      const category = String(it.category_name || it.category || "Geral").trim();
      const qty = Math.max(1, Number(it.quantity || it.qty || 1));
      const unitPrice = Number(it.product_price ?? it.price ?? 0);
      const subtotal = Number(it.subtotal ?? (unitPrice * qty));

      totalItemsSold += qty;
      totalProductsRevenue += subtotal;

      const key = String(it.product_id || name).trim().toLowerCase();

      if (productMap.has(key)) {
        const prev = productMap.get(key);
        prev.quantity += qty;
        prev.revenue += subtotal;
        prev.ordersCount += 1;
      } else {
        productMap.set(key, {
          id: key,
          name,
          category,
          quantity: qty,
          revenue: subtotal,
          ordersCount: 1,
        });
      }
    });
  });

  totalProductsRevenue = Number(totalProductsRevenue.toFixed(2));

  // Ordena por maior faturamento inicial para cálculo da Curva ABC
  const sortedByRevenue = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue);

  let cumulativeRevenue = 0;
  const enrichedList = sortedByRevenue.map((p) => {
    const revenue = Number(p.revenue.toFixed(2));
    const percentage = totalProductsRevenue > 0 ? Number(((revenue / totalProductsRevenue) * 100).toFixed(1)) : 0;
    const averageUnitPrice = p.quantity > 0 ? Number((revenue / p.quantity).toFixed(2)) : 0;

    cumulativeRevenue += revenue;
    const cumulativePercentage = totalProductsRevenue > 0 ? (cumulativeRevenue / totalProductsRevenue) * 100 : 0;

    let abcClass = "C";
    if (cumulativePercentage <= 80 || (cumulativePercentage > 80 && cumulativeRevenue - revenue < totalProductsRevenue * 0.8)) {
      abcClass = "A";
    } else if (cumulativePercentage <= 95) {
      abcClass = "B";
    }

    return {
      ...p,
      revenue,
      percentage,
      averageUnitPrice,
      abcClass,
    };
  });

  return {
    topProducts: enrichedList.slice(0, limit),
    allProductsCount: enrichedList.length,
    totalItemsSold,
    totalProductsRevenue,
  };
}

/**
 * 8. Performance por Dia da Semana (Segunda a Domingo - Fuso Brasília)
 * Identifica o dia campeão de faturamento e o dia com menor volume para planejamento de equipes e promoções.
 *
 * @param {Array} orders Lista de pedidos do período
 * @returns {Object} { days: Array, bestDay: Object, slowestDay: Object, totalRevenue: number }
 */
export function aggregateDayOfWeekSales(orders = [], cutoffTime = "04:00") {
  const DAY_LABELS = [
    { index: 1, name: "Segunda-feira", short: "Seg" },
    { index: 2, name: "Terça-feira", short: "Ter" },
    { index: 3, name: "Quarta-feira", short: "Qua" },
    { index: 4, name: "Quinta-feira", short: "Qui" },
    { index: 5, name: "Sexta-feira", short: "Sex" },
    { index: 6, name: "Sábado", short: "Sáb" },
    { index: 0, name: "Domingo", short: "Dom" },
  ];

  const daysMap = new Map();
  DAY_LABELS.forEach((d) => {
    daysMap.set(d.index, {
      index: d.index,
      name: d.name,
      short: d.short,
      ordersCount: 0,
      revenue: 0,
    });
  });

  let totalRevenue = 0;
  let totalOrders = 0;

  orders.forEach((o) => {
    if (o.status === "cancelado") return;
    if (!o.created_date) return;

    // Considera a virada do dia comercial (pedidos da madrugada vinculados ao turno anterior)
    const parts = getBusinessDayParts(o.created_date, cutoffTime);
    const dayOfWeek = parts.businessDayOfWeek; // 0=Dom, 1=Seg, ... 6=Sáb
    const amt = Number(o.total_amount ?? o.total ?? 0) || 0;

    if (daysMap.has(dayOfWeek)) {
      const rec = daysMap.get(dayOfWeek);
      rec.ordersCount += 1;
      rec.revenue += amt;
      totalRevenue += amt;
      totalOrders += 1;
    }
  });

  totalRevenue = Number(totalRevenue.toFixed(2));

  // Converte na ordem de apresentação (Segunda a Domingo)
  const daysList = DAY_LABELS.map((labelInfo) => {
    const raw = daysMap.get(labelInfo.index);
    const revenue = Number(raw.revenue.toFixed(2));
    const percentage = totalRevenue > 0 ? Number(((revenue / totalRevenue) * 100).toFixed(1)) : 0;
    const averageTicket = raw.ordersCount > 0 ? Number((revenue / raw.ordersCount).toFixed(2)) : 0;

    return {
      ...raw,
      revenue,
      percentage,
      averageTicket,
    };
  });

  // Dias com vendas para calcular o melhor e o pior dia
  const activeDays = daysList.filter((d) => d.ordersCount > 0);
  const bestDay = activeDays.length > 0
    ? [...activeDays].sort((a, b) => b.revenue - a.revenue)[0]
    : null;

  const slowestDay = activeDays.length > 1
    ? [...activeDays].sort((a, b) => a.revenue - b.revenue)[0]
    : null;

  return {
    days: daysList,
    bestDay,
    slowestDay,
    totalRevenue,
    totalOrders,
  };
}

/**
 * 9. DRE Simplificada / Composição Financeira de Vendas
 * Desmembra o faturamento entre produtos brutos, fretes, serviço e deduções (cupons e cashback).
 *
 * @param {Array} orders Lista de pedidos do período
 * @param {Array} sessions Lista de sessões de mesa
 * @returns {Object}
 */
export function aggregateFinancialBreakdown(orders = [], sessions = []) {
  let grossProducts = 0;
  let deliveryFees = 0;
  let serviceFees = 0;
  let discounts = 0;
  let cashbacks = 0;
  let netRevenue = 0;
  let canceledRevenue = 0;

  orders.forEach((o) => {
    const total = Number(o.total_amount ?? o.total ?? 0) || 0;
    if (o.status === "cancelado") {
      canceledRevenue += total;
      return;
    }

    netRevenue += total;

    // Frete
    deliveryFees += Number(o.delivery_fee || 0);

    // Serviço (pedido)
    serviceFees += Number(o.service_fee || 0);

    // Descontos
    discounts += Number(o.discount_amount || o.discount || 0);

    // Cashback utilizado
    cashbacks += Number(o.cashback_used || o.cashback_discount || 0);

    // Produtos brutos
    if (Array.isArray(o.items) && o.items.length > 0) {
      o.items.forEach((it) => {
        const qty = Math.max(1, Number(it.quantity || it.qty || 1));
        const price = Number(it.product_price ?? it.price ?? 0);
        grossProducts += Number(it.subtotal ?? (price * qty));
      });
    } else {
      // Fallback se não houver itens detalhados
      const fee = Number(o.delivery_fee || 0) + Number(o.service_fee || 0);
      grossProducts += Math.max(0, total - fee);
    }
  });

  // Soma taxa de serviço das sessões de mesa fechadas/pagas e evita duplicidade com orders
  const sessionIds = new Set((sessions || []).map((s) => s.id).filter(Boolean));
  let sessionServiceFees = 0;
  if (Array.isArray(sessions)) {
    sessions.forEach((s) => {
      sessionServiceFees += Number(s.service_fee || 0);
    });
  }

  let orderOnlyServiceFees = 0;
  orders.forEach((o) => {
    if (o.status === "cancelado") return;
    if (o.table_session_id && sessionIds.has(o.table_session_id)) return;
    orderOnlyServiceFees += Number(o.service_fee || 0);
  });

  serviceFees = sessionServiceFees + orderOnlyServiceFees;
  const storeNetRevenue = Math.max(0, netRevenue - orderOnlyServiceFees);
  const totalWithServiceFees = storeNetRevenue + serviceFees;

  return {
    grossProducts: Number(grossProducts.toFixed(2)),
    deliveryFees: Number(deliveryFees.toFixed(2)),
    serviceFees: Number(serviceFees.toFixed(2)),
    discounts: Number(discounts.toFixed(2)),
    cashbacks: Number(cashbacks.toFixed(2)),
    netRevenue: Number(storeNetRevenue.toFixed(2)),
    totalWithServiceFees: Number(totalWithServiceFees.toFixed(2)),
    canceledRevenue: Number(canceledRevenue.toFixed(2)),
  };
}
