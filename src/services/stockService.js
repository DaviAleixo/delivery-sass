import { supabase } from "@/lib/supabase";
import { invalidateCache } from "@/entities/storage";
import { createFinancialEntry } from "@/services/financialService";

const toNumber = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

/**
 * Busca produtos e movimentacoes recentes de estoque de um tenant,
 * retornando tambem os indicadores consolidados para o painel.
 */
export async function fetchStockDashboardData(tenantId, { movementsLimit = 60 } = {}) {
  if (!tenantId) {
    throw new Error("tenantId obrigatorio para carregar o estoque.");
  }

  const [productsRes, movementsRes] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, category_id, price, cost_price, stock_qty, min_stock_qty, unit, track_stock, is_ingredient, auto_pause_when_zero, purchase_unit, purchase_qty, ncm, cest, cfop, csosn, origin, barcode, updated_date"
      )
      .eq("tenant_id", tenantId)
      .order("name", { ascending: true }),
    supabase
      .from("stock_movements")
      .select("id, tenant_id, product_id, movement_type, quantity, unit_cost, total_cost, reference_type, reference_id, notes, created_by, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(movementsLimit),
  ]);

  if (productsRes.error) {
    throw new Error(productsRes.error.message || "Erro ao carregar produtos do estoque.");
  }
  if (movementsRes.error) {
    throw new Error(movementsRes.error.message || "Erro ao carregar movimentacoes de estoque.");
  }

  const products = (productsRes.data || []).map((item) => ({
    ...item,
    price: toNumber(item.price, 0),
    cost_price: toNumber(item.cost_price, 0),
    stock_qty: toNumber(item.stock_qty, 0),
    min_stock_qty: toNumber(item.min_stock_qty, 0),
    unit: item.unit || "UN",
    track_stock: Boolean(item.track_stock),
    is_ingredient: Boolean(item.is_ingredient),
    auto_pause_when_zero: Boolean(item.auto_pause_when_zero),
    purchase_unit: item.purchase_unit || "",
    purchase_qty: toNumber(item.purchase_qty, 0),
  }));

  const movements = (movementsRes.data || []).map((mov) => ({
    ...mov,
    quantity: toNumber(mov.quantity, 0),
    unit_cost: toNumber(mov.unit_cost, 0),
    total_cost: toNumber(mov.total_cost, 0),
  }));

  const trackedProducts = products.filter((p) => p.track_stock);
  const lowStockProducts = trackedProducts.filter(
    (p) => p.min_stock_qty > 0 && p.stock_qty <= p.min_stock_qty && p.stock_qty > 0
  );
  const outOfStockProducts = trackedProducts.filter((p) => p.stock_qty <= 0);

  const totalInventoryCostValue = trackedProducts.reduce(
    (acc, p) => acc + Math.max(0, p.stock_qty) * Math.max(0, p.cost_price),
    0
  );

  const totalRetailValue = trackedProducts.reduce(
    (acc, p) => acc + Math.max(0, p.stock_qty) * Math.max(0, p.price),
    0
  );

  return {
    products,
    movements,
    summary: {
      totalProducts: products.length,
      totalTrackedProducts: trackedProducts.length,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      alertCount: lowStockProducts.length + outOfStockProducts.length,
      totalInventoryCostValue,
      totalRetailValue,
    },
  };
}

/**
 * Registra entrada de estoque via RPC atomica no banco,
 * opcionalmente atualizando o custo medio/unitario e lancando despesa no Financeiro.
 */
export async function registerStockEntry({
  tenantId,
  productId,
  quantity,
  unitCost = 0,
  conversionFactor = 1,
  notes = "",
  referenceType = "manual_entry",
  referenceId = null,
  createFinancialEntry = false,
  financialStatus = "paid",
  accountCode = "bank",
  dueDate = null,
  operatorName = null,
  updateCost = true,
}) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  if (!productId) throw new Error("Selecione um produto.");

  const qty = toNumber(quantity, 0);
  if (qty <= 0) throw new Error("Quantidade de entrada deve ser maior que zero.");

  const factor = toNumber(conversionFactor, 1);
  if (factor <= 0) throw new Error("Fator de conversao deve ser maior que zero.");

  const { data, error } = await supabase.rpc("register_stock_entry", {
    p_tenant_id: tenantId,
    p_product_id: String(productId),
    p_quantity: qty,
    p_unit_cost: Math.max(0, toNumber(unitCost, 0)),
    p_conversion_factor: factor,
    p_notes: notes || "",
    p_reference_type: referenceType || "manual_entry",
    p_reference_id: referenceId ? String(referenceId) : null,
    p_create_financial_entry: Boolean(createFinancialEntry),
    p_financial_status: financialStatus || "paid",
    p_account_code: accountCode || "bank",
    p_due_date: dueDate || new Date().toISOString().slice(0, 10),
    p_operator_name: operatorName || null,
    p_update_cost: Boolean(updateCost),
  });

  if (error) {
    throw new Error(error.message || "Erro ao registrar entrada de estoque.");
  }

  invalidateCache("products");
  return data;
}

