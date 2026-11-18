"use client";

import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import ScrollBadge from "@/components/ScrollBadge";
import CloudsDrift from "@/components/CloudsDrift";
import Footer from "@/components/Footer";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Image from "next/image";
import Link from "next/link";
import { useLenis } from "lenis/react";
import { EASE } from "@/lib/motion";
import { usePageMotion } from "@/hooks/usePageMotion";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface HomeProject {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  imgHero: string | null;
  ubicacionTexto: string | null;
  publicado: boolean;
}

interface HomeNews {
  id: string;
  slug: string;
  titulo: string;
  resumen: string;
  imgDestacada: string | null;
  fecha: string;
  publicado: boolean;
}

const testimonios = [
  { text: "Los lotes son simplemente espectaculares, rodeados de naturaleza y con vistas que enamoran.", author: "Luz Díaz" },
  { text: "Me encantó que pude comprar mi lote con cuotas cómodas, sin trámites complicados.", author: "Alberto Sierra" },
  { text: "Promotora Full cumplió con todo lo prometido, un trato serio y transparente.", author: "María Rios" },
  { text: "El lote que adquirí está cerca de todo, pero con la tranquilidad del campo.", author: "Carlos Méndez" },
  { text: "Desde el primer contacto me sentí acompañada, todo el proceso fue rápido y claro.", author: "Diana Patiño" },
];

const razones = [
  {
    titulo: "Confianza y respaldo",
    texto: "Años de experiencia ofreciendo proyectos legales, transparentes y con acompañamiento en todo el proceso.",
  },
  {
    titulo: "Ubicaciones estratégicas",
    texto: "Lotes campestres en zonas de alta valorización, con acceso a vías principales y rodeados de naturaleza.",
  },
  {
    titulo: "Facilidades de pago",
    texto: "Planes flexibles que se adaptan a su presupuesto, para que invertir en su lote soñado sea posible hoy.",
  },
];

/**
 * The arch is the thread of this page: the beige dome that rises over the
 * hero, the arched top edge every new chapter arrives with, and the navy dome
 * of the closing call to action. Same shape, same curves, every time.
 */
