import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";

const itemsA = [
  "HAMBURGUERIAS",
  "PIZZARIAS",
  "BARES & PUBS",
  "RESTAURANTES",
  "CAFETERIAS",
  "DELIVERYS",
];

const itemsB = [
  "CARDÁPIO DIGITAL",
  "PDV & BALCÃO",
  "KDS COZINHA",
  "MESAS & QR CODE",
  "DELIVERY PRÓPRIO",
  "0% DE COMISSÃO",
];

const menuData = {
  Segmentos: {
    intro: "Explore como o PedeMuleke acelera a operação e aumenta o lucro do seu estabelecimento.",
    groups: [
      [
        "Estabelecimentos",
        "Hamburguerias",
        "Pizzarias",
        "Bares e Pubs",
        "Restaurantes à la carte",
        "Cafeterias",
        "Comida Japonesa & Sushi",
        "Deliverys",
      ],
      ["Operação", "Delivery Próprio", "Salão e Mesas", "Balcão e Retirada"],
    ],
  },
  Empresa: {
    intro: "Tecnologia feita para donos de bares e restaurantes operarem com controle total e sem taxas por pedido.",
    groups: [
      [
        "Institucional",
        "Sobre Nós",
        "Planos e Preços",
        "Recursos",
        "Contato",
      ],
    ],
  },
  Recursos: {
    intro: "Tudo que você precisa para vender mais no balcão, salão e delivery em um único painel.",
    groups: [
      ["Vendas & Atendimento", "Cardápio Digital", "PDV Balcão", "Salão & Mesas", "KDS Cozinha"],
      ["Gestão & Controle", "Financeiro e Caixa", "Estoque e CMV", "Relatórios"],
    ],
  },
};

const routeFor = (text) => {
  const map = {
    "Benefícios": "#beneficios",
    "Controle & Gestão": "#controle",
    "Segmentos": "#segmentos",
    "Cashback & Fidelidade": "#cashback",
    "Planos & Preços": "#planos",
    "Dúvidas Frequentes": "#faq",
    "Cardápio Digital": "#controle",
    "PDV Balcão": "#controle",
    "Salão & Mesas": "#cashback",
    "KDS Cozinha": "#controle",
    "Financeiro e Caixa": "#controle",
    "Estoque e CMV": "#controle",
    "Relatórios": "#controle",
    "Operação Completa": "#controle",
    "Gestão Financeira": "#controle",
  };
  return map[text] || "#segmentos";
};

const descriptions = {
  "Sobre Nós": "Conheça a plataforma PedeMuleke",
  "Planos e Preços": "Mensalidade fixa sem comissão por pedido",
  "Recursos": "Todos os módulos integrados",
  "Contato": "Fale com nossa equipe",
  "Cardápio Digital": "Pedidos direto no WhatsApp ou checkout próprio",
  "PDV Balcão": "Vendas rápidas com atalhos de teclado e impressão",
  "Salão & Mesas": "Comandas, QR Code na mesa e divisão de conta",
  "KDS Cozinha": "Tela de produção em tempo real na cozinha",
  "Financeiro e Caixa": "Abertura, sangria, reforço e fechamento cego",
  "Estoque e CMV": "Importação de XML e baixa automática por venda",
  "Relatórios": "Lucro líquido, CMV e ranking de produtos",
  "Hamburguerias": "Combos, adicionais e fluxo ágil na chapa",
  "Pizzarias": "Meio a meio, bordas, tamanhos e sabores",
  "Bares e Pubs": "Comanda aberta na mesa e controle de bebidas",
  "Restaurantes à la carte": "Salão organizado do garçom à cozinha",
  "Cafeterias": "Balcão ágil e retirada programada",
  "Comida Japonesa & Sushi": "Combinados, rodízio na mesa e KDS",
  "Deliverys": "Foco em delivery próprio e margem máxima",
  "Delivery Próprio": "Taxa por bairro e painel de entregadores",
  "Salão e Mesas": "Mapa de mesas com status em tempo real",
  "Balcão e Retirada": "Atendimento presencial sem fila",
};

function Icon({ type }) {
  if (type === "user") {
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <circle cx="12" cy="9" r="3" />
        <path d="M5.5 19v-2a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v2" />
      </svg>
    );
  }
  return null;
}

