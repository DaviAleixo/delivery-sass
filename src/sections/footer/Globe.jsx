import { useEffect, useRef } from "react";

export default function Globe() {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    let frame;
    let w = 0;
    let h = 0;
    let time = 0;
    let last = performance.now();
    let influence = 0;
    let rx = 0;
    let ry = 0;
    const mouse = { x: 0, y: 0, inside: false };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let seed = 45;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const ease = (x) => {
      let lo = 0;
      let hi = 1;
      let t = 0.5;
      for (let i = 0; i < 18; i++) {
        t = (lo + hi) / 2;
        const v = 3 * (1 - t) * (1 - t) * t * 0.1 + 3 * (1 - t) * t * t * 0.35 + t * t * t;
        if (v < x) lo = t;
        else hi = t;
      }
      return 1 - Math.pow(1 - t, 3);
    };
    const points = Array.from({ length: 3200 }, (_, i) => {
      const special = i >= 3000;
      const d = special
        ? Math.sqrt(0.55 * 0.55 + ((i - 3000 + 0.5) / 200) * (1 - 0.55 * 0.55))
        : 0.55 + 0.45 * ease(random());
      return {
        d,
        a: special ? (i - 3000) * Math.PI * (3 - Math.sqrt(5)) : (i * Math.PI * 2) / 3000,
        z: special ? 0.2 + random() * 0.1 : random() * 0.2,
        special,
        hover: 0,
        reveal: 0,
        label: "R$ " + Math.round(150 + 1850 * Math.pow(random(), 2.2)) + ",00",
      };
    });

    const resize = () => {
      const r = el.getBoundingClientRect();
      w = r.width;
      h = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      el.width = w * dpr;
      el.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const obs = new ResizeObserver(resize);
    obs.observe(el);

    const move = (e) => {
      const r = el.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / w) * 2 - 1;
      mouse.y = 1 - ((e.clientY - r.top) / h) * 2;
      mouse.inside = true;
    };
    const leave = () => {
      mouse.inside = false;
    };
    el.addEventListener("mousemove", move);
    el.addEventListener("mouseleave", leave);

    let visible = false;
    const visObs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    });
    visObs.observe(el);

    const draw = (now) => {
      if (!visible) {
        frame = 0;
        return;
      }
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (!reduced.matches && !document.hidden) time += dt;
      influence += ((mouse.inside ? 1 : 0) - influence) * Math.min((0.05 * dt * 1000) / 16.6, 1);
      rx += (mouse.x * 0.08 * influence - rx) * ((0.03 * dt * 1000) / 16.6);
      ry += (mouse.y * 0.08 * influence - ry) * ((0.03 * dt * 1000) / 16.6);
      ctx.clearRect(0, 0, w, h);
      const f = h / 2 / Math.tan((50 * Math.PI) / 360);
      const aspect = w / h || 1;
      const stretch = Math.max(aspect * 0.35, 1);
      const labels = [];

      for (const p of points) {
        const a = p.a + p.d * 0.018072289 * time;
        let x = Math.cos(a) * p.d;
        let y = Math.sin(a) * p.d * stretch;
        let z = p.z;
        const yy = y * Math.cos(rx) - z * Math.sin(rx);
        const zz = y * Math.sin(rx) + z * Math.cos(rx);
        y = yy;
        z = zz;
        const xx = x * Math.cos(ry) + z * Math.sin(ry);
        z = -x * Math.sin(ry) + z * Math.cos(ry);
        x = xx;
        const depth = 1.1 - z;
        let nx = (-y * f) / depth / (w / 2);
        let ny = ((x - 0.78) * f) / depth / (h / 2);
        const dx = (mouse.x - nx) * aspect;
        const dy = mouse.y - ny;
        const dist = Math.hypot(dx, dy);
        const hovered = p.special && mouse.inside && dist < 0.05;
        p.hover += ((hovered ? 1 : 0) - p.hover) * 0.15;
        p.reveal = Math.max(0, Math.min(1, p.reveal + (hovered ? dt * 2 : -dt * 2)));
        if (!p.special && dist > 0 && dist < 0.4) {
          const force = Math.min((1 - (dist - 0.05) / 0.35) * 0.08, dist - 0.05) * influence;
          nx += ((dx / dist / aspect) * force);
          ny += (dy / dist) * force;
        }
        const px = ((nx + 1) * w) / 2;
        const py = ((1 - ny) * h) / 2;
        const size = p.special ? ((0.0045 + 0.0055 * p.hover) * 1000) / depth : 4.5;
        if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
        ctx.fillStyle = p.special
          ? `rgb(${92 * (1 - p.hover)},${104 + 105 * p.hover},${116 - 10 * p.hover})`
          : "#53616d";
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
        if (p.reveal > 0) {
          const chars = "!@#$%^&*():{};[]|,.<>/?";
          const text = p.label
            .split("")
            .map((c, i) => (i < p.reveal * p.label.length ? c : chars[Math.floor((now / 50 + i * 7) % chars.length)]))
            .join("");
          labels.push({ px, py, text });
        }
      }
      ctx.font = "12px AdyenMono, monospace";
      for (const l of labels) {
        ctx.fillStyle = "#001222";
        ctx.fillRect(l.px + 5, l.py - 10, ctx.measureText(l.text).width + 4, 20);
        ctx.fillStyle = "#00d16a";
        ctx.fillText(l.text, l.px + 7, l.py + 4);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      obs.disconnect();
      visObs.disconnect();
      el.removeEventListener("mousemove", move);
      el.removeEventListener("mouseleave", leave);
    };
  }, []);

  return (
    <div className="globe">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="globe-fade" />
    </div>
  );
}
