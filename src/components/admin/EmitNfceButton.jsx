import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Receipt, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { emitOrderNfce } from "@/services/fiscalService";

export default function EmitNfceButton({
  tenantId,
  orderId,
  existingInvoice = null,
  customerCpf = null,
  onEmitted,
  size = "sm",
}) {
  const [emitting, setEmitting] = useState(false);

  if (existingInvoice?.status === "authorized") {
    return (
      <div className="inline-flex items-center gap-1.5">
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px]">
          NFC-e #{existingInvoice.invoice_number || "OK"}
        </Badge>
        {existingInvoice.danfe_url && (
          <a
            href={existingInvoice.danfe_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
            title="Abrir DANFE NFC-e"
          >
            DANFE <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    );
  }

  const handleEmit = async (e) => {
    e.stopPropagation();
    if (!tenantId || !orderId) return;
    setEmitting(true);
    try {
      const res = await emitOrderNfce({ tenantId, orderId, customerCpf });
      const inv = res?.invoice;
      if (inv?.status === "error") {
        toast.error(inv.error_message || "SEFAZ rejeitou a NFC-e.");
      } else {
        toast.success(
          inv?.status === "authorized"
            ? `NFC-e #${inv.invoice_number || ""} autorizada!`
            : "NFC-e enviada para processamento na SEFAZ."
        );
      }
      if (onEmitted) onEmitted(inv);
    } catch (err) {
      toast.error(err.message || "Erro ao emitir NFC-e.");
    } finally {
      setEmitting(false);
    }
  };

  return (
    <Button
      type="button"
      size={size}
      variant="outline"
      onClick={handleEmit}
      disabled={emitting}
      className="h-7 px-2.5 text-[11px] border-emerald-200 text-emerald-700 hover:bg-emerald-50 gap-1"
      title="Emitir Cupom Fiscal Eletrônico (NFC-e)"
    >
      {emitting ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Receipt className="w-3 h-3" />
      )}
      <span>{emitting ? "Emitindo..." : "Emitir NFC-e"}</span>
    </Button>
  );
}
