"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import { btnNavy, textLink } from "@/lib/ui";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";


interface NewsItem {
  id: string;
  titulo: string;
  slug: string;
  resumen: string;
  contenido: string | null;
  imgDestacada: string | null;
  publicado: boolean;
  fecha: string;
}

export default function NovedadDetail() {
  const params = useParams();
  const container = useRef<HTMLDivElement>(null);
  const [novedad, setNovedad] = useState<NewsItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/news")
      .then(r => r.json())
      .then((data: NewsItem[]) => {
        if (Array.isArray(data)) {
          const found = data.find(n => n.slug === params.slug && n.publicado);
          if (found) setNovedad(found);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [params.slug]);

  usePageMotion(container, [novedad]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
  };

  if (loading) return <div className="min-h-screen bg-[var(--color-pf-bg)] flex items-center justify-center">Cargando…</div>;
  if (!novedad) return <div className="min-h-screen bg-[var(--color-pf-bg)] flex items-center flex-col gap-6 justify-center">No encontramos esta novedad. <Link href="/novedades" className={textLink}>Ver todas las novedades</Link></div>;

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />
      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <section data-theme="dark" className="relative flex min-h-[80svh] flex-col items-center justify-center overflow-hidden bg-[var(--color-pf-navy)] px-6 pb-[22vh] pt-36">
          <div className="absolute inset-0 z-0">
            {novedad.imgDestacada && <Image src={novedad.imgDestacada} alt="" fill sizes="100vw" className="object-cover" priority />}
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--color-pf-navy)]/85 via-[var(--color-pf-navy)]/60 to-[var(--color-pf-navy)]/80" />
          </div>
          <div className="relative z-10 mx-auto w-full max-w-[1000px] text-center">
            <h1 className="overflow-hidden pb-2 font-serif text-[clamp(36px,6vw,84px)] leading-[1.05] tracking-[-0.03em] text-balance text-white">
              <span className="hero-title-line block">{novedad.titulo}</span>
            </h1>
            <time dateTime={novedad.fecha} className="mt-5 block text-[16px] text-white/90">{formatDate(novedad.fecha)}</time>
          </div>
        </section>

        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pb-[clamp(80px,10vw,150px)] pt-[calc(14vh+3rem)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto max-w-[68ch]">
            <p data-reveal className="font-serif text-[clamp(22px,2vw,28px)] leading-[1.5] text-pretty text-[var(--color-pf-navy)]">{novedad.resumen}</p>
            {novedad.contenido && (
              <div data-reveal="fade" className="mt-10 whitespace-pre-line text-[17px] leading-[1.8] text-[var(--color-pf-dark)]/90">{novedad.contenido}</div>
            )}
            <div data-reveal="fade" className="mt-16 flex flex-wrap items-center justify-between gap-6 border-t border-[var(--color-pf-navy)]/20 pt-10">
              <Link href="/novedades" className={`py-2 text-[16px] ${textLink}`}>Todas las novedades</Link>
              <Link href="/contacto" className={btnNavy}>Agendar visita</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