/**
 * Registra perda/quebra ('loss') ou ajuste direto de saldo ('set_balance') via RPC.
 */
export async function registerStockAdjustment({
  tenantId,
  productId,
  mode,
  quantity,
  notes = "",
}) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  if (!productId) throw new Error("Selecione um produto.");
  if (mode !== "loss" && mode !== "set_balance") {
    throw new Error("Modo de ajuste invalido. Use 'loss' ou 'set_balance'.");
  }

  const qty = toNumber(quantity, NaN);
  if (!Number.isFinite(qty)) throw new Error("Informe uma quantidade valida.");
  if (mode === "loss" && qty <= 0) {
    throw new Error("Quantidade de perda deve ser maior que zero.");
  }
  if (mode === "set_balance" && qty < 0) {
    throw new Error("Saldo ajustado nao pode ser negativo.");
  }

  const { data, error } = await supabase.rpc("register_stock_adjustment", {
    p_tenant_id: tenantId,
    p_product_id: String(productId),
    p_mode: mode,
    p_quantity: qty,
    p_notes: notes || "",
  });

  if (error) {
    throw new Error(error.message || "Erro ao ajustar saldo de estoque.");
  }

  invalidateCache("products");
  return data;
}

/**
 * Ativa ou desativa rapidamente o controle de estoque de um produto.
 */
export async function toggleProductStockTracking(tenantId, productId, trackStock) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  if (!productId) throw new Error("productId obrigatorio.");

  const { data, error } = await supabase
    .from("products")
    .update({ track_stock: Boolean(trackStock) })
    .eq("id", String(productId))
    .eq("tenant_id", tenantId)
    .select("id, track_stock")
    .single();

  if (error) {
    throw new Error(error.message || "Erro ao atualizar controle de estoque do produto.");
  }

  invalidateCache("products");
  return data;
}

/**
 * Busca os vinculos salvos entre codigos de fornecedor (NF-e) e produtos do cardapio.
 */
export async function fetchSupplierMappings(tenantId, supplierCnpj) {
  if (!tenantId || !supplierCnpj) return [];
  const cleanCnpj = String(supplierCnpj).replace(/\D/g, "");
  if (!cleanCnpj) return [];

  const { data, error } = await supabase
    .from("stock_supplier_mappings")
    .select("id, supplier_cnpj, supplier_product_code, supplier_product_name, supplier_unit, product_id, conversion_factor")
    .eq("tenant_id", tenantId)
    .eq("supplier_cnpj", cleanCnpj);

  if (error) {
    throw new Error(error.message || "Erro ao buscar vinculos de fornecedor.");
  }

  return data || [];
}

/**
 * Salva ou atualiza vinculos fornecedor -> produto para reutilizacao em proximas compras XML.
 */
export async function upsertSupplierMappings(tenantId, supplierCnpj, mappings) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  const cleanCnpj = String(supplierCnpj || "").replace(/\D/g, "");
  if (!cleanCnpj || !Array.isArray(mappings) || mappings.length === 0) return [];

  const rows = mappings
    .filter((m) => m.supplierProductCode && m.productId)
    .map((m) => ({
      tenant_id: tenantId,
      supplier_cnpj: cleanCnpj,
      supplier_product_code: String(m.supplierProductCode),
      supplier_product_name: m.supplierProductName ? String(m.supplierProductName) : null,
      supplier_unit: m.supplierUnit ? String(m.supplierUnit).trim().toUpperCase() : null,
      product_id: String(m.productId),
      conversion_factor: Math.max(0.0001, toNumber(m.conversionFactor, 1)),
      updated_at: new Date().toISOString(),
    }));

  if (rows.length === 0) return [];

  const { data, error } = await supabase
    .from("stock_supplier_mappings")
    .upsert(rows, { onConflict: "tenant_id,supplier_cnpj,supplier_product_code" })
    .select();

  if (error) {
    throw new Error(error.message || "Erro ao salvar vinculos do fornecedor.");
  }

  return data || [];
}

