import React, { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Receipt,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
  Loader2,
  Building2,
  KeyRound,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchTenantFiscalConfig,
  saveTenantFiscalConfig,
  syncFiscalCompanyWithProvider,
  fetchFiscalInvoices,
  checkNfceStatus,
} from "@/services/fiscalService";

const STATUS_BADGE = {
  authorized: { label: "Autorizada", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  processing: { label: "Processando", className: "bg-amber-50 text-amber-700 border-amber-200" },
  error: { label: "Erro / Rejeitada", className: "bg-red-50 text-red-700 border-red-200" },
  canceled: { label: "Cancelada", className: "bg-stone-100 text-stone-600 border-stone-200" },
};

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Falha ao ler arquivo .pfx."));
    reader.readAsDataURL(file);
  });
}

export default function FiscalTab({ tenantId }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [invoices, setInvoices] = useState([]);

  const [pfxFileName, setPfxFileName] = useState("");
  const [pfxBase64, setPfxBase64] = useState("");
  const [pfxPassword, setPfxPassword] = useState("");

  const [form, setForm] = useState({
    fiscal_enabled: false,
    environment: "homologacao",
    auto_emit_on_sale: false,
    cnpj: "",
    ie: "",
    razao_social: "",
    nome_fantasia: "",
    regime_tributario: "1",
    csc_id: "",
    csc_token: "",
    nfce_serie: "1",
    nfce_next_number: "1",
    logradouro: "",
    numero: "",
    bairro: "",
    municipio: "",
    uf: "",
    cep: "",
    focus_company_id: "",
    focus_token_homolog: "",
    focus_token_prod: "",
    certificate_uploaded: false,
    certificate_valid_until: "",
  });

  const loadData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const [cfg, invs] = await Promise.all([
        fetchTenantFiscalConfig(tenantId),
        fetchFiscalInvoices(tenantId, { limit: 20 }).catch(() => []),
      ]);
      if (cfg) {
        setForm({
          fiscal_enabled: Boolean(cfg.fiscal_enabled),
          environment: cfg.environment || "homologacao",
          auto_emit_on_sale: Boolean(cfg.auto_emit_on_sale),
          cnpj: cfg.cnpj || "",
          ie: cfg.ie || "",
          razao_social: cfg.razao_social || "",
          nome_fantasia: cfg.nome_fantasia || "",
          regime_tributario: String(cfg.regime_tributario || 1),
          csc_id: cfg.csc_id || "",
          csc_token: cfg.csc_token || "",
          nfce_serie: String(cfg.nfce_serie || 1),
          nfce_next_number: String(cfg.nfce_next_number || 1),
          logradouro: cfg.logradouro || "",
          numero: cfg.numero || "",
          bairro: cfg.bairro || "",
          municipio: cfg.municipio || "",
          uf: cfg.uf || "",
          cep: cfg.cep || "",
          focus_company_id: cfg.focus_company_id || "",
          focus_token_homolog: cfg.focus_token_homolog || "",
          focus_token_prod: cfg.focus_token_prod || "",
          certificate_uploaded: Boolean(cfg.certificate_uploaded),
          certificate_valid_until: cfg.certificate_valid_until || "",
        });
      }
      setInvoices(invs || []);
    } catch (err) {
      toast.error(err.message || "Erro ao carregar dados fiscais.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePfxSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await readFileAsBase64(file);
      setPfxBase64(b64);
      setPfxFileName(file.name);
      toast.success(`Certificado "${file.name}" pronto para envio.`);
    } catch (err) {
      toast.error(err.message);
    }
    e.target.value = "";
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    try {
      await saveTenantFiscalConfig(tenantId, form);
      toast.success("Configuração fiscal salva!");
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao salvar configuração fiscal.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncFocus = async () => {
    if (!tenantId) return;
    setSyncing(true);
    try {
      await saveTenantFiscalConfig(tenantId, form);
      await syncFiscalCompanyWithProvider({
        tenantId,
        pfxBase64: pfxBase64 || null,
        pfxPassword: pfxPassword || null,
      });
      setPfxBase64("");
      setPfxFileName("");
      setPfxPassword("");
      toast.success("Empresa e tokens sincronizados com a Focus NFe!");
      await loadData();
    } catch (err) {
      toast.error(err.message || "Erro ao sincronizar com Focus NFe.");
    } finally {
      setSyncing(false);
    }
  };

  const handleRefreshInvoice = async (invoiceId) => {
    try {
      await checkNfceStatus({ tenantId, invoiceId });
      toast.success("Status da NFC-e atualizado.");
      await loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-sm text-stone-500 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Carregando módulo fiscal...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Seção 1: Status & Operação */}
      <Card className="border border-stone-200/90 rounded-2xl shadow-2xs bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                Emissão Fiscal — NFC-e (Modelo 65)
              </h3>
              <p className="text-xs text-stone-500">
                Configure o ambiente de emissão, comportamento no PDV e status da integração.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {form.environment === "simulacao" ? (
              <Badge variant="outline" className="bg-stone-100 text-stone-700 border-stone-200 text-xs font-semibold">
                Modo Simulação Ativo
              </Badge>
            ) : form.focus_company_id ? (
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Integrado Focus NFe
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 gap-1 text-xs font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Pendente Sincronização
              </Badge>
            )}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center justify-between rounded-xl border border-stone-200 p-4 bg-stone-50/40">
            <div className="pr-3">
              <span className="text-xs font-bold text-stone-800 block">Ativar Módulo NFC-e</span>
              <span className="text-[11px] text-stone-500">Habilita o botão de emissão nos pedidos</span>
            </div>
            <Switch
              checked={form.fiscal_enabled}
              onCheckedChange={(checked) => setForm({ ...form, fiscal_enabled: Boolean(checked) })}
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-stone-200 p-4 bg-stone-50/40">
            <div className="pr-3">
              <span className="text-xs font-bold text-stone-800 block">Emitir Automático no PDV</span>
              <span className="text-[11px] text-stone-500">Dispara NFC-e ao finalizar venda</span>
            </div>
            <Switch
              checked={form.auto_emit_on_sale}
              onCheckedChange={(checked) => setForm({ ...form, auto_emit_on_sale: Boolean(checked) })}
            />
          </div>

          <div className="rounded-xl border border-stone-200 p-3.5 bg-stone-50/40">
            <Label className="text-[11px] font-bold text-stone-700 uppercase tracking-wider">
              Ambiente SEFAZ
            </Label>
            <Select
              value={form.environment}
              onValueChange={(value) => setForm({ ...form, environment: value })}
            >
              <SelectTrigger className="mt-1.5 h-9 text-xs bg-white border-stone-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="simulacao">Simulação (Demonstração / Sem Certificado)</SelectItem>
                <SelectItem value="homologacao">Homologação (Testes SEFAZ - Sem valor fiscal)</SelectItem>
                <SelectItem value="producao">Produção (Validade fiscal real)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Seção 2: Dados do Emitente & Endereço */}
      <Card className="border border-stone-200/90 rounded-2xl shadow-2xs bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">Dados do Emitente &amp; Endereço Fiscal</h3>
            <p className="text-xs text-stone-500">
              Informações jurídicas idênticas ao Cartão CNPJ e cadastro da SEFAZ estadual.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label className="text-xs font-semibold text-stone-700">CNPJ</Label>
              <Input
                value={form.cnpj}
                onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                placeholder="00.000.000/0001-00"
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Inscrição Estadual (IE)</Label>
              <Input
                value={form.ie}
                onChange={(e) => setForm({ ...form, ie: e.target.value })}
                placeholder="Somente números"
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Razão Social</Label>
              <Input
                value={form.razao_social}
                onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
                placeholder="Razão social completa"
                className="mt-1.5 h-9 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Regime Tributário</Label>
              <Select
                value={form.regime_tributario}
                onValueChange={(value) => setForm({ ...form, regime_tributario: value })}
              >
                <SelectTrigger className="mt-1.5 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Simples Nacional</SelectItem>
                  <SelectItem value="2">2 - Simples Nacional (Excesso)</SelectItem>
                  <SelectItem value="3">3 - Regime Normal (Presumido/Real)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-6 gap-4">
            <div>
              <Label className="text-xs font-semibold text-stone-700">CEP</Label>
              <Input
                value={form.cep}
                onChange={(e) => setForm({ ...form, cep: e.target.value })}
                placeholder="36400-000"
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div className="col-span-2">
              <Label className="text-xs font-semibold text-stone-700">Logradouro</Label>
              <Input
                value={form.logradouro}
                onChange={(e) => setForm({ ...form, logradouro: e.target.value })}
                placeholder="Rua, Avenida..."
                className="mt-1.5 h-9 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Número</Label>
              <Input
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
                placeholder="S/N"
                className="mt-1.5 h-9 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Bairro</Label>
              <Input
                value={form.bairro}
                onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                className="mt-1.5 h-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Label className="text-xs font-semibold text-stone-700">Cidade</Label>
                <Input
                  value={form.municipio}
                  onChange={(e) => setForm({ ...form, municipio: e.target.value })}
                  className="mt-1.5 h-9 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold text-stone-700">UF</Label>
                <Input
                  value={form.uf}
                  maxLength={2}
                  onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
                  placeholder="MG"
                  className="mt-1.5 h-9 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Seção 3: Credenciais SEFAZ & Certificado A1 */}
      <Card className="border border-stone-200/90 rounded-2xl shadow-2xs bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              Numeração, Token CSC &amp; Certificado Digital A1
            </h3>
            <p className="text-xs text-stone-500">
              Dados obtidos com a contabilidade para assinatura digital. A senha do arquivo .pfx não é armazenada no banco.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <Label className="text-xs font-semibold text-stone-700">Série NFC-e</Label>
              <Input
                type="number"
                min="1"
                value={form.nfce_serie}
                onChange={(e) => setForm({ ...form, nfce_serie: e.target.value })}
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Próximo Número</Label>
              <Input
                type="number"
                min="1"
                value={form.nfce_next_number}
                onChange={(e) => setForm({ ...form, nfce_next_number: e.target.value })}
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">ID do CSC (SEFAZ)</Label>
              <Input
                name="pm_csc_id"
                autoComplete="off"
                value={form.csc_id}
                onChange={(e) => setForm({ ...form, csc_id: e.target.value })}
                placeholder="Ex: 000001"
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-stone-700">Token CSC (SEFAZ)</Label>
              <Input
                name="pm_csc_token"
                type="password"
                autoComplete="new-password"
                value={form.csc_token}
                onChange={(e) => setForm({ ...form, csc_token: e.target.value })}
                placeholder="Código alfanumérico"
                className="mt-1.5 h-9 text-xs font-mono"
              />
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-stone-800 block">
                  Certificado Digital e-CNPJ A1 (.pfx / .p12)
                </span>
                <span className="text-[11px] text-stone-500">
                  {form.certificate_uploaded
                    ? `Certificado ativo${form.certificate_valid_until ? ` (válido até ${form.certificate_valid_until})` : ""}. Envie um novo arquivo apenas para renovação.`
                    : "Selecione o arquivo .pfx e informe a senha para sincronizar com a Focus NFe."}
                </span>
              </div>
              {form.certificate_uploaded && (
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                  <CheckCircle2 className="w-3 h-3 mr-1" />
                  A1 Ativo
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 cursor-pointer hover:border-stone-500 transition-colors">
                <Upload className="w-4 h-4 text-stone-600" />
                <span className="truncate">{pfxFileName || "Selecionar arquivo .pfx"}</span>
                <input
                  type="file"
                  accept=".pfx,.p12"
                  className="hidden"
                  onChange={handlePfxSelect}
                />
              </label>

              <Input
                name="pm_pfx_pwd"
                type="password"
                autoComplete="new-password"
                value={pfxPassword}
                onChange={(e) => setPfxPassword(e.target.value)}
                placeholder="Senha do Certificado A1"
                className="h-10 text-xs bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
            <Button type="submit" variant="outline" disabled={saving || syncing} className="gap-1.5">
              <Save className="w-3.5 h-3.5" />
              {saving ? "Salvando..." : "Salvar Rascunho"}
            </Button>
            <Button
              type="button"
              onClick={handleSyncFocus}
              disabled={saving || syncing}
              className="bg-[#047857] hover:bg-[#036348] text-white gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Sincronizando..." : "Salvar & Sincronizar Focus NFe"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Seção 4: Histórico de NFC-es Emitidas */}
      <Card className="border border-stone-200/90 rounded-2xl shadow-2xs bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              Últimas NFC-es Emitidas ({invoices.length})
            </h4>
            <p className="text-xs text-stone-500">
              Acompanhe autorizações, chaves de acesso, DANFE e XMLs gerados.
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={loadData}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Atualizar
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-50 border-b text-stone-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Número / Série</th>
                <th className="px-4 py-3 text-left font-semibold">Ambiente</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold">Chave / Erro</th>
                <th className="px-4 py-3 text-right font-semibold">Documentos</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-stone-500">
                    Nenhuma NFC-e emitida ainda.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const st = STATUS_BADGE[inv.status] || STATUS_BADGE.processing;
                  return (
                    <tr key={inv.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-stone-900">
                        {inv.invoice_number ? `#${inv.invoice_number} / S${inv.serie || 1}` : "-"}
                      </td>
                      <td className="px-4 py-3 capitalize text-stone-700">{inv.environment}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={st.className}>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate text-stone-600 font-mono">
                        {inv.error_message || inv.access_key || inv.reference_id}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {inv.status === "processing" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => handleRefreshInvoice(inv.id)}
                          >
                            Consultar
                          </Button>
                        )}
                        {inv.danfe_url && (
                          <a
                            href={inv.danfe_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                          >
                            DANFE <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {inv.xml_url && (
                          <a
                            href={inv.xml_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                          >
                            XML <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </form>
  );
}
