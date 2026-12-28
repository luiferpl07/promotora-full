"use client";

import { useImperativeHandle, useRef, type Ref } from "react";
import { gsap } from "gsap";
import HomeTitle from "@/components/HomeTitle";
import { EASE, prefersReducedMotion } from "@/lib/motion";
import plan from "@/lib/introPlan.json";

/**
 * Opening of the home page: from the drawing to the place. The real lot plan
 * of Terranova traces itself in gold, the name is built inside its own
 * outline, and an arch, like the gate of a project, opens onto the hero. The
 * name never moves: it already is the hero's title (see HomeTitle).
 */
export interface HomeIntroHandle {
  /** Draws the plan and builds the name. Resolves when it can be opened. */
  build: (speed?: number) => Promise<void>;
  /** Opens the arch. `onReveal` fires as the page starts to show through. */
  open: (onReveal: () => void, onDone: () => void) => void;
  hide: () => void;
}

// The plan keeps the proportions of the map it was traced on, in tenths of %.
const PLAN_RATIO = 16 / 9;

interface Lot {
  points: [number, number][];
  length: number;
  /** 0 at the centre of the plan, 1 at its far edge: the order of the drawing. */
  delay: number;
}

const LOTS: Lot[] = (plan as number[][]).map((flat) => {
  const points: [number, number][] = [];
  for (let i = 0; i < flat.length; i += 2) points.push([(flat[i] / 1000 - 0.5) * PLAN_RATIO, flat[i + 1] / 1000 - 0.5]);
  const length = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + Math.hypot(nx - x, ny - y);
  }, 0);
  return { points, length, delay: Math.min(1, Math.hypot(points[0][0], points[0][1]) / 0.85) };
});

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export default function HomeIntro({ initial, ref }: { initial: boolean; ref: Ref<HomeIntroHandle> }) {
  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const arch = useRef<SVGPathElement>(null);
  const stop = useRef<(() => void) | null>(null);

  useImperativeHandle(ref, () => {
    /** Runs the plan on the canvas until `stop` is called. */
    const startPlan = (drawing: { p: number }) => {
      const cv = canvas.current!;
      const ctx = cv.getContext("2d");
      if (!ctx) return () => {};
      // Finished lots are kept on their own bitmap: each frame only draws the
      // ones still being traced and the ones that are lit.
      const drawn = document.createElement("canvas");
      const keep = drawn.getContext("2d")!;
      const pending = new Set(LOTS);
      const lit = new Map<Lot, number>();
      let nextLight = 0;
      let w = 0;
      let h = 0;
      let scale = 1;
      let upright = false;

      const size = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = cv.clientWidth;
        h = cv.clientHeight;
        // On an upright phone the plan turns to fill the height.
        upright = h > w;
        scale = (upright ? Math.max(w * 1.7, h / PLAN_RATIO) : Math.max(h * 1.7, w / PLAN_RATIO)) * 1.12;
        for (const c of [cv, drawn]) {
          c.width = Math.round(w * dpr);
          c.height = Math.round(h * dpr);
        }
        for (const c of [ctx, keep]) {
          c.setTransform(dpr, 0, 0, dpr, (w * dpr) / 2, (h * dpr) / 2);
          c.lineWidth = 1;
          c.strokeStyle = "rgba(200,162,60,0.6)";
        }
        LOTS.forEach((lot) => pending.add(lot));
      };

      const at = ([x, y]: [number, number]): [number, number] => (upright ? [-y * scale, x * scale] : [x * scale, y * scale]);

      const trace = (c: CanvasRenderingContext2D, lot: Lot) => {
        lot.points.forEach((point, i) => (i ? c.lineTo(...at(point)) : c.moveTo(...at(point))));
        c.closePath();
      };

      const tick = (time: number) => {
        keep.beginPath();
        ctx.clearRect(-w / 2, -h / 2, w, h);
        ctx.beginPath();
        pending.forEach((lot) => {
          const local = clamp01((drawing.p * 1.45 - lot.delay) / 0.45);
          if (local <= 0) return;
          if (local === 1) {
            pending.delete(lot);
            trace(keep, lot);
            return;
          }
          // The part of the outline the pencil has already covered.
          let left = lot.length * local;
          ctx.moveTo(...at(lot.points[0]));
          for (let i = 0; i < lot.points.length && left > 0; i++) {
            const [x, y] = lot.points[i];
            const [nx, ny] = lot.points[(i + 1) % lot.points.length];
            const side = Math.hypot(nx - x, ny - y);
            const k = side ? Math.min(1, left / side) : 1;
            ctx.lineTo(...at([x + (nx - x) * k, y + (ny - y) * k]));
            left -= side;
          }
        });
        keep.stroke();
        ctx.stroke();
        ctx.drawImage(drawn, -w / 2, -h / 2, w, h);

        // Lots keep lighting up, one after another, for as long as it loads.
        if (drawing.p > 0.35 && time > nextLight) {
          nextLight = time + 0.07;
          lit.set(LOTS[Math.floor(Math.random() * LOTS.length)], time);
        }
        lit.forEach((since, lot) => {
          const t = (time - since) / 1.1;
          if (t >= 1) return void lit.delete(lot);
          ctx.fillStyle = `rgba(200,162,60,${(0.6 * Math.sin(Math.PI * Math.sqrt(t))).toFixed(3)})`;
          ctx.beginPath();
          trace(ctx, lot);
          ctx.fill();
        });
      };

      size();
      window.addEventListener("resize", size);
      gsap.ticker.add(tick);
      return () => {
        window.removeEventListener("resize", size);
        gsap.ticker.remove(tick);
      };
    };

    const hide = () => {
      stop.current?.();
      stop.current = null;
      gsap.set(root.current, { visibility: "hidden" });
    };

    return {
      hide,

      build(speed = 1) {
        const el = root.current!;
        const q = gsap.utils.selector(el);
        stop.current?.();
        el.classList.remove("pf-curtain--boot");
        gsap.set(el, { visibility: "visible", opacity: 1 });
        gsap.set(sheet.current, { clipPath: "none" });
        gsap.set(canvas.current, { scale: 1, opacity: 1 });
        gsap.set(arch.current, { opacity: 0 });

        if (prefersReducedMotion()) {
          gsap.set(q("[data-intro-outline]"), { opacity: 0 });
          gsap.set(q("[data-intro-char]"), { yPercent: 0, color: "#ffffff" });
          gsap.set(q("[data-intro-script]"), { clipPath: "none" });
          return new Promise((resolve) => window.setTimeout(resolve, 600));
        }

        const drawing = { p: 0 };
        const stopPlan = startPlan(drawing);
        const chars = q("[data-intro-char]");

        gsap.set(q("[data-intro-outline]"), { opacity: 1 });
        gsap.set(chars, { yPercent: 112, color: "#C8A23C" });
        gsap.set(q("[data-intro-script]"), { clipPath: "inset(-30% 106% -30% -6%)" });

        return new Promise<void>((resolve) => {
          const tl = gsap
            .timeline({ onComplete: resolve })
            .to(drawing, { p: 1, duration: 2.4, ease: "power1.inOut" }, 0)
            .to(chars, { yPercent: 0, duration: 1.1, ease: EASE.out, stagger: 0.06 }, 0.5)
            // Each letter lands in gold and cools down to the hero's white.
            .to(chars, { color: "#ffffff", duration: 0.9, ease: "none", stagger: 0.06 }, 1.15)
            .to(q("[data-intro-outline]"), { opacity: 0, duration: 0.6, ease: "none" }, 1.9)
            .to(q("[data-intro-script]"), { clipPath: "inset(-30% -6% -30% -6%)", duration: 1.1, ease: EASE.write }, 1.6)
            .timeScale(speed);

          // Whoever is in a hurry gets through at the first gesture.
          const hurry = () => tl.timeScale(4);
          const gestures = ["pointerdown", "wheel", "touchmove", "keydown"] as const;
          gestures.forEach((g) => window.addEventListener(g, hurry, { passive: true }));

          stop.current = () => {
            stopPlan();
            tl.kill();
            gestures.forEach((g) => window.removeEventListener(g, hurry));
          };
        });
      },

      open(onReveal, onDone) {
        const el = root.current!;
        const done = () => {
          hide();
          onDone();
        };

        if (prefersReducedMotion()) {
          onReveal();
          gsap.to(el, { opacity: 0, duration: 0.35, ease: "none", onComplete: done });
          return;
        }

        const w = el.clientWidth;
        const h = el.clientHeight;
        const gate = { rise: 0, spread: 0 };

        const render = () => {
          const { rise, spread } = gate;
          // First a door as tall as the name, then the whole screen.
          const half = Math.max(w * 0.11, 58) * rise + w * 0.86 * spread;
          const top = h - h * 0.8 * rise - h * 0.55 * spread;
          const ry = Math.min(half * 1.15, h * 0.9);
          const door = `M${(w / 2 - half).toFixed(1)} ${h + 4}V${(top + ry).toFixed(1)}A${half.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(w / 2 + half).toFixed(1)} ${(top + ry).toFixed(1)}V${h + 4}Z`;
          sheet.current!.style.clipPath = `path(evenodd, "M0 0H${w}V${h}H0Z${door}")`;
          arch.current!.setAttribute("d", door);
        };

        gsap
          .timeline({ onComplete: done })
          .set(arch.current, { opacity: 1 }, 0)
          .to(gate, { rise: 1, duration: 1, ease: EASE.inOut, onUpdate: render }, 0)
          .to(gate, { spread: 1, duration: 1.25, ease: EASE.inOut, onUpdate: render }, 0.62)
          .to(canvas.current, { scale: 1.3, duration: 1.8, ease: "power2.in" }, 0)
          .to(arch.current, { opacity: 0, duration: 0.4, ease: "none" }, 1.35)
          .add(onReveal, 0.1);
      },
    };
  }, []);

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-theme="dark"
      className={`${initial ? "pf-curtain--boot" : ""} fixed left-0 top-0 z-[152] h-screen w-full overflow-hidden`}
      style={{ visibility: initial ? "visible" : "hidden" }}
    >
      <div ref={sheet} className="absolute inset-0 bg-[var(--color-pf-navy)]">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        {/* The plan steps back behind the name so both can be read. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_46%_at_50%_47%,rgb(26_36_64/0.84)_30%,transparent_100%)]" />
      </div>
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <path ref={arch} fill="none" stroke="#C8A23C" strokeWidth="2" opacity="0" />
      </svg>
      <div className="relative h-full">
        <HomeTitle hook="intro" />
      </div>
    </div>
  );
}
