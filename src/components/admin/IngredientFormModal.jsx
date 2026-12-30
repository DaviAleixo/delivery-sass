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
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { Label } from "@/components/ui/label";
import { FlaskConical, Calculator, Package } from "lucide-react";
import { toast } from "sonner";
import {
  createIngredientProduct,
  updateIngredientPackaging,
} from "@/services/stockService";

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

const PURCHASE_PACK_OPTIONS = [
  { value: "", label: "Mesma da ficha (sem conversão)" },
  { value: "PCT", label: "PCT (Pacote)" },
  { value: "GF", label: "GF (Garrafa)" },
  { value: "CX", label: "CX (Caixa)" },
  { value: "FD", label: "FD (Fardo)" },
  { value: "LT", label: "LT (Lata)" },
  { value: "UN", label: "UN (Unidade)" },
  { value: "KG", label: "KG (Quilo)" },
  { value: "L", label: "L (Litro)" },
  { value: "DZ", label: "DZ (Dúzia)" },
];

const UNIT_EXAMPLES = {
  ml: { hint: "1 garrafa de 965 ml por R$ 19,30", qty: "965", price: "19.30", cost: "0.0200", min: "300", pack: "GF" },
  g: { hint: "1 pacote de 1000 g (1 KG) por R$ 8,00", qty: "1000", price: "8.00", cost: "0.0080", min: "300", pack: "PCT" },
  UN: { hint: "1 saco com 20 UN por R$ 15,00", qty: "20", price: "15.00", cost: "0.7500", min: "5", pack: "PCT" },
  L: { hint: "1 barril de 30 L por R$ 450,00", qty: "30", price: "450.00", cost: "15.0000", min: "5", pack: "" },
  KG: { hint: "1 saco de 5 KG por R$ 25,00", qty: "5", price: "25.00", cost: "5.0000", min: "1", pack: "" },
  PCT: { hint: "1 fardo com 10 PCT por R$ 40,00", qty: "10", price: "40.00", cost: "4.0000", min: "2", pack: "FD" },
  CX: { hint: "1 lote com 5 CX por R$ 200,00", qty: "5", price: "200.00", cost: "40.0000", min: "1", pack: "" },
  FD: { hint: "1 lote com 4 FD por R$ 160,00", qty: "4", price: "160.00", cost: "40.0000", min: "1", pack: "" },
  GF: { hint: "1 caixa com 12 GF por R$ 180,00", qty: "12", price: "180.00", cost: "15.0000", min: "3", pack: "CX" },
  LT: { hint: "1 fardo com 12 LT por R$ 48,00", qty: "12", price: "48.00", cost: "4.0000", min: "6", pack: "FD" },
  DZ: { hint: "1 caixa com 30 DZ por R$ 300,00", qty: "30", price: "300.00", cost: "10.0000", min: "2", pack: "CX" },
};

