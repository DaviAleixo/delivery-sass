import React, { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, UserPlus, CheckCircle2, Phone, Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";

const formatPhoneMask = (val) => {
  const raw = String(val || "").replace(/\D/g, "").slice(0, 11);
  if (!raw) return "";
  if (raw.length <= 2) return `(${raw}`;
  if (raw.length <= 6) return `(${raw.slice(0, 2)}) ${raw.slice(2)}`;
  if (raw.length <= 10) return `(${raw.slice(0, 2)}) ${raw.slice(2, 6)}-${raw.slice(6)}`;
  return `(${raw.slice(0, 2)}) ${raw.slice(2, 7)}-${raw.slice(7)}`;
};

/**
 * Busca ou cadastra rapidamente um cliente no CRM da loja pelo WhatsApp
 * para vincular à mesa/comanda e acumular cashback.
 */
export default function TableCustomerLinkField({
  tenantId,
  customerName,
  onChangeName,
  customerPhone,
  onChangePhone,
  onCustomerResolved,
  allowNameInput = false,
  autoLookupKey = null,
  compact = false,
}) {
  const [isSearching, setIsSearching] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [lookupResult, setLookupResult] = useState(null); // { status: "found" | "not_found", customer?: {...} }

  const cleanDigits = String(customerPhone || "").replace(/\D/g, "");

  const handleLookup = async (overridePhone) => {
    const targetDigits = String(overridePhone ?? customerPhone ?? "").replace(/\D/g, "");
    if (targetDigits.length < 8) {
      toast.warning("Digite o WhatsApp com DDD (mínimo 8 dígitos) para buscar.");
      return;
    }
    if (!tenantId || !isSupabaseConfigured() || !supabase) return;

    setIsSearching(true);
    try {
      const { data, error } = await supabase.rpc("lookup_store_customer_by_phone", {
        p_tenant_id: tenantId,
        p_phone: targetDigits,
      });
      if (error) throw error;
      if (data?.found && data?.customer) {
        setLookupResult({ status: "found", customer: data.customer });
        onCustomerResolved?.(data.customer);
        if (!String(customerName || "").trim() && data.customer.full_name) {
          onChangeName?.(data.customer.full_name);
        }
        onChangePhone?.(data.customer.phone || targetDigits);
      } else {
        setLookupResult({ status: "not_found" });
        onCustomerResolved?.(null);
      }
    } catch (err) {
      console.error("[TableCustomerLinkField] Erro ao buscar cliente:", err);
      toast.error("Não foi possível consultar o cliente agora.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleQuickRegister = async () => {
    const trimmedName = String(customerName || "").trim();
    if (!trimmedName) {
      toast.warning("Informe o nome do cliente acima antes de cadastrar.");
      return;
    }
    if (cleanDigits.length < 10) {
      toast.warning("Informe o WhatsApp completo com DDD (10 ou 11 dígitos).");
      return;
    }
    if (!tenantId || !isSupabaseConfigured() || !supabase) return;

    setIsRegistering(true);
    try {
      const { data, error } = await supabase.rpc("register_store_customer_quick", {
        p_tenant_id: tenantId,
        p_full_name: trimmedName,
        p_phone: cleanDigits,
      });
      if (error) throw error;

      if (data?.already_exists && data?.customer) {
        toast.warning(data.message || "Este WhatsApp já possui cadastro nesta loja!");
        setLookupResult({ status: "found", customer: data.customer });
        onCustomerResolved?.(data.customer);
        if (data.customer.full_name) onChangeName?.(data.customer.full_name);
        onChangePhone?.(data.customer.phone || cleanDigits);
        return;
      }

      if (!data?.success) {
        toast.error(data?.error || "Não foi possível cadastrar o cliente.");
        return;
      }

      toast.success(`Cliente "${trimmedName}" cadastrado no CRM da loja!`);
      setLookupResult({ status: "found", customer: data.customer });
      onCustomerResolved?.(data.customer || null);
      onChangePhone?.(data.customer?.phone || cleanDigits);
    } catch (err) {
      console.error("[TableCustomerLinkField] Erro ao cadastrar cliente:", err);
      toast.error("Erro ao cadastrar cliente no CRM.");
    } finally {
      setIsRegistering(false);
    }
  };

  useEffect(() => {
    if (!autoLookupKey) return;
    const digits = String(customerPhone || "").replace(/\D/g, "");
    if (digits.length >= 10 && tenantId) {
      handleLookup(digits);
    } else {
      setLookupResult(null);
      onCustomerResolved?.(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLookupKey]);

  return (
    <div className="space-y-2">
      <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
        <Phone className="w-3.5 h-3.5 text-[#047857]" />
        <span>WhatsApp p/ Cashback / CRM (opcional)</span>
      </label>

      <div className="flex items-center gap-1.5">
        <Input
          type="tel"
          inputMode="tel"
          maxLength={15}
          value={formatPhoneMask(customerPhone || "")}
          onChange={(e) => {
            const formatted = formatPhoneMask(e.target.value);
            onChangePhone?.(formatted);
            setLookupResult(null);
            onCustomerResolved?.(null);
            const digits = formatted.replace(/\D/g, "");
            if (digits.length === 11) {
              handleLookup(digits);
            }
          }}
          placeholder="Ex: (11) 99999-9999"
          className={compact ? "h-9 !rounded-[4px] text-xs" : "h-10 !rounded-xl text-sm"}
        />
        <Button
          type="button"
          variant="outline"
          disabled={isSearching || cleanDigits.length < 8}
          onClick={() => handleLookup()}
          className={
            compact
              ? "h-9 px-3 !rounded-[4px] text-xs font-bold shrink-0 cursor-pointer"
              : "h-10 px-3 !rounded-xl text-xs font-bold shrink-0 cursor-pointer"
          }
        >
          {isSearching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <>
              <Search className="w-3.5 h-3.5 mr-1" />
              Buscar
            </>
          )}
        </Button>
      </div>

      {lookupResult?.status === "found" && lookupResult.customer && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-[4px] p-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-bold text-emerald-950 flex items-center gap-1 truncate">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] shrink-0" />
              <span>{lookupResult.customer.full_name}</span>
            </p>
            <p className="text-[11px] text-emerald-800 flex items-center gap-1 mt-0.5">
              <Gift className="w-3 h-3 shrink-0" />
              <span>
                Saldo Cashback: R${" "}
                {Number(lookupResult.customer.cashback_balance || 0)
                  .toFixed(2)
                  .replace(".", ",")}
              </span>
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              onChangeName?.(lookupResult.customer.full_name);
              onChangePhone?.(lookupResult.customer.phone || cleanDigits);
              toast.success(`Cliente "${lookupResult.customer.full_name}" confirmado!`);
            }}
            className="h-7 px-2.5 !rounded-[3px] bg-white border-emerald-300 text-[#047857] font-bold text-[11px] shrink-0 cursor-pointer"
          >
            Confirmar
          </Button>
        </div>
      )}

      {lookupResult?.status === "not_found" && (
        <div className="bg-amber-50 border border-amber-200 rounded-[4px] p-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-amber-900 font-medium">
              WhatsApp sem cadastro nesta loja.
            </span>
            <Button
              type="button"
              size="sm"
              disabled={isRegistering}
              onClick={handleQuickRegister}
              className="h-7 px-2.5 !rounded-[3px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-[11px] shrink-0 cursor-pointer"
            >
              {isRegistering ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <>
                  <UserPlus className="w-3 h-3 mr-1" />
                  Cadastrar no CRM
                </>
              )}
            </Button>
          </div>
          {allowNameInput && (
            <Input
              type="text"
              value={customerName || ""}
              onChange={(e) => onChangeName?.(e.target.value)}
              placeholder="Nome do cliente para cadastrar no CRM"
              className={compact ? "h-8 !rounded-[4px] text-xs bg-white" : "h-9 !rounded-lg text-xs bg-white"}
            />
          )}
        </div>
      )}
    </div>
  );
}
