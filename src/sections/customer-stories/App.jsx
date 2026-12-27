import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const R2_VIDEOS = "https://pub-90fee729d11445a3b3a6aa0958f66fc8.r2.dev/videos-site";

const stories = [
  {
    name: "Cashback Configurável",
    media: `${R2_VIDEOS}/cashback.mp4`,
    video: true,
    bg: "#011620",
    title: "Você configura seu próprio cashback e faz o cliente voltar direto para você",
    description:
      "Defina a porcentagem de cashback que o cliente ganha ao pedir no Delivery ou no PDV Balcão. O crédito fica vinculado à sua loja e incentiva a recompra sem depender de aplicativos de terceiros.",
    stats: [
      "Porcentagem configurável pelo lojista",
      "Funciona no Delivery e no PDV Balcão",
      "Mais recorrência sem pagar comissão",
    ],
    link: "/login?signup=1",
  },
  {
    name: "Autoatendimento QR",
    media: `${R2_VIDEOS}/qrcode.mp4`,
    video: true,
    bg: "#EFEEED",
    light: true,
    title: "QR Code na mesa para o cliente pedir pelo celular sem esperar garçom",
    description:
      "Cada mesa tem seu QR Code exclusivo. O cliente escaneia, monta o pedido com adicionais e envia direto para a cozinha, aumentando o giro de mesas e o ticket médio.",
    stats: ["Pedido direto da mesa para a cozinha", "Divisão de conta e taxa de serviço"],
    link: "/login?signup=1",
  },
  {
    name: "Cupons Inteligentes",
    media: `${R2_VIDEOS}/cupons.mp4`,
    video: true,
    bg: "#55736B",
    title: "Crie cupons de desconto por valor mínimo, primeira compra ou campanha",
    description:
      "Atraia novos clientes e reative quem não pede há dias com cupons fáceis de configurar no painel e validados automaticamente no checkout.",
    stats: ["Regras de valor mínimo e validade", "Uso no cardápio digital próprio"],
    link: "/login?signup=1",
  },
  {
    name: "Cozinha & KDS",
    media: `${R2_VIDEOS}/kds.mp4`,
    video: true,
    bg: "#333F3F",
    title: "Tela KDS em tempo real para eliminar papel perdido e atrasos",
    description:
      "Pedidos do delivery, balcão e mesas aparecem por ordem de chegada no monitor da cozinha com tempo de preparo e mudança de status instantânea.",
    stats: ["Atualização em tempo real", "Menos erros entre balcão e chapa"],
    link: "/login?signup=1",
  },
  {
    name: "0% de Comissão",
    media: `${R2_VIDEOS}/comissao.mp4`,
    video: true,
    bg: "#001222",
    title: "Cardápio digital próprio para ficar com 100% do valor de cada venda",
    description:
      "Pare de deixar até 27% do faturamento em aplicativos. Tenha seu link próprio, Pix automático e gestão completa pagando apenas mensalidade fixa.",
    stats: ["Link exclusivo da sua marca", "Pedidos ilimitados sem taxa por venda"],
    link: "/login?signup=1",
  },
];

function Media({ story, refVideo, decorated = false, hoverPlay = false }) {
  const wrapRef = useRef(null);
  const [isNear, setIsNear] = useState(!hoverPlay);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsNear(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNear(true);
        } else if (refVideo?.current) {
          refVideo.current.pause();
        }
      },
      { rootMargin: "150px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [refVideo]);

  const videoSrc = hoverPlay ? `${story.media}#t=0.5` : story.media;
  return (
    <span ref={wrapRef} className="contents">
      {story.video ? (
        <video
          ref={refVideo}
          src={isNear ? videoSrc : undefined}
          autoPlay={!hoverPlay && isNear}
          preload={isNear ? "metadata" : "none"}
          loop
          muted
          playsInline
        />
      ) : (
        <img src={story.media} alt={story.name} loading="lazy" decoding="async" />
      )}
      {decorated && <span className="shade" />}
    </span>
  );
}

function PlayButton({ paused, toggle, modal = false }) {
  return (
    <button
      className="play-control"
      aria-label={paused ? "Play video" : modal ? "pause" : "Pause video"}
      onClick={toggle}
    >
      {paused ? (
        <svg viewBox="0 0 24 24">
          <path d="M8 4L20 12 8 20Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <path d="M7.875 3.375h2.25v17.25h-2.25zm6 0h2.25v17.25h-2.25z" />
        </svg>
      )}
    </button>
  );
}

