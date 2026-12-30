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
import { ArrowRightLeft, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { convertStockIngredient } from "@/services/stockService";

function formatMoney(val, decimals = 2) {
  return `R$ ${Number(val || 0).toFixed(decimals).replace(".", ",")}`;
}

export default function IngredientConvertModal({
  open,
  onOpenChange,
  tenantId,
  ingredients = [],
  defaultSourceId = "",
  onSuccess,
}) {
  const [sourceId, setSourceId] = useState("");
  const [sourceQty, setSourceQty] = useState("");
  const [targetId, setTargetId] = useState("");
  const [targetQty, setTargetQty] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initialSource =
      defaultSourceId || (ingredients.length > 0 ? String(ingredients[0].id) : "");
    setSourceId(initialSource);
    setSourceQty("");
    const firstDifferent = ingredients.find((i) => String(i.id) !== initialSource);
    setTargetId(firstDifferent ? String(firstDifferent.id) : "");
    setTargetQty("");
    setNotes("");
  }, [open, defaultSourceId, ingredients]);

  const byId = useMemo(() => {
    const map = {};
    for (const item of ingredients) map[String(item.id)] = item;
    return map;
  }, [ingredients]);

  const sourceItem = byId[sourceId] || null;
  const targetItem = byId[targetId] || null;

  const preview = useMemo(() => {
    const sQty = Math.max(0, Number(sourceQty) || 0);
    const tQty = Math.max(0, Number(targetQty) || 0);
    const sCost = Math.max(0, Number(sourceItem?.cost_price) || 0);
    const totalCost = sQty * sCost;
    const targetUnitCost = tQty > 0 ? totalCost / tQty : 0;
    return { sQty, tQty, totalCost, targetUnitCost };
  }, [sourceQty, targetQty, sourceItem]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tenantId) return;
    if (!sourceId || !targetId) {
      toast.error("Selecione o insumo de origem e o de destino.");
      return;
    }
    if (sourceId === targetId) {
      toast.error("Escolha insumos diferentes para converter.");
      return;
    }
    if (preview.sQty <= 0 || preview.tQty <= 0) {
      toast.error("Informe quantidades maiores que zero.");
      return;
    }

    setSaving(true);
    try {
      await convertStockIngredient({
        tenantId,
        sourceProductId: sourceId,
        sourceQty: preview.sQty,
        targetProductId: targetId,
        targetQty: preview.tQty,
        notes,
      });
      toast.success(
        `Conversão feita: -${preview.sQty} ${sourceItem?.unit} de ${sourceItem?.name} → +${preview.tQty} ${targetItem?.unit} de ${targetItem?.name}`
      );
      onOpenChange(false);
      if (onSuccess) await onSuccess();
    } catch (err) {
      toast.error(err?.message || "Erro ao converter insumo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-blue-600" />
            Converter / Produzir Insumo
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-gray-500">
            Transforme matéria-prima bruta no insumo pronto da ficha técnica (ex.:{" "}
            <strong>3 KG</strong> de Limão Taiti → <strong>1.200 ml</strong> de Suco de Limão ou{" "}
            <strong>32 UN</strong> de Limão). O custo é rateado automaticamente.
          </p>

          {ingredients.length < 2 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Você precisa de pelo menos <strong>2 insumos</strong> cadastrados (um de origem, ex.:{" "}
              <em>Limão KG</em>, e um de destino, ex.: <em>Suco de Limão ml</em> ou <em>Limão UN</em>).
            </div>
          ) : (
            <>
              <div className="rounded-lg border bg-gray-50 p-3 space-y-2.5">
                <div className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                  1. Sai do Estoque (Matéria-Prima Bruta)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Insumo de Origem</Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                      value={sourceId}
                      onChange={(e) => setSourceId(e.target.value)}
                    >
                      <option value="">-- Selecione --</option>
                      {ingredients.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.unit}) — Saldo: {Number(item.stock_qty || 0).toLocaleString("pt-BR")} {item.unit}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Qtd. usada ({sourceItem?.unit || "UN"})</Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      placeholder="Ex: 3"
                      className="h-9 text-xs bg-white"
                      value={sourceQty}
                      onChange={(e) => setSourceQty(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 space-y-2.5">
                <div className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                  2. Entra no Estoque (Rendimento Real)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Insumo Produzido / Destino</Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-white px-2 text-xs"
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                    >
                      <option value="">-- Selecione --</option>
                      {ingredients
                        .filter((item) => String(item.id) !== sourceId)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.unit}) — Saldo: {Number(item.stock_qty || 0).toLocaleString("pt-BR")} {item.unit}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Qtd. obtida ({targetItem?.unit || "UN"})</Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      placeholder={targetItem?.unit === "ml" || targetItem?.unit === "g" ? "Ex: 1200" : "Ex: 32"}
                      className="h-9 text-xs bg-white"
                      value={targetQty}
                      onChange={(e) => setTargetQty(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Observação (opcional)</Label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Espremido lote sexta à noite"
                  className="h-9 text-xs"
                />
              </div>

              {preview.sQty > 0 && preview.tQty > 0 && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    Resumo da Conversão
                  </div>
                  <div>
                    Custo transferido:{" "}
                    <strong>{formatMoney(preview.totalCost, 2)}</strong> ({preview.sQty}{" "}
                    {sourceItem?.unit} × {formatMoney(sourceItem?.cost_price || 0, 4)}/{sourceItem?.unit})
                  </div>
                  <div>
                    Custo deste lote no destino:{" "}
                    <strong>
                      {formatMoney(preview.targetUnitCost, 4)} / {targetItem?.unit}
                    </strong>
                  </div>
                </div>
              )}
            </>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || ingredients.length < 2}>
              {saving ? "Convertendo..." : "Confirmar Conversão"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
