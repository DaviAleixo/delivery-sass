import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const metrics = [
  { label: "Comissão por pedido", value: "0%", short: "0%" },
  {
    label: "Disponibilidade",
    value: "99.9%",
    title: "Confiável",
    description:
      "Operação estável no salão, balcão e delivery mesmo nos horários de pico de sexta e sábado.",
    link: "Conhecer recursos",
    href: "/solucoes",
  },
  {
    label: "Canais integrados",
    value: "4+",
    title: "Omnichannel",
    description:
      "Cardápio digital, PDV de balcão, QR Code na mesa e tela KDS conectados em tempo real.",
  },
  {
    label: "Módulos de gestão",
    value: "12+",
    title: "Completo",
    description:
      "Controle de estoque, importação de XML, CMV real, fechamento de caixa cego e relatórios.",
    link: "Ver planos e recursos",
    href: "/planos",
  },
  {
    label: "Tempo de implantação",
    value: "5 min",
    title: "RÁPIDO DE COMEÇAR",
    description:
      "Cadastre sua loja, personalize o cardápio e comece a receber pedidos sem comissão hoje mesmo.",
    image: true,
    link: "Criar minha loja grátis",
    href: "/login?signup=1",
  },
];

const words = "Feito para o ritmo real de bares e restaurantes.".split(" ");
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));

function Hotspot({ item, open, onOpen, ready }) {
  const box = useRef(null);
  const content = useRef(null);
  const [height, setHeight] = useState(162);
  const motion = useRef({ position: 0, velocity: 0 });

  useLayoutEffect(() => {
    if (!content.current) return;
    const measure = () => setHeight(parseFloat(getComputedStyle(content.current).height) || 162);
    const observer = new ResizeObserver(measure);
    observer.observe(content.current);
    measure();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let frame;
    let previous;
    const tick = (time) => {
      const dt = Math.min((time - (previous ?? time - 16.67)) / 1000, 0.025);
      previous = time;
      const m = motion.current;
      const target = open ? 1 : 0;
      m.velocity += (450 * (target - m.position) - 35 * m.velocity) * dt;
      m.position += m.velocity * dt;
      const p = m.position;
      if (box.current) {
        box.current.style.width = `${30 + 234 * p}px`;
        box.current.style.height = `${30 + (height - 30) * p}px`;
        box.current.style.setProperty("--progress", clamp(p));
      }
      if (Math.abs(target - p) > 0.0001 || Math.abs(m.velocity) > 0.001) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [open, height]);

  return (
    <div
      ref={box}
      className={`hotspot ${ready ? "ready" : ""} ${open ? "open" : ""}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="hotspot-surface" />
      <button
        className="hotspot-button"
        aria-label={item.title}
        aria-expanded={open}
        tabIndex={open ? -1 : 0}
        onClick={onOpen}
      >
        <span />
      </button>
      <div className="hotspot-panel" aria-hidden={!open} inert={!open ? "" : undefined}>
        <div ref={content} className="panel-content">
          <h3 className="mono">{item.title}</h3>
          <span className="panel-dot" aria-hidden="true" />
          {item.image && (
            <img
              className="office-image"
              src="/imgs/hero-owner.png"
              alt="Dono de restaurante acompanhando vendas no PedeMuleke"
            />
          )}
          <p className="description">{item.description}</p>
          {item.link && (
            <Link to={item.href} className="panel-link">
              <span>{item.link}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M16.1717 11.5859H3.58576V13.5859H16.1714L12.1716 17.5858L13.5858 19L20 12.5858L13.5858 6.17157L12.1716 7.58579L16.1717 11.5859Z"
                  fill="currentColor"
                />
              </svg>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GlobalScaleAndPerformance() {
  const section = useRef(null);
  const track = useRef(null);
  const heading = useRef(null);
  const list = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const [settled, setSettled] = useState(false);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.3) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: [0.3] }
    );
    if (list.current) observer.observe(list.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => setSettled(true), 1700);
    return () => clearTimeout(timer);
  }, [revealed]);

  useEffect(() => {
    const close = () => setOpen(null);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  useLayoutEffect(() => {
    const update = () => {
      const t = track.current;
      const h = heading.current;
      if (!t || !h) return;
      const rect = t.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = clamp((vh - rect.top) / (vh / 2 + rect.height));
      const y = 72 - 144 * progress;
      h.style.setProperty("--drift", `${y}px`);
      h.style.setProperty("--sticky-top", `${vh / 2 - h.offsetHeight / 2}px`);
      const time = progress * (0.25 * (words.length - 1) + 0.2);
      h.querySelectorAll(".word").forEach((el, i) => {
        el.style.opacity = 0.45 + 0.55 * clamp((time - i * 0.25) / 0.2);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.fonts?.ready?.then(update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section ref={section} id="global-scale" aria-label="Escala e desempenho">
      <div className="container">
        <div className="title-track" ref={track}>
          <div className="sticky-title" ref={heading}>
            <h2>
              Velocidade no balcão. Controle total.{" "}
              <span>
                {words.map((word, i) => (
                  <React.Fragment key={i}>
                    <span className="word">{word}</span>
                    {i < words.length - 1 ? " " : ""}
                  </React.Fragment>
                ))}
              </span>
            </h2>
          </div>
        </div>
      </div>

      <div className="container">
        <ul ref={list} className={`metrics ${revealed ? "revealed" : ""} ${settled ? "settled" : ""}`}>
          {metrics.map((item, i) => (
            <li key={item.label} style={{ "--index": i }} className={open === i ? "active" : ""}>
              <div className="separator" />
              <div className="metric-row">
                <span className="metric-label">
                  {i === 1 && <span className="pulse" aria-hidden="true" />}
                  <span className="mono">{item.label}</span>
                </span>
                <div className="figure">
                  <p className={item.short ? "value desktop-value" : "value"}>{item.value}</p>
                  {item.short && <p className="value mobile-value">{item.short}</p>}
                  {item.title && (
                    <Hotspot
                      item={item}
                      open={open === i}
                      onOpen={() => setOpen(i)}
                      ready={revealed}
                    />
                  )}
                </div>
              </div>
              {i === metrics.length - 1 && <div className="separator bottom" />}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
