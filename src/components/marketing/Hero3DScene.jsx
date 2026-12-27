import React, { useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import { BarChart3, Bike, UtensilsCrossed } from "lucide-react";

/**
 * Composição 3D cinematográfica da Hero:
 * - Notebook + pódio reduzidos (~85%) e posicionados à direita sem cortes
 * - Celular (~20% maior) à direita e abaixo, sobrepondo apenas a borda direita do notebook
 * - 3 ícones glassmorphic escuros ao redor dos dispositivos (sem sobrepor as telas)
 * - Respeita prefers-reduced-motion
 */
export default function Hero3DScene() {
  const containerRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 100, damping: 24, mass: 0.7 });
  const smoothY = useSpring(mouseY, { stiffness: 100, damping: 24, mass: 0.7 });

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4, 4]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [3, -3]);

  const laptopX = useTransform(smoothX, [-0.5, 0.5], [-5, 5]);
  const laptopY = useTransform(smoothY, [-0.5, 0.5], [-4, 4]);

  const phoneX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const phoneY = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);

  const icon1X = useTransform(smoothX, [-0.5, 0.5], [-16, 16]);
  const icon1Y = useTransform(smoothY, [-0.5, 0.5], [-12, 12]);

  const icon2X = useTransform(smoothX, [-0.5, 0.5], [-20, 20]);
  const icon2Y = useTransform(smoothY, [-0.5, 0.5], [-14, 14]);

  const icon3X = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const icon3Y = useTransform(smoothY, [-0.5, 0.5], [-10, 10]);

  const handleMouseMove = (e) => {
    if (prefersReducedMotion) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative mx-auto w-full max-w-[780px] select-none py-6 sm:py-8 lg:py-4"
      style={{ perspective: "1400px" }}
    >
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className="relative w-full"
      >
        {/* Notebook + pódio (~15% menor, deslocado à direita, 100% visível sem cortes) */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  x: laptopX,
                  y: laptopY,
                  transform: "translateZ(15px)",
                }
          }
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative ml-auto w-[92%] sm:w-[86%] lg:mr-6"
        >
          <div
            style={{
              WebkitMaskImage:
                "radial-gradient(ellipse 92% 90% at 56% 52%, #000 66%, rgba(0,0,0,0.75) 82%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 92% 90% at 56% 52%, #000 66%, rgba(0,0,0,0.75) 82%, transparent 100%)",
            }}
          >
            <img
              src="/imgs/hero-laptop-stage.jpg"
              alt="Painel Administrativo PedeMuleke"
              className="h-auto w-full object-contain"
              draggable={false}
            />
          </div>
        </motion.div>

        {/* Celular (~20% maior, mais à direita e abaixo, sobrepondo apenas a ponta direita do notebook) */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : {
                  x: phoneX,
                  y: phoneY,
                  transform: "translateZ(80px)",
                }
          }
          initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute -bottom-3 right-0 w-[40%] max-w-[275px] sm:-bottom-5 sm:right-0 sm:w-[39%] lg:-bottom-6 lg:-right-2"
        >
          {/* Sombra realista de profundidade entre celular e notebook */}
          <div className="pointer-events-none absolute -left-8 bottom-4 top-8 w-12 rounded-full bg-black/75 blur-xl" />
          <motion.img
            src="/imgs/hero-phone-3d.png"
            alt="Cardápio Digital PedeMuleke no Celular"
            animate={prefersReducedMotion ? undefined : { y: [0, -7, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
            className="relative h-auto w-full drop-shadow-[0_24px_40px_rgba(0,0,0,0.9)]"
            draggable={false}
          />
        </motion.div>

        {/* 3 Ícones Flutuantes em glassmorphism escuro ao redor dos dispositivos (sem tocar as telas) */}
        {/* 1. Gráfico — acima à esquerda */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : { x: icon1X, y: icon1Y, transform: "translateZ(65px)" }
          }
          className="pointer-events-none absolute left-[4%] top-[2%] sm:left-[10%] sm:top-[4%]"
        >
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 5.4, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/20 bg-white/[0.04] backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)] sm:h-12 sm:w-12"
          >
            <BarChart3 className="h-5 w-5 text-[#22c55e]" />
          </motion.div>
        </motion.div>

        {/* 2. Delivery — acima do vão entre notebook e celular */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : { x: icon2X, y: icon2Y, transform: "translateZ(90px)" }
          }
          className="pointer-events-none absolute left-[52%] -top-3 sm:left-[54%] sm:-top-2"
        >
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -9, 0] }}
            transition={{ duration: 6.1, delay: 0.5, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/20 bg-white/[0.04] backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)] sm:h-12 sm:w-12"
          >
            <Bike className="h-5 w-5 text-[#22c55e]" />
          </motion.div>
        </motion.div>

        {/* 3. Talheres — canto superior direito acima do celular */}
        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : { x: icon3X, y: icon3Y, transform: "translateZ(75px)" }
          }
          className="pointer-events-none absolute right-[2%] top-[6%] sm:right-0 sm:top-[8%]"
        >
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 4.9, delay: 0.9, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/20 bg-white/[0.04] backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.45)] sm:h-12 sm:w-12"
          >
            <UtensilsCrossed className="h-5 w-5 text-[#22c55e]" />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
}