function RollLink({ children, to, className = "" }) {
  return (
    <Link to={to} className={"roll-button " + className}>
      <span className="roll">
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
    </Link>
  );
}

function MenuLink({ text, onNavigate }) {
  const target = routeFor(text);
  return (
    <a href={target} className="menu-link" onClick={onNavigate}>
      <span>{text}</span>
      {descriptions[text] && <span className="description">{descriptions[text]}</span>}
    </a>
  );
}

export default function Hero() {
  const video = useRef(null);
  const [paused, setPaused] = useState(false);
  const [menu, setMenu] = useState(null);
  const [sub, setSub] = useState(null);
  const [mobile, setMobile] = useState(false);

  const close = () => {
    setMenu(null);
    setSub(null);
    setMobile(false);
  };

  useEffect(() => {
    const fn = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!paused) el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [paused]);

  function changeMenu(name) {
    setMenu(menu === name ? null : name);
    setSub(null);
  }

  function toggleVideo() {
    if (!video.current) return;
    if (video.current.paused) {
      video.current.play();
      setPaused(false);
    } else {
      video.current.pause();
      setPaused(true);
    }
  }

  return (
    <main aria-label="Hero PedeMuleke">
      <section className="hero" aria-label="PedeMuleke hero">
        <div className={"scene " + (menu ? "blurred" : "")}>
          <video
            ref={video}
            src="https://assets.21st.dev/42nd/studio/b30eb7f5ed322dba75010b52b8090963b34a2858854787b017a3c6cba9d9adcd/assets/hero.mp4"
            poster="https://assets.21st.dev/42nd/studio/b30eb7f5ed322dba75010b52b8090963b34a2858854787b017a3c6cba9d9adcd/assets/poster.webp"
            autoPlay
            muted
            loop
            playsInline
          />
          <div className="shade" />
          <div className="radial" />

          <div className="hero-content">
            <a className="announcement" href="#beneficios">
              <span className="announcement-title">
                <i />
                SISTEMA COMPLETO PARA RESTAURANTES
              </span>
              <b />
              <span>VER RECURSOS</span>
            </a>

            <div className="copy">
              <h1>Mais pedidos, mais controle e mais lucro.</h1>
              <p>
                Cardápio digital, delivery, comandas, PDV, KDS e gestão em um só lugar.
                Feito para operar rápido e sem comissão por pedido.
              </p>
            </div>

            <div className="hero-actions">
              <RollLink to="/login?signup=1">Criar Minha Loja Grátis</RollLink>
              <Link className="hero-demo-btn" to="/demo/menu">
                Ver cardápio demo
              </Link>
            </div>
          </div>

          <div className="logos" aria-label="Segmentos e módulos PedeMuleke">
            {itemsA.map((label, i) => (
              <div className="logo-slot" key={label} style={{ "--delay": `${i * 0.1}s` }}>
                <span className="logo-a">{label}</span>
                <span className="logo-b">{itemsB[i]}</span>
              </div>
            ))}
          </div>

          <div className="mobile-logos" aria-hidden="true">
            {[...itemsA, ...itemsB, ...itemsA, ...itemsB].map((label, i) => (
              <span key={i}>{label}</span>
            ))}
          </div>
        </div>

        <button
          className="video-control"
          onClick={toggleVideo}
          aria-label={paused ? "Play video" : "Pause video"}
        >
          {paused ? (
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="M7 3v18l14-9Z" fill="currentColor" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="M7.875 3.375h2.25v17.25h-2.25zm6 0h2.25v17.25h-2.25z" fill="currentColor" />
            </svg>
          )}
        </button>
      </section>

      <header
        className={menu ? "active" : ""}
        onMouseLeave={() => {
          setMenu(null);
          setSub(null);
        }}
      >
        <div className="nav">
          <Link to="/" aria-label="Ir para o início" onClick={close}>
            <span className="brand-mark">
              <img src="/imgs/mascote.png" alt="PedeMuleke" />
              <span>
                Pede<span className="brand-accent">Muleke</span>
              </span>
            </span>
          </Link>

          <span className="divider brand-divider" />

          <nav role="menubar" aria-label="Navegação principal">
            {["Soluções", "Segmentos", "Recursos"].map((n) => (
              <button
                role="menuitem"
                key={n}
                aria-expanded={menu === n}
                aria-haspopup="menu"
                onClick={() => changeMenu(n)}
                onMouseEnter={() => {
                  if (menu && menu !== n) {
                    setMenu(n);
                    setSub(null);
                  }
                }}
              >
                {n}
              </button>
            ))}
            <a href="#diferenciais" onClick={close}>
              Diferenciais
            </a>
            <a href="#planos" onClick={close}>
              Planos
            </a>
          </nav>

          <div className="nav-right">
            <Link to="/login" aria-label="Entrar no painel" title="Entrar no painel" onClick={close}>
              <Icon type="user" />
            </Link>
            <RollLink to="/login?signup=1">Testar 7 Dias Grátis</RollLink>
          </div>

          <button
            className="mobile-toggle"
            aria-label="Abrir Menu"
            onClick={() => setMobile(!mobile)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M14.75 11.75H1.25v-1.5h13.5zM14.75 5.75H1.25v-1.5h13.5z" />
            </svg>
          </button>
        </div>

        {menu && (
          <div className={"mega-menu " + (menu === "Soluções" ? "products" : "")}>
            {menu === "Soluções" ? (
              <>
                <div className="product-top">
                  <div className="product-choices">
                    {[
                      [
                        "Operação Completa",
                        "Cardápio digital, PDV, salão, KDS e delivery integrados no mesmo painel.",
                      ],
                      [
                        "Gestão Financeira & Estoque",
                        "Fluxo de caixa, fechamento cego, importação de XML e controle de CMV.",
                      ],
                    ].map(([title, desc], i) => (
                      <button
                        key={title}
                        onClick={() => setSub(sub === i ? null : i)}
                        className={sub !== null && sub !== i ? "faded" : ""}
                      >
                        <strong>
                          <span>{title}</span>
                          <span className={sub === i ? "green" : ""}>›</span>
                        </strong>
                        <p>{desc}</p>
                      </button>
                    ))}
                  </div>
                  {sub !== null && (
                    <div className="product-detail">
                      <MenuLink
                        text={sub === 0 ? "Operação Completa" : "Gestão Financeira"}
                        onNavigate={close}
                      />
                      <div className="menu-group">
                        <label>{sub === 0 ? "Módulos de Venda" : "Controle e Lucro"}</label>
                        {(sub === 0
                          ? ["Cardápio Digital", "PDV Balcão", "Salão & Mesas", "KDS Cozinha"]
                          : ["Financeiro e Caixa", "Estoque e CMV", "Relatórios"]
                        ).map((text) => (
                          <MenuLink key={text} text={text} onNavigate={close} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="menu-footer">
                  <a href="#beneficios" onClick={close}>
                    <span className="mini-logo">0%</span>
                    <span>
                      Sem comissão por pedido
                      <small>Mensalidade fixa e previsível para sua operação crescer</small>
                    </span>
                  </a>
                  <Link to="/login?signup=1" onClick={close}>
                    <span className="mini-logo">7d</span>
                    <span>
                      Teste grátis por 7 dias
                      <small>Configure seu cardápio e comece a vender em minutos</small>
                    </span>
                  </Link>
                </div>
              </>
            ) : (
              <div className={"menu-columns menu-" + menu.replaceAll(" ", "-")}>
                <div>
                  <h2>{menu}</h2>
                  <p>{menuData[menu].intro}</p>
                </div>
                <div className="menu-groups">
                  {menuData[menu].groups.map(([title, ...links]) => (
                    <div className="menu-group" key={title}>
                      <label>{title}</label>
                      {links.map((text) => (
                        <MenuLink key={text} text={text} onNavigate={close} />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {mobile && (
          <div className="mobile-menu">
            {["Soluções", "Segmentos", "Recursos"].map((n) => (
              <button
                key={n}
                onClick={() => {
                  setMobile(false);
                  setMenu(n);
                }}
              >
                {n} ›
              </button>
            ))}
            <a href="#diferenciais" onClick={close}>
              Diferenciais
            </a>
            <a href="#planos" onClick={close}>
              Planos
            </a>
            <Link to="/login" onClick={close}>
              Entrar
            </Link>
            <Link to="/login?signup=1" onClick={close}>
              Testar 7 Dias Grátis
            </Link>
          </div>
        )}
      </header>

      {menu && <div className="menu-backdrop" onClick={close} />}
    </main>
  );
}
