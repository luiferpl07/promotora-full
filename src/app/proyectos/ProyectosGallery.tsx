"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useMemo } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import PageHero from "@/components/PageHero";
import { body, lugar, textLink } from "@/lib/ui";
import Image from "next/image";
import Link from "next/link";


export interface Project {
  id: string; nombre: string; slug: string; descripcion: string;
  lotes: number | null; areaDesde: number | null; imgHero: string | null;
  ubicacionTexto: string | null;
  orden: number; publicado: boolean;
  images: { url: string; tipo: string; alt: string | null }[];
}

export default function ProyectosGallery({ proyectos }: { proyectos: Project[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [ubicacion, setUbicacion] = useState<string>("todas");

  const ubicaciones = useMemo(() => {
    const set = new Set(
      proyectos.map(p => p.ubicacionTexto).filter((u): u is string => !!u).map(lugar)
    );
    return Array.from(set);
  }, [proyectos]);

  const visibles = ubicacion === "todas"
    ? proyectos
    : proyectos.filter(p => p.ubicacionTexto && lugar(p.ubicacionTexto) === ubicacion);

  usePageMotion(container, [visibles.length, ubicacion]);

  const getHeroImg = (p: Project) => p.images?.find(i => i.tipo === "hero")?.url || p.imgHero;

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />
      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <PageHero image="/assets/real/Escena-4.png" title="Nuestros" accent="proyectos" script="Portafolio de inversión" />

        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pb-[clamp(88px,11vw,168px)] pt-[calc(14vh+3rem)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto max-w-[1400px]">
            {ubicaciones.length > 1 && (
              <div role="group" aria-label="Filtrar por ubicación" className="mb-14 flex flex-wrap items-center gap-2">
                {["todas", ...ubicaciones].map(u => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={ubicacion === u}
                    onClick={() => setUbicacion(u)}
                    className={`h-11 rounded-full border px-5 text-[15px] font-medium transition-colors ${ubicacion === u ? "border-[var(--color-pf-navy)] bg-[var(--color-pf-navy)] text-white" : "border-[var(--color-pf-navy)]/25 text-[var(--color-pf-navy)] hover:border-[var(--color-pf-navy)]"}`}
                  >
                    {u === "todas" ? "Todos" : u}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-[clamp(72px,9vw,140px)]">
              {visibles.map((p, i) => {
                const heroImg = getHeroImg(p);
                // The first project opens wide; the rest alternate photo and text.
                const lead = i === 0;
                return (
                  <Link key={p.id} href={`/proyectos/${p.slug}`} data-curtain-label={p.nombre} className="group grid items-center gap-8 md:grid-cols-12 md:gap-14">
                    <div data-parallax className={`relative w-full overflow-hidden rounded-sm bg-[var(--color-pf-beige)] ${lead ? "aspect-[4/3] md:col-span-12 md:aspect-[21/10]" : `aspect-[4/3] md:col-span-7 ${i % 2 === 0 ? "md:order-2" : ""}`}`}>
                      <div data-zoom className="absolute inset-[-10%] h-[120%] w-[120%]">
                        {heroImg && <Image src={heroImg} alt="" fill sizes={lead ? "120vw" : "(min-width: 768px) 70vw, 120vw"} className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
                      </div>
                    </div>
                    <div className={lead ? "grid gap-x-14 gap-y-4 md:col-span-12 md:grid-cols-12" : "md:col-span-5"}>
                      <div className={lead ? "md:col-span-7" : ""}>
                        <h2 data-reveal className="font-serif text-[clamp(38px,4.8vw,72px)] leading-[1.02] tracking-[-0.02em] text-balance text-[var(--color-pf-navy)] transition-colors group-hover:text-[var(--color-pf-gold-ink)]">{p.nombre}</h2>
                        {p.ubicacionTexto && <p data-reveal className="mt-3 text-[16px] font-medium text-[var(--color-pf-gold-ink)]">{lugar(p.ubicacionTexto)}</p>}
                      </div>
                      <div className={lead ? "md:col-span-5" : "mt-6"}>
                        <p data-reveal className={`${body} max-w-[48ch]`}>{p.descripcion}</p>
                        {p.lotes && (
                          <p data-reveal className="mt-4 text-[16px] font-medium tabular-nums text-[var(--color-pf-navy)]">
                            {p.lotes} lotes{p.areaDesde ? ` desde ${p.areaDesde} m²` : ""}
                          </p>
                        )}
                        <span data-reveal="fade" className={`mt-6 inline-block text-[16px] ${textLink}`}>Ver el proyecto</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
              {visibles.length === 0 && <p className={`${body} py-16`}>No hay proyectos en esta ubicación.</p>}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
