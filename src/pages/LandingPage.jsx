import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import SiteShell from "@/components/marketing/SiteShell";
import {
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Printer,
  QrCode,
  PackageCheck,
  FileSpreadsheet,
  Receipt,
  TrendingUp,
  ChevronDown,
  Smartphone,
  UtensilsCrossed,
  Lock,
  Calculator,
  Zap,
  Monitor,
  Layers,
  Beer,
  Pizza,
  Sandwich,
  Coffee,
  IceCream,
  Building2,
  Database,
  Headphones,
} from "lucide-react";

const PLANS = [
  {
    name: "Plano Delivery",
    tag: "DELIVERY & RETIRADA",
    price: "99,90",
    desc: "Ideal para quem vende por Delivery e Retirada no Balcão sem pagar comissão por pedido.",
    featured: false,
    features: [
      "Cardápio Digital próprio com link exclusivo",
      "Pedidos ilimitados e usuários ilimitados",
      "Gestor de Pedidos em tempo real (Kanban)",
      "Impressão automática no Delivery (Spooler Windows)",
      "PIX Online automático direto na sua conta (Mercado Pago)",
      "Produtos, complementos e Pizza Meio a Meio",
      "Taxas de entrega por bairro e cupons de desconto",
      "Programa de Cashback e Relatórios PDF / Excel",
    ],
  },
  {
    name: "Plano Salão & PDV",
    tag: "MAIS ESCOLHIDO",
    price: "199,90",
    desc: "Ideal para bares, lanchonetes e restaurantes com atendimento em balcão e mesas.",
    featured: true,
    features: [
      "Tudo do Plano Delivery +",
      "PDV Balcão ágil para vendas rápidas presenciais",
      "Gestão de Salão & Mesas com QR Code na mesa",
      "Autoatendimento na Mesa ou Cardápio Visual via QR Code",
      "Comandas individuais e divisão de conta (10% opcional)",
      "Impressão separada por setor (Cozinha, Bar, Caixa)",
      "Cashback integrado também nas vendas do PDV Balcão",
      "CRM e histórico completo de clientes",
    ],
  },
  {
    name: "Plano Completo",
    tag: "CONTROLE TOTAL",
    price: "249,90",
    desc: "Controle da cozinha em tela, conferência antifraude de caixa e gestão financeira.",
    featured: false,
    features: [
      "Tudo do Plano Salão & PDV +",
      "KDS — Monitor de Cozinha e Bar em tempo real (TV / Tablet)",
      "Gestão de Caixa por turno (abertura, sangria e reforço)",
      "Fechamento Cego de Caixa (conferência antifraude)",
      "Auditoria de Turnos e registro de diferenças/quebras",
      "Controle Financeiro (contas, bancos e fluxo de caixa)",
      "Modo Offline-First para PDV e Mesas não pararem",
      "Preparado para Estoque, CMV e Módulo Fiscal",
    ],
  },
];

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

