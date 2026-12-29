import React, { useState, useEffect } from "react";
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
import { FlaskConical, Calculator } from "lucide-react";
import { toast } from "sonner";
import { createIngredientProduct } from "@/services/stockService";

const UNIT_OPTIONS = [
  { value: "ml", label: "ml (Mililitros)" },
  { value: "g", label: "g (Gramas)" },
  { value: "UN", label: "UN (Unidade)" },
  { value: "L", label: "L (Litros)" },
  { value: "KG", label: "KG (Quilos)" },
  { value: "PCT", label: "PCT (Pacote)" },
  { value: "CX", label: "CX (Caixa)" },
  { value: "FD", label: "FD (Fardo)" },
  { value: "GF", label: "GF (Garrafa)" },
  { value: "LT", label: "LT (Lata)" },
  { value: "DZ", label: "DZ (Dúzia)" },
];

export default function IngredientFormModal({
  open,
  onOpenChange,
  tenantId,
  onCreated,
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("ml");
  const [initialQty, setInitialQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [minStockQty, setMinStockQty] = useState("");
  const [packQty, setPackQty] = useState("");
  const [packPrice, setPackPrice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setUnit("ml");
    setInitialQty("");
    setUnitCost("");
    setMinStockQty("");
    setPackQty("");
    setPackPrice("");
  }, [open]);

  const handleApplyPackCalculator = () => {
    const q = Number(packQty) || 0;
    const p = Number(packPrice) || 0;
    if (q <= 0 || p <= 0) {
      toast.error("Informe a quantidade da embalagem e o valor pago.");
      return;
    }
    const calculatedUnitCost = p / q;
    setInitialQty(String(q));
    setUnitCost(calculatedUnitCost.toFixed(4));
    toast.success(`Calculado: R$ ${calculatedUnitCost.toFixed(4)} por ${unit}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tenantId) return;
    if (!name.trim()) {
      toast.error("Informe o nome do insumo.");
      return;
    }

    setSaving(true);
    try {
      const created = await createIngredientProduct(tenantId, {
        name: name.trim(),
        unit,
        initialQty: Number(initialQty) || 0,
        unitCost: Number(unitCost) || 0,
        minStockQty: Number(minStockQty) || 0,
      });
      toast.success(`Insumo "${created.name}" cadastrado (${created.unit})!`);
      onOpenChange(false);
      if (onCreated) await onCreated(created);
    } catch (err) {
      toast.error(err?.message || "Erro ao cadastrar insumo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-emerald-700" />
            Novo Insumo / Matéria-Prima
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-gray-500">
            Insumos ficam apenas no estoque interno para montar a{" "}
            <strong>Ficha Técnica</strong> de drinks e pratos. Eles{" "}
            <strong>não aparecem</strong> no cardápio de vendas.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs">Nome do Insumo *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cachaça 51, Limão Taiti, Açúcar..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Unidade de Uso *</Label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-white px-2.5 text-sm"
              >
                {UNIT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
              <Calculator className="w-3.5 h-3.5 text-emerald-700" />
              Calculadora rápida de embalagem (opcional)
            </div>
            <p className="text-[11px] text-emerald-800">
              Ex.: comprou 1 garrafa de <strong>965 {unit}</strong> por{" "}
              <strong>R$ 19,30</strong>? Preencha abaixo para calcular o custo por{" "}
              <strong>1 {unit}</strong>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
              <div>
                <Label className="text-[11px] text-emerald-900">Qtd. na embalagem ({unit})</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 965"
                  className="h-8 text-xs bg-white"
                  value={packQty}
                  onChange={(e) => setPackQty(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[11px] text-emerald-900">Valor pago (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 19.30"
                  className="h-8 text-xs bg-white"
                  value={packPrice}
                  onChange={(e) => setPackPrice(e.target.value)}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleApplyPackCalculator}
                className="h-8 text-xs border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
              >
                Calcular
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Saldo Inicial ({unit})</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                placeholder="Ex: 965"
                value={initialQty}
                onChange={(e) => setInitialQty(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Custo por 1 {unit} (R$)</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                placeholder="Ex: 0.0200"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Alerta Mínimo ({unit})</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                placeholder="Ex: 300"
                value={minStockQty}
                onChange={(e) => setMinStockQty(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Cadastrar Insumo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
