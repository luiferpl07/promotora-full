export type LotEstado = "disponible" | "reservado" | "vendido" | "consultar";

export const LOT_ESTADOS: { value: LotEstado; label: string; color: string; fill: string; dot: string }[] = [
  { value: "disponible", label: "Disponible", color: "#2F9E52", fill: "#4CC473", dot: "bg-emerald-500" },
  { value: "reservado", label: "Reservado", color: "#E39A1F", fill: "#FFBE3D", dot: "bg-amber-500" },
  { value: "vendido", label: "Vendido", color: "#D43D33", fill: "#FF4B4F", dot: "bg-red-500" },
  // The lot is real but nobody has confirmed whether it is still for sale.
  { value: "consultar", label: "Consultar disponibilidad", color: "#C8A23C", fill: "#ffffff", dot: "bg-yellow-600" },
];

export function lotEstadoInfo(estado: string) {
  return LOT_ESTADOS.find(e => e.value === estado) || LOT_ESTADOS[0];
}
