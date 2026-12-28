// Crea (o actualiza) el proyecto Terranova Campestre con los datos de
// promotorasfull.co/proyectos/terranova y los 317 lotes leídos del plano U-1.
// Uso: node scripts/terranova/seed.js
//
// Los lotes quedan en "consultar" y sin precio porque el plano no dice cuáles
// siguen a la venta. Si el proyecto ya tiene lotes, no los toca salvo --lotes.
const { PrismaClient } = require("@prisma/client");
const lotes = require("./lotes.json");

const A = "/assets/terranova";
const datos = {
  nombre: "Terranova Campestre",
  descripcion: "Lotes campestres en Las Palmas, a 5 minutos de Sincelejo, con luz, agua y acceso a un club de playa en Berrugas.",
  descripcionLarga:
    "Aquí puedes construir tu casa rodeado de naturaleza y con todo lo que necesitas dentro del proyecto: piscina, cancha múltiple, restobar, parque para niños y zonas verdes. Separas tu lote desde un millón de pesos, con financiación directa y sin intereses, y tienes acceso a un club de playa en Berrugas, San Onofre.",
  lotes: lotes.length,
  areaDesde: Math.floor(Math.min(...lotes.filter(l => l.area).map(l => l.area))),
  reserva: "$1.000.000",
  planPago: "Sin intereses",
  estado: "activo",
  logo: `${A}/logo.png`,
  imgHero: `${A}/porteria.webp`,
  ubicacionTexto: "Las Palmas, Sucre.",
  amenidades: JSON.stringify([
    "Piscina para adultos", "Piscina para niños", "Cancha múltiple", "Club de playa", "Restobar", "Parque de niños",
    "Parque de mascotas", "Zonas verdes", "Portería", "Vigilancia 24 horas", "Luz y agua", "Zona de reciclaje",
  ].map(texto => ({ texto }))),
  orden: 0, // el proyecto prioritario sale de primero
  publicado: true,
  planoUrl: `${A}/mapa-3d.webp`,
};
const imagenes = [
  ["porteria", "hero", "Portería de Terranova Campestre"],
  ["piscina-kiosko-aerea", "galeria", "Piscina y kiosko vistos desde el aire"],
  ["piscina", "galeria", "Piscina frente al kiosko"],
  ["zonas-verdes", "galeria", "Zonas verdes y juegos"],
  ["zona-social-aerea", "galeria", "Zona social con cancha múltiple"],
  ["parque-infantil", "galeria", "Parque infantil"],
  ["acceso", "galeria", "Vía de acceso y locales"],
];

(async () => {
  const prisma = new PrismaClient();
  try {
    const p = await prisma.project.upsert({ where: { slug: "terranova" }, update: datos, create: { slug: "terranova", ...datos } });
    const existentes = await prisma.projectLot.count({ where: { projectId: p.id } });
    await prisma.$transaction([
      prisma.projectImage.deleteMany({ where: { projectId: p.id, url: { startsWith: `${A}/` } } }),
      prisma.projectImage.createMany({ data: imagenes.map(([f, tipo, alt], orden) => ({ projectId: p.id, url: `${A}/${f}.webp`, tipo, alt, orden })) }),
      ...(existentes === 0 || process.argv.includes("--lotes")
        ? [
            prisma.projectLot.deleteMany({ where: { projectId: p.id } }),
            prisma.projectLot.createMany({ data: lotes.map(l => ({ projectId: p.id, codigo: l.codigo, area: l.area, geometry: JSON.stringify(l.geometry), estado: "consultar" })) }),
          ]
        : []),
    ]);
    console.log(p.id, await prisma.projectLot.count({ where: { projectId: p.id } }), "lotes");
  } finally {
    await prisma.$disconnect();
  }
})().catch(e => { console.error(e); process.exit(1); });
