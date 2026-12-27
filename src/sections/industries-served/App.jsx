import { useEffect, useRef, useState } from "react";
import { industries } from "./industries";

function Media({ item, active }) {
  const video = useRef(null);
  const [paused, setPaused] = useState(false);
  const [entering, setEntering] = useState(active);

  useEffect(() => {
    setEntering(active);
    if (active) {
      const timer = setTimeout(() => setEntering(false), 1550);
      return () => clearTimeout(timer);
    }
  }, [active]);

  useEffect(() => {
    if (video.current) {
      if (active && !paused) video.current.play().catch(() => {});
      else video.current.pause();
    }
  }, [active, paused]);

  return (
    <div className={`media-layer ${active ? "current" : ""} ${entering ? "entering" : ""}`} aria-hidden={!active}>
      {item.video ? (
        active ? <video ref={video} src={item.media} muted loop playsInline preload="metadata" /> : null
      ) : (
        <img className="photo" src={item.media} alt={item.title} loading="lazy" decoding="async" />
      )}
      <div className="shade" />
      {item.video && (
        <button
          className="video-control"
          aria-label={paused ? "play" : "pause"}
          tabIndex={active ? 0 : -1}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? (
            <svg viewBox="0 0 24 24">
              <path d="m8 4 12 8-12 8Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24">
              <path d="M8 3h2v18H8zm6 0h2v18h-2z" />
            </svg>
          )}
        </button>
      )}
    </div>
  );
}

export default function IndustriesServed() {
  const [active, setActive] = useState(0);
  const [scroll, setScroll] = useState(0);
  const state = useRef({ active: 0, elapsed: 0, hover: false, visible: true });
  const section = useRef(null);
  const media = useRef(null);
  const progressBar = useRef(null);

  const select = (i) => {
    if (state.current.active === i) return;
    state.current.active = i;
    state.current.elapsed = 0;
    if (progressBar.current) progressBar.current.style.transform = "scaleX(0)";
    setActive(i);
  };

  useEffect(() => {
    let frame;
    let last = performance.now();
    function tick(now) {
      const s = state.current;
      const dt = Math.min(now - last, 80);
      last = now;
      if (!s.hover && s.visible) {
        s.elapsed += dt;
        if (s.elapsed >= 7500) {
          s.elapsed %= 7500;
          s.active = (s.active + 1) % industries.length;
          setActive(s.active);
        }
        if (progressBar.current) {
          progressBar.current.style.transform = `scaleX(${s.elapsed / 7500})`;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);

    const observer = new IntersectionObserver(([e]) => {
      state.current.visible = e.isIntersecting;
    });
    if (media.current) observer.observe(media.current);

    function onScroll() {
      if (section.current) {
        setScroll(Math.max(0, window.innerHeight * 0.7 - section.current.getBoundingClientRect().top));
      }
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section id="industries" ref={section} aria-label="Segmentos atendidos">
      <div className="section-grid">
        <div className="left-column">
          <div className="heading-space">
            <h2>
              Diferentes negócios.{" "}
              <span style={{ color: "#00b862" }}>Um mesmo padrão.</span>{" "}
              <span className="muted-words">
                {"Estabelecimentos de todos os portes confiam no PedeMuleke para vender mais."
                  .split(" ")
                  .map((word, i) => (
                    <span
                      key={i}
                      style={{
                        opacity: Math.max(0.45, Math.min(1, 0.45 + (scroll - i * 28) / 220)),
                      }}
                    >
                      {word}{" "}
                    </span>
                  ))}
              </span>
            </h2>
          </div>

          <ul
            className="industry-list"
            onMouseEnter={() => {
              state.current.hover = true;
            }}
            onMouseLeave={() => {
              state.current.hover = false;
            }}
          >
            {industries.map((item, i) => (
              <li key={item.title} className={active === i ? "selected" : ""}>
                <button
                  className="industry-button"
                  aria-expanded={active === i}
                  aria-controls={`industry-${i}`}
                  onClick={() => select(i)}
                >
                  <h3>{item.title}</h3>
                  <svg className="plus" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M13 11V3H11V11H3V13H11V21H13V13H21V11Z" />
                  </svg>
                </button>
                <div className="detail-wrap" id={`industry-${i}`} inert={active !== i ? "" : undefined}>
                  <div className="detail">
                    <p>{item.description}</p>
                    <div className="mobile-media">
                      <Media item={item} active={active === i} />
                    </div>
                  </div>
                </div>
                <div className="rule">
                  {active === i && <span ref={progressBar} style={{ transform: "scaleX(0)" }} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="desktop-media" ref={media}>
          {industries.map((item, i) => (
            <Media key={item.title} item={item} active={active === i} />
          ))}
        </div>
      </div>
    </section>
  );
}
