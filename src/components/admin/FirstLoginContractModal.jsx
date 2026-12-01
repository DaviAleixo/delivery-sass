import React, { useEffect, useState } from "react";
import { ShieldCheck, FileText, Lock, CheckCircle2, LogOut, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { TERMS_VERSION, PRIVACY_VERSION } from "@/components/legal/LegalPageShell";
import { toast } from "sonner";

const getSessionCacheKey = (tenantId) => `pedemuleke_legal_accepted_${tenantId}_${TERMS_VERSION}`;

/**
 * Modal bloqueante exibido no 1º acesso de cada estabelecimento ao painel admin
 * enquanto não houver registro de aceite da versão vigente em `tenant_legal_acceptances`.
 */
export default function FirstLoginContractModal({ user, tenantId, storeName, onLogout }) {
  const [status, setStatus] = useState("idle"); // idle | checking | pending | accepted
  const [hasAgreed, setHasAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSuperAdmin = user?.role === "super_admin";
  const resolvedTenantId = tenantId || user?.tenant_id || null;

  useEffect(() => {
    let cancelled = false;

    if (!isSupabaseConfigured() || !supabase || !user || isSuperAdmin || !resolvedTenantId) {
      setStatus("accepted");
      return undefined;
    }

    // Evita piscar ou reconsultar a cada troca de rota dentro da mesma sessão já validada
    try {
      if (sessionStorage.getItem(getSessionCacheKey(resolvedTenantId)) === "true") {
        setStatus("accepted");
        return undefined;
      }
    } catch {}

    const checkAcceptance = async () => {
      setStatus("checking");
      try {
        const { data, error } = await supabase.rpc("get_tenant_legal_acceptance", {
          p_tenant_id: resolvedTenantId,
          p_terms_version: TERMS_VERSION,
        });

        if (cancelled) return;

        if (error) {
          // Se a migration ainda não foi aplicada no ambiente, não trava a operação da loja
          console.warn("[FirstLoginContractModal] RPC indisponível, ignorando bloqueio:", error.message);
          setStatus("accepted");
          return;
        }

        if (data?.accepted) {
          try {
            sessionStorage.setItem(getSessionCacheKey(resolvedTenantId), "true");
          } catch {}
          setStatus("accepted");
        } else {
          setStatus("pending");
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("[FirstLoginContractModal] Erro ao verificar aceite:", err);
          setStatus("accepted");
        }
      }
    };

    checkAcceptance();
    return () => {
      cancelled = true;
    };
  }, [user, isSuperAdmin, resolvedTenantId]);

  const handleAccept = async () => {
    if (!hasAgreed || !resolvedTenantId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("accept_tenant_legal_terms", {
        p_tenant_id: resolvedTenantId,
        p_terms_version: TERMS_VERSION,
        p_privacy_version: PRIVACY_VERSION,
        p_accepted_by_name: user?.full_name || user?.name || user?.username || "Administrador",
        p_accepted_by_username: user?.username || user?.email || null,
        p_accepted_by_role: user?.role || "admin",
        p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      });

      if (error) throw error;
      if (!data?.success) throw new Error("Não foi possível registrar o aceite contratual.");

      try {
        sessionStorage.setItem(getSessionCacheKey(resolvedTenantId), "true");
      } catch {}

      setStatus("accepted");
      toast.success("Contrato e Termos LGPD aceitos com sucesso!");
    } catch (err) {
      toast.error(err?.message || "Erro ao registrar aceite. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status !== "pending") return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contract-modal-title"
    >
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Cabeçalho */}
        <div className="bg-gradient-to-r from-[#047857] to-[#16a34a] px-6 py-5 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icons/icon-192x192.png"
              alt="PedeMuleke"
              className="w-11 h-11 rounded-2xl bg-white p-0.5 object-contain shrink-0 shadow-sm"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                Ativação do Painel • {storeName || "Estabelecimento"}
              </p>
              <h2 id="contract-modal-title" className="text-lg sm:text-xl font-black tracking-tight truncate">
                Contrato de Adesão &amp; Anexo LGPD
              </h2>
            </div>
          </div>
          <span className="shrink-0 text-[11px] font-bold bg-white/15 border border-white/25 px-2.5 py-1 rounded-full">
            v{TERMS_VERSION}
          </span>
        </div>

        {/* Corpo rolável */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm text-stone-700">
          <p className="text-stone-600 leading-relaxed">
            Bem-vindo ao <strong>PedeMuleke</strong>! Antes de liberar o painel administrativo da sua empresa, confirme
            a leitura dos termos que regem o uso do sistema e a proteção de dados (LGPD).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-1">
              <p className="font-bold text-stone-900 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#047857]" />
                Licença SaaS &amp; Responsabilidade
              </p>
              <p className="text-stone-600 leading-relaxed">
                Licença mensal de uso sem multa de fidelidade. Preços, estoque, entregas e notas fiscais são de
                responsabilidade da loja.
              </p>
            </div>
            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-3.5 space-y-1">
              <p className="font-bold text-stone-900 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />
                Anexo LGPD / DPA (Controlador)
              </p>
              <p className="text-stone-600 leading-relaxed">
                Sua loja é a <strong>Controladora</strong> dos dados dos seus clientes; o PedeMuleke atua apenas como{" "}
                <strong>Operador</strong>, com dados isolados por loja.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4 max-h-44 overflow-y-auto text-xs text-stone-600 space-y-2 leading-relaxed">
            <p className="font-bold text-stone-900">Resumo das Cláusulas Principais:</p>
            <p>
              <strong>1. Representação:</strong> Quem efetua este aceite declara possuir poderes para representar e
              vincular o estabelecimento contratante aos Termos de Uso.
            </p>
            <p>
              <strong>2. Inadimplência:</strong> Após 5 dias corridos do vencimento sem pagamento, o acesso ao painel
              pode ser suspenso temporariamente até regularização, preservando os dados por até 30 dias.
            </p>
            <p>
              <strong>3. Hardware e Terceiros:</strong> O PedeMuleke não se responsabiliza por queda de energia,
              internet local ou defeitos em impressoras/balanças. Eventual responsabilidade civil limita-se aos
              últimos 3 meses pagos.
            </p>
            <p>
              <strong>4. Auditoria Eletrônica:</strong> Este aceite registra data, hora, usuário, endereço IP e versão
              vigente (MP nº 2.200-2/2001 e Lei nº 14.063/2020), ficando disponível para download em PDF em{" "}
              <em>Configurações &gt; Minha Assinatura</em>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-[#047857]">
            <a
              href="/termos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
            >
              <span>Ler Termos de Uso &amp; Anexo DPA completos</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/privacidade"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
            >
              <span>Ler Política de Privacidade</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasAgreed}
              onChange={(e) => setHasAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-[#16a34a] focus:ring-[#16a34a] cursor-pointer"
            />
            <span className="text-xs text-stone-800 leading-relaxed font-medium">
              Li e concordo integralmente com os <strong>Termos de Uso (Contrato SaaS + Anexo LGPD/DPA)</strong> e a{" "}
              <strong>Política de Privacidade</strong>, e declaro possuir autorização para aceitar em nome do
              estabelecimento.
            </span>
          </label>
        </div>

        {/* Rodapé */}
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={onLogout}
            disabled={isSubmitting}
            className="w-full sm:w-auto text-stone-600 hover:text-red-600 hover:bg-red-50 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 mr-1.5" />
            <span>Sair da conta</span>
          </Button>

          <Button
            type="button"
            disabled={!hasAgreed || isSubmitting}
            onClick={handleAccept}
            className="w-full sm:w-auto bg-[#16a34a] hover:bg-[#15803d] text-white font-bold rounded-xl px-6 h-11 text-sm shadow-sm cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                <span>Registrando aceite...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                <span>Aceitar e Acessar Painel</span>
              </>
            )}
          </Button>
        </div>

        <div className="px-6 py-2 bg-stone-100/80 border-t border-stone-200/70 flex items-center justify-center gap-1.5 text-[10px] text-stone-500">
          <Lock className="w-3 h-3 text-stone-400" />
          <span>Registro criptografado com auditoria de IP, usuário e carimbo de data/hora.</span>
        </div>
      </div>
    </div>
  );
}
