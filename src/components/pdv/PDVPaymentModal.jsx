import React, { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { parseBRLToNumber } from "@/utils/moneyMask";
import { Label } from "@/components/ui/label";
import { Banknote, CreditCard, Smartphone, CheckCircle, Coins, Loader2 } from "lucide-react";
import { CARD_BRANDS, MEAL_VOUCHER_BRANDS } from "@/constants/paymentBrands";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const PAYMENT_METHODS = [
  {
    key: "dinheiro",
    label: "Dinheiro",
    icon: Banknote,
    activeClass: "border-green-500 bg-green-50 text-green-700",
    iconColor: "text-green-600",
  },
  {
    key: "pix",
    label: "PIX",
    icon: Smartphone,
    activeClass: "border-blue-500 bg-blue-50 text-blue-700",
    iconColor: "text-blue-600",
  },
  {
    key: "cartao",
    label: "Cartão",
    icon: CreditCard,
    activeClass: "border-purple-500 bg-purple-50 text-purple-700",
    iconColor: "text-purple-600",
  },
];

export default function PDVPaymentModal({
  total,
  customerName,
  customerPhone,
  tenantId = null,
  cashbackConfig = null,
  onConfirm,
  onClose,
}) {
  const [paymentMethod, setPaymentMethod] = useState(null);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [isLoadingCashback, setIsLoadingCashback] = useState(false);
  const [useCashback, setUseCashback] = useState(false);
  const inputRef = useRef(null);

  const cleanPhone = String(customerPhone || "").replace(/\D/g, "");
  const isCashbackActive = Boolean(cashbackConfig?.enabled && cleanPhone.length >= 10 && tenantId);
  const cashbackRate = Number(cashbackConfig?.rate ?? 5);
  const maxDiscountPct = Number(cashbackConfig?.maxDiscountPct ?? 50);
  const hasNoLimit = maxDiscountPct <= 0 || maxDiscountPct >= 100;
  const maxCashbackAllowed = hasNoLimit
    ? total
    : Number(((total * maxDiscountPct) / 100).toFixed(2));
  const effectiveCashbackDiscount = isCashbackActive && useCashback && walletBalance > 0
    ? Math.min(walletBalance, maxCashbackAllowed)
    : 0;
  const payableTotal = Math.max(0, total - effectiveCashbackDiscount);
  const estimatedEarned = isCashbackActive && payableTotal > 0 && cashbackRate > 0
    ? Number(((payableTotal * cashbackRate) / 100).toFixed(2))
    : 0;

  const received = parseBRLToNumber(receivedAmount);
  const change = received - payableTotal;
  const isMoneyValid = paymentMethod === "dinheiro" ? received >= payableTotal : true;
  const canConfirm = paymentMethod && isMoneyValid;

  useEffect(() => {
    let cancelled = false;
    const loadBalance = async () => {
      if (!isCashbackActive || !isSupabaseConfigured() || !supabase) {
        setWalletBalance(0);
        setUseCashback(false);
        return;
      }
      setIsLoadingCashback(true);
      try {
        const { data, error } = await supabase.rpc("get_customer_cashback_balance", {
          p_tenant_id: tenantId,
          p_phone: cleanPhone,
        });
        if (!cancelled && !error) {
          setWalletBalance(Number(data?.balance || 0));
        }
      } catch {
        if (!cancelled) setWalletBalance(0);
      } finally {
        if (!cancelled) setIsLoadingCashback(false);
      }
    };
    loadBalance();
    return () => {
      cancelled = true;
    };
  }, [isCashbackActive, tenantId, cleanPhone]);

  // Foco no input de dinheiro ao selecionar
  useEffect(() => {
    if (paymentMethod === "dinheiro") {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [paymentMethod]);

  // Atalho ENTER para confirmar
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Enter" && canConfirm && !isSubmitting) {
        handleConfirm();
      }
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [canConfirm, isSubmitting, paymentMethod]);

  const handleConfirm = async () => {
    if (!canConfirm || isSubmitting) return;
    setIsSubmitting(true);
    await onConfirm(paymentMethod, selectedBrand || null, {
      useCashback: Boolean(isCashbackActive && useCashback && effectiveCashbackDiscount > 0),
      cashbackDiscount: effectiveCashbackDiscount,
    });
    setIsSubmitting(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Forma de Pagamento</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* Valor total destacado */}
          <div className="bg-gray-900 rounded-2xl p-5 text-center">
            {customerName && (
              <div className="inline-flex items-center gap-1.5 bg-gray-800/90 text-emerald-300 text-xs px-3 py-1 rounded-full mb-3 font-semibold border border-gray-700 max-w-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate">{customerName}</span>
                {customerPhone && <span className="text-gray-400 font-normal shrink-0">({customerPhone})</span>}
              </div>
            )}
            <p className="text-sm text-gray-400 mb-1">Valor a pagar</p>
            {effectiveCashbackDiscount > 0 && (
              <p className="text-xs text-gray-400 line-through mb-0.5">
                R$ {total.toFixed(2).replace(".", ",")}
              </p>
            )}
            <p className="text-4xl font-bold text-white">
              R$ {payableTotal.toFixed(2).replace(".", ",")}
            </p>
          </div>

          {/* Cashback no PDV Balcão (quando habilitado na loja e telefone informado) */}
          {isCashbackActive && (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <Coins className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Cashback do Cliente</span>
                </div>
                {isLoadingCashback ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : walletBalance > 0 ? (
                  <span className="font-black text-emerald-800">
                    Saldo: R$ {walletBalance.toFixed(2).replace(".", ",")}
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    Sem saldo ainda
                  </span>
                )}
              </div>

              {walletBalance > 0 && (
                <label className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer select-none">
                  <span className="font-semibold text-stone-700">
                    Abater saldo (- R$ {Math.min(walletBalance, maxCashbackAllowed).toFixed(2).replace(".", ",")})
                  </span>
                  <input
                    type="checkbox"
                    checked={useCashback}
                    onChange={(e) => setUseCashback(e.target.checked)}
                    className="h-4 w-4 rounded border-emerald-400 text-emerald-600 cursor-pointer"
                  />
                </label>
              )}

              {estimatedEarned > 0 && (
                <p className="text-[11px] text-emerald-800 font-medium">
                  Acumulará <strong>R$ {estimatedEarned.toFixed(2).replace(".", ",")}</strong> ({cashbackRate}%) nesta venda.
                </p>
              )}
            </div>
          )}

          {/* Botões de pagamento */}
          <div className="grid grid-cols-3 gap-3">
            {PAYMENT_METHODS.map(({ key, label, icon: Icon, activeClass }) => {
              const isActive = paymentMethod === key;
              return (
                <button
                  key={key}
                  onClick={() => { setPaymentMethod(key); setReceivedAmount(""); }}
                  className={`border-2 rounded-2xl p-4 flex flex-col items-center gap-2 transition-all duration-150 font-semibold text-sm ${
                    isActive
                      ? activeClass + " shadow-md scale-105"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <Icon className={`w-8 h-8 ${isActive ? "" : "text-gray-400"}`} />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Seleção de Bandeira do Cartão no PDV (opcional) */}
          {paymentMethod === "cartao" && (
            <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3 space-y-2 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-950">Bandeira do Cartão / Voucher (Opcional):</span>
                {selectedBrand && (
                  <button
                    type="button"
                    onClick={() => setSelectedBrand("")}
                    className="text-[11px] text-purple-700 underline font-medium"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[...CARD_BRANDS.slice(0, 4), ...MEAL_VOUCHER_BRANDS.slice(0, 3)].map((b) => {
                  const isSel = selectedBrand === b.name;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBrand(isSel ? "" : b.name)}
                      className={`py-1.5 px-1.5 rounded-lg text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 active:scale-95 cursor-pointer ${
                        isSel
                          ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                          : "bg-white text-stone-700 border-purple-200 hover:bg-purple-100/50"
                      }`}
                    >
                      {b.image ? (
                        <div className="h-4 flex items-center justify-center">
                          <img
                            src={b.image}
                            alt={b.name}
                            className={`max-h-4 max-w-[36px] object-contain ${isSel ? "brightness-200" : ""}`}
                            loading="lazy"
                          />
                        </div>
                      ) : null}
                      <span className="truncate max-w-full text-[10px] leading-tight">{b.shortName || b.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedBrand(selectedBrand === "Outro" ? "" : "Outro")}
                  className={`py-1.5 px-1.5 rounded-lg text-xs font-bold border transition-all flex flex-col items-center justify-center gap-1 active:scale-95 cursor-pointer ${
                    selectedBrand === "Outro"
                      ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                      : "bg-white text-stone-700 border-purple-200 hover:bg-purple-100/50"
                  }`}
                >
                  <div className="h-4 flex items-center justify-center">
                    <span className="text-[9px] font-black px-1 rounded bg-stone-100 text-stone-600">...</span>
                  </div>
                  <span className="truncate max-w-full text-[10px] leading-tight">Outro</span>
                </button>
              </div>
            </div>
          )}
          {/* Seção de troco (apenas dinheiro) */}
          {paymentMethod === "dinheiro" && (
            <div className="space-y-3">
              <div>
                <Label className="font-semibold">Valor recebido (R$)</Label>
                <CurrencyInput
                  ref={inputRef}
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                  placeholder="R$ 0,00"
                  className="text-2xl h-14 mt-1 font-bold text-center"
                />
              </div>

              {receivedAmount && change >= 0 && (
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 text-center">
                  <p className="text-sm text-gray-500 font-medium">Troco</p>
                  <p className="text-3xl font-bold text-green-700">
                    R$ {change.toFixed(2).replace(".", ",")}
                  </p>
                </div>
              )}

              {receivedAmount && change < 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center text-red-600 text-sm font-semibold">
                  Valor insuficiente — faltam R$ {Math.abs(change).toFixed(2).replace(".", ",")}
                </div>
              )}
            </div>
          )}

          {/* Botões de ação */}
          <div className="flex gap-3 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 h-12" disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={!canConfirm || isSubmitting}
              className="flex-1 h-12 text-base font-bold bg-green-600 hover:bg-green-700 gap-2"
            >
              {isSubmitting ? (
                "Finalizando..."
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  Confirmar
                </>
              )}
            </Button>
          </div>
          <p className="text-center text-xs text-gray-400">Pressione ENTER para confirmar</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}