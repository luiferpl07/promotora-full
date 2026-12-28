"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import PageHero from "@/components/PageHero";
import { body, h2 } from "@/lib/ui";
import Image from "next/image";
import Link from "next/link";


interface NewsItem {
  id: string;
  titulo: string;
  slug: string;
  resumen: string;
  imgDestacada: string | null;
  publicado: boolean;
  fecha: string;
}

export default function Novedades() {
  const container = useRef<HTMLDivElement>(null);
  const [novedades, setNovedades] = useState<NewsItem[]>([]);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");

  useEffect(() => {
    fetch("/api/news")
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setNovedades(data.filter(n => n.publicado));
        setEstado("listo");
      })
      .catch(err => {
        console.error(err);
        setEstado("error");
      });
  }, []);

  usePageMotion(container, [novedades]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("es-CO", { month: "long", year: "numeric" }).replace(/^\w/, c => c.toUpperCase());
  };

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />
      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <PageHero image="/assets/real/Lagos-del-palmar.jpeg" title="Noticias y" accent="novedades" script="Desde la obra" />

        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pb-[clamp(88px,11vw,168px)] pt-[calc(14vh+4rem)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto max-w-[1200px]">
            <h2 data-reveal className={`${h2} mb-14`}>Lo que pasa en Promotoras Full</h2>

            <div className="grid gap-x-16 gap-y-16 md:grid-cols-2">
              {novedades.map((n, i) => {
                // The latest one leads across both columns, and so does a last one that would sit alone.
                const alone = i > 0 && i === novedades.length - 1 && novedades.length % 2 === 0;
                const wide = i === 0 || alone;
                return (
                <Link key={n.id} href={`/novedades/${n.slug}`} className={`group block ${wide ? `md:col-span-2 md:grid md:items-center md:gap-14 ${alone ? "md:grid-cols-[1fr_1.5fr]" : "md:grid-cols-[1.5fr_1fr]"}` : ""}`}>
                  <div data-parallax className={`relative w-full overflow-hidden rounded-sm bg-[var(--color-pf-beige)] ${wide ? "aspect-[4/3] md:aspect-[16/11]" : "aspect-[4/3]"} ${alone ? "md:order-2" : ""}`}>
                    <div data-zoom className="absolute inset-[-10%] h-[120%] w-[120%]">
                      {n.imgDestacada && <Image src={n.imgDestacada} alt="" fill sizes="(min-width: 768px) 60vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
                    </div>
                  </div>
                  <div className="mt-6 md:mt-8">
                    <h3 data-reveal className={`font-serif leading-[1.15] tracking-[-0.01em] text-balance text-[var(--color-pf-navy)] transition-colors group-hover:text-[var(--color-pf-gold-ink)] ${wide ? "text-[clamp(30px,3.4vw,48px)]" : "text-[clamp(26px,2.4vw,34px)]"}`}>
                      {n.titulo}
                    </h3>
                    <p data-reveal className={`${body} mt-3 max-w-[52ch]`}>{n.resumen}</p>
                    <time dateTime={n.fecha} data-reveal="fade" className="mt-4 block text-[14px] text-[var(--color-pf-dark)]/75">{formatDate(n.fecha)}</time>
                  </div>
                </Link>
                );
              })}
              {novedades.length === 0 && (
                <p className={`${body} py-16 md:col-span-2`}>
                  {estado === "cargando" ? "Cargando novedades…" : estado === "error" ? "No pudimos cargar las novedades. Vuelve a intentarlo en un momento." : "Todavía no hay novedades publicadas."}
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