function Highlight({ open }) {
  const ref = useRef(null);
  const [paused, setPaused] = useState(true);

  const handleEnter = () => {
    ref.current?.play().catch(() => {});
    setPaused(false);
  };

  const handleLeave = () => {
    ref.current?.pause();
    setPaused(true);
  };

  return (
    <div className="highlight-wrap" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
      <div className="highlight">
        <button className="highlight-main" onClick={open}>
          <div className="highlight-image">
            <Media story={stories[0]} refVideo={ref} decorated hoverPlay />
          </div>
          <span className="story-label">Destaque</span>
          <span className="story-brand">{stories[0].name}</span>
          <p>{stories[0].title}</p>
        </button>
        <PlayButton
          paused={paused}
          toggle={() => {
            if (paused) ref.current?.play().catch(() => {});
            else ref.current?.pause();
            setPaused(!paused);
          }}
        />
      </div>
    </div>
  );
}

function StoryCard({ story, open, active = false }) {
  const videoRef = useRef(null);

  const handleEnter = () => {
    if (story.video) videoRef.current?.play().catch(() => {});
  };

  const handleLeave = () => {
    if (story.video) videoRef.current?.pause();
  };

  return (
    <button
      className={`story-card ${active ? "is-active" : ""}`}
      onClick={open}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <div className="card-image">
        <div className="reveal">
          <Media story={story} refVideo={videoRef} decorated hoverPlay />
        </div>
        <span className="story-label">Diferencial</span>
        <span className="story-brand">{story.name}</span>
      </div>
      <div className="caption">
        <p>{story.title}</p>
        <svg className="plus" viewBox="0 0 24 24">
          <path d="M13 11V3H11V11H3V13H11V21H13V13H21V11H13Z" />
        </svg>
      </div>
    </button>
  );
}

function StoryModal({ story, onClose }) {
  const [closing, setClosing] = useState(false);
  const [paused, setPaused] = useState(false);
  const video = useRef(null);
  const closeButton = useRef(null);

  const close = () => {
    setClosing(true);
    setTimeout(onClose, 500);
  };

  useEffect(() => {
    const previous = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const key = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const items = [...document.querySelectorAll(".customer-stories-root .modal button, .customer-stories-root .modal a")];
        if (!items.length) return;
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);

  return (
    <div className={`modal-layer ${closing ? "closing" : ""}`}>
      <div className="backdrop" onClick={close} />
      <div
        className={`modal ${story.light ? "light" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        style={{ background: story.bg }}
      >
        <button ref={closeButton} className="close-control" aria-label="Fechar" onClick={close}>
          <svg viewBox="0 0 24 24">
            <path d="M12 10.586l-7-7L3.586 5l7 7-7 7L5 20.414l7-7 7 7L20.414 19l-7-7 7-7L19 3.586Z" />
          </svg>
        </button>
        <div className="modal-grid">
          <div className="modal-media">
            <Media story={story} refVideo={video} />
            {story.video && (
              <PlayButton
                modal
                paused={paused}
                toggle={() => {
                  if (paused) video.current?.play().catch(() => {});
                  else video.current?.pause();
                  setPaused(!paused);
                }}
              />
            )}
          </div>
          <div className="modal-copy">
            <div className="modal-intro">
              <span className="story-label">{story.name}</span>
              <h2 id="modal-title">{story.title}</h2>
              <p>{story.description}</p>
            </div>
            {story.stats.length > 0 && (
              <ul>
                {story.stats.map((s) => (
                  <li key={s}>
                    <span />
                    <p>{s}</p>
                  </li>
                ))}
              </ul>
            )}
            <Link className="read-more" to={story.link} onClick={close}>
              <span>
                <span>Começar agora</span>
                <span aria-hidden="true">Começar agora</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CustomerStories() {
  const [selected, setSelected] = useState(null);
  const [slide, setSlide] = useState(0);
  const rail = useRef(null);

  return (
    <>
      <section className="customer-stories">
        <div className="section-heading">
          <h2>
            Nossos diferenciais para{" "}
            <span style={{ color: "#00b862" }}>vender e fidelizar</span> mais
          </h2>
        </div>
        <div className="stories-grid">
          <Highlight open={() => setSelected(0)} />
          <div className="cards">
            {stories.slice(1).map((s, i) => (
              <StoryCard key={s.name} story={s} open={() => setSelected(i + 1)} />
            ))}
          </div>
        </div>
        <div className="mobile-stories">
          <div
            className="mobile-rail"
            ref={rail}
            onScroll={() => {
              const el = rail.current;
              if (!el?.firstChild) return;
              setSlide(
                Math.round(el.scrollLeft / (el.firstChild.offsetWidth + (window.innerWidth < 768 ? 20 : 24)))
              );
            }}
          >
            {stories.map((s, i) => (
              <StoryCard key={s.name} story={s} active={slide === i} open={() => setSelected(i)} />
            ))}
          </div>
          <div className="progress">
            <span>{slide + 1}/{stories.length}</span>
            <div>
              <i style={{ transform: `translateX(${(slide / (stories.length - 1) - 1) * 100}%)` }} />
            </div>
          </div>
        </div>
      </section>
      {selected !== null && <StoryModal story={stories[selected]} onClose={() => setSelected(null)} />}
    </>
  );
}
