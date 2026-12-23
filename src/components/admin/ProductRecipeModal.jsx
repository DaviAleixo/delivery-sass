import React, { useState, useEffect, useMemo } from "react";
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
import { Layers, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveProductRecipe } from "@/services/stockService";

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

  const productsById = useMemo(() => {
    const map = {};
    for (const p of allProducts) map[String(p.id)] = p;
    return map;
  }, [allProducts]);

  const availableIngredients = useMemo(() => {
    if (!product) return allProducts;
    return allProducts.filter((p) => String(p.id) !== String(product.id));
  }, [allProducts, product]);

  useEffect(() => {
    if (!open || !product) return;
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

  const handleSave = async (e) => {
    e.preventDefault();
    if (!tenantId || !product) return;
    setSaving(true);
    try {
      await saveProductRecipe(tenantId, product.id, rows);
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            Ficha Técnica (Composição): {product.name}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <p className="text-xs text-gray-500">
            Defina quais insumos são descontados do estoque a cada{" "}
            <strong>1 {product.unit || "UN"}</strong> vendida deste produto (ex.: 1 Chopp 500ml consome{" "}
            <code>0.5</code> L de Barril de Chopp). Os insumos precisam estar com{" "}
            <strong>Controlar</strong> ativado para baixar o saldo.
          </p>

          <div className="space-y-2.5">
            {rows.map((row, idx) => {
              const ing = productsById[row.ingredientProductId];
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
                      {availableIngredients.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.unit})
                          {item.track_stock ? "" : " [sem controle]"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <Label className="text-xs">
                      Qtd. ({ing?.unit || "UN"})
                    </Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      placeholder="Ex: 0.5"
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

          <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
            <div>
              Custo estimado da composição (CMV): <strong>{formatMoney(estimatedCmv)}</strong>
            </div>
            <div>
              Preço de venda: <strong>{formatMoney(product.price)}</strong>
              {product.price > 0 && estimatedCmv > 0 && (
                <span className="ml-2 text-emerald-700 font-semibold">
                  (Margem: {(((product.price - estimatedCmv) / product.price) * 100).toFixed(1)}%)
                </span>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Salvar Ficha Técnica"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
