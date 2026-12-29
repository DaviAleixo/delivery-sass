import React from "react";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { cn } from "@/lib/utils";

const defaultFormatMoney = (val) =>
  Number(val || 0)
    .toFixed(2)
    .replace(".", ",");

/**
 * Garante nome único de comanda na mesma mesa, auto-numerando homônimos
 * (ex.: "João" -> "João (2)" -> "João (3)").
 */
export function resolveUniqueComandaName(desiredName, existingNames = []) {
  const base = String(desiredName || "").trim();
  if (!base) return "";
  const normalizedSet = new Set(
    (existingNames || []).map((n) => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  if (!normalizedSet.has(base.toLowerCase())) return base;
  let suffix = 2;
  while (normalizedSet.has(`${base} (${suffix})`.toLowerCase())) {
    suffix += 1;
  }
  return `${base} (${suffix})`;
}

/**
 * Calcula alocações e total bruto a partir das comandas marcadas.
 */
export function computePartialComandaBreakdown(openComandas = [], selections = {}) {
  const allocations = [];
  openComandas.forEach((c) => {
    const sel = selections?.[c.name];
    if (!sel?.selected) return;
    const rawAmt = sel.mode === "custom" ? Number(sel.amount || 0) : c.rem;
    const payAmt = Math.min(c.rem, Math.max(0, Math.round(rawAmt * 100) / 100));
    allocations.push({
      id: c.id || null,
      name: c.name,
      rem: c.rem,
      payAmt,
      mode: sel.mode || "full",
    });
  });

  const totalGross = Math.round(allocations.reduce((s, a) => s + a.payAmt, 0) * 100) / 100;
  return { allocations, totalGross };
}

/**
 * Seletor compartilhado de pagamento por comanda (Total ou Parte com máscara R$)
 * usado tanto no App do Garçom quanto em Salão & Mesas.
 */
export default function TablePartialComandasSelector({
  openComandas = [],
  selections = {},
  onChangeSelections,
  appliedCashbackDiscount = 0,
  compact = false,
  formatMoney = defaultFormatMoney,
}) {
  const { totalGross } = computePartialComandaBreakdown(openComandas, selections);
  const netTotal = Math.max(0, totalGross - Number(appliedCashbackDiscount || 0));

  return (
    <div className={cn("space-y-2.5", compact ? "" : "")}>
      <p className="text-[11px] font-bold text-gray-600">
        Marque a(s) comanda(s) que estão sendo pagas agora:
      </p>

      <div className="divide-y divide-gray-200 border border-gray-200 rounded-[6px] bg-white overflow-hidden">
        {openComandas.map((p) => {
          const sel = selections?.[p.name];
          const isSelected = Boolean(sel?.selected);
          const mode = sel?.mode || "full";
          const customAmt = Number(sel?.amount || 0);
          const effectivePay = !isSelected ? 0 : mode === "custom" ? Math.min(p.rem, customAmt) : p.rem;
          const afterRem = Math.max(0, p.rem - effectivePay);

          return (
            <div
              key={p.id || p.name}
              className={cn(
                "px-3 py-2.5 space-y-2 transition-colors",
                isSelected ? "bg-emerald-50/50" : "bg-white"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      onChangeSelections?.({
                        ...selections,
                        [p.name]: {
                          selected: checked,
                          mode: "full",
                          amount: p.rem,
                        },
                      });
                    }}
                    className="rounded border-gray-300 text-[#047857] focus:ring-[#047857]"
                  />
                  <span className="text-xs font-bold text-gray-900 truncate">{p.name}</span>
                  <span className="text-[11px] font-mono text-gray-500 shrink-0">
                    (R$ {formatMoney(p.rem)})
                  </span>
                </label>

                {isSelected && (
                  <div className="inline-flex p-0.5 rounded-[4px] bg-gray-200/80 border border-gray-200 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSelections?.({
                          ...selections,
                          [p.name]: { selected: true, mode: "full", amount: p.rem },
                        })
                      }
                      className={cn(
                        "px-2 py-0.5 rounded-[3px] text-[10px] font-bold cursor-pointer",
                        mode === "full" ? "bg-white text-gray-950 shadow-2xs" : "text-gray-600"
                      )}
                    >
                      Total
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSelections?.({
                          ...selections,
                          [p.name]: { selected: true, mode: "custom", amount: 0 },
                        })
                      }
                      className={cn(
                        "px-2 py-0.5 rounded-[3px] text-[10px] font-bold cursor-pointer",
                        mode === "custom" ? "bg-white text-gray-950 shadow-2xs" : "text-gray-600"
                      )}
                    >
                      Parte
                    </button>
                  </div>
                )}
              </div>

              {isSelected && mode === "custom" && (
                <div className="pl-6 space-y-1">
                  <CurrencyInput
                    value={customAmt}
                    onValueChange={(num) => {
                      const clamped = Math.min(p.rem, Math.max(0, num));
                      onChangeSelections?.({
                        ...selections,
                        [p.name]: { selected: true, mode: "custom", amount: clamped },
                      });
                    }}
                    placeholder="R$ 0,00"
                    autoFocus
                    className={compact ? "h-9 !rounded-[4px] text-xs font-bold bg-white" : "h-9 rounded-lg text-xs font-bold bg-white"}
                  />
                  <p className="text-[10px] font-semibold text-gray-500">
                    {afterRem <= 0.01
                      ? `Quita 100% de ${p.name}`
                      : `Restará R$ ${formatMoney(afterRem)} em ${p.name}`}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {totalGross > 0 && (
        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-[6px] px-3 py-2 text-xs">
          <span className="font-bold text-emerald-950">Total deste pagamento:</span>
          <span className="font-black text-[#047857] tabular-nums">
            R$ {formatMoney(netTotal)}
          </span>
        </div>
      )}
    </div>
  );
}
