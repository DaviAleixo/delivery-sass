import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export const LEGAL_LAST_UPDATED = "01 de dezembro de 2026";
export const LEGAL_CONTACT_EMAIL = "contato@pedemuleke.com";
export const TERMS_VERSION = "2026-12-01-v1";
export const PRIVACY_VERSION = "2026-12-01-v1";

/**
 * Shell institucional compartilhado entre as páginas legais (/privacidade e /termos).
 * Garante navegação limpa, índice lateral em desktop e foco em legibilidade.
 */
export default function LegalPageShell({
  activeTab,
  badge,
  title,
  subtitle,
  sections = [],
  children,
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/login");
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-stone-800 flex flex-col">
      {/* Topbar institucional */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-stone-200/80 print:hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl px-2.5 h-9 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">Voltar</span>
            </Button>

            <div className="h-5 w-px bg-stone-200 hidden sm:block" />

            <Link to="/login" className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon-192x192.png"
                alt="PedeMuleke"
                className="w-8 h-8 rounded-lg border border-stone-200 object-contain bg-white shrink-0"
              />
              <span className="font-black text-base tracking-tight text-stone-900 truncate">
                Pede<span className="text-[#16a34a]">Muleke</span>
              </span>
            </Link>
          </div>

          <nav className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
            <Link
              to="/privacidade"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "privacy"
                  ? "bg-white text-[#047857] shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Privacidade</span>
            </Link>
            <Link
              to="/termos"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "terms"
                  ? "bg-white text-[#047857] shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Termos de Uso</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero compacto */}
      <div className="bg-white border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#047857] text-[11px] font-bold uppercase tracking-wider">
              {badge}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900">
              {title}
            </h1>
            <p className="text-sm text-stone-500 leading-relaxed">{subtitle}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0 print:hidden">
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider font-bold text-stone-400">
                Última atualização
              </p>
              <p className="text-xs font-semibold text-stone-700">{LEGAL_LAST_UPDATED}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="rounded-xl border-stone-200 text-stone-600 hover:text-stone-900 cursor-pointer h-9"
              title="Imprimir ou salvar em PDF"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" />
              <span className="text-xs font-semibold">PDF / Imprimir</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Conteúdo principal + Índice lateral */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {sections.length > 0 && (
            <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white rounded-2xl border border-stone-200/90 p-5 shadow-2xs print:hidden">
              <p className="text-[11px] font-black uppercase tracking-wider text-stone-400 mb-3">
                Índice rápido
              </p>
              <ul className="space-y-1.5">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block text-xs font-medium text-stone-600 hover:text-[#047857] hover:bg-emerald-50/70 rounded-lg px-2.5 py-1.5 transition-colors"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          )}

          <article
            className={`${
              sections.length > 0 ? "lg:col-span-8" : "lg:col-span-12"
            } bg-white rounded-2xl border border-stone-200/90 p-6 sm:p-8 shadow-2xs space-y-8 text-sm leading-relaxed text-stone-700`}
          >
            {children}
          </article>
        </div>
      </main>

      {/* Rodapé */}
      <footer className="border-t border-stone-200/80 bg-white py-6 px-4 text-center text-xs text-stone-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            © {new Date().getFullYear()} PedeMuleke — Plataforma de Gestão para Estabelecimentos e Delivery.
          </p>
          <div className="flex items-center gap-4 font-semibold">
            <Link to="/privacidade" className="hover:text-[#047857] transition-colors">
              Política de Privacidade
            </Link>
            <span className="text-stone-300">•</span>
            <Link to="/termos" className="hover:text-[#047857] transition-colors">
              Termos de Uso
            </Link>
            <span className="text-stone-300">•</span>
            <Link to="/login" className="hover:text-[#047857] transition-colors">
              Acessar Painel
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