export default function Home() {
  const container = useRef<HTMLDivElement>(null);
  const [proyectos, setProyectos] = useState<HomeProject[]>([]);
  const [novedades, setNovedades] = useState<HomeNews[]>([]);

  const introRef = useRef<HTMLElement>(null);
  const domeRef = useRef<HTMLDivElement>(null);
  const curvedSvgRef = useRef<SVGSVGElement>(null);
  const curvedPathRef = useRef<SVGPathElement>(null);
  const curvedTextRef = useRef<SVGTextElement>(null);
  const skyRef = useRef<HTMLElement>(null);
  const skyStageRef = useRef<HTMLDivElement>(null);
  const palmLeftRef = useRef<HTMLDivElement>(null);
  const palmRightRef = useRef<HTMLDivElement>(null);
  const horizontalSectionRef = useRef<HTMLElement>(null);
  const horizontalTrackRef = useRef<HTMLDivElement>(null);

  // Settling the project carousel after the reader stops scrolling.
  const settleRef = useRef<(() => void) | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const lenis = useLenis(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => settleRef.current?.(), 180);
  });
  const lenisRef = useRef(lenis);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    Promise.all([
      fetch("/api/projects").then((r) => r.json()),
      fetch("/api/news").then((r) => r.json()),
    ])
      .then(([projs, news]) => {
        if (Array.isArray(projs)) setProyectos((projs as HomeProject[]).filter((p) => p.publicado).slice(0, 6));
        if (Array.isArray(news)) setNovedades((news as HomeNews[]).filter((n) => n.publicado).slice(0, 3));
      })
      .catch(console.error);
  }, []);

  // Generic reveals and parallax for everything below the intro.
  usePageMotion(container, [proyectos.length, novedades.length]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        { motion: "(prefers-reduced-motion: no-preference)", reduce: "(prefers-reduced-motion: reduce)" },
        (ctx) => {
          const reduce = Boolean(ctx.conditions?.reduce);
          const intro = introRef.current;
          const dome = domeRef.current;
          if (!intro || !dome) return;
          const q = gsap.utils.selector(intro);

          // ── 1. Intro: the dome rises over the hero ──────────────────────
          // The dome is a circle anchored at the bottom centre of the screen.
          // Its radius runs from 0 to the distance to the top corners, so at
          // r = 1 it covers the viewport exactly. The curved title rides just
          // inside the rim, so it grows and climbs with the dome and leaves
          // the screen with it instead of fading on a timer.
          const dome01 = { r: 0 };
          const renderDome = () => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            const rMax = Math.hypot(w / 2, h) * 1.02;
            const R = dome01.r * rMax;
            dome.style.clipPath = `circle(${R.toFixed(1)}px at 50% 100%)`;

            const path = curvedPathRef.current;
            const text = curvedTextRef.current;
            const svg = curvedSvgRef.current;
            if (!path || !text || !svg) return;
            svg.setAttribute("viewBox", `0 0 ${w} ${h}`);

            const maxFont = gsap.utils.clamp(22, 64, w * 0.045);
            const font = Math.min(maxFont, R * 0.085);
            const rt = Math.max(1, R - font * 1.7);
            const half = 1.3;
            const dx = rt * Math.sin(half);
            const dy = rt * Math.cos(half);
            path.setAttribute("d", `M ${w / 2 - dx} ${h - dy} A ${rt} ${rt} 0 0 1 ${w / 2 + dx} ${h - dy}`);
            text.style.fontSize = `${font}px`;
            text.style.letterSpacing = `${font * 0.16}px`;

            // In once the arc is big enough to read; out as its apex nears
            // the navigation bar, before the rim carries it off screen.
            const apex = (h - rt) / h;
            const fadeIn = gsap.utils.clamp(0, 1, (R - 90) / 140);
            const fadeOut = gsap.utils.clamp(0, 1, (apex - 0.06) / 0.14);
            text.style.opacity = String(fadeIn * fadeOut);
          };
          renderDome();

          const introTl = gsap.timeline({
            defaults: { immediateRender: false },
            scrollTrigger: {
              trigger: intro,
              start: "top top",
              end: "+=150%",
              pin: true,
              scrub: 0.8,
              anticipatePin: 1,
              refreshPriority: 4,
              invalidateOnRefresh: true,
              onRefresh: renderDome,
            },
          });

          const domeContent = q("[data-dome-item]");

          if (reduce) {
            // No spatial movement: the beige chapter cross-fades in.
            gsap.set(dome, { clipPath: "none", opacity: 0 });
            gsap.set(curvedTextRef.current, { opacity: 0 });
            introTl
              .to(q("[data-hero-bar], [data-hero-indicator]"), { opacity: 0, duration: 0.2 }, 0)
              .to(dome, { opacity: 1, duration: 0.5, ease: "none" }, 0.2)
              .to({}, { duration: 0.3 });
            return;
          }

          gsap.set(domeContent, { yPercent: 40, opacity: 0 });

          introTl
            // The hero lets go: the letters slip up out of their masks in one
            // quick left-to-right wave, the photo keeps pushing in and dims.
            .to(
              q("[data-hero-char]"),
              {
                y: (_: number, el: HTMLElement) => -el.offsetHeight * 1.15,
                ease: EASE.in,
                duration: 0.16,
                stagger: 0.005,
              },
              0.02
            )
            .to(q("[data-hero-script]"), { y: -40, opacity: 0, ease: EASE.in, duration: 0.2 }, 0.06)
            .to(q("[data-hero-bar], [data-hero-indicator], [data-hero-line]"), { opacity: 0, ease: "none", duration: 0.1 }, 0.02)
            .to(q("[data-hero-media-exit]"), { scale: 1.18, ease: "none", duration: 0.75 }, 0)
            .to(q("[data-hero-shade]"), { opacity: 0.45, ease: "none", duration: 0.6 }, 0.12)
            .to(dome01, { r: 1, ease: EASE.inOut, duration: 0.72, onUpdate: renderDome }, 0.1)
            // The chapter's own words arrive once the dome owns the screen.
            .to(domeContent, { yPercent: 0, opacity: 1, ease: EASE.out, duration: 0.24, stagger: 0.05 }, 0.5)
            .to({}, { duration: 0.12 });

          // ── 2. Sky: beige dawns into blue; the title assembles ──────────
          const sky = skyRef.current;
          const stage = skyStageRef.current;
          if (sky && stage) {
            const sq = gsap.utils.selector(stage);

            // The title assembles while the section slides into place...
            gsap.set(sq("[data-sky-title]"), { letterSpacing: "0.3em", opacity: 0, yPercent: 30 });
            gsap.set(sq("[data-sky-script]"), { clipPath: "inset(-30% 106% -30% -6%)" });
            gsap.set(sq("[data-sky-copy]"), { opacity: 0, y: 30 });
            gsap
              .timeline({
                scrollTrigger: { trigger: sky, start: "top 75%", end: "top 5%", scrub: 0.8, refreshPriority: 3 },
              })
              .to(sq("[data-sky-title]"), { letterSpacing: "-0.01em", opacity: 1, yPercent: 0, ease: EASE.out, duration: 0.55 }, 0)
              .to(sq("[data-sky-script]"), { clipPath: "inset(-30% -6% -30% -6%)", ease: EASE.write, duration: 0.5 }, 0.3)
              .to(sq("[data-sky-copy]"), { opacity: 1, y: 0, ease: EASE.out, duration: 0.35 }, 0.6);

            // ...holds while the sky scrolls past behind it...
            ScrollTrigger.create({ trigger: sky, start: "top top", end: "+=140%", pin: stage, refreshPriority: 3 });

            // ...and lifts away as the sky dissolves into the projects' cream.
            gsap.to(stage, {
              yPercent: -8,
              opacity: 0,
              ease: EASE.in,
              scrollTrigger: { trigger: sky, start: "bottom 95%", end: "bottom 40%", scrub: 0.8, refreshPriority: 3 },
            });

            if (palmLeftRef.current) {
              gsap.fromTo(
                palmLeftRef.current,
                { yPercent: 6, rotation: 1 },
                {
                  yPercent: -20,
                  rotation: -3,
                  ease: "none",
                  scrollTrigger: { trigger: sky, start: "top bottom", end: "bottom top", scrub: 0.5 },
                }
              );
            }
            if (palmRightRef.current) {
              gsap.fromTo(
                palmRightRef.current,
                { yPercent: 20, rotation: 2 },
                {
                  yPercent: -30,
                  rotation: -2,
                  ease: "none",
                  scrollTrigger: { trigger: sky, start: "top bottom", end: "bottom top", scrub: 0.5 },
                }
              );
            }
          }
        }
      );
    },
    { scope: container }
  );

  // ── Projects: vertical scroll drives a horizontal track ────────────────────
  useGSAP(
    () => {
      const section = horizontalSectionRef.current;
      const track = horizontalTrackRef.current;
      if (!section || !track || proyectos.length < 1) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const slides = gsap.utils.toArray<HTMLElement>(track.children);
      const parts = slides.map((slide) => ({
        media: slide.querySelector<HTMLElement>("[data-slide-media]"),
        img: slide.querySelector<HTMLElement>("[data-slide-img]"),
        copy: slide.querySelectorAll<HTMLElement>("[data-slide-copy]"),
        num: slide.querySelector<HTMLElement>("[data-slide-num]"),
      }));

      // Each project unveils itself once: the photo wipes open from the side
      // it travels in from, then its words follow.
      const reveals = parts.map(({ media, img, copy }) =>
        gsap
          .timeline({ paused: true })
          .fromTo(media, { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: EASE.inOut }, 0)
          .fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.6, ease: EASE.out }, 0)
          .fromTo(copy, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: EASE.out, stagger: 0.08 }, 0.35)
      );

      ScrollTrigger.create({
        trigger: section,
        start: "top 55%",
        onEnter: () => reveals[0]?.play(),
        onLeaveBack: () => reveals[0]?.reverse(),
      });

      // Travel in stages — hold, glide, hold — so every project comes to
      // rest centred under the reader's scroll, with no snapping that would
      // fight the smooth scroller.
      const HOLD = 0.45;
      const travel = gsap.timeline({
        defaults: { ease: EASE.inOut, duration: 1 },
        scrollTrigger: {
          trigger: section,
          pin: true,
          scrub: 0.8,
          start: "top top",
          end: () => "+=" + window.innerWidth * slides.length,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          refreshPriority: 2,
        },
      });

      for (let i = 1; i < slides.length; i++) {
        const prev = parts[i - 1];
        const next = parts[i];
        travel.to(track, { x: () => -window.innerWidth * i }, `+=${HOLD}`);
        // Depth: photos and numerals lag behind the glide in opposite ways.
        if (prev.img) travel.to(prev.img, { xPercent: 8 }, "<");
        if (next.img) travel.fromTo(next.img, { xPercent: -8 }, { xPercent: 0, immediateRender: false }, "<");
        if (prev.num) travel.to(prev.num, { xPercent: -30 }, "<");
        if (next.num) travel.fromTo(next.num, { xPercent: 30 }, { xPercent: 0, immediateRender: false }, "<");
        travel.add(() => {
          if ((travel.scrollTrigger?.direction ?? 1) > 0) reveals[i].play();
          else reveals[i].reverse();
        }, "<0.45");
      }
      travel.to({}, { duration: HOLD });

      // If the reader stops mid-glide, ease on to the nearest project
      // through Lenis (a native snap would fight the smooth scroller).
      const rests = slides.map((_, i) => i * (HOLD + 1) + HOLD / 2);
      settleRef.current = () => {
        const st = travel.scrollTrigger;
        const lenis = lenisRef.current;
        if (!st || !lenis || !st.isActive) return;
        const t = st.progress * travel.duration();
        const nearest = rests.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
        const target = st.start + (nearest / travel.duration()) * (st.end - st.start);
        if (Math.abs(target - window.scrollY) < 4) return;
        lenis.scrollTo(target, { duration: 0.9, easing: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) });
      };

      requestAnimationFrame(() => ScrollTrigger.refresh());
      return () => {
        settleRef.current = null;
      };
    },
    { scope: container, dependencies: [proyectos], revertOnUpdate: true }
  );

  return (
    <div ref={container} className="bg-[var(--color-pf-bg)] relative">
      <Navigation />
      <ScrollBadge />

      <main className="overflow-x-clip font-sans relative z-10">
        {/* ── 1. Intro: hero, then the beige dome rises over it ───────────── */}
        <section ref={introRef} className="relative h-screen w-full overflow-hidden">
          <Hero />

          <div
            ref={domeRef}
            data-theme="light"
            className="absolute inset-0 z-20 bg-[var(--color-pf-beige)] text-[var(--color-pf-navy)] flex flex-col items-center justify-center px-6 pt-20"
            style={{ clipPath: "circle(0px at 50% 100%)" }}
          >
            <h2
              data-dome-item
              className="font-serif text-[clamp(30px,5.2vw,72px)] uppercase tracking-[0.14em] text-center max-w-[1000px] leading-[1.15] font-light text-balance"
            >
              ¿Por qué elegirnos?
            </h2>
            <span data-dome-item className="block w-12 h-px bg-[var(--color-pf-gold)] my-8" aria-hidden="true" />
            <p
              data-dome-item
              className="text-center max-w-[56ch] text-base md:text-lg text-[var(--color-pf-navy)]/75 font-light leading-relaxed text-pretty"
            >
              Estamos comprometidos a brindar un servicio excepcional y ayudarlo a encontrar la propiedad perfecta. Estas son
              algunas razones para elegirnos:
            </p>
          </div>

          {/* Curved title riding the dome's rim */}
          <svg
            ref={curvedSvgRef}
            className="absolute inset-0 z-30 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path ref={curvedPathRef} id="domeRimPath" fill="none" />
            <text ref={curvedTextRef} textAnchor="middle" className="font-serif" style={{ opacity: 0 }}>
              <textPath href="#domeRimPath" startOffset="50%">
                <tspan fill="#1A2440">PROMOTORAS </tspan>
                <tspan fill="#9C7A22">FULL</tspan>
              </textPath>
            </text>
          </svg>
        </section>

        {/* ── The three reasons, continuing on the dome's beige ───────────── */}
        <section data-theme="light" className="bg-[var(--color-pf-beige)] text-[var(--color-pf-navy)] px-6 pt-8 pb-[clamp(96px,14vw,180px)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-16 max-w-[1200px] mx-auto">
            {razones.map((r) => (
              <div key={r.titulo} className="text-center pt-8 relative">
                <span data-reveal="line" className="absolute top-0 left-0 right-0 h-px bg-[var(--color-pf-navy)]/15" aria-hidden="true" />
                <h3 data-reveal className="font-serif text-2xl uppercase tracking-widest mb-4 text-balance">
                  {r.titulo}
                </h3>
                <p data-reveal className="text-sm text-[var(--color-pf-navy)]/75 leading-relaxed font-light max-w-[38ch] mx-auto">
                  {r.texto}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 2. Sky: beige dawns into blue ───────────────────────────────── */}
        <section
          ref={skyRef}
          data-theme="light"
          className="h-[240vh] w-full relative isolate"
          style={{
            background:
              "linear-gradient(to bottom, var(--color-pf-beige) 0%, #D9E3EC 10%, #AFC9E2 30%, #8FB4DA 55%, #B9CFE4 80%, var(--color-pf-bg) 100%)",
          }}
        >
          <div ref={skyStageRef} className="h-screen w-full flex flex-col items-center justify-center absolute top-0 left-0 z-10 pointer-events-none overflow-hidden">
            <CloudsDrift className="z-0 opacity-90" />

            <div
              ref={palmLeftRef}
              className="absolute top-[-2%] left-[-8%] w-[55vw] md:w-[42vw] h-[52vh] md:h-[130vh] opacity-55 md:opacity-100 z-0 origin-bottom-left mix-blend-multiply pointer-events-none"
            >
              <div className="w-full h-full relative sway-animation origin-bottom-left">
                <Image src="/assets/palms/palm_left_v2.png" alt="" fill className="object-contain object-top object-left" />
              </div>
            </div>

            <div
              ref={palmRightRef}
              className="absolute bottom-[-5%] right-[-8%] w-[50vw] md:w-[45vw] h-[35vh] md:h-[70vh] opacity-45 md:opacity-90 z-0 origin-bottom-right pointer-events-none"
            >
              <div className="w-full h-full relative sway-animation-alt origin-bottom-right">
                <Image src="/assets/palms/palm_bottom_right.png" alt="" fill className="object-contain object-bottom object-right" />
              </div>
            </div>

            <div className="relative z-10 flex flex-col items-center px-6 md:mt-[-8vh]">
              <h2 className="text-center">
                <span
                  data-sky-title
                  className="block font-serif text-[clamp(40px,9vw,200px)] uppercase leading-[0.85] font-light text-[var(--color-pf-navy)]"
                >
                  Proyectos
                </span>{" "}
                <span
                  data-sky-script
                  className="block font-script text-[clamp(52px,10vw,230px)] leading-[0.75] text-[#A8862C] mt-[-0.12em] px-[0.25em]"
                  style={{ textShadow: "0 6px 24px rgba(22,32,58,0.18)" }}
                >
                  Destacados
                </span>
              </h2>

              <p
                data-sky-copy
                className="mt-10 md:mt-14 max-w-[340px] md:max-w-[450px] text-center text-[var(--color-pf-navy)]/80 text-[10px] md:text-[11px] uppercase tracking-[0.2em] md:tracking-[0.25em] leading-relaxed font-mono px-4 md:px-0"
              >
                Inspirado en la naturaleza y diseñado para tu bienestar. Lotes campestres exclusivos que combinan privacidad y
                conexión total con el entorno.
              </p>
            </div>
          </div>
        </section>

        {/* ── 3. Projects: horizontal travel ──────────────────────────────── */}
        <section
          ref={horizontalSectionRef}
          data-theme="light"
          className="bg-[var(--color-pf-bg)] text-[var(--color-pf-navy)] overflow-hidden h-screen"
        >
          <div className="flex flex-row h-full" style={{ width: `${Math.max(1, proyectos.length) * 100}vw` }} ref={horizontalTrackRef}>
            {proyectos.map((p, i) => {
              const num = String(i + 1).padStart(2, "0");
              return (
                <div
                  key={p.id}
                  className="w-[100vw] h-full flex flex-col md:flex-row items-center justify-center px-6 md:px-20 gap-10 md:gap-24 relative overflow-hidden"
                >
                  <div
                    data-slide-num
                    aria-hidden="true"
                    className="absolute inset-0 text-[var(--color-pf-navy)]/[0.035] pointer-events-none font-serif text-[30vw] font-bold text-center leading-[100vh] whitespace-nowrap"
                  >
                    {num}
                  </div>
                  <div
                    data-slide-media
                    className="w-full md:w-1/2 h-[50vh] md:h-[70vh] overflow-hidden relative order-2 md:order-1 rounded-sm shadow-[0_30px_60px_-30px_rgba(22,32,58,0.45)]"
                  >
                    <div
                      data-slide-img
                      className="absolute inset-[-8%] bg-cover bg-center"
                      style={{ backgroundImage: p.imgHero ? `url(${p.imgHero})` : undefined }}
                    />
                  </div>
                  <div className="w-full md:w-1/2 order-1 md:order-2 text-center md:text-left z-10">
                    <div data-slide-copy className="font-mono text-[12px] tracking-[0.24em] uppercase mb-6 text-[#8A6B1F]">
                      {p.ubicacionTexto || "Ubicación premium"}
                    </div>
                    <h3 data-slide-copy className="font-serif text-[clamp(32px,4vw,70px)] leading-[1] uppercase tracking-tight mb-8 font-light text-balance">
                      {p.nombre}
                    </h3>
                    <p data-slide-copy className="text-base md:text-xl text-[var(--color-pf-navy)]/75 mb-12 max-w-[460px] mx-auto md:mx-0 leading-relaxed font-light">
                      {p.descripcion}
                    </p>
                    <div data-slide-copy>
                      <Link
                        href={`/proyectos/${p.slug}`}
                        className="inline-block border border-[var(--color-pf-navy)] rounded-full px-10 py-4 text-[11px] tracking-[0.2em] uppercase hover:bg-[var(--color-pf-navy)] hover:!text-[var(--color-pf-bg)] transition-colors duration-500"
                      >
                        Ver detalles
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── 4. Testimonials: navy chapter, arrives as an arch ───────────── */}
        <section
          data-arch-edge
          data-theme="dark"
          className="relative z-20 -mt-[22vh] bg-[var(--color-pf-navy)] text-[var(--color-pf-bg)] pt-[calc(22vh+8rem)] pb-[calc(22vh+5rem)] px-6"
        >
          <div className="max-w-[1400px] mx-auto">
            <h2 className="font-serif text-[clamp(30px,5vw,60px)] uppercase tracking-tight leading-[1] font-light text-center mb-24">
              <span data-reveal="text" className="inline-block">Opiniones de nuestros</span>{" "}
              <span data-reveal="script" className="inline-block font-script normal-case text-[var(--color-pf-gold)] text-[clamp(60px,9vw,120px)] px-[0.15em]">
                clientes
              </span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
              {testimonios.map((t) => (
                <figure key={t.author} data-reveal="fade" className="border border-white/10 p-10 rounded-sm">
                  <div className="text-[var(--color-pf-gold)] text-6xl font-serif mb-2 leading-[0]" aria-hidden="true">
                    &ldquo;
                  </div>
                  <blockquote className="font-light text-lg text-white/85 leading-relaxed mb-8 italic">{t.text}</blockquote>
                  <figcaption className="font-mono text-xs tracking-widest uppercase text-white/60 flex items-center gap-4">
                    <span className="w-8 h-px bg-white/50" aria-hidden="true" />
                    {t.author}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ── 5. News: beige chapter, arrives as an arch ──────────────────── */}
        <section
          data-arch-edge
          data-theme="light"
          className="relative z-30 -mt-[22vh] bg-[var(--color-pf-beige)] text-[var(--color-pf-navy)] pt-[calc(22vh+8rem)] pb-[calc(22vh+5rem)] px-6"
        >
          <div className="max-w-[1200px] mx-auto">
            <div className="flex justify-between items-end mb-16 pb-8 relative">
              <h2 data-reveal className="font-serif text-[clamp(40px,6vw,70px)] uppercase tracking-tight leading-[1] font-light">
                Novedades
              </h2>
              <Link
                href="/novedades"
                data-reveal="fade"
                className="font-mono text-[10px] tracking-widest uppercase hover:!text-[#8A6B1F] transition-colors"
              >
                Ver todas ↗
              </Link>
              <span data-reveal="line" className="absolute bottom-0 left-0 right-0 h-px bg-[rgba(22,32,58,.12)]" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
              {novedades.map((n) => {
                const date = new Date(n.fecha).toLocaleDateString("es-CO", { month: "long", day: "numeric", year: "numeric" });
                return (
                  <Link href={`/novedades/${n.slug}`} key={n.id} className="group">
                    <div data-reveal="media" className="overflow-hidden mb-8 rounded-sm">
                      <div
                        className="h-[220px] bg-cover bg-center transition-transform duration-[1200ms] ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-105"
                        style={{ backgroundImage: n.imgDestacada ? `url('${n.imgDestacada}')` : undefined }}
                      />
                    </div>
                    <div data-reveal="fade" className="font-mono text-xs tracking-widest uppercase text-[#8A6B1F] mb-4">
                      {date}
                    </div>
                    <h3 data-reveal className="font-serif text-3xl uppercase leading-tight mb-6 group-hover:text-[#8A6B1F] transition-colors duration-500 text-balance">
                      {n.titulo}
                    </h3>
                    <p data-reveal className="text-[var(--color-pf-navy)]/75 font-light leading-relaxed mb-6">
                      {n.resumen}
                    </p>
                    <span data-reveal="fade" className="inline-block font-mono text-[10px] tracking-widest uppercase border-b border-[var(--color-pf-navy)] pb-1">
                      Leer más
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 6. Closing call to action: navy, arrives as an arch ─────────── */}
        <section
          data-arch-edge
          data-theme="dark"
          className="relative z-40 -mt-[22vh] w-full bg-[var(--color-pf-navy)] flex flex-col items-center justify-center px-6 pt-[calc(22vh+7rem)] pb-36"
        >
          <div>
            <div className="max-w-[1400px] mx-auto text-center relative z-10">
              <h2 className="font-serif text-[clamp(36px,7vw,90px)] uppercase tracking-tight leading-[1] font-light text-white">
                <span data-reveal="text" className="block">¿Deseas reservar</span>
                <span data-reveal="script" className="font-script text-[var(--color-pf-gold)] text-[clamp(70px,12vw,140px)] normal-case -mt-4 block px-[0.2em]">
                  tu lote?
                </span>
              </h2>
              <p data-reveal className="mt-12 text-sm md:text-base tracking-[0.1em] uppercase font-light text-white/75 max-w-lg mx-auto leading-relaxed">
                Conoce los pasos que debes realizar para adquirir el lote de tus sueños.
              </p>
              <div data-reveal="fade">
                <Link
                  href="/contacto"
                  className="mt-12 mx-auto w-max px-12 py-5 rounded-full bg-[var(--color-pf-gold)] !text-[var(--color-pf-navy)] text-[11px] tracking-[0.2em] uppercase font-semibold hover:bg-white transition-colors duration-500 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] flex items-center justify-center"
                >
                  Más información
                </Link>
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </main>
    </div>
  );
}
