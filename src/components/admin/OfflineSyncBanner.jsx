import React, { useEffect, useState, useCallback } from "react";
import { WifiOff, RefreshCw, CloudUpload, AlertTriangle } from "lucide-react";
import { OUTBOX_CHANGED_EVENT, getOfflineOutboxItems, removeOfflineOutboxItem } from "@/lib/offlineDb";
import { syncOfflineOutbox, startOfflineSyncLoop } from "@/lib/offlineSync";
import { toast } from "sonner";

export default function OfflineSyncBanner({ tenantId }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [outboxItems, setOutboxItems] = useState([]);
  const [isSyncingNow, setIsSyncingNow] = useState(false);

  const refreshOutbox = useCallback(async () => {
    const items = await getOfflineOutboxItems(tenantId || null);
    setOutboxItems(items);
  }, [tenantId]);

  useEffect(() => {
    startOfflineSyncLoop();
    refreshOutbox();

    const handleOnline = () => {
      setIsOnline(true);
      refreshOutbox();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleOutboxChange = () => {
      refreshOutbox();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OUTBOX_CHANGED_EVENT, handleOutboxChange);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OUTBOX_CHANGED_EVENT, handleOutboxChange);
    };
  }, [refreshOutbox]);

  const handleManualSync = async () => {
    if (!isOnline) {
      toast.warning("Sem conexão com a internet no momento.");
      return;
    }
    setIsSyncingNow(true);
    try {
      const res = await syncOfflineOutbox(tenantId || null);
      await refreshOutbox();
      if (res.synced > 0) {
        toast.success(`${res.synced} pedido(s) offline sincronizado(s) com sucesso!`);
      } else if (res.needsAuth) {
        toast.warning("Sessão expirada. Entre novamente para sincronizar os itens pendentes.");
      } else if (res.remaining > 0) {
        toast.warning("Alguns itens ainda aguardam sincronização.");
      }
    } finally {
      setIsSyncingNow(false);
    }
  };

  const pendingCount = outboxItems.length;
  const errorItems = outboxItems.filter((item) => item.status === "error");
  const hasError = errorItems.length > 0;

  const handleClearErrors = async () => {
    for (const item of errorItems) {
      await removeOfflineOutboxItem(item.id);
    }
    await refreshOutbox();
    toast.success("Itens com erro removidos da fila.");
  };

  const handleDiscardAll = async () => {
    for (const item of outboxItems) {
      await removeOfflineOutboxItem(item.id);
    }
    await refreshOutbox();
    toast.success("Fila offline limpa.");
  };

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div
      className={`px-4 md:px-6 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2 border-b shrink-0 ${
        !isOnline
          ? "bg-amber-50 border-amber-200 text-amber-900"
          : hasError
          ? "bg-rose-50 border-rose-200 text-rose-900"
          : "bg-sky-50 border-sky-200 text-sky-900"
      }`}
    >
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
        ) : hasError ? (
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
        ) : (
          <CloudUpload className="w-4 h-4 text-sky-600 shrink-0" />
        )}

        <span>
          {!isOnline ? (
            <>
              <strong>Modo Offline:</strong> sem conexão com a internet. Você pode continuar lançando pedidos no PDV
              {pendingCount > 0 ? ` (${pendingCount} na fila aguardando envio).` : "."}
            </>
          ) : (
            <>
              <strong>Sincronização pendente:</strong> {pendingCount} item(ns) criado(s) offline aguardando envio.
              {hasError && errorItems[0]?.last_error ? ` (Último erro: ${errorItems[0].last_error})` : ""}
            </>
          )}
        </span>
      </div>

      {isOnline && pendingCount > 0 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncingNow}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-current/20 font-semibold hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? "animate-spin" : ""}`} />
            <span>{isSyncingNow ? "Sincronizando..." : "Sincronizar agora"}</span>
          </button>
          {hasError ? (
            <button
              type="button"
              onClick={handleClearErrors}
              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
              title={errorItems[0]?.last_error || "Limpar itens com erro da fila"}
            >
              Limpar erros ({errorItems.length})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDiscardAll}
              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white border border-current/20 text-sky-800 font-semibold hover:bg-sky-100/70 transition-colors cursor-pointer"
              title="Descartar item(ns) preso(s) na fila local deste computador"
            >
              Descartar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