/**
 * Importa itens de uma NF-e parseada:
 * 1) Persiste vinculos em stock_supplier_mappings
 * 2) Executa registerStockEntry para cada item vinculado (com fator de conversao)
 * 3) Opcionalmente preenche dados fiscais vazios (NCM/CEST/CFOP/CSOSN/Origem/EAN) no produto
 * 4) Opcionalmente lanca as parcelas <dup> no Financeiro como contas a pagar
 */
export async function importNfeStockAndPayables({
  tenantId,
  parsedNfe,
  itemSelections,
  existingProductsById = {},
  updateCost = true,
  updateMissingFiscalFields = true,
  createPayables = true,
  accountCode = "bank",
  operatorName = null,
}) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  if (!parsedNfe) throw new Error("Dados da NF-e obrigatorios.");

  const linkedRows = (itemSelections || []).filter((row) => row.include && row.productId);
  if (linkedRows.length === 0) {
    throw new Error("Vincule pelo menos um item do XML a um produto antes de confirmar.");
  }

  const supplierCnpj = parsedNfe.supplier?.document || "";
  const supplierLabel = parsedNfe.supplier?.fantasyName || parsedNfe.supplier?.name || "Fornecedor XML";
  const nfNumber = parsedNfe.invoiceNumber || "-";
  const refId = parsedNfe.accessKey || `NFE-${nfNumber}`;

  if (supplierCnpj) {
    await upsertSupplierMappings(
      tenantId,
      supplierCnpj,
      linkedRows.map((row) => ({
        supplierProductCode: row.supplierProductCode,
        supplierProductName: row.supplierProductName,
        supplierUnit: row.xmlUnit,
        productId: row.productId,
        conversionFactor: row.conversionFactor,
      }))
    );
  }

  const entryResults = [];
  for (const row of linkedRows) {
    const res = await registerStockEntry({
      tenantId,
      productId: row.productId,
      quantity: row.quantity,
      unitCost: row.unitCost,
      conversionFactor: row.conversionFactor,
      notes: `NF-e ${nfNumber} • ${supplierLabel} (${row.supplierProductCode})`,
      referenceType: "nfe_xml",
      referenceId: refId,
      createFinancialEntry: false,
      operatorName,
      updateCost,
    });
    entryResults.push(res);

    if (updateMissingFiscalFields) {
      const currentProduct = existingProductsById[String(row.productId)] || {};
      const patch = {};
      if (!currentProduct.ncm && row.ncm) patch.ncm = row.ncm;
      if (!currentProduct.cest && row.cest) patch.cest = row.cest;
      if (!currentProduct.cfop && row.cfop) patch.cfop = row.cfop;
      if (!currentProduct.csosn && row.csosn) patch.csosn = row.csosn;
      if ((currentProduct.origin === null || currentProduct.origin === undefined || currentProduct.origin === "") && row.origin !== "") {
        patch.origin = Number(row.origin);
      }
      if (!currentProduct.barcode && row.ean) patch.barcode = row.ean;

      if (Object.keys(patch).length > 0) {
        await supabase
          .from("products")
          .update(patch)
          .eq("id", String(row.productId))
          .eq("tenant_id", tenantId);
      }
    }
  }

  let payablesCreated = 0;
  if (createPayables) {
    const installments =
      Array.isArray(parsedNfe.installments) && parsedNfe.installments.length > 0
        ? parsedNfe.installments
        : [
            {
              number: "001",
              dueDate: new Date().toISOString().slice(0, 10),
              amount: toNumber(parsedNfe.totals?.invoiceTotal, 0),
            },
          ];

    const totalCount = installments.length;
    for (const dup of installments) {
      if (toNumber(dup.amount, 0) <= 0) continue;
      await createFinancialEntry({
        tenantId,
        entryType: "expense",
        description: `NF-e ${nfNumber} (${supplierLabel}) - Parcela ${dup.number}/${totalCount}`,
        category: "Fornecedores / Insumos",
        amount: toNumber(dup.amount, 0),
        accountCode: accountCode || "bank",
        status: "pending",
        dueDate: dup.dueDate || new Date().toISOString().slice(0, 10),
        operatorName: operatorName || "Importação XML",
        notes: `Importação XML NF-e ${nfNumber} | CNPJ: ${supplierCnpj || "-"} | Chave: ${parsedNfe.accessKey || "-"}`,
        sourceType: "nfe_xml",
        sourceId: null,
        idempotencyKey: `nfe:${refId}:dup:${dup.number}`,
      });
      payablesCreated += 1;
    }
  }

  invalidateCache("products");
  return {
    importedItemsCount: entryResults.length,
    payablesCreated,
  };
}

/**
 * Busca o Relatorio Contabil (CMV + Receita + Impostos por produto) via RPC no PostgreSQL.
 */
