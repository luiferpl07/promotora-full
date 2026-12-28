/** Class strings shared by the public pages, so the same role always looks the same. */
const button =
  "inline-flex h-12 items-center justify-center gap-3 whitespace-nowrap rounded-full px-7 text-[15px] font-semibold transition-[background-color,color,scale] duration-200 active:scale-[0.98]";

export const btnNavy = `${button} bg-[var(--color-pf-navy)] !text-white hover:bg-[var(--color-pf-gold)] hover:!text-[var(--color-pf-navy)]`;
export const btnGold = `${button} bg-[var(--color-pf-gold)] !text-[var(--color-pf-navy)] hover:bg-white`;
export const btnLine = `${button} border border-[var(--color-pf-navy)]/40 !text-[var(--color-pf-navy)] hover:border-[var(--color-pf-navy)] hover:bg-[var(--color-pf-navy)] hover:!text-white`;

export const h2 =
  "font-serif text-[clamp(34px,4.6vw,64px)] leading-[1.08] tracking-[-0.02em] text-balance text-[var(--color-pf-navy)]";
export const body = "text-[16px] leading-[1.75] text-pretty text-[var(--color-pf-dark)]/85";
export const textLink =
  "font-semibold !text-[var(--color-pf-navy)] underline decoration-[var(--color-pf-gold)] decoration-2 underline-offset-[6px] transition-colors hover:!text-[var(--color-pf-gold-ink)]";

/** "Sincelejo, Sucre. Acceso pavimentado…" → "Sincelejo, Sucre" */
export const lugar = (texto: string) => texto.split(".")[0].trim();
