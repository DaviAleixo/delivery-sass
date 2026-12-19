import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import SiteShell from "@/components/marketing/SiteShell";
import {
  ArrowRight,
  Check,
  Smartphone,
  QrCode,
  Monitor,
  Printer,
  Lock,
  Sparkles,
  PackageCheck,
  FileSpreadsheet,
  TrendingUp,
  Receipt,
  WifiOff,
  UtensilsCrossed,
  Layers,
} from "lucide-react";

const MODULE_TABS = [
  {
    id: "cardapio",
    label: "Cardápio & PIX",
    icon: Smartphone,
    title: "Seu cliente pede direto no seu link exclusivo, sem intermediação",
    desc: "Cardápio rápido no 4G, variações de tamanho/pizza meio a meio, cupons, cashback automático e PIX aprovado na hora direto na sua conta Mercado Pago.",
    bullets: [
      "Link exclusivo com sua logo e cores",
      "Pagamento PIX automático sem precisar conferir comprovante",
      "Cashback que fideliza o cliente no delivery e no balcão",
    ],
    img: "/imgs/lp-hero-owner.jpg",
    badge: "0% Comissão por Pedido",
  },
  {
    id: "salao",
    label: "Salão & Mesas",
    icon: QrCode,
    title: "Mesas, comandas individuais e autoatendimento via QR Code",
    desc: "Acabe com fila no caixa e erro de anotação. O cliente pede direto da mesa ou o garçom/caixa lança em segundos com divisão justa por pessoa.",
    bullets: [
      "Múltiplas comandas com nome dentro da mesma mesa",
      "10% opcional configurável e pré-conta térmica",
      "Modo Somente Visual ou Autoatendimento na Mesa",
    ],
    img: "/imgs/lp-table-happy.jpg",
    badge: "Giro de Mesa Mais Rápido",
  },
  {
    id: "cozinha",
    label: "KDS & Impressão",
    icon: Monitor,
    title: "Bebida no Bar, Lanche na Cozinha — e não para se a internet cair",
    desc: "Roteamento inteligente por setor com Spooler nativo Windows (sem janela chata de impressão), monitor KDS em tempo real e fila offline no PDV/Mesas.",
    bullets: [
      "Impressão compacta na cozinha/bar e completa no caixa",
      "Monitor KDS com cronômetro de atraso por pedido",
      "Modo Offline-First com sincronização automática",
    ],
    img: "/imgs/lp-kitchen-team.jpg",
    badge: "Impressão Silenciosa 80/58mm",
  },
];

export default function SolutionsPage() {
  const [activeTab, setActiveTab] = useState("cardapio");
  const currentModule = MODULE_TABS.find((t) => t.id === activeTab) || MODULE_TABS[0];

  return (
    <SiteShell>
      {/* Header da Página */}
      <section className="bg-gradient-to-b from-emerald-950 via-[#043927] to-[#064e3b] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-300">
            <Layers className="h-3.5 w-3.5" />
            <span>Ecossistema PedeMuleke</span>
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Cada setor da sua operação conectado em um único painel
          </h1>
          <p className="mt-4 max-w-2xl text-base text-emerald-100/90 sm:text-lg">
            Do cardápio digital do cliente até a impressora térmica da cozinha, o fechamento cego do caixa e o controle de estoque com XML.
          </p>
        </div>
      </section>

      {/* Tour Interativo */}
      <section className="border-b border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                Explore os módulos na prática
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Alterne entre as frentes de atendimento para ver como o sistema opera.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1.5">
              {MODULE_TABS.map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                      isSelected ? "text-emerald-950" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="sol-module-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-white shadow-xs"
                      />
                    )}
                    <tab.icon className="relative z-10 h-4 w-4 text-emerald-700" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentModule.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="mt-8 grid items-center gap-8 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 lg:grid-cols-12"
            >
              <div className="lg:col-span-6">
                <span className="inline-block rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-extrabold text-white">
                  {currentModule.badge}
                </span>
                <h3 className="mt-3 text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                  {currentModule.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {currentModule.desc}
                </p>
                <ul className="mt-5 space-y-2.5">
                  {currentModule.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm font-semibold text-slate-700">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-lg">
                  <img
                    src={currentModule.img}
                    alt={currentModule.title}
                    className="h-[270px] w-full object-cover sm:h-[340px]"
                  />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 6 Pilares */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Smartphone,
              title: "Cardápio Digital & Autoatendimento",
              desc: "Pedidos online, cardápio visual ou autoatendimento na mesa por QR Code, variações, combos e Pizza Meio a Meio.",
            },
            {
              icon: UtensilsCrossed,
              title: "PDV Balcão & Salão Completo",
              desc: "Vendas rápidas no balcão, controle de mesas livres/ocupadas, múltiplas comandas e divisão por pessoa.",
            },
            {
              icon: Printer,
              title: "KDS & Impressão por Setor",
              desc: "Monitor KDS em TV/tablet e Spooler nativo Windows 80mm/58mm separando cozinha, bar e caixa automaticamente.",
            },
            {
              icon: Lock,
              title: "Caixa Blindado & Financeiro",
              desc: "Abertura, sangria, suprimento, fechamento cego antifraude, auditoria de turnos e fluxo de contas.",
            },
            {
              icon: Sparkles,
              title: "CRM, Cupons & Cashback",
              desc: "Base completa de clientes, cupons configuráveis e carteira de cashback integrada no delivery e balcão.",
            },
            {
              icon: WifiOff,
              title: "Modo Offline-First",
              desc: "Se a internet cair durante o movimento, o PDV e as Mesas continuam operando e sincronizam ao reconectar.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-black text-slate-950">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bloco Estoque, XML, CMV & NFC-e */}
      <section className="bg-slate-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
            Controle de Estoque, Entrada por XML, CMV &amp; Emissão Fiscal
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
            Tudo preparado para o seu estabelecimento controlar custo real, fechar o mês com a contabilidade e emitir NFC-e quando precisar.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 text-lg font-black">Entrada via XML de Compra</h3>
              <p className="mt-2 text-sm text-slate-300">
                Importe o XML da distribuidora, converta caixas em unidades e lance as parcelas direto no Financeiro.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <TrendingUp className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 text-lg font-black">Baixa Automática &amp; CMV</h3>
              <p className="mt-2 text-sm text-slate-300">
                Baixa automática nas vendas e exportação de relatório com NCM, CFOP, CMV e inventário para a contabilidade.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/50 p-6">
              <Receipt className="h-6 w-6 text-emerald-300" />
              <h3 className="mt-4 text-lg font-black">Emissão de NFC-e Opcional</h3>
              <p className="mt-2 text-sm text-emerald-100/85">
                Ative apenas se precisar emitir cupom fiscal com Certificado A1 e impressão automática na térmica.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/planos"
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-black text-emerald-950 hover:bg-emerald-300"
            >
              <span>Ver Planos e Preços</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login?signup=1"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white hover:bg-white/15"
            >
              <span>Testar 7 Dias Grátis</span>
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