const FAQS = [
  {
    q: "O PedeMuleke cobra comissão ou taxa por pedido?",
    a: "Não. Zero por cento de comissão sobre suas vendas. Você paga apenas a mensalidade fixa do plano escolhido e recebe o dinheiro direto na sua conta (incluindo PIX automático via Mercado Pago).",
  },
  {
    q: "Preciso emitir nota fiscal (NFC-e) para usar o sistema?",
    a: "Não. Você pode operar 100% em controle interno (Delivery, Salão, PDV, Caixa e Relatórios para contabilidade) sem emitir nota. Quando precisar emitir NFC-e, basta ativar o módulo fiscal opcional.",
  },
  {
    q: "E se a internet cair no meio do movimento do bar ou restaurante?",
    a: "O painel conta com Modo Offline-First (PWA + IndexedDB): as telas continuam abrindo, você segue lançando pedidos no PDV/Mesas e, ao reconectar, tudo sincroniza automaticamente em ordem sem duplicar pedidos.",
  },
  {
    q: "Funciona na minha impressora térmica 80mm ou 58mm?",
    a: "Sim. Nosso Spooler nativo para Windows imprime de forma silenciosa (sem janela do navegador) em qualquer impressora térmica 80mm ou 58mm instalada no Windows, separando vias por setor (Cozinha, Bar e Caixa).",
  },
  {
    q: "Tem fidelidade ou multa se eu quiser cancelar?",
    a: "Nenhuma fidelidade. Você testa por 7 dias grátis na prática e só ativa um plano se fizer sentido para a sua operação.",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState(0);
  const [activeTab, setActiveTab] = useState("cardapio");
  const [monthlyAppSales, setMonthlyAppSales] = useState(15000);

  const currentModule = MODULE_TABS.find((t) => t.id === activeTab) || MODULE_TABS[0];
  const appFeeRate = 0.25; // média realista de comissão + taxa entrega/online
  const estimatedAppCost = Math.round(monthlyAppSales * appFeeRate);
  const pedemulekeCost = 199.9;
  const monthlySavings = Math.max(0, Math.round(estimatedAppCost - pedemulekeCost));
  const yearlySavings = monthlySavings * 12;

  return (
    <SiteShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-emerald-950/10 bg-gradient-to-b from-emerald-950 via-[#043927] to-[#064e3b] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 20%, #34d399 0%, transparent 40%), radial-gradient(circle at 85% 75%, #10b981 0%, transparent 38%)",
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              <span>7 dias grátis na prática • Sem comissão por pedido</span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.08]">
              Tecnologia feita para o ritmo real do seu negócio.{" "}
              <span className="text-emerald-300">Pede aí, muleke</span> — e tenha seu acesso em minutos.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-100/90 sm:text-lg">
              Ideal para bares, restaurantes, hamburguerias, pizzarias, lanchonetes e estabelecimentos em geral: cardápio digital próprio com PIX automático, PDV ágil, Mesas com QR Code, KDS,{" "}
              <strong className="text-white">Fechamento Cego antifraude</strong>,{" "}
              <strong className="text-white">Estoque com XML</strong> e{" "}
              <strong className="text-white">NFC-e opcional</strong>.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/login?signup=1"
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-black text-emerald-950 shadow-lg shadow-emerald-950/30 transition-colors hover:bg-emerald-300 sm:text-base"
                >
                  <span>Criar Minha Loja Grátis</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <Link
                to="/solucoes"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/15 sm:text-base"
              >
                <Layers className="h-4 w-4 text-emerald-300" />
                <span>Explorar Soluções</span>
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <div className="text-lg font-black text-emerald-300">0%</div>
                <div className="text-[11px] font-medium text-emerald-100/80">Comissão por pedido</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-lg font-black text-emerald-300">
                  <WifiOff className="h-4 w-4" />
                  <span>Offline</span>
                </div>
                <div className="text-[11px] font-medium text-emerald-100/80">PDV &amp; Mesas não param</div>
              </div>
              <div className="col-span-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 sm:col-span-1">
                <div className="text-lg font-black text-emerald-300">80/58mm</div>
                <div className="text-[11px] font-medium text-emerald-100/80">Impressão por setor</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="relative lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-emerald-900/40 shadow-2xl">
              <img
                src="/imgs/lp-hero-owner.jpg"
                alt="Dono de restaurante usando o PedeMuleke no balcão"
                className="h-[340px] w-full object-cover sm:h-[430px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/80 via-transparent to-transparent" />

              {/* Floating badge animado */}
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/20 bg-slate-950/80 p-3.5 backdrop-blur-md"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-emerald-950">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white">Operação Blindada</div>
                    <div className="text-[11px] text-emerald-200">
                      PIX direto na sua conta + Fechamento Cego
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-[11px] font-extrabold text-emerald-300 border border-emerald-400/30">
                  7 Dias Grátis
                </span>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 4 Ralos de Dinheiro */}
      <section id="recursos" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            Feito para quem vive o balcão
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Tudo o que o seu estabelecimento precisa — do atendimento ao fechamento do caixa
          </h2>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              icon: Smartphone,
              title: "Cardápio Próprio 0% Taxa",
              desc: "Seu cliente pede pelo seu link com Pizza Meio a Meio, Cashback e PIX automático direto na sua conta Mercado Pago.",
            },
            {
              icon: Lock,
              title: "Caixa Blindado Antifraude",
              desc: "Abertura, sangria, suprimento e fechamento cego por turno — o operador informa o valor contado sem ver o esperado.",
            },
            {
              icon: PackageCheck,
              title: "Estoque Entrada & Saída",
              desc: "Entrada rápida de compras (com importação de XML), baixa automática na venda e alerta de estoque mínimo.",
            },
            {
              icon: Receipt,
              title: "CMV & Nota Fiscal (NFC-e)",
              desc: "Relatórios prontos para contabilidade (NCM, CFOP, CMV) e módulo opcional de emissão de NFC-e para quando você precisar.",
            },
          ].map((card) => (
            <motion.div
              key={card.title}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition-colors hover:border-emerald-300"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <card.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-black text-slate-900">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{card.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* 1. Segmentos Atendidos */}
      <section id="segmentos" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            Feito para o seu tipo de negócio
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Um sistema adaptável à rotina real de cada estabelecimento
          </h2>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[
            {
              icon: Beer,
              title: "Bares & Choperias",
              desc: "Comandas individuais por mesa, divisão de conta entre amigos e impressão no Bar separada da Cozinha.",
            },
            {
              icon: Sandwich,
              title: "Hamburguerias & Lanchonetes",
              desc: "PDV ágil para o balcão, adicionais, combos, cupons promocionais e cardápio digital próprio.",
            },
            {
              icon: Pizza,
              title: "Pizzarias",
              desc: "Pizza Meio a Meio ou múltiplos sabores com regra automática de maior valor ou média e seleção de bordas.",
            },
            {
              icon: UtensilsCrossed,
              title: "Restaurantes & Porções",
              desc: "Mesas com QR Code para autoatendimento ou consulta, pré-conta térmica e 10% do garçom opcional.",
            },
            {
              icon: IceCream,
              title: "Açaiterias & Sorveterias",
              desc: "Montagem passo a passo com limites de complementos grátis e pagos sem poluir a tela do cliente.",
            },
            {
              icon: Coffee,
              title: "Cafeterias, Padarias & Conveniências",
              desc: "Atendimento rápido no caixa, abertura e fechamento cego por turno, estoque e relatórios gerenciais.",
            },
          ].map((seg) => (
            <motion.div
              key={seg.title}
              variants={fadeUp}
              whileHover={{ y: -3 }}
              className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-colors hover:border-emerald-300"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <seg.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">{seg.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{seg.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* 2. Como Funciona na Prática */}
      <section id="como-funciona" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-slate-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Implantação rápida
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Do cadastro ao primeiro pedido em 3 passos simples
            </h2>
          </div>

          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="mt-10 grid gap-6 md:grid-cols-3"
          >
            {[
              {
                step: "01",
                title: "Crie sua conta em 2 minutos",
                desc: "Escolha o nome e o link exclusivo do seu estabelecimento e libere 7 dias grátis para testar tudo na prática.",
              },
              {
                step: "02",
                title: "Monte o cardápio e conecte a impressora",
                desc: "Cadastre produtos, variações e conecte o Spooler Windows para imprimir na sua térmica 80mm ou 58mm por setor.",
              },
              {
                step: "03",
                title: "Atenda Delivery, Balcão e Salão",
                desc: "Receba pedidos com PIX automático, acompanhe no KDS da cozinha e feche cada turno com segurança antifraude.",
              },
            ].map((item) => (
              <motion.div
                key={item.step}
                variants={fadeUp}
                className="relative rounded-3xl border border-slate-200 bg-slate-50/70 p-7"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-sm font-black text-white shadow-xs">
                  {item.step}
                </span>
                <h3 className="mt-4 text-lg font-black text-slate-950">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 3. Ecossistema Integrado 360° */}
      <section id="ecossistema" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            Visão 360° da Plataforma
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Um ecossistema completo onde cada setor conversa entre si
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Smartphone,
              title: "Cardápio Digital & QR Code",
              desc: "Pedidos online, autoatendimento na mesa ou modo consulta visual sem precisar baixar aplicativo.",
            },
            {
              icon: UtensilsCrossed,
              title: "PDV Balcão & Gestão de Salão",
              desc: "Venda rápida no balcão, controle de mesas livres/ocupadas, comandas individuais e divisão de conta.",
            },
            {
              icon: Printer,
              title: "KDS & Impressão por Setor",
              desc: "Monitor de cozinha/bar em tempo real e impressão silenciosa separando automaticamente o que vai para cada setor.",
            },
            {
              icon: Lock,
              title: "Caixa Blindado & Financeiro",
              desc: "Abertura, sangria, suprimento, fechamento cego antifraude, contas a pagar/receber e fluxo de caixa.",
            },
            {
              icon: Sparkles,
              title: "CRM, Cupons & Cashback",
              desc: "Histórico de clientes, regras flexíveis de cupons e carteira de cashback para recompra no delivery e balcão.",
            },
            {
              icon: PackageCheck,
              title: "Estoque, XML, CMV & NFC-e",
              desc: "Arquitetura preparada para controle de entrada/saída, importação de XML de compra, CMV contábil e emissão fiscal.",
            },
          ].map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-300">
                  <pillar.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-black text-slate-950">{pillar.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{pillar.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tour Interativo por Módulos */}
      <section id="modulos" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
                <Layers className="h-3.5 w-3.5" />
                <span>Veja por dentro</span>
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                Um sistema completo do pedido do cliente até a cozinha
              </h2>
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
                        layoutId="lp-module-pill"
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

      {/* Simulador de Faturamento Sem Comissão */}
      <section id="economia" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
          className="grid items-center gap-8 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-950 via-[#043927] to-slate-950 p-6 text-white shadow-xl sm:p-10 lg:grid-cols-12"
        >
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-300">
              <Zap className="h-3.5 w-3.5" />
              <span>Margem 100% no Seu Caixa</span>
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              No PedeMuleke, o faturamento do seu estabelecimento fica inteiro com você
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/85 sm:text-base">
              Simule seu faturamento mensal pelo link próprio e veja quanto permanece líquido no seu caixa pagando apenas uma mensalidade fixa, sem comissão sobre pedidos.
            </p>

            <div className="mt-7 rounded-2xl border border-white/15 bg-white/5 p-5">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-200">
                <span>Faturamento mensal estimado no canal próprio</span>
                <span className="text-lg font-black text-white">
                  R$ {monthlyAppSales.toLocaleString("pt-BR")}/mês
                </span>
              </div>
              <input
                type="range"
                min={3000}
                max={80000}
                step={1000}
                value={monthlyAppSales}
                onChange={(e) => setMonthlyAppSales(Number(e.target.value))}
                className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-lg bg-emerald-900 accent-emerald-400"
              />
              <div className="mt-2 flex justify-between text-[11px] font-semibold text-emerald-200/70">
                <span>R$ 3.000</span>
                <span>R$ 40.000</span>
                <span>R$ 80.000</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-white/15 bg-white/5 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                Comissão por pedido
              </div>
              <div className="mt-2 text-3xl font-black text-emerald-300">
                R$ 0,00
                <span className="text-sm font-semibold"> (0%)</span>
              </div>
              <p className="mt-1.5 text-xs text-emerald-100/80">
                Pedidos ilimitados sem mordida no seu faturamento.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-900/45 p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Preservado no seu caixa
              </div>
              <div className="mt-2 text-3xl font-black text-emerald-300">
                R$ {monthlySavings.toLocaleString("pt-BR")}
                <span className="text-sm font-semibold">/mês</span>
              </div>
              <p className="mt-1.5 text-xs text-emerald-100/85">
                Projeção mensal de margem preservada com mensalidade fixa.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-white/10 p-5 sm:col-span-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  Margem preservada em 12 meses
                </div>
                <div className="mt-1 text-3xl font-black text-white">
                  R$ {yearlySavings.toLocaleString("pt-BR")} / ano
                </div>
              </div>
              <Link
                to="/login?signup=1"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-black text-emerald-950 transition-colors hover:bg-emerald-300 sm:text-sm"
              >
                <span>Começar 7 Dias Grátis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Estoque, XML, CMV & NFC-e */}
      <section id="estoque-fiscal" className="bg-slate-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              Arquitetura ERP Completa
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              Controle de Estoque, Entrada por XML, CMV &amp; Emissão de NFC-e
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
              Estruturado para bares e restaurantes que querem saber exatamente quanto custa cada venda, fechar o estoque do mês e emitir cupom fiscal quando precisarem.
            </p>
          </motion.div>

          <motion.div
            variants={stagger}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="mt-10 grid gap-5 md:grid-cols-3"
          >
            <motion.div variants={fadeUp} className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 text-lg font-black">Entrada via XML de Compra</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Suba o XML da distribuidora e converta caixas em unidades (ex.: 1 CX = 12 UN), atualizando custo médio, estoque e contas a pagar no Financeiro.
              </p>
            </motion.div>
            <motion.div variants={fadeUp} className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <TrendingUp className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 text-lg font-black">Baixa Automática &amp; CMV Contábil</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Vendeu no Delivery, PDV ou Mesa, o saldo desconta na hora. No fim do mês, exporte o relatório de CMV, NCM/CFOP e inventário para a contabilidade.
              </p>
            </motion.div>
            <motion.div variants={fadeUp} className="rounded-2xl border border-emerald-500/30 bg-emerald-950/50 p-6">
              <Receipt className="h-6 w-6 text-emerald-300" />
              <h3 className="mt-4 text-lg font-black">Emissão de NFC-e Opcional</h3>
              <p className="mt-2 text-sm leading-relaxed text-emerald-100/85">
                Não precisa emitir nota para começar. Quando quiser ativar NFC-e, plugue seu Certificado A1 e imprima o cupom fiscal direto na térmica 80/58mm.
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 4. Quem Somos / Manifesto & 5. Segurança, Estabilidade & Implantação */}
      <section id="sobre" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            className="flex flex-col justify-between rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-emerald-950 via-[#043927] to-[#064e3b] p-8 text-white shadow-xl lg:col-span-6"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-300">
                <Building2 className="h-3.5 w-3.5" />
                <span>Sobre o PedeMuleke</span>
              </span>
              <h2 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">
                Nascido da rotina real do balcão para dar controle e liberdade a quem empreende
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                O PedeMuleke foi construído observando o dia a dia de bares, cozinhas e balcões em horário de pico. Nossa missão é unir a velocidade que a equipe precisa na hora do movimento com o rigor de gestão, auditoria de caixa e previsibilidade que o dono exige para crescer sem complicação.
              </p>
            </div>
            <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/15 pt-5">
              <div>
                <div className="text-lg font-black text-emerald-300">Sem fidelidade</div>
                <div className="text-xs text-emerald-100/80">Transparência do início ao fim</div>
              </div>
              <div>
                <div className="text-lg font-black text-emerald-300">Evolução contínua</div>
                <div className="text-xs text-emerald-100/80">Atualizações constantes na nuvem</div>
              </div>
            </div>
          </motion.div>

          <div className="grid gap-4 lg:col-span-6">
            <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <WifiOff className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-950">Estabilidade Offline-First</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Se a internet oscilar durante o expediente, o painel continua abrindo, o PDV e as Mesas registram os pedidos na fila local e sincronizam automaticamente quando a conexão voltar.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-950">Segurança, Isolamento &amp; LGPD</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Cada estabelecimento opera com dados isolados, backups automatizados em nuvem, permissões por cargo de usuário e termos alinhados à LGPD.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <Headphones className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-950">Implantação Acompanhada</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Você não fica sozinho: apoiamos a configuração inicial de cardápio, setores de produção, impressoras térmicas e treinamento da equipe.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Planos */}
      <section id="planos" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
            Preços transparentes • Sem surpresas
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Escolha seu plano e teste 7 dias grátis
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Comece agora sem fidelidade. Durante o período de teste você avalia o sistema completo na prática.
          </p>
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid gap-6 lg:grid-cols-3"
        >
          {PLANS.map((plan) => (
            <motion.div
              key={plan.name}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              className={`relative flex flex-col rounded-3xl p-7 transition-shadow ${
                plan.featured
                  ? "border-2 border-emerald-600 bg-white shadow-xl shadow-emerald-950/10"
                  : "border border-slate-200 bg-white shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-[10px] font-black tracking-wider ${
                    plan.featured
                      ? "bg-emerald-700 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {plan.tag}
                </span>
              </div>

              <h3 className="mt-4 text-xl font-black text-slate-950">{plan.name}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{plan.desc}</p>

              <div className="my-5 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3.5">
                <div className="flex items-baseline gap-1">
                  <span className="text-sm font-bold text-slate-500">R$</span>
                  <span className="text-3xl font-black tracking-tight text-slate-950">
                    {plan.price}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">/mês</span>
                </div>
              </div>

              <ul className="mb-7 flex-1 space-y-2.5">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                        plan.featured
                          ? "bg-emerald-700 text-white"
                          : "bg-emerald-100 text-emerald-800"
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
                className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black transition-all ${
                  plan.featured
                    ? "bg-emerald-700 text-white hover:bg-emerald-800 shadow-md"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                <span>Começar 7 Dias Grátis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          ))}
        </motion.div>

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
                Só contrate se a sua operação precisar emitir nota fiscal ao consumidor. Ativação por CNPJ com Certificado A1.
              </p>
            </div>
          </div>
          <div className="shrink-0 rounded-xl bg-white px-4 py-2 text-sm font-black text-emerald-800 border border-emerald-200">
            + R$ 70,00 / mês por CNPJ
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Dúvidas frequentes
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-900 cursor-pointer hover:bg-slate-100/70"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-slate-200/70 bg-white px-5 py-3.5 text-sm leading-relaxed text-slate-600">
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

      {/* CTA Final */}
      <section className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 py-14 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left lg:px-8">
          <div>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Pronto para acelerar o seu estabelecimento? Pede aí, muleke!
            </h2>
            <p className="mt-1.5 text-sm text-emerald-100 sm:text-base">
              Crie sua conta em 1 minuto e aproveite 7 dias grátis com suporte de implantação.
            </p>
          </div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
            <Link
              to="/login?signup=1"
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-emerald-950 shadow-lg"
            >
              <span>Testar 7 Dias Grátis</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        </div>
      </section>

    </SiteShell>
  );
}
