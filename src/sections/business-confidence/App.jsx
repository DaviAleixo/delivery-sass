import React, { useState, useEffect, useRef } from "react";

const cards = [
  {
    title: "Lucro sem comissão",
    description: "Venda no seu próprio cardápio digital sem pagar taxas por pedido.",
    src: "https://pub-90fee729d11445a3b3a6aa0958f66fc8.r2.dev/videos-site/5794444-uhd_2160_3840_25fps.mp4",
  },
  {
    title: "Estabilidade no pico",
    description: "Operação rápida no salão, balcão e delivery mesmo nos horários mais cheios.",
    src: "https://pub-90fee729d11445a3b3a6aa0958f66fc8.r2.dev/videos-site/estabilidade.mp4",
    icon: "lock",
  },
  {
    title: "Uma única plataforma",
    description: "Cardápio, PDV, KDS, comandas, estoque e financeiro no mesmo painel.",
    src: "https://assets.21st.dev/42nd/studio/16cd992e34e022bef5cf30b4a127a460a7f87835d8af21be732fa70ff783188b/assets/platform.mp4",
    icon: "stack",
  },
  {
    title: "Mais conversão e margem",
    description: "Checkout ágil, adicionais inteligentes, cupons e controle real de CMV.",
    src: "https://pub-90fee729d11445a3b3a6aa0958f66fc8.r2.dev/videos-site/conversao-margem.mp4",
    icon: "up",
  },
  {
    title: "Implantação em minutos",
    description: "Configure produtos, impressora térmica e QR Code das mesas sem complicação.",
    src: "https://pub-90fee729d11445a3b3a6aa0958f66fc8.r2.dev/videos-site/implantacao.mp4",
    icon: "gear",
  },
];

function Icon({ type }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {type === "lock" ? (
        <>
          <rect x="5" y="9" width="14" height="12" rx="3" />
          <path d="M8 9V6a4 4 0 0 1 8 0v3M12 13v4" />
        </>
      ) : type === "stack" ? (
        <>
          <path d="m4 6 8-4 8 4v3l-8 4-8-4ZM4 12v3l8 4 8-4v-3M4 18l8 4 8-4M4 9l8 4 8-4" />
        </>
      ) : type === "up" ? (
        <>
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <path d="m8 12 4-4 4 4m-4-4v9" stroke="white" />
        </>
      ) : (
        <>
          <path d="M3 10a9 9 0 0 1 16-5M21 2v5h-5M21 14A9 9 0 0 1 5 19M3 22v-5h5" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function Card({ card, index, shift, initial, onHover }) {
  const video = useRef(null);
  const cardRef = useRef(null);
  const [paused, setPaused] = useState(true);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldLoadVideo(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoadVideo(true);
        } else {
          video.current?.pause();
          setPaused(true);
        }
      },
      { rootMargin: "150px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleEnter = () => {
    onHover();
    setShouldLoadVideo(true);
    video.current?.play().catch(() => {});
    setPaused(false);
  };

  const handleLeave = () => {
    video.current?.pause();
    setPaused(true);
  };

  return (
    <article
      ref={cardRef}
      className={"card " + (initial ? "initial" : "")}
      style={{ transform: `translate3d(0,${shift * (index + 1)}%,0)` }}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <div className="media">
        <video
          ref={video}
          src={shouldLoadVideo ? `${card.src}#t=0.5` : undefined}
          muted
          loop
          playsInline
          preload={shouldLoadVideo ? "metadata" : "none"}
        />
        <div className="shade" />
        <button
          className="playback"
          aria-label={paused ? "play" : "pause"}
          onClick={() => {
            const next = !paused;
            setPaused(next);
            if (next) video.current?.pause();
            else video.current?.play().catch(() => {});
          }}
        >
          {paused ? (
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="m8 4 12 8-12 8Z" fill="currentColor" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path d="M8 4v16M15 4v16" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          )}
        </button>
      </div>
      <div className="card-copy">
        <div className="upper">
          {card.icon ? <Icon type={card.icon} /> : <span />}
          <h3>{card.title}</h3>
        </div>
        <div className="lower">
          <p>{card.description}</p>
        </div>
      </div>
    </article>
  );
}

export default function BusinessConfidence() {
  const [localScroll, setLocalScroll] = useState(0);
  const [touched, setTouched] = useState(false);
  const [position, setPosition] = useState(0);
  const [max, setMax] = useState(324);
  const sectionRef = useRef(null);
  const list = useRef(null);

  useEffect(() => {
    const update = () => {
      if (sectionRef.current) {
        const rect = sectionRef.current.getBoundingClientRect();
        const progressY = Math.max(0, window.innerHeight * 0.85 - rect.top);
        setLocalScroll(progressY);
      }
      if (list.current) setMax(list.current.scrollWidth - list.current.clientWidth);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const p = Math.min(1, Math.max(0, localScroll / 550));
  const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const shift = 20 * (1 - ease);

  function move(dir) {
    if (!list.current?.children[0]) return;
    list.current.scrollBy({
      left: dir * (list.current.children[0].offsetWidth + 24),
      behavior: "smooth",
    });
  }

  return (
    <section ref={sectionRef} className="confidence" aria-label="Confiança na operação">
      <div className="intro-track">
        <h2>
          Opere seu restaurante{" "}
          <span style={{ color: "#00b862" }}>com confiança.</span>{" "}
          <span className="description">
            {"O PedeMuleke entrega o controle, a velocidade e a previsibilidade que sua operação precisa todos os dias."
              .split(" ")
              .map((w, i) => (
                <React.Fragment key={i}>
                  <span style={{ opacity: Math.min(1, 0.45 + Math.max(0, localScroll - i * 16) / 210) }}>
                    {w}
                  </span>{" "}
                </React.Fragment>
              ))}
          </span>
        </h2>
      </div>
      <div className="gallery" role="region" aria-label="Galeria de benefícios">
        <ul
          ref={list}
          id="gallery-scrollable"
          onScroll={(e) => setPosition(e.currentTarget.scrollLeft)}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              if (e.key === "Home" || e.key === "End") {
                list.current.scrollTo({ left: e.key === "Home" ? 0 : max, behavior: "smooth" });
              } else {
                move(e.key === "ArrowRight" ? 1 : -1);
              }
            }
          }}
        >
          {cards.map((card, i) => (
            <li key={card.title}>
              <Card
                card={card}
                index={i}
                shift={shift}
                initial={!touched && i === 0}
                onHover={() => setTouched(true)}
              />
            </li>
          ))}
        </ul>
        <div className="arrows">
          <button
            aria-label="Anterior"
            aria-controls="gallery-scrollable"
            disabled={position < 1}
            onClick={() => move(-1)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M5.414 11 11.414 5 10 3.586 1.586 12 10 20.414 11.414 19 5.414 13H22v-2Z" />
            </svg>
          </button>
          <button
            aria-label="Próximo"
            aria-controls="gallery-scrollable"
            disabled={position >= max - 1}
            onClick={() => move(1)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="m18.586 13-6 6L14 20.414 22.414 12 14 3.586 12.586 5l6 6H2v2Z" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
