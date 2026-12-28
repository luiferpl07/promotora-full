"use client";

import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ScrollBadge from "@/components/ScrollBadge";
import { useRef, useState, useEffect } from "react";
import { usePageMotion } from "@/hooks/usePageMotion";
import PageHero from "@/components/PageHero";
import { body, btnNavy, h2 } from "@/lib/ui";


export default function Contacto() {
  const container = useRef<HTMLDivElement>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [proyecto, setProyecto] = useState("");
  const [fecha, setFecha] = useState("");
  const [sent, setSent] = useState(false);
  const [proyectos, setProyectos] = useState<{nombre: string; slug: string}[]>([]);
  const [config, setConfig] = useState<Record<string,string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/projects").then(r => r.json()),
      fetch("/api/site-config").then(r => r.json()),
    ]).then(([projs, cfg]) => {
      if (Array.isArray(projs)) setProyectos(projs.filter((p: { publicado: boolean }) => p.publicado));
      setConfig(cfg);
    }).catch(console.error);
  }, []);

  usePageMotion(container, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFailed(false);
    try {
      const res = await fetch("/api/contact-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, telefono, proyecto, fechaVisita: fecha }),
      });
      if (!res.ok) throw new Error(`contact-requests ${res.status}`);
      setSent(true);
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  const field =
    "mt-2 h-12 w-full rounded-lg border border-[var(--color-pf-navy)]/30 bg-white px-4 text-[16px] text-[var(--color-pf-navy)] transition-colors hover:border-[var(--color-pf-navy)]/60 focus-visible:border-[var(--color-pf-navy)]";
  const label = "block text-[15px] font-medium text-[var(--color-pf-navy)]";

  return (
    <div ref={container} className="bg-[var(--color-pf-navy)]">
      <Navigation />
      <ScrollBadge />

      <main className="overflow-x-hidden font-sans relative z-10 text-[var(--color-pf-bg)]">

        <PageHero image="/assets/real/WhatsApp-Image-2025-08-11-at-11.27.53-AM.jpeg" title="Agenda tu" accent="visita" script="Te esperamos" />

        <section id="contacto" data-arch-edge="14" className="relative z-20 -mt-[14vh] bg-[var(--color-pf-bg)] px-6 pb-[clamp(88px,11vw,168px)] pt-[calc(14vh+4rem)] text-[var(--color-pf-dark)] md:px-12">
          <div className="mx-auto grid max-w-[1200px] items-start gap-14 lg:grid-cols-12 lg:gap-20">
            <div className="lg:col-span-6">
              <h2 data-reveal className={h2}>Ven a caminar el proyecto</h2>
              <p data-reveal className={`${body} mt-5 max-w-[50ch]`}>
                Cuéntanos cuál te interesa y un asesor te recibe en la sala de ventas o directamente en la obra.
              </p>

              {sent ? (
                <div role="status" className="mt-10 border-t border-[var(--color-pf-navy)]/20 pt-8">
                  <p className="font-serif text-[32px] leading-[1.2] text-[var(--color-pf-navy)]">Recibimos tu solicitud</p>
                  <p className={`${body} mt-3 max-w-[46ch]`}>Gracias, {nombre.split(" ")[0]}. Un asesor te llamará al {telefono} para confirmar la cita.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-10 grid gap-6">
                  <label className={label}>
                    Nombre completo
                    <input type="text" name="name" autoComplete="name" required value={nombre} onChange={e => setNombre(e.target.value)} className={field} />
                  </label>
                  <label className={label}>
                    Teléfono
                    <input type="tel" name="tel" autoComplete="tel" required value={telefono} onChange={e => setTelefono(e.target.value)} className={field} />
                  </label>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <label className={label}>
                      Proyecto que te interesa
                      <span className="relative block">
                        <select name="proyecto" required value={proyecto} onChange={e => setProyecto(e.target.value)} className={`${field} cursor-pointer appearance-none pr-10`}>
                          <option value="" disabled>Elige un proyecto</option>
                          {proyectos.map(p => (
                            <option key={p.slug} value={p.nombre}>{p.nombre}</option>
                          ))}
                        </select>
                        <svg aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                      </span>
                    </label>
                    <label className={label}>
                      Fecha de la visita
                      <input type="date" name="fecha" required value={fecha} onChange={e => setFecha(e.target.value)} className={field} />
                    </label>
                  </div>
                  {failed && (
                    <p role="alert" className="rounded-lg bg-[#F6E3DF] px-4 py-3 text-[15px] leading-[1.6] text-[#7A2418]">
                      No pudimos enviar tu solicitud. Vuelve a intentarlo o escríbenos por WhatsApp al {config.contacto_telefono || "(+57) 324 6425561"}.
                    </p>
                  )}
                  <button type="submit" disabled={submitting} className={`${btnNavy} mt-2 w-full disabled:opacity-60`}>
                    {submitting ? "Enviando…" : "Agendar visita"}
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-6">
              <div data-reveal="fade" className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[var(--color-pf-beige)]">
                <iframe
                  title="Mapa de la sala de ventas en Sincelejo"
                  src={config.contacto_mapa || "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d15764.577583626242!2d-75.3995!3d9.2985!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e5914fa6163351b%3A0xc392fa94179e8e4a!2sSincelejo%2C%20Sucre!5e0!3m2!1sen!2sco!4v1700000000000!5m2!1sen!2sco"}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <dl className="mt-8 grid gap-6 text-[16px] leading-[1.6] sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-[var(--color-pf-navy)]">Sala de ventas</dt>
                  <dd className="mt-1">{(config.contacto_direccion || "TR 34 Cl 36-2, Barrio Boston, Sincelejo — Sucre").replace(" — ", ", ")}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--color-pf-navy)]">Horario</dt>
                  <dd className="mt-1">{(config.contacto_horario || "Lunes a domingo · 8:00 a.m. — 5:00 p.m.").replace(" · ", ", ").replace(" — ", " a ")}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

