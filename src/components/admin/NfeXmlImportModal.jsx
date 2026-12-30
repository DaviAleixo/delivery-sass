import React, { useState, useMemo, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FileCode2, Upload, CheckCircle2, AlertCircle, Link2, Receipt, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { parseNfeXml, suggestConversionForTarget } from "@/services/nfeXmlParser";
import {
  fetchSupplierMappings,
  importNfeStockAndPayables,
  fetchProductRecipes,
} from "@/services/stockService";

function formatMoney(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;
}

function formatCnpj(doc) {
  const digits = String(doc || "").replace(/\D/g, "");
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  return doc || "-";
}

export default function NfeXmlImportModal({
  open,
  onOpenChange,
  tenantId,
  products = [],
  operatorName = null,
  onSuccess,
}) {
  const [fileName, setFileName] = useState("");
  const [parsedNfe, setParsedNfe] = useState(null);
  const [itemSelections, setItemSelections] = useState([]);
  const [loadingXml, setLoadingXml] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [updateCost, setUpdateCost] = useState(true);
  const [updateMissingFiscalFields, setUpdateMissingFiscalFields] = useState(true);
  const [createPayables, setCreatePayables] = useState(true);
  const [accountCode, setAccountCode] = useState("bank");
  const [recipes, setRecipes] = useState([]);

  useEffect(() => {
    if (!open || !tenantId) return;
    fetchProductRecipes(tenantId)
      .then((res) => setRecipes(res || []))
      .catch(() => setRecipes([]));
  }, [open, tenantId]);

  const productsById = useMemo(() => {
    const map = {};
    for (const p of products) map[String(p.id)] = p;
    return map;
  }, [products]);

  // Detector de Aumento de Fornecedor + Alerta de Margem no Cardápio
  const priceHikeAlerts = useMemo(() => {
    if (!parsedNfe || itemSelections.length === 0) return { itemHikes: {}, menuImpacts: [] };
    const itemHikes = {};
    const deltaByIngredient = {};

    for (const row of itemSelections) {
      if (!row.include || !row.productId) continue;
      const prod = productsById[String(row.productId)];
      if (!prod) continue;
      const factor = Math.max(0.0001, Number(row.conversionFactor) || 1);
      const effectiveQty = row.xmlQty * factor;
      const newUnitCost = effectiveQty > 0 ? row.xmlTotal / effectiveQty : 0;
      const prevUnitCost = Number(prod.cost_price || 0);

      if (prevUnitCost > 0 && newUnitCost > prevUnitCost * 1.02) {
        const pctIncrease = ((newUnitCost - prevUnitCost) / prevUnitCost) * 100;
        itemHikes[row.xmlIndex] = {
          pctIncrease,
          prevUnitCost,
          newUnitCost,
        };
        deltaByIngredient[String(prod.id)] = {
          ingredientName: prod.name,
          pctIncrease,
          unitDelta: newUnitCost - prevUnitCost,
        };
      }
    }

    const impactMap = {};
    for (const rec of recipes) {
      const ingDelta = deltaByIngredient[String(rec.ingredient_product_id)];
      if (!ingDelta) continue;
      const parent = productsById[String(rec.parent_product_id)];
      if (!parent || parent.is_ingredient) continue;
      const key = String(parent.id);
      if (!impactMap[key]) {
        impactMap[key] = {
          id: key,
          name: parent.name,
          salePrice: Number(parent.price || 0),
          oldCost: Number(parent.cost_price || 0),
          costDelta: 0,
        };
      }
      impactMap[key].costDelta += Number(rec.quantity || 0) * ingDelta.unitDelta;
    }

    const menuImpacts = Object.values(impactMap)
      .filter((m) => m.costDelta > 0.005 && m.salePrice > 0)
      .map((m) => {
        const newCost = m.oldCost + m.costDelta;
        const oldMarginPct = ((m.salePrice - m.oldCost) / m.salePrice) * 100;
        const newMarginPct = ((m.salePrice - newCost) / m.salePrice) * 100;
        const targetFactor = oldMarginPct > 0 && oldMarginPct < 100 ? 1 - oldMarginPct / 100 : 0.3;
        const suggestedPrice = targetFactor > 0 ? newCost / targetFactor : m.salePrice;
        return {
          ...m,
          newCost,
          oldMarginPct,
          newMarginPct,
          suggestedPrice,
        };
      });

    return { itemHikes, menuImpacts };
  }, [parsedNfe, itemSelections, productsById, recipes]);

  const resetState = () => {
    setFileName("");
    setParsedNfe(null);
    setItemSelections([]);
  };

  const handleClose = (nextOpen) => {
    if (!nextOpen && !submitting) {
      resetState();
    }
    onOpenChange(nextOpen);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingXml(true);
    try {
      const xmlText = await file.text();
      const parsed = parseNfeXml(xmlText);

      let mappings = [];
      if (tenantId && parsed.supplier?.document) {
        try {
          mappings = await fetchSupplierMappings(tenantId, parsed.supplier.document);
        } catch (mapErr) {
          console.warn("[NfeXmlImportModal] Nao foi possivel carregar vinculos salvos:", mapErr);
        }
      }

      const mappingByCode = new Map();
      for (const m of mappings) {
        mappingByCode.set(String(m.supplier_product_code), m);
      }

      const productByBarcode = new Map();
      for (const p of products) {
        if (p.barcode) productByBarcode.set(String(p.barcode).trim(), p);
      }

      const initialRows = parsed.items.map((item) => {
        const saved = mappingByCode.get(String(item.supplierProductCode));
        const byEan = item.ean ? productByBarcode.get(String(item.ean).trim()) : null;
        const matchedProductId = saved?.product_id
          ? String(saved.product_id)
          : byEan
          ? String(byEan.id)
          : "";

        const matchedObj = matchedProductId ? productsById[matchedProductId] : null;
        const smartFactor = matchedObj
          ? suggestConversionForTarget(item.unit, item.name, matchedObj)
          : item.suggestedConversionFactor || 1;

        return {
          lineNumber: item.lineNumber,
          supplierProductCode: item.supplierProductCode,
          supplierProductName: item.name,
          ean: item.ean,
          ncm: item.ncm,
          cest: item.cest,
          cfop: item.cfop,
          csosn: item.csosn,
          origin: item.origin,
          xmlUnit: item.unit,
          savedUnit: saved?.supplier_unit || "",
          quantity: item.quantity,
          unitCost: item.unitCost,
          totalCost: item.totalCost,
          productId: matchedProductId,
          conversionFactor: saved?.conversion_factor
            ? String(saved.conversion_factor)
            : String(smartFactor),
          matchedFromSaved: Boolean(saved?.product_id),
          include: true,
        };
      });

      setFileName(file.name);
      setParsedNfe(parsed);
      setItemSelections(initialRows);
    } catch (err) {
      console.error("[NfeXmlImportModal] Erro ao ler XML:", err);
      toast.error(err.message || "Falha ao ler arquivo XML da NF-e.");
    } finally {
      setLoadingXml(false);
      e.target.value = "";
    }
  };

  const updateRow = (index, patch) => {
    setItemSelections((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const linkedCount = useMemo(
    () => itemSelections.filter((r) => r.include && r.productId).length,
    [itemSelections]
  );

  const handleConfirm = async () => {
    if (!tenantId || !parsedNfe) return;
    setSubmitting(true);
    try {
      const result = await importNfeStockAndPayables({
        tenantId,
        parsedNfe,
        itemSelections,
        existingProductsById: productsById,
        updateCost,
        updateMissingFiscalFields,
        createPayables,
        accountCode,
        operatorName,
      });

      toast.success(
        `NF-e ${parsedNfe.invoiceNumber} importada! ${result.importedItemsCount} item(ns) no estoque` +
          (result.payablesCreated > 0
            ? ` e ${result.payablesCreated} parcela(s) lançada(s) no Financeiro.`
            : ".")
      );
      resetState();
      onOpenChange(false);
      if (onSuccess) await onSuccess();
    } catch (err) {
      console.error("[NfeXmlImportModal] Erro na importacao:", err);
      toast.error(err.message || "Erro ao importar XML da NF-e.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-emerald-600" />
            Importar XML de Compra (NF-e 4.00)
          </DialogTitle>
        </DialogHeader>

        {!parsedNfe ? (
          <div className="py-8">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-10 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/40 transition-colors">
              <Upload className="w-10 h-10 text-emerald-600 mb-3" />
              <span className="text-sm font-semibold text-gray-800">
                {loadingXml ? "Lendo XML..." : "Clique para selecionar o arquivo .xml da NF-e"}
              </span>
              <span className="text-xs text-gray-500 mt-1">
                O sistema extrai fornecedor, itens, conversão de embalagem e duplicatas (&lt;dup&gt;) automaticamente.
              </span>
              <input
                type="file"
                accept=".xml,text/xml,application/xml"
                className="hidden"
                onChange={handleFileChange}
                disabled={loadingXml}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Resumo da NF-e */}
            <div className="rounded-xl border bg-gray-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="bg-white">
                    NF-e {parsedNfe.invoiceNumber || "-"} • Série {parsedNfe.serie || "1"}
                  </Badge>
                  <span className="text-xs text-gray-500">{fileName}</span>
                </div>
                <div className="font-semibold text-gray-900">
                  {parsedNfe.supplier.fantasyName || parsedNfe.supplier.name}
                </div>
                <div className="text-xs text-gray-500">
                  CNPJ: {formatCnpj(parsedNfe.supplier.document)} • {parsedNfe.items.length} item(ns)
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-xs text-gray-500">Valor Total da Nota</div>
                  <div className="text-lg font-bold text-gray-900">
                    {formatMoney(parsedNfe.totals.invoiceTotal)}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={resetState} disabled={submitting}>
                  Trocar XML
                </Button>
              </div>
            </div>

            {/* Itens da Nota */}
            <div className="border rounded-xl overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-gray-50 border-b text-gray-600 text-xs uppercase">
                  <tr>
                    <th className="px-3 py-2.5 text-center">Importar</th>
                    <th className="px-3 py-2.5 text-left">Item na NF-e</th>
                    <th className="px-3 py-2.5 text-left min-w-[230px]">Vincular ao Produto</th>
                    <th className="px-3 py-2.5 text-center w-36">Qtd. por Embalagem</th>
                    <th className="px-3 py-2.5 text-right">Entrada Final</th>
                    <th className="px-3 py-2.5 text-right">Custo Unit. Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itemSelections.map((row, idx) => {
                    const linkedProduct = row.productId ? productsById[row.productId] : null;
                    const factor = Math.max(0.0001, Number(row.conversionFactor) || 1);
                    const effectiveQty = row.quantity * factor;
                    const effectiveUnitCost = row.unitCost / factor;

                    return (
                      <tr key={`${row.supplierProductCode}-${idx}`} className={!row.include ? "opacity-50" : ""}>
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={row.include}
                            onChange={(e) => updateRow(idx, { include: e.target.checked })}
                            className="h-4 w-4 accent-emerald-600"
                          />
                        </td>

                        <td className="px-3 py-3">
                          <div className="font-medium text-gray-900 leading-snug">
                            {row.supplierProductName}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-2">
                            <span>Cód: {row.supplierProductCode}</span>
                            <span>• {row.quantity} {row.xmlUnit}</span>
                            <span>• {formatMoney(row.unitCost)}/{row.xmlUnit}</span>
                            {row.ncm && <span>• NCM {row.ncm}</span>}
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          <select
                            className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                            value={row.productId}
                            onChange={(e) => {
                              const nextProdId = e.target.value;
                              const nextProd = nextProdId ? productsById[nextProdId] : null;
                              const smartFactor = nextProd
                                ? suggestConversionForTarget(row.xmlUnit, row.supplierProductName, nextProd)
                                : 1;
                              updateRow(idx, {
                                productId: nextProdId,
                                conversionFactor: String(smartFactor),
                              });
                            }}
                            disabled={!row.include}
                          >
                            <option value="">-- Selecione o produto --</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.unit})
                              </option>
                            ))}
                          </select>
                          {row.matchedFromSaved && row.productId && (
                            <div className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1">
                              <Link2 className="w-3 h-3" />
                              Vínculo automático salvo
                            </div>
                          )}
                          {row.include &&
                            row.savedUnit &&
                            row.savedUnit.toUpperCase() !== String(row.xmlUnit || "").toUpperCase() && (
                              <div className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-1">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                Unidade mudou ({row.savedUnit} → {row.xmlUnit}). Confira quanto vem por embalagem!
                              </div>
                            )}
                          {row.include &&
                            linkedProduct &&
                            String(row.xmlUnit || "").toUpperCase() !==
                              String(linkedProduct.unit || "UN").toUpperCase() &&
                            Number(row.conversionFactor) === 1 && (
                              <div className="text-[11px] text-amber-700 flex items-center gap-1 mt-1">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                Nota em {row.xmlUnit} e estoque em {linkedProduct.unit}. Informe quantas {linkedProduct.unit} vêm em 1 {row.xmlUnit}.
                              </div>
                            )}
                          {row.include && !row.productId && (
                            <div className="text-[11px] text-amber-600 flex items-center gap-1 mt-1">
                              <AlertCircle className="w-3 h-3" />
                              Selecione para importar este item
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3">
                          <div className="space-y-1">
                            <Input
                              type="number"
                              step="0.001"
                              min="0.001"
                              className="h-8 text-center text-xs"
                              value={row.conversionFactor}
                              onChange={(e) => updateRow(idx, { conversionFactor: e.target.value })}
                              disabled={!row.include}
                              title={`Quantas ${linkedProduct?.unit || "UN"} tem em 1 ${row.xmlUnit}`}
                            />
                            <div className="text-[10px] text-center text-stone-500 whitespace-nowrap">
                              por 1 {row.xmlUnit} ({linkedProduct?.unit || "UN"})
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {linkedProduct?.purchase_unit && linkedProduct?.purchase_qty > 0 ? (
                            <div>
                              <div>
                                +{(effectiveQty / linkedProduct.purchase_qty).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}{" "}
                                {linkedProduct.purchase_unit}
                              </div>
                              <div className="text-[11px] font-normal text-stone-500">
                                (+{effectiveQty.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} {linkedProduct.unit})
                              </div>
                            </div>
                          ) : (
                            <span>
                              +{effectiveQty.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}{" "}
                              {linkedProduct?.unit || "UN"}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-3 text-right text-gray-800 whitespace-nowrap">
                          {linkedProduct?.purchase_unit && linkedProduct?.purchase_qty > 0 ? (
                            <div>
                              <div className="font-medium">
                                {formatMoney(effectiveUnitCost * linkedProduct.purchase_qty)}/{linkedProduct.purchase_unit}
                              </div>
                              <div className="text-[11px] text-stone-500">
                                {effectiveUnitCost > 0 && effectiveUnitCost < 1
                                  ? `R$ ${effectiveUnitCost.toFixed(4).replace(".", ",")}/${linkedProduct.unit}`
                                  : `${formatMoney(effectiveUnitCost)}/${linkedProduct.unit}`}
                              </div>
                            </div>
                          ) : (
                            <span>
                              {effectiveUnitCost > 0 && effectiveUnitCost < 1
                                ? `R$ ${effectiveUnitCost.toFixed(4).replace(".", ",")}`
                                : formatMoney(effectiveUnitCost)}
                            </span>
                          )}
                          {priceHikeAlerts.itemHikes[row.xmlIndex] && (
                            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                              <TrendingUp className="w-2.5 h-2.5" />
                              +{priceHikeAlerts.itemHikes[row.xmlIndex].pctIncrease.toFixed(1)}% vs anterior
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Detector de Aumento & Impacto na Margem do Cardápio */}
            {(Object.keys(priceHikeAlerts.itemHikes).length > 0 ||
              priceHikeAlerts.menuImpacts.length > 0) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <TrendingUp className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Alerta de Aumento do Fornecedor &amp; Impacto no Cardápio</span>
                </div>
                {priceHikeAlerts.menuImpacts.length > 0 ? (
                  <div className="space-y-1">
                    {priceHikeAlerts.menuImpacts.map((m) => (
                      <p key={m.id} className="text-xs text-amber-950">
                        • <strong>{m.name}</strong>: custo sobe +{formatMoney(m.costDelta)}/un • Margem cai de{" "}
                        <strong>{m.oldMarginPct.toFixed(1)}%</strong> para{" "}
                        <strong className="text-rose-700">{m.newMarginPct.toFixed(1)}%</strong>
                        {m.suggestedPrice > m.salePrice + 0.2 && (
                          <span>
                            {" "}
                            (preço sugerido para manter margem: <strong>{formatMoney(m.suggestedPrice)}</strong>)
                          </span>
                        )}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-amber-900">
                    Um ou mais itens vieram mais caros que o último custo cadastrado. Confira o destaque em vermelho acima.
                  </p>
                )}
              </div>
            )}

            {/* Parcelas / Duplicatas e Opções */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border p-4 space-y-2">
                <div className="text-xs font-semibold uppercase text-gray-500 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-blue-600" />
                  Parcelas / Duplicatas (&lt;dup&gt;)
                </div>
                {parsedNfe.installments.length > 0 ? (
                  <div className="space-y-1.5">
                    {parsedNfe.installments.map((dup) => (
                      <div
                        key={dup.number}
                        className="flex items-center justify-between text-xs bg-gray-50 rounded-md px-3 py-1.5"
                      >
                        <span>
                          Parcela <strong>{dup.number}</strong> • Venc:{" "}
                          {dup.dueDate ? dup.dueDate.split("-").reverse().join("/") : "Hoje"}
                        </span>
                        <strong>{formatMoney(dup.amount)}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">
                    Nenhuma tag &lt;dup&gt; no XML. Será lançada 1 despesa no valor total (
                    {formatMoney(parsedNfe.totals.invoiceTotal)}) se ativado.
                  </p>
                )}
              </div>

              <div className="rounded-xl border p-4 space-y-3">
                <label className="flex items-center justify-between text-xs sm:text-sm cursor-pointer">
                  <span>Atualizar custo unitário (CMV) dos produtos</span>
                  <Switch checked={updateCost} onCheckedChange={setUpdateCost} />
                </label>

                <label className="flex items-center justify-between text-xs sm:text-sm cursor-pointer">
                  <span>Preencher NCM/CEST/CFOP/EAN vazios</span>
                  <Switch
                    checked={updateMissingFiscalFields}
                    onCheckedChange={setUpdateMissingFiscalFields}
                  />
                </label>

                <label className="flex items-center justify-between text-xs sm:text-sm cursor-pointer">
                  <span>Lançar parcelas no Financeiro (A pagar)</span>
                  <Switch checked={createPayables} onCheckedChange={setCreatePayables} />
                </label>

                {createPayables && (
                  <div className="pt-1">
                    <Label className="text-xs">Conta prevista para pagamento</Label>
                    <select
                      className="w-full h-9 mt-1 rounded-md border border-input bg-white px-2 text-xs"
                      value={accountCode}
                      onChange={(e) => setAccountCode(e.target.value)}
                    >
                      <option value="bank">Banco / Pix</option>
                      <option value="safe">Cofre</option>
                      <option value="drawer">Gaveta</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleClose(false)} disabled={submitting}>
            Cancelar
          </Button>
          {parsedNfe && (
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleConfirm}
              disabled={submitting || linkedCount === 0}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              {submitting
                ? "Importando..."
                : `Confirmar Importação (${linkedCount} ${linkedCount === 1 ? "item" : "itens"})`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
