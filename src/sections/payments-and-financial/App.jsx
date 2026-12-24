import React, { useState } from "react";
import {
  Layers,
  Monitor,
  QrCode,
  ShoppingCart,
  UtensilsCrossed,
  Wallet,
  FileSpreadsheet,
  TrendingUp,
} from "lucide-react";

const products = [
  {
    label: "Vendas & Atendimento",
    tabIcon: ShoppingCart,
    title: "Venda em todos os canais sem pagar comissão",
    description:
      "Unifique cardápio digital, delivery próprio, PDV de balcão, QR Code na mesa e tela KDS na cozinha em tempo real.",
    explore: "Ver diferenciais & cashback",
    url: "#diferenciais",
    cases: [
      { label: "Cardápio Digital Próprio", icon: ShoppingCart },
      { label: "PDV Balcão & Impressão", icon: Monitor },
      { label: "Salão, Mesas & KDS", icon: UtensilsCrossed },
    ],
    badge: "OPERAÇÃO INTEGRADA",
    highlights: [
      {
        title: "Cardápio Digital",
        stat: "0% comissão",
        detail: "Link próprio com checkout direto e cupons",
        icon: Layers,
      },
      {
        title: "PDV Balcão",
        stat: "Venda ágil",
        detail: "Lançamento em segundos e cupom térmico",
        icon: Monitor,
      },
      {
        title: "Salão & KDS",
        stat: "Tempo real",
        detail: "QR Code na mesa direto para a tela da cozinha",
        icon: QrCode,
      },
    ],
  },
  {
    label: "Gestão, Caixa & Estoque",
    tabIcon: Layers,
    title: "Domine seu caixa, estoque e margem de lucro",
    description:
      "Controle abertura e fechamento cego, importe XML de compra, dê baixa automática nos insumos e acompanhe o CMV real.",
    explore: "Ver planos e valores",
    url: "#planos",
    cases: [
      { label: "Fechamento de Caixa Cego", icon: Wallet },
      { label: "Importação de XML & Estoque", icon: FileSpreadsheet },
      { label: "Relatórios de Lucro e CMV", icon: TrendingUp },
    ],
    badge: "CONTROLE FINANCEIRO",
    highlights: [
      {
        title: "Caixa do Turno",
        stat: "Fechamento cego",
        detail: "Conferência de Dinheiro, Pix, Crédito e Débito",
        icon: Wallet,
      },
      {
        title: "Importar XML NF-e",
        stat: "1 clique",
        detail: "Converte caixa em unidade e lança parcelas",
        icon: FileSpreadsheet,
      },
      {
        title: "CMV & Lucro Líquido",
        stat: "Automático",
        detail: "Baixa de estoque por venda e DRE pronto",
        icon: TrendingUp,
      },
    ],
  },
];

function ProductStage({ active, hover }) {
  const item = products[active];

  return (
    <div className="stage-card">
      <div className="stage-header">
        <span className="stage-badge">
          <i />
          {item.badge}
        </span>
        <span className="stage-pill">PedeMuleke OS</span>
      </div>

      {active === 0 ? (
        <div className="stage-visual">
          <div className="stage-glow" />
          <div className="stage-devices">
            <img
              src="/imgs/hero-laptop-3d.png"
              alt="Painel Administrativo PedeMuleke"
              className="stage-laptop"
              loading="lazy"
              decoding="async"
            />
            <img
              src="/imgs/hero-phone-3d.png"
              alt="Cardápio Digital PedeMuleke"
              className="stage-phone"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      ) : (
        <div className="stage-visual stage-finance">
          <div className="stage-glow" />
          <div className="finance-grid">
            <div className="finance-kpi primary">
              <small>LUCRO LÍQUIDO ESTIMADO</small>
              <strong>R$ 18.420,00</strong>
              <span>Margem real após CMV e taxas</span>
            </div>
            <div className="finance-kpi">
              <small>CMV DO PERÍODO</small>
              <strong>31,4%</strong>
              <span>Baixa automática por venda</span>
            </div>
            <div className="finance-kpi">
              <small>XML DE COMPRA</small>
              <strong>Importado</strong>
              <span>Estoque &amp; contas a pagar atualizados</span>
            </div>
            <div className="finance-kpi">
              <small>FECHAMENTO DE CAIXA</small>
              <strong>Conferido</strong>
              <span>Dinheiro, Pix e Cartões batendo 100%</span>
            </div>
          </div>
        </div>
      )}

      <div className="stage-cards">
        {item.highlights.map((h, idx) => {
          const IconComp = h.icon;
          return (
            <div
              key={h.title}
              className={`stage-mini ${hover === idx + 1 ? "highlighted" : ""}`}
            >
              <div className="stage-mini-row">
                <span className="stage-mini-icon">
                  <IconComp size={15} />
                </span>
                <div className="stage-mini-content">
                  <div className="stage-mini-top">
                    <span>{h.title}</span>
                    <b>{h.stat}</b>
                  </div>
                  <p>{h.detail}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PaymentsAndFinancial() {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(0);

  const change = (i) => {
    setHover(0);
    setActive(i);
  };

  return (
    <div id="payments" className="payments-main">
      <div className="payments-bg" aria-hidden="true">
        <img src="/imgs/section-control-bg.jpg" alt="" />
      </div>

      <div className="intro">
        <h1>
          Controle cada detalhe do seu{" "}
          <span className="intro-accent">negócio.</span>{" "}
          <span>
            Do pedido no balcão ao fechamento de caixa e estoque, tudo em uma única estrutura centralizada.
          </span>
        </h1>
      </div>

      <div className="products">
        <div className="visuals">
          <ProductStage active={active} hover={hover} />
        </div>

        <aside>
          <div className="panels">
            {products.map((p, i) => {
              const TabIcon = p.tabIcon;
              const isExpanded = active === i;
              return (
                <article
                  key={p.label}
                  className={isExpanded ? "panel expanded" : "panel collapsed-emerald"}
                >
                  <button
                    aria-expanded={isExpanded}
                    disabled={isExpanded}
                    onClick={() => change(i)}
                  >
                    <span className="panel-title-wrap">
                      {!isExpanded && <TabIcon size={16} className="panel-tab-icon" />}
                      <span>{p.label}</span>
                    </span>
                    {!isExpanded && <b>+</b>}
                  </button>
                  {isExpanded && (
                    <div className="panel-body">
                      <div className="copy">
                        <h2>{p.title}</h2>
                        <p>{p.description}</p>
                        <a className="explore" href={p.url}>
                          <span>{p.explore}</span>
                          <span>→</span>
                        </a>
                      </div>
                      <div className="cases">
                        <small>Módulos incluídos</small>
                        {p.cases.map((c, j) => {
                          const CaseIcon = c.icon;
                          return (
                            <a
                              href="#planos"
                              key={c.label}
                              onMouseEnter={() => setHover(j + 1)}
                              onMouseLeave={() => setHover(0)}
                              onFocus={() => setHover(j + 1)}
                              onBlur={() => setHover(0)}
                            >
                              <span className="case-label-wrap">
                                <CaseIcon size={15} className="case-icon" />
                                <span>{c.label}</span>
                              </span>
                              <span className="arrow">→</span>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