export default function IngredientFormModal({
  open,
  onOpenChange,
  tenantId,
  editIngredient = null,
  onCreated,
}) {
  const isEditing = Boolean(editIngredient);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("ml");
  const [purchaseUnit, setPurchaseUnit] = useState("");
  const [purchaseQty, setPurchaseQty] = useState("");
  const [initialQty, setInitialQty] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [minStockQty, setMinStockQty] = useState("");
  const [packQty, setPackQty] = useState("");
  const [packPrice, setPackPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const unitEx = UNIT_EXAMPLES[unit] || UNIT_EXAMPLES.UN;

  useEffect(() => {
    if (!open) return;
    if (editIngredient) {
      setName(editIngredient.name || "");
      setUnit(editIngredient.unit || "ml");
      setPurchaseUnit(editIngredient.purchase_unit || "");
      setPurchaseQty(
        editIngredient.purchase_qty > 0 ? String(editIngredient.purchase_qty) : ""
      );
      setMinStockQty(
        editIngredient.min_stock_qty > 0 ? String(editIngredient.min_stock_qty) : ""
      );
      setInitialQty("");
      setUnitCost(
        editIngredient.cost_price > 0 ? String(editIngredient.cost_price) : ""
      );
      setPackQty("");
      setPackPrice("");
    } else {
      setName("");
      setUnit("ml");
      setPurchaseUnit("");
      setPurchaseQty("");
      setInitialQty("");
      setUnitCost("");
      setMinStockQty("");
      setPackQty("");
      setPackPrice("");
    }
  }, [open, editIngredient]);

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
    if (!purchaseQty) {
      setPurchaseQty(String(q));
    }
    if (!purchaseUnit && unitEx.pack) {
      setPurchaseUnit(unitEx.pack);
    }
    toast.success(`Calculado: R$ ${calculatedUnitCost.toFixed(4)} por ${unit}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tenantId) return;
    if (!name.trim()) {
      toast.error("Informe o nome do insumo.");
      return;
    }
    if (purchaseUnit && !(Number(purchaseQty) > 0)) {
      toast.error(`Informe quantos ${unit} vêm em 1 ${purchaseUnit}.`);
      return;
    }

    setSaving(true);
    try {
      if (isEditing) {
        const updated = await updateIngredientPackaging(tenantId, editIngredient.id, {
          name: name.trim(),
          unit,
          unitCost: unitCost !== "" ? Number(unitCost) || 0 : undefined,
          purchaseUnit: purchaseUnit || null,
          purchaseQty: purchaseUnit ? Number(purchaseQty) : null,
          minStockQty: Number(minStockQty) || 0,
        });
        toast.success(`Insumo "${updated.name}" atualizado!`);
        onOpenChange(false);
        if (onCreated) await onCreated(updated);
      } else {
        const created = await createIngredientProduct(tenantId, {
          name: name.trim(),
          unit,
          purchaseUnit: purchaseUnit || null,
          purchaseQty: purchaseUnit ? Number(purchaseQty) : null,
          initialQty: Number(initialQty) || 0,
          unitCost: Number(unitCost) || 0,
          minStockQty: Number(minStockQty) || 0,
        });
        toast.success(`Insumo "${created.name}" cadastrado (${created.unit})!`);
        onOpenChange(false);
        if (onCreated) await onCreated(created);
      }
    } catch (err) {
      toast.error(err?.message || "Erro ao salvar insumo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-stone-900">
            <FlaskConical className="w-5 h-5 text-stone-600" />
            {isEditing
              ? `Editar Insumo: ${editIngredient?.name}`
              : "Novo Insumo / Matéria-Prima"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-xs text-gray-500">
            {isEditing
              ? "Edite nome, unidade, custo unitário, alerta mínimo e embalagem de compra deste insumo."
              : "Insumos ficam apenas no estoque interno para montar a Ficha Técnica de drinks e pratos. Eles não aparecem no cardápio de vendas."}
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
              <Label className="text-xs">Unidade na Ficha *</Label>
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

          {/* Embalagem de Compra Automática */}
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900">
              <Package className="w-3.5 h-3.5 text-stone-600" />
              Embalagem de Compra (automático na Entrada e no Saldo)
            </div>
            <p className="text-[11px] text-stone-600">
              Ex.: Se você controla em <strong>{unit}</strong>, mas compra por pacote/garrafa (ex.:{" "}
              <strong>1 PCT = 1000 g</strong> ou <strong>1 GF = 1000 ml</strong>), preencha abaixo:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px] text-stone-700">Compro em (embalagem)</Label>
                <select
                  value={purchaseUnit}
                  onChange={(e) => setPurchaseUnit(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-white px-2 text-xs"
                >
                  {PURCHASE_PACK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-stone-700">
                  Cada {purchaseUnit || "embalagem"} vem com ({unit})
                </Label>
                <Input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  disabled={!purchaseUnit}
                  placeholder={`Ex: ${unitEx.qty}`}
                  className="h-8 text-xs bg-white disabled:opacity-50"
                  value={purchaseQty}
                  onChange={(e) => setPurchaseQty(e.target.value)}
                />
              </div>
            </div>
          </div>

          {!isEditing && (
            <>
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900">
                  <Calculator className="w-3.5 h-3.5 text-stone-600" />
                  Calculadora rápida de embalagem (opcional)
                </div>
                <p className="text-[11px] text-stone-600">
                  Ex.: comprou <strong>{unitEx.hint}</strong>? Preencha abaixo para calcular o custo por{" "}
                  <strong>1 {unit}</strong>:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <div>
                    <Label className="text-[11px] text-stone-700">Qtd. na embalagem ({unit})</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={`Ex: ${unitEx.qty}`}
                      className="h-8 text-xs bg-white"
                      value={packQty}
                      onChange={(e) => setPackQty(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-stone-700">Valor pago (R$)</Label>
                    <CurrencyInput
                      className="h-8 text-xs bg-white"
                      value={packPrice}
                      onValueChange={(num) => setPackPrice(num > 0 ? String(num) : "")}
                      placeholder={`Ex: R$ ${unitEx.price.replace(".", ",")}`}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleApplyPackCalculator}
                    className="h-8 text-xs border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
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
                    placeholder={`Ex: ${unitEx.qty}`}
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
                    placeholder={`Ex: ${unitEx.cost}`}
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
                    placeholder={`Ex: ${unitEx.min}`}
                    value={minStockQty}
                    onChange={(e) => setMinStockQty(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {isEditing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Custo por 1 {unit} (R$)</Label>
                <Input
                  type="number"
                  step="0.0001"
                  min="0"
                  placeholder={`Ex: ${unitEx.cost}`}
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
                  placeholder={`Ex: ${unitEx.min}`}
                  value={minStockQty}
                  onChange={(e) => setMinStockQty(e.target.value)}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving} className="bg-emerald-700 hover:bg-emerald-800 text-white">
              {saving
                ? "Salvando..."
                : isEditing
                ? "Salvar Alterações"
                : "Cadastrar Insumo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
