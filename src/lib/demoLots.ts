import type { LotEstado } from "@/lib/lotStatus";

/**
 * Sample availability for presentations. It only paints lots nobody has
 * confirmed yet ("consultar") and only on screen, labelled "Datos de ejemplo".
 * Nothing is written to the database, so real statuses entered in the admin
 * always win. It is on everywhere, the published site included; build with
 * NEXT_PUBLIC_DEMO_LOTES=0 to turn it off once the real statuses arrive.
 */
export const DEMO_LOTES = process.env.NEXT_PUBLIC_DEMO_LOTES !== "0";

function sample(codigo: string): LotEstado {
  let h = 2166136261;
  for (const c of codigo) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  const n = ((h ^ (h >>> 13)) >>> 0) % 100;
  return n < 56 ? "disponible" : n < 72 ? "reservado" : "vendido";
}

export function withDemoEstados<T extends { codigo: string; estado: string }>(lots: T[]): T[] {
  if (!DEMO_LOTES) return lots;
  return lots.map(l => (l.estado === "consultar" ? { ...l, estado: sample(l.codigo) } : l));
}
