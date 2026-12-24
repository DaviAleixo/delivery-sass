import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Menu, X, UtensilsCrossed } from "lucide-react";

const NAV_LINKS = [
  { to: "/", label: "Início" },
  { to: "/solucoes", label: "Soluções" },
  { to: "/planos", label: "Planos" },
  { to: "/sobre", label: "Sobre Nós" },
];

export default function SiteShell({ children, hideHeader = false }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isHome = location.pathname === "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const headerClass = isHome
    ? `fixed inset-x-0 top-0 z-40 text-white transition-all duration-300 ${
        scrolled || mobileOpen
          ? "bg-black/80 backdrop-blur-xl shadow-[0_10px_32px_rgba(0,0,0,0.55)]"
          : "bg-gradient-to-b from-black/60 via-black/20 to-transparent"
      }`
    : "sticky top-0 z-40 bg-black/90 text-white backdrop-blur-xl transition-all duration-300";

  return (
    <div className="font-coolvetica min-h-screen flex flex-col bg-[#f8faf9] text-slate-900 selection:bg-emerald-200 selection:text-emerald-950 overflow-x-hidden">
      {!hideHeader && (
      <header className={headerClass}>
        <div className="flex w-full items-center justify-between px-4 py-3.5 sm:px-8 lg:px-12">
          <Link to="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <motion.div
              whileHover={{ rotate: [-3, 3, 0] }}
              transition={{ duration: 0.3 }}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] border border-white/10 p-1.5"
            >
              <img
                src="/imgs/mascote.png"
                alt="PedeMuleke"
                className="h-full w-full object-contain"
              />
            </motion.div>
            <div>
              <span className="block text-lg font-extrabold tracking-tight text-white leading-none">
                Pede<span className="text-[#22c55e]">Muleke</span>
              </span>
              <span className="text-[11px] font-medium text-stone-400">
                Gestão &amp; Cardápio Digital
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-semibold md:flex">
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative py-1 transition-colors ${
                    active
                      ? "font-bold text-white"
                      : "text-stone-400 hover:text-white"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#22c55e]" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="hidden rounded-full px-4 py-2 text-sm font-semibold text-stone-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:inline-flex"
            >
              Entrar
            </Link>
            <Link
              to="/login?signup=1"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#22c55e] px-4 py-2 text-xs font-extrabold text-slate-950 transition-all hover:bg-[#16a34a] sm:text-sm"
            >
              <span>Testar 7 Dias Grátis</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 p-2 text-stone-200 md:hidden cursor-pointer"
              aria-label="Abrir menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-black/95 px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl px-3 py-2 text-sm font-bold ${
                      active ? "bg-emerald-500/15 text-[#4ade80]" : "text-stone-300"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-bold text-stone-300"
              >
                Entrar no Painel
              </Link>
            </div>
          </div>
        )}
      </header>
      )}

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-10 text-xs text-slate-500">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2 font-black text-slate-900 text-sm">
              <UtensilsCrossed className="h-4 w-4 text-emerald-700" />
              <span>PedeMuleke</span>
            </div>
            <p className="mt-2.5 leading-relaxed text-slate-500">
              Tecnologia feita para o ritmo real de bares, restaurantes, hamburguerias, pizzarias e estabelecimentos em geral.
            </p>
          </div>

          <div>
            <div className="font-extrabold uppercase tracking-wider text-slate-900">Institucional</div>
            <ul className="mt-3 space-y-2 font-semibold">
              <li><Link to="/" className="hover:text-emerald-700">Início</Link></li>
              <li><Link to="/solucoes" className="hover:text-emerald-700">Soluções &amp; Módulos</Link></li>
              <li><Link to="/planos" className="hover:text-emerald-700">Planos &amp; Preços</Link></li>
              <li><Link to="/sobre" className="hover:text-emerald-700">Sobre Nós</Link></li>
            </ul>
          </div>

          <div>
            <div className="font-extrabold uppercase tracking-wider text-slate-900">Acesso</div>
            <ul className="mt-3 space-y-2 font-semibold">
              <li><Link to="/login" className="hover:text-emerald-700">Entrar no Painel</Link></li>
              <li><Link to="/login?signup=1" className="hover:text-emerald-700">Criar Conta (7 Dias Grátis)</Link></li>
            </ul>
          </div>

          <div>
            <div className="font-extrabold uppercase tracking-wider text-slate-900">Legal</div>
            <ul className="mt-3 space-y-2 font-semibold">
              <li><Link to="/termos" className="hover:text-emerald-700">Termos de Uso</Link></li>
              <li><Link to="/privacidade" className="hover:text-emerald-700">Política de Privacidade (LGPD)</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
