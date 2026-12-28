"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const PAGES = [
  ["Proyectos", "/proyectos"],
  ["Nosotros", "/nosotros"],
  ["Cómo comprar", "/como-comprar"],
  ["Novedades", "/novedades"],
  ["Contacto", "/contacto"],
];

export default function Footer() {
  const [config, setConfig] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/site-config")
      .then(r => r.json())
      .then(setConfig)
      .catch(console.error);
  }, []);

  const email = (config.contacto_email || "promotorafullcartera.arizona@gmail.com").toLowerCase();
  const telefono = config.contacto_telefono || "(+57) 324 6425561";
  // A network left as "#" in the admin has no page yet, so it is not linked.
  const redes = [
    ["WhatsApp", config.social_whatsapp],
    ["Instagram", config.social_instagram],
    ["Facebook", config.social_facebook],
  ].filter(([, url]) => url?.startsWith("http"));
  const link = "inline-block py-1.5 transition-colors hover:!text-[var(--color-pf-gold-ink)]";

  return (
    <footer data-theme="light" className="relative z-10 w-full bg-[var(--color-pf-bg)] text-[var(--color-pf-dark)]">
      <div className="mx-auto w-full max-w-[1500px] px-6 md:px-12">
        <div className="grid gap-12 border-t border-[var(--color-pf-navy)]/15 py-16 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-5">
            <Image src="/assets/real/logo.png" alt="Grupo Empresarial Promotoras Full" width={300} height={125} className="h-[72px] w-auto" />
            <p className="mt-6 max-w-[32ch] font-serif text-[22px] leading-[1.35] text-balance text-[var(--color-pf-navy)]">
              Lotes campestres para construir tu futuro en un entorno natural
            </p>
          </div>

          <nav aria-label="Pie de página" className="text-[15px] md:col-span-3">
            <ul>
              {PAGES.map(([label, href]) => (
                <li key={href}><Link href={href} className={link}>{label}</Link></li>
              ))}
            </ul>
          </nav>

          <address className="text-[15px] not-italic md:col-span-4">
            <p className="py-1.5">{(config.contacto_direccion || "TR 34 Cl 36-2, Barrio Boston, Sincelejo — Sucre").replace(" — ", ", ")}</p>
            <a href={`tel:${telefono.replace(/[^\d+]/g, "")}`} className={`${link} tabular-nums`}>{telefono}</a>
            <br />
            <a href={`mailto:${email}`} className={`${link} break-all`}>{email}</a>
            {redes.length > 0 && (
              <ul className="mt-4 flex gap-6">
                {redes.map(([label, url]) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noopener noreferrer" className={`${link} font-semibold`}>{label}</a>
                  </li>
                ))}
              </ul>
            )}
          </address>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-[var(--color-pf-navy)]/15 py-8 text-[13px] leading-relaxed text-[var(--color-pf-dark)]/75 md:flex-row md:gap-12">
          <p className="max-w-[80ch]">
            {config.footer_disclaimer || "Las imágenes y planos son una representación artística del diseño del proyecto y están sujetas a cambios sin previo aviso."}
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} Promotoras Full</p>
        </div>
      </div>
    </footer>
  );
}
