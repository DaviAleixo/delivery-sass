import React, { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  Database,
  Download,
  Upload,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  X,
} from "lucide-react";

/**
 * Seção de Backup & Restauração por empresa no Drawer do SuperAdmin.
 */
export default function TenantBackupSection({ tenant }) {
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [parsedBackup, setParsedBackup] = useState(null);
  const [fileName, setFileName] = useState("");
  const [includeOrders, setIncludeOrders] = useState(false);
  const [restoreResult, setRestoreResult] = useState(null);

  if (!tenant?.id) return null;

  const handleExport = async () => {
    setExporting(true);
    try {
      const { data, error } = await supabase.functions.invoke("tenant-backup", {
        body: { action: "export", tenant_id: tenant.id },
      });

      if (error || !data?.success || !data?.backup) {
        throw new Error(data?.error || error?.message || "Falha ao exportar backup.");
      }

      const slug = tenant.slug || tenant.id.slice(0, 8);
      const dateKey = data.backup.date_key || new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(data.backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `backup_${slug}_${dateKey}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Backup exportado com sucesso!",
        description: `${data.backup.cardapio?.produtos?.length || 0} produtos e ${data.backup.operacao?.pedidos?.length || 0} pedidos salvos no arquivo.`,
      });
    } catch (err) {
      toast({
        title: "Erro ao exportar backup",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreResult(null);

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (!json?.tenant_info?.id) {
        throw new Error("Este arquivo não é um backup válido por empresa do PedeMuleke.");
      }
      setParsedBackup(json);
      setFileName(file.name);
    } catch (err) {
      setParsedBackup(null);
      setFileName("");
      toast({
        title: "Arquivo inválido",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleClearFile = () => {
    setParsedBackup(null);
    setFileName("");
    setRestoreResult(null);
  };

  const handleRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    setRestoreResult(null);

    try {
      const { data, error } = await supabase.functions.invoke("tenant-backup", {
        body: {
          action: "restore",
          tenant_id: tenant.id,
          backup: parsedBackup,
          include_orders: includeOrders,
        },
      });

      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || "Falha ao restaurar backup.");
      }

      setRestoreResult(data.restored_counts || {});
      toast({
        title: "Dados restaurados com sucesso!",
        description: `Backup de ${parsedBackup.tenant_info?.name || tenant.name} aplicado no banco.`,
      });
    } catch (err) {
      toast({
        title: "Erro ao restaurar backup",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setRestoring(false);
    }
  };

  const isSameTenant = parsedBackup?.tenant_info?.id === tenant.id;
  const totalRestored = restoreResult
    ? Object.values(restoreResult).reduce((sum, n) => sum + Number(n || 0), 0)
    : 0;

  return (
    <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
          <Database className="h-4 w-4 text-[#047857]" />
          Backup &amp; Restauração da Loja
        </h4>
        <span className="text-[11px] font-semibold text-stone-500">JSON por Empresa</span>
      </div>

      <p className="text-xs text-stone-600 leading-relaxed">
        Exporte um snapshot imediato desta loja ou suba um arquivo <code className="px-1 py-0.5 bg-white border border-stone-200 rounded text-[11px]">.json</code> (do R2 ou exportado aqui) para restaurar cardápio, mesas e pedidos sem afetar outras lojas.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button
          type="button"
          onClick={handleExport}
          disabled={exporting || restoring}
          className="bg-[#047857] hover:bg-[#065f46] text-white font-bold text-xs h-10 rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {exporting ? "Exportando..." : "Exportar Backup Agora"}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={exporting || restoring}
          className="border-stone-300 bg-white hover:bg-stone-100 text-stone-800 font-semibold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="h-4 w-4 text-[#047857]" />
          Subir Backup (.json)
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {parsedBackup && (
        <div className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-stone-900 break-all">{fileName}</p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Loja no arquivo: <strong>{parsedBackup.tenant_info?.name || parsedBackup.tenant_info?.slug}</strong> •{" "}
                {parsedBackup.exported_at
                  ? new Date(parsedBackup.exported_at).toLocaleString("pt-BR")
                  : parsedBackup.date_key}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClearFile}
              className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              title="Remover arquivo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!isSameTenant ? (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Este backup pertence a outra loja (<strong>{parsedBackup.tenant_info?.name}</strong>). Abra o painel da loja correspondente para restaurar.
              </span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-stone-50 border border-stone-200">
                  <span className="block text-[10px] text-stone-500">Categorias</span>
                  <strong className="text-xs font-black text-stone-900">
                    {parsedBackup.cardapio?.categorias?.length || 0}
                  </strong>
                </div>
                <div className="p-2 rounded-lg bg-stone-50 border border-stone-200">
                  <span className="block text-[10px] text-stone-500">Produtos</span>
                  <strong className="text-xs font-black text-stone-900">
                    {parsedBackup.cardapio?.produtos?.length || 0}
                  </strong>
                </div>
                <div className="p-2 rounded-lg bg-stone-50 border border-stone-200">
                  <span className="block text-[10px] text-stone-500">Mesas</span>
                  <strong className="text-xs font-black text-stone-900">
                    {parsedBackup.operacao?.mesas?.length || 0}
                  </strong>
                </div>
                <div className="p-2 rounded-lg bg-stone-50 border border-stone-200">
                  <span className="block text-[10px] text-stone-500">Pedidos</span>
                  <strong className="text-xs font-black text-stone-900">
                    {parsedBackup.operacao?.pedidos?.length || 0}
                  </strong>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeOrders}
                  onChange={(e) => setIncludeOrders(e.target.checked)}
                  className="rounded border-stone-300 text-[#047857] focus:ring-[#047857]"
                />
                <span>Incluir pedidos, sessões de mesa e cashback na restauração</span>
              </label>

              <Button
                type="button"
                onClick={handleRestore}
                disabled={restoring}
                className="w-full bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs h-9 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                {restoring ? "Restaurando dados..." : "Confirmar Restauração Agora"}
              </Button>
            </>
          )}
        </div>
      )}

      {restoreResult && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <strong>Restauração concluída ({totalRestored} registros processados):</strong>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              {restoreResult.categories || 0} categorias • {restoreResult.products || 0} produtos •{" "}
              {restoreResult.restaurant_tables || 0} mesas
              {includeOrders ? ` • ${restoreResult.orders || 0} pedidos` : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
