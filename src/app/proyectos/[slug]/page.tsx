"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import { withDemoEstados } from "@/lib/demoLots";
import { body, btnGold, h2, textLink } from "@/lib/ui";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import ProjectShowroom, { ShowroomLot } from "@/components/ProjectShowroom";


interface ProjectImage { url: string; tipo: string; alt: string | null; }
interface Project {
  id: string; nombre: string; slug: string; descripcion: string; descripcionLarga: string | null;
  lotes: number | null; areaDesde: number | null; reserva: string | null; planPago: string | null;
  estado: string; logo: string | null; imgHero: string | null; ubicacionTexto: string | null;
  googleMapsUrl: string | null; amenidades: string | null; publicado: boolean;
  images: ProjectImage[];
  planoUrl: string | null;
}

export default function ProjectDetail() {
  const params = useParams();
  const container = useRef<HTMLDivElement>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [lots, setLots] = useState<ShowroomLot[]>([]);

  useEffect(() => {
    fetch(`/api/projects?slug=${params.slug}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          const found = data.find(p => p.slug === params.slug);
          if (found) setProject(found);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [params.slug]);

  useEffect(() => {
    if (!project?.id) return;
    fetch(`/api/projects/${project.id}/lots`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setLots(withDemoEstados(data as ShowroomLot[])); })
      .catch(console.error);
  }, [project?.id]);

  usePageMotion(container, [project]);

  if (loading) return <div className="min-h-screen bg-[var(--color-pf-bg)] flex items-center justify-center">Cargando proyecto…</div>;
  if (!project) return <div className="min-h-screen bg-[var(--color-pf-bg)] flex items-center flex-col gap-6 justify-center">No encontramos este proyecto. <Link href="/proyectos" className={textLink}>Ver todos los proyectos</Link></div>;

  const amenidadesArr: { texto: string; foto?: string }[] = project.amenidades
    ? JSON.parse(project.amenidades).map((a: string | { texto: string; foto?: string }) => typeof a === "string" ? { texto: a } : a)
    : [];
  const galeria = project.images.filter(i => i.tipo === "galeria" || i.tipo === "amenidad");
  const masterplan = project.images.find(i => i.tipo === "masterplan");

  return (
    <div ref={container} className="bg-[var(--color-pf-bg)]">
      <Navigation customLogo={project.logo || undefined} />
      <ScrollBadge />

      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-dark)]">

        {/* 1. Hero Inmersivo */}
        <section className="relative min-h-[100vh] flex flex-col items-center justify-center pt-32 pb-24 px-8 overflow-hidden bg-[var(--color-pf-navy)]">
          <div data-parallax className="absolute inset-0 z-0">
             <div data-zoom className="absolute inset-[-10%] w-[120%] h-[120%]">
               {project.imgHero && <Image src={project.imgHero} alt={project.nombre} fill className="object-cover" priority sizes="120vw" />}
             </div>
             <div className="absolute inset-0 bg-gradient-to-b from-[var(--color-pf-navy)]/80 via-[var(--color-pf-navy)]/40 to-[var(--color-pf-navy)]/75"></div>
          </div>
          
          <div className="relative z-10 text-center w-full max-w-[1400px] mx-auto flex flex-col items-center mt-auto pb-32">
            <h1 className="font-serif text-[clamp(44px,9vw,144px)] uppercase tracking-[-0.035em] leading-[0.95] font-normal text-balance text-white">
              <span className="block overflow-hidden pt-[0.08em]"><span className="hero-title-line block">{project.nombre}</span></span>
            </h1>
            {project.ubicacionTexto && (
              <p className="mt-6 text-[17px] md:text-[19px] font-medium text-white">{project.ubicacionTexto.replace(/\.$/, "")}</p>
            )}
          </div>
        </section>

        {/* 2. Barra de Cifras Clave (Quick Stats) */}
        <section data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] border-b border-[var(--color-pf-gold)]/20 text-[var(--color-pf-navy)] pt-[calc(14vh+3rem)] pb-12 px-6">
          <dl className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-8 gap-y-8 md:flex md:justify-between">
            {[
              ["Lotes", project.lotes],
              ["Área desde", project.areaDesde && `${project.areaDesde} m²`],
              ["Reserva con", project.reserva],
              ["Plan de pago", project.planPago],
            ].filter(([, valor]) => valor).map(([nombre, valor]) => (
              <div key={nombre} data-reveal="fade">
                <dt className="text-[15px] text-[var(--color-pf-dark)]/80">{nombre}</dt>
                <dd className="mt-1 font-serif text-[clamp(26px,2.8vw,38px)] leading-[1.15] lining-nums">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 3. El Concepto (Split Screen) */}
        <section className="py-[clamp(88px,11vw,168px)] px-6 md:px-12 max-w-[1500px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-24 items-center">
            <div>
              <h2 data-reveal className={`${h2} mb-10`}>
                Conoce {project.nombre}
              </h2>
              <p data-reveal className={`${body} max-w-[45ch]`}>
                {project.descripcionLarga || project.descripcion}
              </p>
            </div>
            
            <div data-parallax className="overflow-hidden relative w-full aspect-[4/5] bg-gray-200">
               <div data-zoom className="absolute inset-[-10%] w-[120%] h-[120%]">
                 {project.imgHero && <Image src={project.imgHero} alt="Concepto" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />}
               </div>
            </div>
          </div>
        </section>

        {/* 4. Galería */}
        {galeria.length > 0 && (
          <section className="py-[clamp(80px,10vw,150px)] px-6 md:px-12 bg-[var(--color-pf-beige-light)]">
            <div className="max-w-[1400px] mx-auto mb-12">
               <h2 data-reveal className={h2}>
                  Así se verá el proyecto
               </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 max-w-[1400px] mx-auto">
              {galeria.map((img, i) => (
                <div key={i} data-parallax className={`overflow-hidden relative w-full rounded-sm ${i % 3 === 0 ? 'aspect-video md:col-span-2 md:aspect-[21/9]' : 'aspect-video'}`}>
                   <div data-zoom className="absolute inset-[-10%] w-[120%] h-[120%]">
                     <Image src={img.url} alt={img.alt || `Galería ${i}`} fill sizes="(min-width: 768px) 60vw, 100vw" className="object-cover" />
                   </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4.5 Amenidades */}
        {amenidadesArr.length > 0 && (
          <section className="py-[clamp(80px,10vw,150px)] px-6 md:px-12 bg-[var(--color-pf-beige-light)]">
            <div className="mx-auto grid max-w-[1400px] gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 data-reveal className={h2}>Amenidades</h2>
                <p data-reveal className={`${body} mt-5 max-w-[40ch]`}>Lo que incluye {project.nombre}</p>
              </div>
              <ul data-reveal="fade" className="grid gap-x-12 sm:grid-cols-2 lg:col-span-8">
                {amenidadesArr.map(am => (
                  <li key={am.texto} className="flex items-center gap-4 border-t border-[var(--color-pf-navy)]/20 py-5 font-serif text-[22px] leading-[1.25] text-[var(--color-pf-navy)]">
                    {am.foto && <Image src={am.foto} alt="" width={48} height={48} className="size-12 rounded-lg object-cover" />}
                    {am.texto}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* 5. Showroom Interactivo / Plano Maestro */}
        {project.planoUrl && lots.length > 0 ? (
          <section data-theme="light" className="mx-auto max-w-[1296px] px-4 py-[clamp(80px,10vw,150px)] md:px-12">
            <div className="mb-10">
              <h2 data-reveal className={h2}>
                Elige tu lote en {project.nombre}
              </h2>
              <p className="mt-4 max-w-[60ch] text-[16px] leading-[1.7]">
                Toca una manzana para acercarte y luego un lote para ver su forma, sus medidas y preguntar por él.
              </p>
            </div>
            <ProjectShowroom imageUrl={project.planoUrl} lots={lots} projectName={project.nombre} />
          </section>
        ) : masterplan && (
          <section className="py-[clamp(88px,11vw,168px)] px-6 md:px-12 max-w-[1200px] mx-auto text-center">
            <h2 data-reveal className={`${h2} mb-16`}>
              Plano maestro
            </h2>
            <div className="relative w-full aspect-video md:aspect-square lg:aspect-[4/3] bg-white rounded-2xl overflow-hidden border border-[var(--color-pf-navy)]/10">
              <Image src={masterplan.url} alt="Plano Maestro" fill sizes="100vw" className="object-contain p-4 md:p-8" />
            </div>
          </section>
        )}

        {/* 6. Ubicación */}
        {project.googleMapsUrl && (
          <section className={`py-[clamp(88px,11vw,168px)] px-6 md:px-12 max-w-[1200px] mx-auto text-center ${masterplan && !(project.planoUrl && lots.length > 0) ? "pt-0" : ""}`}>
              <h2 data-reveal className={`${h2} mb-16`}>
                Cómo llegar
              </h2>

              <div className="relative w-full aspect-video md:aspect-square lg:aspect-[4/3] bg-white rounded-2xl overflow-hidden border border-[var(--color-pf-navy)]/10">
                <iframe src={project.googleMapsUrl} width="100%" height="100%" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" title={`Mapa de ${project.nombre}`}></iframe>
              </div>
          </section>
        )}

        {/* 6. Call To Action Final */}
        <section data-theme="dark" className="relative overflow-hidden bg-[var(--color-pf-navy)] px-6 py-[clamp(112px,14vw,200px)] text-center text-white">
          <div className="absolute inset-0 z-0">
            {project.imgHero && <Image src={project.imgHero} alt="" fill sizes="100vw" className="object-cover" />}
            <div className="absolute inset-0 bg-[var(--color-pf-navy)]/80" />
          </div>
          <div className="relative z-10 mx-auto max-w-[860px]">
            <h2 data-reveal className="font-serif text-[clamp(40px,6vw,88px)] leading-[1.02] tracking-[-0.02em] text-balance text-white">
              ¿Deseas reservar tu lote?
            </h2>
            <p data-reveal className="mx-auto mb-10 mt-6 max-w-[46ch] text-[17px] leading-[1.7] text-balance text-white/90">
              Un asesor te explica los precios y los planes de financiación de {project.nombre}.
            </p>
            <div data-reveal="fade"><Link href="/contacto" className={btnGold}>Hablar con un asesor</Link></div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
