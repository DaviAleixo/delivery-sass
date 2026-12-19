import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import SiteShell from "@/components/marketing/SiteShell";
import { ArrowRight, Check, Minus, Receipt, ChevronDown, Zap } from "lucide-react";

const PLANS = [
  {
    name: "Plano Delivery",
    tag: "DELIVERY & RETIRADA",
    price: "99,90",
    desc: "Ideal para quem vende por Delivery e Retirada no Balcão sem comissão por pedido.",
    featured: false,
    features: [
      "Cardápio Digital próprio com link exclusivo",
      "Pedidos ilimitados e usuários ilimitados",
      "Gestor de Pedidos em tempo real (Kanban)",
      "Impressão automática no Delivery (Spooler Windows)",
      "PIX Online automático (Mercado Pago)",
      "Pizza Meio a Meio, complementos e cupons",
      "Cashback no Delivery e Relatórios PDF/Excel",
    ],
  },
  {
    name: "Plano Salão & PDV",
    tag: "MAIS ESCOLHIDO",
    price: "199,90",
    desc: "Ideal para bares, lanchonetes e restaurantes com balcão e mesas.",
    featured: true,
    features: [
      "Tudo do Plano Delivery +",
      "PDV Balcão ágil para vendas presenciais",
      "Salão & Mesas com QR Code e Autoatendimento",
      "Comandas individuais e divisão de conta (10% opcional)",
      "Impressão separada por setor (Cozinha, Bar, Caixa)",
      "Cashback integrado também no PDV Balcão",
      "CRM e histórico completo de clientes",
    ],
  },
  {
    name: "Plano Completo",
    tag: "CONTROLE TOTAL",
    price: "249,90",
    desc: "Cozinha em tela, conferência antifraude de caixa e gestão financeira.",
    featured: false,
    features: [
      "Tudo do Plano Salão & PDV +",
      "KDS — Monitor de Cozinha e Bar em tempo real",
      "Gestão de Caixa (abertura, sangria e reforço)",
      "Fechamento Cego de Caixa (antifraude)",
      "Auditoria de Turnos e registro de quebras",
      "Controle Financeiro (contas, bancos, fluxo de caixa)",
      "Modo Offline-First + preparação Estoque/CMV",
    ],
  },
];

const COMPARISON = [
  { label: "Cardápio Digital Próprio (0% Comissão)", delivery: true, salao: true, completo: true },
  { label: "PIX Automático (Mercado Pago)", delivery: true, salao: true, completo: true },
  { label: "Gestor de Pedidos (Kanban) + Spooler Windows", delivery: true, salao: true, completo: true },
  { label: "PDV Balcão & Salão com Mesas / Comandas QR", delivery: false, salao: true, completo: true },
  { label: "Impressão Separada por Setor (Cozinha/Bar/Caixa)", delivery: false, salao: true, completo: true },
  { label: "CRM Completo & Cashback Presencial", delivery: false, salao: true, completo: true },
  { label: "Monitor KDS (Cozinha/Bar em Tempo Real)", delivery: false, salao: false, completo: true },
  { label: "Fechamento Cego de Caixa & Auditoria de Turnos", delivery: false, salao: false, completo: true },
  { label: "Controle Financeiro (Contas & Fluxo de Caixa)", delivery: false, salao: false, completo: true },
];

const FAQS = [
  {
    q: "Como funcionam os 7 dias grátis?",
    a: "Ao criar sua conta, você recebe 7 dias gratuitos com o sistema completo liberado para testar na prática. Só escolhe e ativa um plano se gostar.",
  },
  {
    q: "Tem fidelidade ou multa de cancelamento?",
    a: "Nenhuma fidelidade. Você pode trocar de plano ou cancelar a qualquer momento sem multa.",
  },
  {
    q: "Sou obrigado a contratar o Add-on Fiscal (NFC-e)?",
    a: "Não. Ele é 100% opcional (+ R$ 70,00/mês por CNPJ ativo) apenas para estabelecimentos que desejam emitir cupom fiscal ao consumidor pelo sistema.",
  },
];

