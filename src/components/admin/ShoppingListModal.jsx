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
import { ClipboardList, Copy, Check } from "lucide-react";
import { toast } from "sonner";

function formatMoney(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;
}

export default function ShoppingListModal({
  open,
  onOpenChange,
  products = [],
}) {
  const [viewFilter, setViewFilter] = useState("alert"); // "alert" | "all"
  const [quantities, setQuantities] = useState({});
  const [copied, setCopied] = useState(false);

  const trackedItems = useMemo(
    () => products.filter((p) => p.track_stock),
    [products]
  );

  const alertItems = useMemo(() => {
    return trackedItems.filter(
      (p) => p.stock_qty <= 0 || (p.min_stock_qty > 0 && p.stock_qty <= p.min_stock_qty)
    );
  }, [trackedItems]);

  const visibleItems = viewFilter === "all" ? trackedItems : alertItems;

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setViewFilter(alertItems.length > 0 ? "alert" : "all");
    const alertIdSet = new Set(alertItems.map((i) => String(i.id)));
    const initial = {};
    for (const item of trackedItems) {
      if (!alertIdSet.has(String(item.id))) {
        initial[item.id] = "0";
        continue;
      }
      const target = item.min_stock_qty > 0 ? item.min_stock_qty * 2 : (item.purchase_qty || 1);
      const missing = Math.max(0, target - Math.max(0, item.stock_qty));
      if (item.purchase_unit && item.purchase_qty > 0) {
        const packs = Math.max(1, Math.ceil(missing / item.purchase_qty));
        initial[item.id] = String(packs);
      } else {
        initial[item.id] = String(Math.max(1, Math.ceil(missing)));
      }
    }
    setQuantities(initial);
  }, [open, trackedItems, alertItems]);

  const itemsToBuy = useMemo(
    () => trackedItems.filter((item) => Number(quantities[item.id] || 0) > 0),
    [trackedItems, quantities]
  );

  const totalEstimated = useMemo(() => {
    return itemsToBuy.reduce((sum, item) => {
      const qty = Math.max(0, Number(quantities[item.id]) || 0);
      const unitMultiplier = item.purchase_unit && item.purchase_qty > 0 ? item.purchase_qty : 1;
      const cost = Math.max(0, Number(item.cost_price) || 0) * unitMultiplier;
      return sum + qty * cost;
    }, 0);
  }, [itemsToBuy, quantities]);

  const handleCopyWhatsApp = async () => {
    if (itemsToBuy.length === 0) {
      toast.error("Informe uma quantidade maior que 0 em pelo menos 1 item.");
      return;
    }
    const lines = [
      `*Lista de Compras (${new Date().toLocaleDateString("pt-BR")})*`,
      "",
      ...itemsToBuy.map((item) => {
        const qty = Math.max(0, Number(quantities[item.id]) || 0);
        const unitLabel =
          item.purchase_unit && item.purchase_qty > 0 ? item.purchase_unit : item.unit || "UN";
        return `• ${item.name}: *${qty} ${unitLabel}* (atual: ${item.stock_qty} ${item.unit})`;
      }),
    ];
    if (totalEstimated > 0) {
      lines.push("", `Custo estimado: ${formatMoney(totalEstimated)}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast.success("Lista copiada! Cole direto no WhatsApp.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Não foi possível copiar para a área de transferência.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-stone-900">
            <ClipboardList className="w-5 h-5 text-stone-600" />
            Lista de Compras / Reposição
          </DialogTitle>
        </DialogHeader>

        {trackedItems.length === 0 ? (
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-6 text-center text-sm text-stone-600">
            Nenhum produto ou insumo está com controle de estoque ativado.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-stone-600">
                Ajuste as quantidades e copie apenas os itens maiores que zero.
              </p>
              <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewFilter("alert")}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    viewFilter === "alert"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Em Alerta ({alertItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewFilter("all")}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    viewFilter === "all"
                      ? "bg-white text-stone-900 shadow-2xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Todos Controlados ({trackedItems.length})
                </button>
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-6 text-center text-xs text-stone-600">
                Nenhum item zerado ou abaixo do mínimo. Clique em{" "}
                <strong>Todos Controlados</strong> acima para incluir qualquer item manualmente.
              </div>
            ) : (
              <div className="border border-stone-200 rounded-lg overflow-hidden max-h-[48vh] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-stone-50 border-b text-stone-600 uppercase sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2.5 font-semibold">Item</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Atual</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Mínimo</th>
                      <th className="text-right px-3 py-2.5 font-semibold w-36">Comprar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleItems.map((item) => {
                      const buyUnit =
                        item.purchase_unit && item.purchase_qty > 0
                          ? item.purchase_unit
                          : item.unit || "UN";
                      const isAlert =
                        item.stock_qty <= 0 ||
                        (item.min_stock_qty > 0 && item.stock_qty <= item.min_stock_qty);
                      return (
                        <tr key={item.id} className="bg-white">
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-stone-900">{item.name}</div>
                            <div className="text-[11px] text-stone-500">
                              {item.is_ingredient ? "Insumo" : "Produto"}
                              {item.purchase_unit && item.purchase_qty > 0
                                ? ` • 1 ${item.purchase_unit} = ${item.purchase_qty} ${item.unit}`
                                : ""}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <span
                              className={
                                item.stock_qty <= 0
                                  ? "text-red-600 font-semibold"
                                  : isAlert
                                  ? "text-amber-700 font-semibold"
                                  : "text-stone-700 font-medium"
                              }
                            >
                              {Number(item.stock_qty).toLocaleString("pt-BR")} {item.unit}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right text-stone-600 whitespace-nowrap">
                            {item.min_stock_qty > 0 ? `${item.min_stock_qty} ${item.unit}` : "-"}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <Input
                                type="number"
                                min="0"
                                step="1"
                                className="h-8 w-20 text-right text-xs"
                                value={quantities[item.id] ?? ""}
                                onChange={(e) =>
                                  setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                              />
                              <span className="text-stone-600 font-medium w-9">{buyUnit}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 flex justify-between items-center text-xs text-stone-800">
              <span>
                Itens na lista: <strong>{itemsToBuy.length}</strong>
              </span>
              <span>
                Custo estimado: <strong>{formatMoney(totalEstimated)}</strong>
              </span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {trackedItems.length > 0 && (
            <Button
              type="button"
              disabled={itemsToBuy.length === 0}
              onClick={handleCopyWhatsApp}
              className="gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copiado!" : `Copiar para WhatsApp (${itemsToBuy.length})`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
