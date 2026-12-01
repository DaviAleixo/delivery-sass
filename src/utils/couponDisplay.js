const formatShortDate = (dateValue) => {
  if (!dateValue) return null;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR");
};

const formatBRL = (value) =>
  Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/**
 * Formata todas as regras de um cupom para exibição clara ao cliente final
 * (tipo/valor, escopo de aplicação, período de validade, limite de usos e pedido mínimo).
 */
export function getCouponDisplayInfo(coupon, userUsageCount = null) {
  if (!coupon) return null;

  const isPercentage = coupon.discount_type === "percentage";
  const discountValue = Number(coupon.discount_value || 0);
  const discountLabel = isPercentage
    ? `${discountValue}% OFF`
    : `R$ ${formatBRL(discountValue)} OFF`;
  const discountTypeLabel = isPercentage ? "Porcentagem" : "Valor fixo";

  const isSpecific = coupon.apply_to === "specific_products";
  const productsCount = Array.isArray(coupon.applicable_products)
    ? coupon.applicable_products.length
    : 0;
  const scopeLabel = isSpecific
    ? productsCount > 0
      ? `Em ${productsCount} ${productsCount === 1 ? "produto selecionado" : "produtos selecionados"}`
      : "Em produtos selecionados"
    : "No total do pedido";

  const startStr = formatShortDate(coupon.start_date);
  const endStr = formatShortDate(coupon.end_date);
  let validityLabel = "Sem prazo de expiração";
  if (startStr && endStr) {
    validityLabel = `${startStr} até ${endStr}`;
  } else if (endStr) {
    validityLabel = `Válido até ${endStr}`;
  } else if (startStr) {
    validityLabel = `A partir de ${startStr}`;
  }

  const limit = Number(coupon.usage_limit || 0);
  const used = typeof userUsageCount === "number" && !Number.isNaN(userUsageCount) ? userUsageCount : 0;
  let usageLabel = "Usos ilimitados";

  if (limit === 0) {
    usageLabel =
      used > 0
        ? `Usos ilimitados (já usado ${used}x)`
        : "Usos ilimitados";
  } else if (typeof userUsageCount === "number" && !Number.isNaN(userUsageCount)) {
    const remaining = Math.max(0, limit - used);
    if (remaining === 0) {
      usageLabel = `Já utilizado (${used}/${limit} ${limit === 1 ? "uso" : "usos"})`;
    } else if (used === 0) {
      usageLabel =
        limit === 1
          ? "Pode usar 1 vez (disponível)"
          : `Pode usar até ${limit} vezes (${limit} disponíveis)`;
    } else {
      usageLabel = `Usado ${used}/${limit} • ${remaining === 1 ? "resta 1 uso" : `restam ${remaining} usos`}`;
    }
  } else {
    usageLabel = limit === 1 ? "1 uso por cliente" : `Até ${limit} usos por cliente`;
  }

  const minValue = Number(coupon.min_order_value || 0);
  const minOrderLabel = minValue > 0 ? `Mínimo R$ ${formatBRL(minValue)}` : null;

  return {
    discountLabel,
    discountTypeLabel,
    scopeLabel,
    validityLabel,
    usageLabel,
    minOrderLabel,
  };
}