export async function fetchAccountingCmvReport(tenantId, startDate, endDate) {
  if (!tenantId) throw new Error("tenantId obrigatorio para relatorio CMV.");

  const { data, error } = await supabase.rpc("get_accounting_cmv_report", {
    p_tenant_id: tenantId,
    p_start_date: startDate || undefined,
    p_end_date: endDate || undefined,
  });

  if (error) {
    throw new Error(error.message || "Erro ao gerar relatorio contabil de CMV.");
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Busca a Posicao Valorizada de Estoque / Inventario (Bloco H) via RPC no PostgreSQL.
 */
export async function fetchStockInventoryReport(tenantId) {
  if (!tenantId) throw new Error("tenantId obrigatorio para inventario de estoque.");

  const { data, error } = await supabase.rpc("get_stock_inventory_report", {
    p_tenant_id: tenantId,
  });

  if (error) {
    throw new Error(error.message || "Erro ao gerar relatorio de inventario.");
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Lista todas as fichas tecnicas (composicao de insumos) dos produtos da loja.
 */
export async function fetchProductRecipes(tenantId) {
  if (!tenantId) return [];

  const { data, error } = await supabase
    .from("product_stock_recipes")
    .select("id, tenant_id, parent_product_id, ingredient_product_id, quantity, created_at, updated_at")
    .eq("tenant_id", tenantId);

  if (error) {
    throw new Error(error.message || "Erro ao carregar fichas tecnicas.");
  }

  return (data || []).map((row) => ({
    ...row,
    quantity: toNumber(row.quantity, 0),
  }));
}

/**
 * Salva (substitui) os insumos da Ficha Tecnica de um produto vendido.
 */
export async function saveProductRecipe(
  tenantId,
  parentProductId,
  ingredients = [],
  { estimatedCost = null } = {}
) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  if (!parentProductId) throw new Error("parentProductId obrigatorio.");

  const parentId = String(parentProductId);

  const { error: deleteError } = await supabase
    .from("product_stock_recipes")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("parent_product_id", parentId);

  if (deleteError) {
    throw new Error(deleteError.message || "Erro ao atualizar ficha tecnica.");
  }

  const validRows = (ingredients || [])
    .filter(
      (item) =>
        item.ingredientProductId &&
        String(item.ingredientProductId) !== parentId &&
        toNumber(item.quantity, 0) > 0
    )
    .map((item) => ({
      tenant_id: tenantId,
      parent_product_id: parentId,
      ingredient_product_id: String(item.ingredientProductId),
      quantity: toNumber(item.quantity, 0),
      updated_at: new Date().toISOString(),
    }));

  if (validRows.length === 0) {
    return [];
  }

  const { data, error: insertError } = await supabase
    .from("product_stock_recipes")
    .insert(validRows)
    .select();

  if (insertError) {
    throw new Error(insertError.message || "Erro ao salvar insumos da ficha tecnica.");
  }

  // Sincroniza o CMV calculado da Ficha Técnica no cost_price do produto pai
  if (estimatedCost !== null && Number.isFinite(Number(estimatedCost)) && Number(estimatedCost) > 0) {
    await supabase
      .from("products")
      .update({
        cost_price: Number(Number(estimatedCost).toFixed(4)),
        updated_date: new Date().toISOString(),
      })
      .eq("tenant_id", tenantId)
      .eq("id", parentId);
    invalidateCache("products");
  }

  return data || [];
}

/**
 * Cria um novo Insumo / Matéria-Prima (nao aparece no cardapio de vendas).
 */
export async function createIngredientProduct(tenantId, payload) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  const cleanName = String(payload?.name || "").trim();
  if (!cleanName) throw new Error("Informe o nome do insumo.");

  const unit = String(payload?.unit || "ml").trim() || "ml";
  const initialQty = Math.max(0, toNumber(payload?.initialQty, 0));
  const minQty = Math.max(0, toNumber(payload?.minStockQty, 0));
  const unitCost = Math.max(0, toNumber(payload?.unitCost, 0));
  const purchaseUnit = String(payload?.purchaseUnit || "").trim() || null;
  const purchaseQty = toNumber(payload?.purchaseQty, 0) > 0 ? toNumber(payload.purchaseQty, 0) : null;

  const newId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ing_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from("products")
    .insert({
      id: newId,
      tenant_id: tenantId,
      name: cleanName,
      description: "Insumo / Matéria-Prima (Uso interno)",
      price: 0,
      cost_price: unitCost,
      stock_qty: initialQty,
      min_stock_qty: minQty,
      unit,
      track_stock: true,
      available: false,
      is_ingredient: true,
      purchase_unit: purchaseUnit,
      purchase_qty: purchaseQty,
      created_date: nowIso,
      updated_date: nowIso,
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message || "Erro ao cadastrar insumo.");
  }

  if (initialQty > 0) {
    await supabase.from("stock_movements").insert({
      tenant_id: tenantId,
      product_id: newId,
      movement_type: "manual_entry",
      quantity: initialQty,
      unit_cost: unitCost,
      total_cost: Number((initialQty * unitCost).toFixed(4)),
      reference_type: "initial_ingredient",
      notes: "Saldo inicial do insumo",
    });
  }

  invalidateCache("products");
  return {
    ...data,
    price: 0,
    cost_price: toNumber(data?.cost_price, 0),
    stock_qty: toNumber(data?.stock_qty, 0),
    min_stock_qty: toNumber(data?.min_stock_qty, 0),
    unit: data?.unit || unit,
    track_stock: true,
    is_ingredient: true,
    purchase_unit: data?.purchase_unit || "",
    purchase_qty: toNumber(data?.purchase_qty, 0),
  };
}

/**
 * Atualiza a Embalagem de Compra (ex.: 1 PCT = 1000 g) e minimo de um insumo existente.
 */
export async function updateIngredientPackaging(tenantId, productId, payload) {
  if (!tenantId || !productId) throw new Error("Parametros invalidos.");
  const purchaseUnit = String(payload?.purchaseUnit || "").trim() || null;
  const purchaseQty = toNumber(payload?.purchaseQty, 0) > 0 ? toNumber(payload.purchaseQty, 0) : null;
  const minQty = payload?.minStockQty !== undefined ? Math.max(0, toNumber(payload.minStockQty, 0)) : undefined;

  const updateData = {
    purchase_unit: purchaseUnit,
    purchase_qty: purchaseQty,
    updated_date: new Date().toISOString(),
  };
  if (minQty !== undefined) updateData.min_stock_qty = minQty;
  if (payload?.name && String(payload.name).trim()) updateData.name = String(payload.name).trim();
  if (payload?.unit && String(payload.unit).trim()) updateData.unit = String(payload.unit).trim();
  if (payload?.unitCost !== undefined && payload?.unitCost !== null && payload?.unitCost !== "") {
    updateData.cost_price = Math.max(0, toNumber(payload.unitCost, 0));
  }

  const { data, error } = await supabase
    .from("products")
    .update(updateData)
    .eq("tenant_id", tenantId)
    .eq("id", String(productId))
    .select()
    .single();

  if (error) {
    throw new Error(error.message || "Erro ao atualizar embalagem do insumo.");
  }
  invalidateCache("products");
  return data;
}

/**
 * Remove um insumo cadastrado (caso nao esteja em uso).
 */
export async function deleteIngredientProduct(tenantId, productId) {
  if (!tenantId || !productId) throw new Error("Parametros invalidos.");
  const { error } = await supabase
    .from("products")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("id", String(productId))
    .eq("is_ingredient", true);

  if (error) {
    throw new Error(error.message || "Erro ao remover insumo.");
  }
  invalidateCache("products");
}

/**
 * Converte/produz um insumo bruto em outro insumo pronto (ex.: KG -> ml ou KG -> UN) com rateio de custo.
 */
export async function convertStockIngredient({
  tenantId,
  sourceProductId,
  sourceQty,
  targetProductId,
  targetQty,
  notes = "",
}) {
  if (!tenantId) throw new Error("tenantId obrigatorio.");
  const { data, error } = await supabase.rpc("convert_stock_ingredient", {
    p_tenant_id: tenantId,
    p_source_product_id: String(sourceProductId),
    p_source_qty: toNumber(sourceQty, 0),
    p_target_product_id: String(targetProductId),
    p_target_qty: toNumber(targetQty, 0),
    p_notes: notes ? String(notes).trim() : null,
  });

  if (error) {
    throw new Error(error.message || "Erro ao converter insumo.");
  }

  invalidateCache("products");
  return data;
}

/**
 * Ativa ou desativa a pausa automatica no cardapio quando o estoque do produto zerar.
 */
export async function toggleProductAutoPause(tenantId, productId, autoPauseWhenZero) {
  if (!tenantId || !productId) throw new Error("Parametros invalidos.");
  const { error } = await supabase
    .from("products")
    .update({
      auto_pause_when_zero: Boolean(autoPauseWhenZero),
      updated_date: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId)
    .eq("id", String(productId));

  if (error) {
    throw new Error(error.message || "Erro ao alterar pausa automática.");
  }
  invalidateCache("products");
}
