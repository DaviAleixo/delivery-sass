import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Layers, Plus, Trash2, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { saveProductRecipe } from "@/services/stockService";
import IngredientFormModal from "./IngredientFormModal";

function formatMoney(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;
}

export default function ProductRecipeModal({
  open,
  onOpenChange,
  tenantId,
  product,
  allProducts = [],
  existingItems = [],
  onSuccess,
}) {
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);
  const [ingredientModalOpen, setIngredientModalOpen] = useState(false);
  const [localCreatedIngredients, setLocalCreatedIngredients] = useState([]);
  const initializedKeyRef = useRef(null);

  const mergedProducts = useMemo(() => {
    const map = new Map();
    for (const p of allProducts) map.set(String(p.id), p);
    for (const p of localCreatedIngredients) map.set(String(p.id), p);
    return Array.from(map.values());
  }, [allProducts, localCreatedIngredients]);

  const productsById = useMemo(() => {
    const map = {};
    for (const p of mergedProducts) map[String(p.id)] = p;
    return map;
  }, [mergedProducts]);

  const { ingredientOptions, otherProductOptions } = useMemo(() => {
    const candidates = product
      ? mergedProducts.filter((p) => String(p.id) !== String(product.id))
      : mergedProducts;
    return {
      ingredientOptions: candidates.filter((p) => p.is_ingredient),
      otherProductOptions: candidates.filter((p) => !p.is_ingredient),
    };
  }, [mergedProducts, product]);

  useEffect(() => {
    if (!open || !product) {
      initializedKeyRef.current = null;
      return;
    }
    const nextKey = String(product.id);
    if (initializedKeyRef.current === nextKey) return;
    initializedKeyRef.current = nextKey;

    setLocalCreatedIngredients([]);
    if (existingItems && existingItems.length > 0) {
      setRows(
        existingItems.map((item) => ({
          ingredientProductId: String(item.ingredient_product_id),
          quantity: String(item.quantity),
        }))
      );
    } else {
      setRows([{ ingredientProductId: "", quantity: "" }]);
    }
  }, [open, product, existingItems]);

  const estimatedCmv = useMemo(() => {
    return rows.reduce((sum, row) => {
      const ing = productsById[row.ingredientProductId];
      const qty = Math.max(0, Number(row.quantity) || 0);
      const unitCost = Math.max(0, Number(ing?.cost_price) || 0);
      return sum + qty * unitCost;
    }, 0);
  }, [rows, productsById]);

  const handleAddRow = () => {
    setRows((prev) => [...prev, { ingredientProductId: "", quantity: "" }]);
  };

  const handleRemoveRow = (index) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateRow = (index, patch) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const handleIngredientCreated = async (created) => {
    if (!created) return;
    setLocalCreatedIngredients((prev) => [...prev, created]);
    setRows((prev) => {
      const emptyIdx = prev.findIndex((r) => !r.ingredientProductId);
      if (emptyIdx >= 0) {
        return prev.map((r, i) =>
          i === emptyIdx ? { ...r, ingredientProductId: String(created.id) } : r
        );
      }
      return [...prev, { ingredientProductId: String(created.id), quantity: "" }];
    });
    if (onSuccess) await onSuccess();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!tenantId || !product) return;
    setSaving(true);
    try {
      await saveProductRecipe(tenantId, product.id, rows, {
        estimatedCost: estimatedCmv,
      });
      toast.success(`Ficha técnica salva para "${product.name}".`);
      onOpenChange(false);
      if (onSuccess) await onSuccess();
    } catch (err) {
      console.error("[ProductRecipeModal] Erro ao salvar ficha tecnica:", err);
      toast.error(err.message || "Erro ao salvar ficha técnica.");
    } finally {
      setSaving(false);
    }
  };

  if (!product) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-stone-900">
              <Layers className="w-5 h-5 text-stone-600" />
              Ficha Técnica (Composição): {product.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 border border-stone-200 px-3 py-2">
              <p className="text-xs text-stone-600 flex-1 min-w-[220px]">
                Defina os <strong>insumos gastos</strong> a cada{" "}
                <strong>1 {product.unit || "UN"}</strong> vendida (ex.: Caipirinha ={" "}
                <code>50 ml</code> Cachaça + <code>1 UN</code> Limão + <code>20 g</code> Açúcar).
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIngredientModalOpen(true)}
                className="gap-1.5 border-stone-300 text-stone-800 bg-white hover:bg-stone-100 shrink-0"
              >
                <FlaskConical className="w-3.5 h-3.5 text-stone-600" />
                + Cadastrar Insumo
              </Button>
            </div>

            {ingredientOptions.length === 0 && (
              <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs text-stone-700">
                Você ainda não cadastrou nenhum <strong>Insumo / Matéria-Prima</strong> (como Cachaça, Limão, Açúcar, Gelo). Clique em{" "}
                <strong>+ Cadastrar Insumo</strong> acima para criar agora mesmo.
              </div>
            )}

            <div className="space-y-2.5">
              {rows.map((row, idx) => {
                const ing = productsById[row.ingredientProductId];
                const ingUnit = ing?.unit || "UN";
                const lineCost =
                  (Math.max(0, Number(row.quantity) || 0) * Math.max(0, Number(ing?.cost_price) || 0)) || 0;

                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-gray-50 p-3 rounded-lg border"
                  >
                    <div className="sm:col-span-6 space-y-1">
                      <Label className="text-xs">Insumo / Matéria-Prima</Label>
                      <select
                        className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                        value={row.ingredientProductId}
                        onChange={(e) =>
                          handleUpdateRow(idx, { ingredientProductId: e.target.value })
                        }
                      >
                        <option value="">-- Selecione o insumo --</option>
                        {ingredientOptions.length > 0 && (
                          <optgroup label="Insumos / Matéria-Prima">
                            {ingredientOptions.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({item.unit}) — Saldo: {Number(item.stock_qty || 0).toLocaleString("pt-BR")} {item.unit}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {otherProductOptions.length > 0 && (
                          <optgroup label="Produtos de Venda (Opcional)">
                            {otherProductOptions.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} ({item.unit})
                                {item.track_stock ? "" : " [sem controle]"}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <Label className="text-xs">
                        Qtd. ({ingUnit})
                      </Label>
                      <Input
                        type="number"
                        step="0.0001"
                        min="0.0001"
                        placeholder={ingUnit === "ml" || ingUnit === "g" ? "Ex: 50" : "Ex: 1"}
                        className="h-9 text-xs bg-white"
                        value={row.quantity}
                        onChange={(e) => handleUpdateRow(idx, { quantity: e.target.value })}
                      />
                    </div>

                    <div className="sm:col-span-2 text-right pb-2">
                      <div className="text-[10px] text-gray-500 uppercase">Custo</div>
                      <div className="text-xs font-semibold text-gray-800">
                        {formatMoney(lineCost)}
                      </div>
                    </div>

                    <div className="sm:col-span-1 flex justify-end pb-0.5">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                        onClick={() => handleRemoveRow(idx)}
                        title="Remover insumo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddRow}
              className="gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar insumo
            </Button>

            <div className="rounded-lg bg-stone-50 border border-stone-200 p-3 text-xs text-stone-900 flex flex-wrap items-center justify-between gap-2">
              <div>
                Custo estimado da composição (CMV): <strong>{formatMoney(estimatedCmv)}</strong>
              </div>
              <div>
                Preço de venda: <strong>{formatMoney(product.price)}</strong>
                {product.price > 0 && estimatedCmv > 0 && (
                  <span className="ml-2 text-stone-700 font-semibold">
                    (Margem: {(((product.price - estimatedCmv) / product.price) * 100).toFixed(1)}%)
                  </span>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving} className="bg-emerald-700 hover:bg-emerald-800 text-white">
                {saving ? "Salvando..." : "Salvar Ficha Técnica"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <IngredientFormModal
        open={ingredientModalOpen}
        onOpenChange={setIngredientModalOpen}
        tenantId={tenantId}
        onCreated={handleIngredientCreated}
      />
    </>
  );
}
