"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import PageHero from "@/components/PageHero";
import { body, btnNavy, h2 } from "@/lib/ui";
import Link from "next/link";


interface Step {
  id: string; numero: string; titulo: string; texto: string; orden: number;
}

export default function ComoComprar() {
  const container = useRef<HTMLDivElement>(null);
  const [steps, setSteps] = useState<Step[]>([]);

  useEffect(() => {
    fetch("/api/como-comprar")
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSteps(data); })
      .catch(console.error);
  }, []);

  usePageMotion(container, [steps]);

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />
      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <PageHero image="/assets/real/Escena-4.png" title="Cómo" accent="comprar" script="Tu inversión segura" />

        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pb-[clamp(88px,11vw,168px)] pt-[calc(14vh+4rem)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto grid max-w-[1200px] gap-14 lg:grid-cols-12 lg:gap-16">
            <div className="lg:sticky lg:top-32 lg:col-span-5 lg:self-start">
              <h2 data-reveal className={h2}>De elegir el lote a firmar la escritura</h2>
              <p data-reveal className={`${body} mt-6 max-w-[42ch]`}>Son cuatro pasos y un asesor te acompaña en todos.</p>
              <div data-reveal="fade" className="mt-10 max-lg:hidden">
                <Link href="/contacto" className={btnNavy}>Agendar visita</Link>
              </div>
            </div>

            <ol className="lg:col-span-7">
              {steps.map(step => (
                <li key={step.id} data-reveal="fade" className="grid grid-cols-[56px_1fr] gap-x-4 border-t border-[var(--color-pf-navy)]/20 py-10 md:grid-cols-[112px_1fr] md:gap-x-8 md:py-12">
                  <span aria-hidden="true" className="font-serif text-[48px] leading-[0.9] text-[var(--color-pf-gold)] lining-nums md:text-[88px]">{Number(step.numero) || step.numero}</span>
                  <div>
                    <h3 className="mb-3 font-serif text-[clamp(28px,3vw,42px)] leading-[1.1] tracking-[-0.01em] text-[var(--color-pf-navy)]">{step.titulo}</h3>
                    <p className={`${body} max-w-[52ch]`}>{step.texto}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div data-reveal="fade" className="lg:hidden">
              <Link href="/contacto" className={btnNavy}>Agendar visita</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

