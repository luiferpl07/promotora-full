"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { usePageMotion } from "@/hooks/usePageMotion";
import PageHero from "@/components/PageHero";
import InkText from "@/components/InkText";
import { body, h2, textLink } from "@/lib/ui";
import Image from "next/image";
import Link from "next/link";


interface Advisor {
  id: string; nombre: string; rol: string; proyectoAsignado: string | null;
  whatsapp: string | null; img: string | null;
}
interface SiteConfig { [key: string]: string; }

export default function Nosotros() {
  const container = useRef<HTMLDivElement>(null);
  const cifrasRef = useRef<HTMLDivElement>(null);
  const cifrasImgRef = useRef<HTMLDivElement>(null);
  const [asesores, setAsesores] = useState<Advisor[]>([]);
  const [config, setConfig] = useState<SiteConfig>({});

  useEffect(() => {
    Promise.all([
      fetch("/api/advisors").then(r => r.json()),
      fetch("/api/site-config").then(r => r.json()),
    ]).then(([advisorsData, configData]) => {
      if (Array.isArray(advisorsData)) setAsesores(advisorsData);
      setConfig(configData);
    }).catch(console.error);
  }, []);

  usePageMotion(container, [asesores, config]);

  // The figures backdrop drifts slower than the page, like a distant layer.
  useGSAP(() => {
    if (!cifrasImgRef.current || !cifrasRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(cifrasImgRef.current, { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: cifrasRef.current, start: "top bottom", end: "bottom top", scrub: 0.5 } });
  }, { scope: container });

  const valores = [
    { titulo: "Transparencia", texto: "Actuamos con integridad y claridad en cada proceso y comunicación." },
    { titulo: "Calidad", texto: "Ofrecemos proyectos que cumplen altos estándares en ubicación y condiciones legales, ambientales y urbanísticas." },
    { titulo: "Compromiso", texto: "Escuchamos, orientamos y acompañamos a nuestros clientes para ofrecer una experiencia confiable y humana." },
    { titulo: "Sostenibilidad", texto: "Promovemos el respeto por la naturaleza y el uso responsable del suelo rural." },
    { titulo: "Innovación", texto: "Buscamos continuamente nuevas formas de mejorar procesos, servicios y propuestas de valor." },
  ];

  const compromisos = [
    { titulo: "Selección estratégica de terrenos", texto: "Evaluamos las condiciones naturales, legales y ecológicas de cada zona para no afectar ecosistemas frágiles ni comunidades locales." },
    { titulo: "Diseño consciente de proyectos", texto: "Planeamos los lotes para integrarse con la geografía, conservar áreas verdes, proteger fuentes hídricas y mantener la biodiversidad." },
    { titulo: "Prácticas constructivas responsables", texto: "Promovemos materiales sostenibles, sistemas de drenaje adecuados y modelos de ocupación respetuosos con el suelo." },
    { titulo: "Educación y conciencia ambiental", texto: "Incentivamos a clientes y aliados a adoptar estilos de vida sostenibles con información y recomendaciones ecológicas." },
    { titulo: "Responsabilidad social", texto: "Trabajamos con comunidades rurales cercanas para impulsar el empleo local y la participación activa en los proyectos." },
    { titulo: "Cumplimiento normativo ambiental", texto: "Cada desarrollo se acoge a la legislación colombiana en uso del suelo, planeación territorial y medio ambiente." },
  ];

  const razones = [
    { titulo: config.razon1_titulo || 'Ubicación real', texto: config.razon1_texto || 'Proyectos con acceso pavimentado, cerca de los servicios de la ciudad y rodeados de paisaje abierto.' },
    { titulo: config.razon2_titulo || 'Hecho para quedarse', texto: config.razon2_texto || 'Urbanismo, vías internas, portería y zonas verdes ejecutados por etapas, con avance de obra que puedes ver en el sitio.' },
    { titulo: config.razon3_titulo || 'Compra clara', texto: config.razon3_texto || 'Reserva desde $1.000.000, cuotas flexibles sin intereses y acompañamiento jurídico hasta la escrituración.' }
  ];

  // A photo shared by several advisors is a placeholder, not a portrait.
  const retrato = (a: Advisor) => (a.img && asesores.filter(o => o.img === a.img).length === 1 ? a.img : null);

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />
      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <PageHero image="/assets/real/WhatsApp-Image-2025-08-11-at-10.55.24-AM.jpeg" title="Promotoras" accent="Full" script="Nuestra historia" />

        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pt-[calc(14vh+4rem)] text-[var(--color-pf-dark)] md:px-12">
          <InkText className="mx-auto max-w-[24ch] text-center font-serif text-[clamp(30px,4.6vw,60px)] leading-[1.2] tracking-[-0.02em] text-balance text-[var(--color-pf-navy)] md:max-w-[30ch]">
            {config.empresa_descripcion || "Desarrollamos proyectos campestres pensados para el retiro y la inversión, combinando urbanismo de alta calidad con la tranquilidad del entorno natural."}
          </InkText>
        </section>

        {/* Misión y visión */}
        <section className="relative z-20 bg-[var(--color-pf-bg)] px-6 py-[clamp(88px,11vw,168px)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto grid max-w-[1200px] gap-16 md:grid-cols-2 md:gap-24">
            <div>
              <h2 data-reveal className="mb-6 font-serif text-[clamp(32px,3.6vw,48px)] leading-[1.1] tracking-[-0.02em] text-[var(--color-pf-navy)]">Misión</h2>
              <p data-reveal className={body}>
                Brindar un servicio integral, confiable y transparente en la comercialización de lotes campestres exclusivos, ubicados en áreas naturales estratégicas. Acompañamos a nuestros clientes en cada etapa del proceso, promoviendo proyectos sostenibles que armonicen con la naturaleza y generen bienestar social y ambiental para las comunidades donde operamos.
              </p>
            </div>
            <div className="md:mt-24">
              <h2 data-reveal className="mb-6 font-serif text-[clamp(32px,3.6vw,48px)] leading-[1.1] tracking-[-0.02em] text-[var(--color-pf-navy)]">Visión</h2>
              <p data-reveal className={body}>
                Ser reconocidos a nivel nacional como la promotora líder en lotes campestres, destacándonos por ofrecer proyectos innovadores, sostenibles y de alta calidad, que conecten a las personas con la naturaleza y transformen el concepto de vida campestre.
              </p>
            </div>
          </div>
        </section>

        {/* Valores */}
        <section className="relative z-20 bg-[var(--color-pf-beige-light)] px-6 py-[clamp(88px,11vw,168px)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-12">
            <h2 data-reveal className={`${h2} lg:col-span-4`}>Lo que nos guía</h2>
            <dl className="lg:col-span-8">
              {valores.map(v => (
                <div key={v.titulo} data-reveal="fade" className="grid gap-2 border-t border-[var(--color-pf-navy)]/20 py-7 md:grid-cols-[220px_1fr] md:gap-8">
                  <dt className="font-serif text-[26px] leading-[1.2] text-[var(--color-pf-navy)]">{v.titulo}</dt>
                  <dd className={body}>{v.texto}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Razones */}
        <section className="relative z-20 bg-[var(--color-pf-bg)] px-6 py-[clamp(88px,11vw,168px)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto max-w-[1200px]">
            <h2 data-reveal className={`${h2} mb-14 md:mb-20`}>Tres razones para elegirnos</h2>
            <div className="grid gap-12 md:grid-cols-3 md:gap-12">
              {razones.map(r => (
                <div key={r.titulo} data-reveal="fade">
                  <h3 className="mb-4 font-serif text-[clamp(26px,2.4vw,34px)] leading-[1.15] text-[var(--color-pf-navy)]">{r.titulo}</h3>
                  <p className={body}>{r.texto}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Cifras */}
        <section ref={cifrasRef} data-theme="dark" className="relative flex min-h-[80svh] items-end overflow-hidden bg-[var(--color-pf-navy)] text-white">
          <div ref={cifrasImgRef} className="absolute inset-[-10%] z-0">
            <Image src="/assets/real/Lagos-del-palmar.jpeg" alt="" fill sizes="120vw" className="object-cover" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-pf-navy)] via-[var(--color-pf-navy)]/80 to-[var(--color-pf-navy)]/25" />
          <div className="relative z-10 mx-auto w-full max-w-[1296px] px-6 pb-16 pt-48 md:px-12 md:pb-24">
            <h2 data-reveal className="mb-12 font-serif text-[clamp(34px,4.6vw,64px)] leading-[1.08] tracking-[-0.02em] text-white">La compañía en cifras</h2>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-10 border-t border-white/30 pt-10 md:grid-cols-4">
              {[
                { val: config.empresa_proyectos || "3", label: "proyectos activos" },
                { val: config.empresa_hectareas || "39", label: "hectáreas en desarrollo" },
                { val: config.empresa_lotes || "554", label: "lotes disponibles" },
                { val: `${config.empresa_area_desde || "300"} m²`, label: "área desde" },
              ].map(f => (
                <div key={f.label} data-reveal="fade" className="flex flex-col-reverse justify-end gap-3">
                  <dt className="text-[16px] text-white/90">{f.label}</dt>
                  <dd className="whitespace-nowrap font-serif text-[clamp(44px,5.4vw,80px)] leading-none lining-nums">{f.val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Desarrollo sostenible */}
        <section className="relative z-20 bg-[var(--color-pf-bg)] px-6 py-[clamp(88px,11vw,168px)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto grid max-w-[1200px] gap-14 lg:grid-cols-12 lg:gap-16">
            <div className="lg:sticky lg:top-32 lg:col-span-5 lg:self-start">
              <h2 data-reveal className={`${h2} mb-6`}>Desarrollo responsable y sostenible</h2>
              <p data-reveal className={body}>
                Creemos que el desarrollo inmobiliario no debe estar reñido con la conservación del entorno. Aplicamos un enfoque responsable y sostenible en cada proyecto, garantizando armonía entre crecimiento económico, bienestar social y respeto ambiental.
              </p>
            </div>
            <ul className="lg:col-span-7">
              {compromisos.map(c => (
                <li key={c.titulo} data-reveal="fade" className="border-t border-[var(--color-pf-navy)]/20 py-7">
                  <h3 className="mb-2 font-serif text-[24px] leading-[1.25] text-[var(--color-pf-navy)]">{c.titulo}</h3>
                  <p className={`${body} max-w-[62ch]`}>{c.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Asesores */}
        <section className="relative z-20 bg-[var(--color-pf-beige-light)] px-6 py-[clamp(88px,11vw,168px)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto max-w-[1200px]">
            <h2 data-reveal className={h2}>Alguien que conoce cada lote</h2>
            <p data-reveal className={`${body} mt-6 max-w-[65ch]`}>
              Contamos con un equipo de asesores comerciales, ingenieros y arquitectos, abogados, profesionales en administración y finanzas, técnicos de campo y especialistas en sostenibilidad.
            </p>
            <ul className="mt-14 border-b border-[var(--color-pf-navy)]/20">
              {asesores.map(a => {
                const foto = retrato(a);
                return (
                  <li key={a.id} data-reveal="fade" className="flex flex-col gap-4 border-t border-[var(--color-pf-navy)]/20 py-7 sm:flex-row sm:items-center sm:gap-8">
                    {foto && <Image src={foto} alt={a.nombre} width={96} height={96} className="size-24 rounded-full object-cover" />}
                    <div className="flex-1">
                      <h3 className="font-serif text-[clamp(26px,2.6vw,36px)] leading-[1.15] text-[var(--color-pf-navy)]">{a.rol}</h3>
                      <p className="mt-1 text-[16px] text-[var(--color-pf-dark)]/85">{a.nombre}</p>
                    </div>
                    <Link href={a.whatsapp || "/contacto"} target={a.whatsapp ? "_blank" : "_self"} rel="noopener noreferrer" className={`self-start py-2 text-[16px] sm:self-center ${textLink}`}>
                      Escribir por WhatsApp
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

