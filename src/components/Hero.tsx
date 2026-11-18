"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { DUR, EASE, prefersReducedMotion } from "@/lib/motion";
import { onPageReveal } from "@/lib/pageReveal";

gsap.registerPlugin(useGSAP);

const DEFAULT_IMG_DIA = "/assets/real/Lagos-del-palmar.jpeg";
const DEFAULT_IMG_NOCHE = "/assets/real/Escena-4.png";

/** Splits a word into masked letters; the page animates `[data-hero-char]`. */
function MaskedWord({ word }: { word: string }) {
  return (
    <span className="block overflow-hidden pb-[0.06em] -mb-[0.06em]" aria-hidden="true">
      {Array.from(word).map((ch, i) => (
        <span key={i} data-hero-char className="inline-block will-change-transform">
          {ch}
        </span>
      ))}
    </span>
  );
}

/**
 * Home hero. It only owns its entrance (played when the route curtain lifts);
 * its exit is driven by the home page, which hands the screen over to the
 * rising dome. Every animated element is tagged with a `data-hero-*` hook.
 * Entrance and exit animate different elements or properties, so a scroll
 * that starts mid-entrance never fights it.
 */
export default function Hero() {
  const container = useRef<HTMLElement>(null);

  const [isDay, setIsDay] = useState(true);
  const [media, setMedia] = useState({
    imgDia: DEFAULT_IMG_DIA,
    imgNoche: DEFAULT_IMG_NOCHE,
    videoDia: "",
    videoNoche: "",
  });
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/site-config")
      .then((r) => r.json())
      .then((cfg: Record<string, string>) => {
        setMedia({
          imgDia: cfg.hero_img_dia || DEFAULT_IMG_DIA,
          imgNoche: cfg.hero_img_noche || DEFAULT_IMG_NOCHE,
          videoDia: cfg.hero_video_dia || "",
          videoNoche: cfg.hero_video_noche || "",
        });
      })
      .catch(console.error)
      .finally(() => setIsLoaded(true));
  }, []);

  useGSAP(
    (_, contextSafe) => {
      if (prefersReducedMotion()) return;
      const q = gsap.utils.selector(container);

      gsap.set(q("[data-hero-media]"), { scale: 1.12 });
      gsap.set(q("[data-hero-overlay]"), { opacity: 0 });
      gsap.set(q("[data-hero-char]"), { yPercent: 110 });
      gsap.set(q("[data-hero-script]"), { clipPath: "inset(-30% 106% -30% -6%)" });
      gsap.set(q("[data-hero-line-in]"), { scaleY: 0, transformOrigin: "top center" });
      gsap.set(q("[data-hero-fade-in]"), { opacity: 0, y: 16 });

      const play = contextSafe!(() => {
        gsap
          .timeline()
          .to(q("[data-hero-media]"), { scale: 1, duration: 2.4, ease: EASE.out }, 0)
          .to(q("[data-hero-overlay]"), { opacity: 1, duration: DUR.l, ease: "none" }, 0)
          .to(
            q("[data-hero-char]"),
            { yPercent: 0, duration: DUR.l, ease: EASE.out, stagger: 0.035 },
            0.2
          )
          .to(
            q("[data-hero-script]"),
            { clipPath: "inset(-30% -6% -30% -6%)", duration: 1.6, ease: EASE.write },
            0.75
          )
          .to(q("[data-hero-line-in]"), { scaleY: 1, duration: 1.4, ease: EASE.inOut }, 0.6)
          .to(
            q("[data-hero-fade-in]"),
            { opacity: 1, y: 0, duration: DUR.m, ease: EASE.out, stagger: 0.12 },
            1.1
          );
      });

      return onPageReveal(play);
    },
    { scope: container }
  );

  const videoActive = (isDay && media.videoDia) || (!isDay && media.videoNoche);

  return (
    <section
      ref={container}
      data-theme="dark"
      className="relative h-screen w-full overflow-hidden bg-[var(--color-pf-navy)] text-white font-sans"
    >
      {/* ── Background media (day / night) ─────────────────────────────── */}
      <div data-hero-media-exit className="absolute inset-0 z-0 will-change-transform">
        <div
          data-hero-media
          className={`absolute inset-0 transition-opacity duration-1000 ${isLoaded ? "opacity-100" : "opacity-0"}`}
        >
          <div
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${isDay ? "opacity-100" : "opacity-0"}`}
          >
            {media.videoDia ? (
              <video src={media.videoDia} className="w-full h-full object-cover" autoPlay muted loop playsInline />
            ) : (
              <div className="w-full h-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('${media.imgDia}')` }} />
            )}
          </div>

          <div
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${!isDay ? "opacity-100" : "opacity-0"}`}
          >
            {media.videoNoche ? (
              <video src={media.videoNoche} className="w-full h-full object-cover" autoPlay muted loop playsInline />
            ) : (
              <div className="w-full h-full bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url('${media.imgNoche}')` }} />
            )}
          </div>

          <div className={`absolute inset-0 transition-colors duration-1000 ${videoActive ? "bg-transparent" : "bg-black/20"}`} />
        </div>
      </div>

      {/* ── Legibility gradient + the shade the page deepens on scroll ─── */}
      <div
        data-hero-overlay
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          background:
            "linear-gradient(to bottom, rgba(22,32,58,0.55) 0%, rgba(22,32,58,0.12) 42%, rgba(22,32,58,0.42) 82%, rgba(22,32,58,0.78) 100%)",
        }}
      />
      <div data-hero-shade className="absolute inset-0 z-[1] bg-[var(--color-pf-navy)] opacity-0 pointer-events-none" />

      {/* ── Vertical hairlines framing the title ───────────────────────── */}
      <div data-hero-line className="absolute left-8 md:left-14 top-[18%] bottom-[22%] z-10 pointer-events-none" aria-hidden="true">
        <div data-hero-line-in className="w-px h-full bg-gradient-to-b from-transparent via-white/25 to-transparent" />
      </div>
      <div data-hero-line className="absolute right-8 md:right-14 top-[18%] bottom-[22%] z-10 pointer-events-none" aria-hidden="true">
        <div data-hero-line-in className="w-px h-full bg-gradient-to-b from-transparent via-white/25 to-transparent" />
      </div>

      {/* ── Title ──────────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col justify-between h-full pointer-events-none">
        <div className="h-24" />

        <div className="text-center relative flex-1 flex flex-col items-center justify-center mt-[-6vh]">
          <h1
            aria-label="Promotoras Full — Lotes Campestres"
            className="font-serif uppercase font-normal drop-shadow-[0_10px_30px_rgba(10,15,30,0.45)]"
          >
            <span className="block text-[clamp(52px,13vw,190px)] tracking-[-0.02em] leading-[0.82]">
              <MaskedWord word="PROMOTORAS" />
            </span>
            <span className="block text-[clamp(44px,11vw,160px)] tracking-[-0.01em] leading-[0.88] mt-1">
              <MaskedWord word="FULL" />
            </span>
          </h1>

          <span
            data-hero-script
            aria-hidden="true"
            className="font-script text-[clamp(28px,6.5vw,100px)] text-[var(--color-pf-gold)] mt-3 md:mt-1 block px-[0.2em]"
            style={{ textShadow: "2px 4px 12px rgba(0,0,0,0.45)" }}
          >
            Lotes Campestres
          </span>
        </div>

        {/* ── Bottom bar: tagline + day/night toggle ─────────────────── */}
        <div data-hero-bar className="pointer-events-auto w-full px-8 md:px-16 pb-8 md:pb-12">
          <div data-hero-fade-in className="flex flex-col md:flex-row justify-between items-center md:items-end gap-6 md:gap-0">
            <div className="hidden md:flex flex-col gap-1 w-1/3">
              <span className="font-serif uppercase tracking-[0.35em] text-white/75 text-[11px] leading-relaxed">
                CONSTRUYE TU
              </span>
              <span className="font-serif uppercase tracking-[0.35em] text-white/75 text-[11px]">PATRIMONIO</span>
            </div>

            <div className="flex items-center gap-5 w-full md:w-auto justify-center" role="group" aria-label="Ambiente de la imagen">
              <button
                onClick={() => setIsDay(true)}
                aria-pressed={isDay}
                className={`font-mono text-[9px] tracking-[0.35em] uppercase transition-colors duration-500 pb-1 border-b ${
                  isDay ? "text-white border-white" : "text-white/55 border-transparent hover:text-white/80"
                }`}
              >
                DÍA
              </button>
              <span className="text-white/25 font-light text-xs" aria-hidden="true">—</span>
              <button
                onClick={() => setIsDay(false)}
                aria-pressed={!isDay}
                className={`font-mono text-[9px] tracking-[0.35em] uppercase transition-colors duration-500 pb-1 border-b ${
                  !isDay ? "text-white border-white" : "text-white/55 border-transparent hover:text-white/80"
                }`}
              >
                NOCHE
              </button>
            </div>

            <div className="hidden md:block w-1/3" />
          </div>
        </div>
      </div>

      {/* ── Scroll indicator ───────────────────────────────────────────── */}
      <div
        data-hero-indicator
        className="absolute bottom-[92px] md:bottom-[108px] left-1/2 -translate-x-1/2 z-20 pointer-events-none"
        aria-hidden="true"
      >
        <div data-hero-fade-in className="flex flex-col items-center gap-2">
          <span className="font-mono text-[8px] tracking-[0.5em] uppercase text-white/60">SCROLL</span>
          <div className="relative w-px h-12 overflow-hidden">
            <div className="pf-hero-scroll-line absolute top-0 left-0 w-full h-[200%] bg-gradient-to-b from-transparent via-white/70 to-transparent" />
          </div>
        </div>
      </div>
    </section>
  );
}
