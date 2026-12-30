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
import { ClipboardCheck, Search } from "lucide-react";
import { toast } from "sonner";
import { registerStockAdjustment } from "@/services/stockService";

function formatMoney(val) {
  return `R$ ${Number(val || 0).toFixed(2).replace(".", ",")}`;
}

function getCountUnitOptions(item) {
  const baseUnit = String(item.unit || "UN").trim();
  const options = [{ key: baseUnit, label: baseUnit, factor: 1 }];

  if (item.purchase_unit && Number(item.purchase_qty) > 0) {
    const pUnit = String(item.purchase_unit).trim();
    if (pUnit.toUpperCase() !== baseUnit.toUpperCase()) {
      options.unshift({
        key: `pkg:${pUnit}`,
        label: pUnit,
        factor: Number(item.purchase_qty),
      });
    }
  }

  if (baseUnit.toLowerCase() === "g" && !options.some((o) => o.label.toUpperCase() === "KG")) {
    options.push({ key: "KG", label: "KG", factor: 1000 });
  }
  if (baseUnit.toLowerCase() === "ml" && !options.some((o) => o.label.toUpperCase() === "L")) {
    options.push({ key: "L", label: "L", factor: 1000 });
  }

  return options;
}

export default function InventoryCountModal({
  open,
  onOpenChange,
  tenantId,
  products = [],
  operatorName = "Admin",
  onSuccess,
}) {
  const [counts, setCounts] = useState({});
  const [unitKeys, setUnitKeys] = useState({});
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const trackedItems = useMemo(
    () => products.filter((p) => p.track_stock),
    [products]
  );

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setNotes("");
    const initCounts = {};
    const initUnits = {};
    for (const item of trackedItems) {
      const opts = getCountUnitOptions(item);
      const defaultOpt = opts[0];
      initUnits[item.id] = defaultOpt.key;
      const converted = Number(item.stock_qty ?? 0) / defaultOpt.factor;
      initCounts[item.id] = String(Number(converted.toFixed(4)));
    }
    setUnitKeys(initUnits);
    setCounts(initCounts);
  }, [open, trackedItems]);

  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase();
    if (!t) return trackedItems;
    return trackedItems.filter((p) => (p.name || "").toLowerCase().includes(t));
  }, [trackedItems, search]);

  const getItemFactor = (item) => {
    const opts = getCountUnitOptions(item);
    const selectedKey = unitKeys[item.id];
    return (opts.find((o) => o.key === selectedKey) || opts[0]).factor;
  };

  const handleUnitChange = (item, newKey) => {
    const opts = getCountUnitOptions(item);
    const oldFactor = getItemFactor(item);
    const newOpt = opts.find((o) => o.key === newKey) || opts[0];
    const raw = counts[item.id];
    const currentNum = Number(raw);
    if (raw !== "" && Number.isFinite(currentNum)) {
      const baseVal = currentNum * oldFactor;
      const nextVal = Number((baseVal / newOpt.factor).toFixed(4));
      setCounts((prev) => ({ ...prev, [item.id]: String(nextVal) }));
    }
    setUnitKeys((prev) => ({ ...prev, [item.id]: newOpt.key }));
  };

  const diffs = useMemo(() => {
    const changed = [];
    let totalDiffCost = 0;
    for (const item of trackedItems) {
      const raw = counts[item.id];
      if (raw === undefined || raw === "") continue;
      const typed = Number(raw);
      if (!Number.isFinite(typed) || typed < 0) continue;
      const factor = getItemFactor(item);
      const countedBase = Number((typed * factor).toFixed(4));
      const delta = Number((countedBase - item.stock_qty).toFixed(4));
      if (Math.abs(delta) >= 0.0001) {
        const valueImpact = delta * Math.max(0, Number(item.cost_price) || 0);
        totalDiffCost += valueImpact;
        changed.push({ item, counted: countedBase, delta, valueImpact });
      }
    }
    return { changed, totalDiffCost };
  }, [trackedItems, counts, unitKeys]);

  const handleConfirm = async () => {
    if (diffs.changed.length === 0) {
      toast.info("Nenhuma divergência encontrada na contagem.");
      return;
    }
    setSaving(true);
    try {
      const noteText = notes.trim()
        ? `Balanço de inventário (${notes.trim()})`
        : "Balanço de inventário em lote";

      for (const row of diffs.changed) {
        await registerStockAdjustment({
          tenantId,
          productId: row.item.id,
          mode: "set_balance",
          quantity: row.counted,
          notes: noteText,
          createdBy: operatorName,
        });
      }

      toast.success(
        `Inventário aplicado: ${diffs.changed.length} ${
          diffs.changed.length === 1 ? "item atualizado" : "itens atualizados"
        }.`
      );
      onOpenChange(false);
      if (onSuccess) await onSuccess();
    } catch (err) {
      toast.error(err?.message || "Erro ao aplicar contagem de inventário.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-stone-900">
            <ClipboardCheck className="w-5 h-5 text-stone-600" />
            Balanço / Contagem de Inventário
          </DialogTitle>
        </DialogHeader>

        {trackedItems.length === 0 ? (
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-6 text-center text-sm text-stone-600">
            Nenhum produto ou insumo está com o controle de estoque ativado.
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-stone-600">
              Digite a quantidade física contada na prateleira. O sistema calcula a quebra/sobra comparando com o saldo teórico e atualiza tudo de uma vez.
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar item..."
                  className="pl-9 h-9 text-xs"
                />
              </div>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observação do balanço (ex: Contagem domingo)"
                className="sm:w-64 h-9 text-xs"
              />
            </div>

            <div className="border border-stone-200 rounded-lg overflow-hidden max-h-[48vh] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-stone-50 border-b text-stone-600 uppercase sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2.5 font-semibold">Item</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Sistema</th>
                    <th className="text-right px-3 py-2.5 font-semibold w-36">Contagem Física</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Diferença</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((item) => {
                    const opts = getCountUnitOptions(item);
                    const activeOpt = opts.find((o) => o.key === unitKeys[item.id]) || opts[0];
                    const typed = Number(counts[item.id]);
                    const hasValid = counts[item.id] !== "" && Number.isFinite(typed);
                    const countedBase = hasValid ? Number((typed * activeOpt.factor).toFixed(4)) : 0;
                    const delta = hasValid ? Number((countedBase - item.stock_qty).toFixed(4)) : 0;

                    return (
                      <tr key={item.id} className="bg-white">
                        <td className="px-3 py-2">
                          <div className="font-medium text-stone-900">{item.name}</div>
                          <div className="text-[11px] text-stone-500">
                            {item.is_ingredient ? "Insumo" : "Produto"} • {item.unit}
                            {activeOpt.factor !== 1 && hasValid && (
                              <span className="ml-1.5 text-emerald-700 font-medium">
                                (= {countedBase.toLocaleString("pt-BR")} {item.unit})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right text-stone-600 whitespace-nowrap">
                          <div>{Number(item.stock_qty).toLocaleString("pt-BR")} {item.unit}</div>
                          {activeOpt.factor !== 1 && (
                            <div className="text-[10px] text-stone-400">
                              ≈ {(Number(item.stock_qty) / activeOpt.factor).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} {activeOpt.label}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <Input
                              type="number"
                              step="0.0001"
                              min="0"
                              className="h-8 w-24 text-right text-xs"
                              value={counts[item.id] ?? ""}
                              onChange={(e) =>
                                setCounts((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                            />
                            {opts.length > 1 ? (
                              <select
                                value={activeOpt.key}
                                onChange={(e) => handleUnitChange(item, e.target.value)}
                                className="h-8 rounded-md border border-stone-200 bg-stone-50 px-1.5 text-[11px] font-semibold text-stone-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
                              >
                                {opts.map((o) => (
                                  <option key={o.key} value={o.key}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-stone-500 w-7">{item.unit}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold whitespace-nowrap">
                          {Math.abs(delta) < 0.0001 ? (
                            <span className="text-stone-400 font-normal">Ok</span>
                          ) : (
                            <div className={delta < 0 ? "text-rose-600" : "text-emerald-700"}>
                              <div>
                                {delta > 0 ? "+" : ""}
                                {(delta / activeOpt.factor).toLocaleString("pt-BR", {
                                  maximumFractionDigits: 3,
                                })}{" "}
                                {activeOpt.label}
                              </div>
                              {activeOpt.factor !== 1 && (
                                <div className="text-[10px] font-normal opacity-80">
                                  ({delta > 0 ? "+" : ""}
                                  {delta.toLocaleString("pt-BR")} {item.unit})
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 flex flex-wrap justify-between items-center gap-2 text-xs text-stone-800">
              <span>
                Itens com divergência: <strong>{diffs.changed.length}</strong>
              </span>
              <span>
                Impacto financeiro (quebra/sobra):{" "}
                <strong className={diffs.totalDiffCost < 0 ? "text-rose-600" : "text-stone-900"}>
                  {diffs.totalDiffCost > 0 ? "+" : ""}
                  {formatMoney(diffs.totalDiffCost)}
                </strong>
              </span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {trackedItems.length > 0 && (
            <Button
              type="button"
              disabled={saving || diffs.changed.length === 0}
              onClick={handleConfirm}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {saving
                ? "Aplicando..."
                : `Aplicar Ajustes (${diffs.changed.length})`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