export default function PlansPage() {
  const [monthlyVolume, setMonthlyVolume] = useState(15000);
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <SiteShell>
      <section className="bg-gradient-to-b from-emerald-950 via-[#043927] to-[#064e3b] py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1 text-xs font-extrabold text-emerald-300">
            7 dias grátis • Sem comissão por pedido • Sem fidelidade
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Planos transparentes para cada momento do seu negócio
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-emerald-100/90">
            Comece pelo Delivery ou já ative Salão, PDV, KDS e Caixa Blindado. Você evolui quando quiser.
          </p>
        </div>
      </section>

      {/* Cards dos Planos */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col rounded-3xl p-7 ${
                plan.featured
                  ? "border-2 border-emerald-600 bg-white shadow-xl"
                  : "border border-slate-200 bg-white shadow-2xs"
              }`}
            >
              <span
                className={`w-fit rounded-full px-3 py-1 text-[10px] font-black tracking-wider ${
                  plan.featured ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {plan.tag}
              </span>
              <h2 className="mt-4 text-xl font-black text-slate-950">{plan.name}</h2>
              <p className="mt-1.5 text-sm text-slate-600">{plan.desc}</p>
              <div className="my-5 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3.5">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-slate-500">R$</span>
                  <span className="text-3xl font-black text-slate-950">{plan.price}</span>
                  <span className="text-xs font-semibold text-slate-500">/mês</span>
                </div>
              </div>
              <ul className="mb-7 flex-1 space-y-2.5">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                        plan.featured ? "bg-emerald-700 text-white" : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                    <span className={feat.startsWith("Tudo do") ? "font-bold text-slate-950" : ""}>
                      {feat}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to="/login?signup=1"
                className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black transition-colors ${
                  plan.featured
                    ? "bg-emerald-700 text-white hover:bg-emerald-800"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                <span>Começar 7 Dias Grátis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        {/* Add-on Fiscal */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black text-emerald-950">
                Add-on Opcional: Emissor Fiscal NFC-e Integrado
              </div>
              <p className="text-xs text-emerald-900/80 sm:text-sm">
                Ative apenas se precisar emitir nota fiscal ao consumidor (Certificado A1 + impressão térmica).
              </p>
            </div>
          </div>
          <div className="shrink-0 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-sm font-black text-emerald-800">
            + R$ 70,00 / mês por CNPJ
          </div>
        </div>
      </section>

      {/* Comparativo */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-black text-slate-950">
            Comparativo completo de recursos
          </h2>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-black uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Recurso</th>
                  <th className="px-4 py-3.5 text-center">Delivery</th>
                  <th className="px-4 py-3.5 text-center text-emerald-800">Salão &amp; PDV</th>
                  <th className="px-4 py-3.5 text-center">Completo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-semibold text-slate-800">{row.label}</td>
                    {[row.delivery, row.salao, row.completo].map((has, i) => (
                      <td key={i} className="px-4 py-3 text-center">
                        {has ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-600" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Simulador de Margem */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
            <Zap className="h-4 w-4" />
            <span>PREVISIBILIDADE DE CUSTO</span>
          </div>
          <h3 className="mt-2 text-xl font-black sm:text-2xl">
            Seu faturamento cresce e a mensalidade continua fixa
          </h3>
          <div className="mt-6 grid gap-6 md:grid-cols-2 md:items-center">
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-300">
                <span>Faturamento mensal no seu canal</span>
                <span className="text-base font-black text-white">
                  R$ {monthlyVolume.toLocaleString("pt-BR")}/mês
                </span>
              </div>
              <input
                type="range"
                min={3000}
                max={80000}
                step={1000}
                value={monthlyVolume}
                onChange={(e) => setMonthlyVolume(Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-emerald-900 accent-emerald-400"
              />
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/60 p-4">
              <div className="text-xs font-bold text-emerald-300">Comissão por pedido no PedeMuleke</div>
              <div className="mt-1 text-2xl font-black text-white">R$ 0,00 (0% de taxa)</div>
              <div className="mt-1 text-xs text-emerald-100/80">
                100% dos R$ {monthlyVolume.toLocaleString("pt-BR")} ficam no fluxo do seu negócio.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-black text-slate-950">Dúvidas sobre assinatura</h2>
          <div className="mt-7 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-900 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-slate-200/70 bg-white px-5 py-3.5 text-sm text-slate-600">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
