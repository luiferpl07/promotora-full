"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { DUR, EASE, prefersReducedMotion } from "@/lib/motion";
import { DEMO_LOTES } from "@/lib/demoLots";
import { LOT_ESTADOS, lotEstadoInfo } from "@/lib/lotStatus";
import { Camera, FrameSize, MapDetail, MapScene, clampCamera, flightPath, minZoom, toMap, toScreen } from "@/lib/mapScene";
import { LotPoint, parseLotCode, parseLotGeometry, polygonArea, polygonCentroid, polygonPoints } from "@/lib/lotGeometry";

export interface ShowroomLot {
  id: string;
  codigo: string;
  geometry: string; // JSON array of [x,y] in percent of the plano image
  area: number | null;
  precio: number | null;
  estado: string;
}

interface Lot extends ShowroomLot {
  pts: LotPoint[];
  center: LotPoint;
  manzana: string | null;
  numero: string;
}

interface Bounds { x0: number; y0: number; x1: number; y1: number }

const DRAG_THRESHOLD_PX = 6;
/** Smallest height, on screen, at which a lot still has room for its number. */
const LOT_LABEL_MIN_PX = 26;
/** Zooming by hand past this opens the block in the middle of the screen. */
const ZONE_ZOOM = 1.9;
const CARD_WIDTH_PX = 336;
const CARD_WIDTH_SHORT_PX = 288;
/** Below this width a lot's number goes under its dot instead of beside it. */
const LOT_LABEL_WIDE_PX = 58;
/** Footprint of a block label, with a little air around it. */
const ZONE_LABEL = { w: 56, h: 32 };
/** On a phone held sideways only the letter fits. */
const ZONE_LABEL_COMPACT = { w: 26, h: 22 };
const COMPACT_BELOW_PX = 1000;
/** A frame this low is a phone held sideways. */
const SHORT_PX = 500;
const UPRIGHT_PHONE = "(pointer: coarse) and (max-width: 767px) and (orientation: portrait)";
// The minimum width keeps an open keyboard from passing for a turned phone.
const SIDEWAYS_PHONE = "(pointer: coarse) and (min-width: 480px) and (max-height: 500px) and (orientation: landscape)";
/** How long the camera "shutter" stays open during a flight, in seconds. */
const SHUTTER = 0.022;
const BLUR_STEPS = 7;
const FADE_MS = 240;
/** Closer and slightly turned: where the camera comes from the first time. */
const ENTRY = { k: 1.5, r: -0.2 };

const precioFmt = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const areaFmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const metrosFmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

const optimized = (url: string, width: number) =>
  url.startsWith("/") ? `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75` : url;

const normalize = (text: string) => text.toLowerCase().replace(/[\s-]/g, "").replace(/^lote/, "");

function boundsOf(points: LotPoint[]): Bounds {
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Width of a lot on screen, in map units, once the map is turned by `r`. */
function layoutWidth(points: LotPoint[], aspect: number, r: number) {
  const xs = points.map(([x, y]) => (x / 100) * Math.cos(r) - (y / 100) * aspect * Math.sin(r));
  return Math.max(...xs) - Math.min(...xs);
}

/** Turn (radians) that lays a block along the frame, and its size once turned. */
function layouts(points: LotPoint[], aspect: number) {
  const pts = points.map(([x, y]) => [x / 100, (y / 100) * aspect]);
  const at = (r: number) => {
    const c = Math.cos(r), n = Math.sin(r);
    const xs = pts.map(([x, y]) => x * c - y * n), ys = pts.map(([x, y]) => x * n + y * c);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const u = (x0 + x1) / 2, v = (y0 + y1) / 2;
    return { r, w: x1 - x0, h: y1 - y0, x: u * c + v * n, y: -u * n + v * c };
  };
  let best = at(0);
  for (let deg = -45; deg < 45; deg++) {
    const option = at((deg * Math.PI) / 180);
    if (option.w * option.h < best.w * best.h) best = option;
  }
  return [best, at(best.r > 0 ? best.r - Math.PI / 2 : best.r + Math.PI / 2)];
}

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const ICON = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  shrink: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
};

const control =
  "flex items-center justify-center bg-white text-[var(--color-pf-navy)] shadow-[0_1px_3px_rgba(22,32,58,0.25)] transition-colors hover:bg-[var(--color-pf-beige-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50";

function useMedia(query: string) {
  const subscribe = useCallback((notify: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/** Android can turn the screen by itself; elsewhere the map asks for the turn. */
async function turnScreen() {
  try {
    await document.documentElement.requestFullscreen();
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
  } catch { /* not supported: the invitation to turn the phone stays */ }
}

function TurnPhone({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
      <g className="map-turn">
        <rect x="15" y="7" width="18" height="34" rx="4" />
        <path d="M22 36.5h4" />
      </g>
    </svg>
  );
}

/** The lot as it was surveyed: its real outline with the length of every side. */
function LotOutline({ lot, aspect }: { lot: Lot; aspect: number }) {
  const W = 272, H = 168, PAD = 30;
  const onMap = lot.pts.map(([x, y]) => [x, y * aspect] as LotPoint);
  // Drawn level with its longest side: here only the proportions matter, not
  // how the lot happens to be turned on the map.
  let longest = 0, tilt = 0;
  onMap.forEach(([x1, y1], i) => {
    const [x2, y2] = onMap[(i + 1) % onMap.length];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length > longest) { longest = length; tilt = Math.atan2(y2 - y1, x2 - x1); }
  });
  if (tilt > Math.PI / 2) tilt -= Math.PI;
  if (tilt <= -Math.PI / 2) tilt += Math.PI;
  const cos = Math.cos(-tilt), sin = Math.sin(-tilt);
  const flat = onMap.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos] as LotPoint);
  const b = boundsOf(flat);
  const s = Math.min((W - PAD * 2) / (b.x1 - b.x0), (H - PAD * 2) / (b.y1 - b.y0));
  const ox = (W - (b.x1 - b.x0) * s) / 2, oy = (H - (b.y1 - b.y0) * s) / 2;
  const pts = flat.map(([x, y]) => [(x - b.x0) * s + ox, (y - b.y0) * s + oy] as LotPoint);
  const metersPerUnit = lot.area ? Math.sqrt(lot.area / polygonArea(flat)) : null;
  const [cx, cy] = polygonCentroid(pts);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Forma del lote ${lot.numero}`}>
      <polygon points={polygonPoints(pts)} fill="#8C9A4B" fillOpacity="0.22" stroke="var(--color-pf-navy)" strokeWidth="1.25" strokeLinejoin="round" pathLength={1} className="map-draw" />
      {metersPerUnit && pts.map(([x1, y1], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length];
        const [ax, ay] = flat[i];
        const [bx, by] = flat[(i + 1) % flat.length];
        const length = Math.hypot(bx - ax, by - ay) * metersPerUnit;
        if (length < 4) return null;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        let nx = y2 - y1, ny = x1 - x2;
        const n = Math.hypot(nx, ny);
        nx /= n; ny /= n;
        if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
        let angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        if (angle > 90) angle -= 180;
        if (angle <= -90) angle += 180;
        const tx = mx + nx * 11, ty = my + ny * 11;
        return (
          <text key={i} x={tx} y={ty} transform={`rotate(${angle} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="central" className="fill-[var(--color-pf-dark)] text-[11px] tabular-nums" fillOpacity="0.75">
            {metrosFmt.format(Math.round(length * 2) / 2)} m
          </text>
        );
      })}
    </svg>
  );
}

export default function ProjectShowroom({
  imageUrl,
  lots: rawLots,
  projectName,
}: {
  imageUrl: string;
  lots: ShowroomLot[];
  projectName: string;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pictureRef = useRef<HTMLDivElement>(null);
  const shapesRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const scene = useRef<MapScene | null>(null);
  const view = useRef<Camera>({ x: 0.5, y: 0.25, k: 1, r: 0 });
  const size = useRef<FrameSize>({ w: 0, h: 0, sw: 0 });
  const nativeWidth = useRef(6144);
  const tween = useRef<gsap.core.Tween | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, startY: 0, dragging: false, suppressClick: false, pinch: 0 });
  const started = useRef(false);
  const inView = useRef(false);
  /** Frame size the camera was last fitted to. */
  const fitted = useRef({ w: 0, h: 0 });
  const refit = useRef(() => {});
  /** Left full screen by turning the phone back: the page has to find the map again. */
  const returning = useRef(false);

  const [aspect, setAspect] = useState<number | null>(null);
  const [zone, setZone] = useState<string | null>(null);
  /** Status picked in the legend; the other lots lose their color. */
  const [only, setOnly] = useState<string | null>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  /** The camera is flying: names and lots step aside until it lands. */
  const [flying, setFlying] = useState(true);
  const [rendered, setRendered] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [narrowLots, setNarrowLots] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const upright = useMedia(UPRIGHT_PHONE);
  /** Chose to keep the phone upright. */
  const [stayUpright, setStayUpright] = useState(false);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);

  const lots = useMemo<Lot[]>(() => rawLots.flatMap(lot => {
    const pts = parseLotGeometry(lot.geometry);
    if (pts.length < 3) return [];
    return [{ ...lot, pts, center: polygonCentroid(pts), ...parseLotCode(lot.codigo) }];
  }), [rawLots]);

  const zones = useMemo(() => {
    const groups = new Map<string, Lot[]>();
    lots.forEach(lot => {
      if (lot.manzana) groups.set(lot.manzana, [...(groups.get(lot.manzana) ?? []), lot]);
    });
    return [...groups].map(([name, members]) => {
      const bounds = boundsOf(members.flatMap(m => m.pts));
      return { name, members, count: members.length, free: members.filter(m => m.estado === "disponible").length, bounds, center: [(bounds.x0 + bounds.x1) / 2, (bounds.y0 + bounds.y1) / 2] as LotPoint };
    }).sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name));
  }, [lots]);

  /** Place of each lot within its block, so they light up one after another. */
  const order = useMemo(() => new Map(zones.flatMap(z => z.members.map((m, i) => [m.id, i] as const))), [zones]);

  const hasEstados = useMemo(() => lots.some(l => l.estado !== "consultar"), [lots]);

  /** What the legend counts: the open block, or every lot if there are no blocks. */
  const estados = useMemo(() => {
    const shown = zones.length ? lots.filter(l => l.manzana === zone) : lots;
    return LOT_ESTADOS.filter(e => e.value !== "consultar")
      .map(e => ({ ...e, count: shown.filter(l => l.estado === e.value).length }))
      .filter(e => e.count > 0);
  }, [lots, zone, zones]);

  const typicalHeight = useMemo(() => {
    const heights = lots.map(l => { const b = boundsOf(l.pts); return b.y1 - b.y0; }).sort((a, b) => a - b);
    return heights[Math.floor(heights.length / 8)] ?? 5;
  }, [lots]);

  const compact = stageWidth > 0 && stageWidth < COMPACT_BELOW_PX;

  // Narrow blocks sit closer together than their labels are wide, so a label
  // that would touch a neighbour slides up or down within its own block.
  const labelShift = useMemo(() => {
    const shift = new Map<string, number>();
    if (!stageWidth || !aspect) return shift;
    const label0 = compact ? ZONE_LABEL_COMPACT : ZONE_LABEL;
    const labels = zones.map(z => ({
      name: z.name,
      x: (z.center[0] / 100) * stageWidth,
      y: (z.center[1] / 100) * stageWidth * aspect,
      room: Math.max(0, (((z.bounds.y1 - z.bounds.y0) / 100) * stageWidth * aspect - label0.h) / 2),
      dy: 0,
    })).sort((a, b) => a.x - b.x);
    // A few rounds, so neighbours can share the move instead of one doing it all.
    for (let round = 0; round < 6; round++) {
      labels.forEach(label => {
        const cost = (dy: number) => labels.reduce((sum, o) => o === label ? sum : sum
          + Math.max(0, label0.w - Math.abs(o.x - label.x)) * Math.max(0, label0.h - Math.abs(o.y + o.dy - label.y - dy)), 0) + Math.abs(dy) * 0.5;
        for (let d = -label.room; d <= label.room; d += 2) {
          if (cost(d) < cost(label.dy)) label.dy = d;
        }
      });
    }
    labels.forEach(l => shift.set(l.name, l.dy));
    return shift;
  }, [aspect, compact, stageWidth, zones]);

  const selected = lots.find(l => l.id === selectedId) ?? null;

  const matches = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return lots
      .filter(l => normalize(l.numero).startsWith(q))
      .sort((a, b) => a.numero.length - b.numero.length || a.numero.localeCompare(b.numero, "es", { numeric: true }))
      .slice(0, 6);
  }, [lots, query]);

  useEffect(() => {
    fetch("/api/site-config").then(r => r.json()).then(cfg => {
      if (cfg.social_whatsapp) setWhatsapp(cfg.social_whatsapp);
    }).catch(() => {});
  }, []);

  const maxZoom = useCallback(() => Math.max(3, (nativeWidth.current / (size.current.sw || 1)) * 1.6), []);

  /** Lines the lots and names up with the camera. They keep their own size at any zoom. */
  const placeOverlay = useCallback(() => {
    const v = view.current, s = size.current;
    if (!s.sw || !shapesRef.current) return;
    const c = Math.cos(v.r) * v.k, n = Math.sin(v.r) * v.k;
    const [ox, oy] = toScreen(v, s, 0, 0);
    const matrix = `matrix(${c},${n},${-n},${c},${ox},${oy})`;
    shapesRef.current.style.transform = matrix;
    shapesRef.current.style.setProperty("--inv", String(1 / v.k));
    pictureRef.current!.style.transform = matrix;
    const ratio = (pictureRef.current!.offsetHeight || 1) / s.sw;
    labelsRef.current!.querySelectorAll<HTMLElement>("[data-at]").forEach(el => {
      const [px, py] = el.dataset.at!.split(",").map(Number);
      const [x, y] = toScreen(v, s, px / 100, (py / 100) * ratio);
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
  }, []);

  const apply = useCallback(() => {
    if (!size.current.sw || !aspect) return;
    clampCamera(view.current, size.current, aspect, maxZoom());
    scene.current?.draw([view.current]);
    scene.current?.prefetch(view.current);
    placeOverlay();
    setZoomed(view.current.k > 1.08);
  }, [aspect, maxZoom, placeOverlay]);

  // Names and lots mount when the camera lands, so they need their place then.
  useLayoutEffect(() => { placeOverlay(); });

  /**
   * Moves the camera. A `quiet` move is a small adjustment that carries names
   * and lots along; otherwise they fade first, the camera flies with motion
   * blur, and they come back once it has landed.
   */
  const fly = useCallback((target: Camera, { quiet = false, duration = DUR.m, from, onArrive }: { quiet?: boolean; duration?: number; from?: Camera; onArrive?: () => void } = {}) => {
    if (!aspect) return;
    const to = { ...target };
    clampCamera(to, size.current, aspect, maxZoom());
    tween.current?.kill();
    scene.current?.prefetch(to);
    const land = () => { view.current = to; apply(); setFlying(false); onArrive?.(); };
    if (prefersReducedMotion()) { land(); return; }
    const start = { ...(from ?? view.current) };
    const path = flightPath(start, to, size.current);
    const ease = gsap.parseEase(quiet ? EASE.inOut : "power2.inOut");
    const p = { t: 0 };
    if (!quiet) setFlying(true);
    if (from) { view.current = start; scene.current?.draw([start]); }
    tween.current = gsap.to(p, {
      t: 1, duration, ease: "none", delay: quiet || from ? 0 : FADE_MS / 1000, onComplete: land,
      onUpdate: () => {
        view.current = path(ease(p.t));
        if (quiet) { scene.current?.draw([view.current]); placeOverlay(); return; }
        if (scene.current) {
          scene.current.draw(Array.from({ length: BLUR_STEPS }, (_, i) => path(ease(Math.max(0, p.t - ((SHUTTER / duration) * (BLUR_STEPS - 1 - i)) / BLUR_STEPS)))));
        } else placeOverlay();
      },
    });
  }, [apply, aspect, maxZoom, placeOverlay]);

  /** The view that shows a whole block, turned to make the most of the frame. */
  const frameZone = useCallback((points: LotPoint[]): Camera => {
    const { w, h, sw } = size.current;
    // Room for the search bar above and the legend below.
    const bars = h < SHORT_PX ? 124 : 170;
    const [a, b] = layouts(points, aspect!).map(l => ({ ...l, k: Math.min((w * 0.86) / (l.w * sw), (h - bars) / (l.h * sw)) }));
    const pick = b.k > a.k * 1.08 ? b : a;
    // On a phone a long block does not fit with readable lots: it opens closer and is panned.
    const readable = (LOT_LABEL_MIN_PX * 1.25) / ((typicalHeight / 100) * aspect! * sw);
    // Small blocks stop where the picture still has detail to show.
    const crisp = (nativeWidth.current * 1.25) / sw;
    return { x: pick.x, y: pick.y, r: pick.r, k: Math.max(Math.min(pick.k, crisp), readable) };
  }, [aspect, typicalHeight]);

  const overviewCamera = useCallback((): Camera => {
    const b = boundsOf(lots.flatMap(l => l.pts));
    return { x: (b.x0 + b.x1) / 200, y: ((b.y0 + b.y1) / 200) * aspect!, k: 1, r: 0 };
  }, [aspect, lots]);

  /** After moving by hand, the block under the middle of the screen is the open one. */
  const followCenter = useCallback(() => {
    const v = view.current;
    if (!aspect) return;
    if (v.k < ZONE_ZOOM && Math.abs(v.r) < 0.01) { setZone(null); return; }
    const cx = v.x * 100, cy = (v.y / aspect) * 100;
    const inside = zones.find(z => cx >= z.bounds.x0 && cx <= z.bounds.x1 && cy >= z.bounds.y0 && cy <= z.bounds.y1);
    if (inside) setZone(inside.name);
  }, [aspect, zones]);

  const overview = useCallback(() => {
    if (!lots.length) return;
    setSelectedId(null);
    setOnly(null);
    fly(overviewCamera(), { duration: 1.3, onArrive: () => setZone(null) });
  }, [fly, lots, overviewCamera]);

  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    const v = view.current, s = size.current;
    if (!aspect || flying) return;
    tween.current?.kill();
    const k = Math.min(maxZoom(), v.k * factor);
    // Pulling all the way out of a turned block means going back to the whole map.
    if (Math.abs(v.r) > 0.01 && k < minZoom(s, aspect, v.r)) { overview(); return; }
    const [mx, my] = toMap(v, s, sx, sy);
    v.k = k;
    const [nx, ny] = toMap(v, s, sx, sy);
    v.x += mx - nx;
    v.y += my - ny;
    apply();
    followCenter();
  }, [apply, aspect, flying, followCenter, maxZoom, overview]);

  const stepZoom = (factor: number) => {
    const v = view.current;
    if (flying || !aspect) return;
    if (factor < 1 && Math.abs(v.r) > 0.01 && v.k * factor < minZoom(size.current, aspect, v.r)) { overview(); return; }
    fly({ ...v, k: v.k * factor }, { quiet: true, duration: 0.6, onArrive: followCenter });
  };

  /** Lots too narrow for a number beside the dot get it underneath. */
  const measureLots = (members: Lot[], r: number) => {
    const widths = members.map(m => layoutWidth(m.pts, aspect!, r) * size.current.sw * view.current.k).sort((a, b) => a - b);
    setNarrowLots(widths[Math.floor(widths.length / 4)] < LOT_LABEL_WIDE_PX);
  };

  const openZone = (target: { name: string; members: Lot[] }) => {
    if (flying) return;
    const to = frameZone(target.members.flatMap(m => m.pts));
    const far = view.current.k < ZONE_ZOOM;
    setSelectedId(null);
    setOnly(null);
    setHovered(null);
    fly(to, {
      duration: far ? 1.5 : 1.15,
      onArrive: () => {
        measureLots(target.members, to.r);
        setZone(target.name);
      },
    });
  };

  const stepZone = (step: number) => {
    const i = zones.findIndex(z => z.name === zone);
    openZone(zones[(i + step + zones.length) % zones.length]);
  };

  /** What the lot card leaves free: it opens at the side, or from below on an upright phone. */
  const cardRoom = () => {
    const { w, h } = size.current;
    const short = h < SHORT_PX, side = w >= 768 || short;
    return { side, short, left: side ? (short ? CARD_WIDTH_SHORT_PX : CARD_WIDTH_PX) + 32 : 0, bottom: side ? 0 : h * 0.45 };
  };

  /** The same view, moved just enough for the card not to cover the lot. */
  const beside = (lot: Lot, v: Camera): Camera => {
    const { w, h } = size.current;
    const { side, short, left, bottom } = cardRoom();
    const [sx, sy] = toScreen(v, size.current, lot.center[0] / 100, (lot.center[1] / 100) * aspect!);
    const tx = Math.min(w - 90, Math.max(left + (side ? 90 : 60), sx)), ty = Math.min(h - bottom - 60, Math.max(short ? 80 : 110, sy));
    const [mx, my] = toMap(v, size.current, w / 2 + sx - tx, h / 2 + sy - ty);
    return { ...v, x: mx, y: my };
  };

  const selectLot = (lot: Lot, travel = false) => {
    const { w, h } = size.current;
    if (!aspect) return;
    const { left, bottom } = cardRoom();
    const x = lot.center[0] / 100, y = (lot.center[1] / 100) * aspect;
    const show = () => { setZone(lot.manzana); setSelectedId(lot.id); };
    const block = zones.find(z => z.name === lot.manzana);
    if (travel && block && lot.manzana !== zone) {
      const to = frameZone(block.members.flatMap(m => m.pts));
      setSelectedId(null);
      setOnly(null);
      fly(beside(lot, to), { duration: 1.5, onArrive: () => { measureLots(block.members, to.r); show(); } });
      return;
    }
    show();
    const [sx, sy] = toScreen(view.current, size.current, x, y);
    if (sx < left + 50 || sx > w - 24 || sy < 64 || sy > h - bottom - 24) fly(beside(lot, view.current), { quiet: true });
  };

  const pickResult = (lot: Lot) => {
    setQuery("");
    setSearching(false);
    searchRef.current?.blur();
    selectLot(lot, true);
  };

  // Stage size: at zoom 1 the picture covers the whole frame, like a map does.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !aspect) return;
    const measure = () => {
      // Not getBoundingClientRect: that one shrinks while the map grows to full screen.
      const w = box.clientWidth, h = box.clientHeight;
      if (!w || !h) return;
      const sw = Math.max(w, h / aspect);
      size.current = { w, h, sw };
      setStageWidth(sw);
      for (const layer of [pictureRef.current!, shapesRef.current!]) {
        layer.style.width = `${sw}px`;
        layer.style.height = `${sw * aspect}px`;
      }
      scene.current?.resize(size.current);
      // It waits where the first flight starts, so entering the page never jumps.
      if (!started.current) { started.current = true; view.current = { ...overviewCamera(), ...ENTRY }; }
      apply();
      // A real change of frame (full screen, a turned phone), not the browser bar hiding.
      const last = fitted.current;
      if (Math.abs(last.w - w) < 80 && Math.abs(last.h - h) < 80) return;
      const first = !last.w;
      fitted.current = { w, h };
      if (!first) requestAnimationFrame(() => refit.current());
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [aspect, apply, overviewCamera]);

  // The WebGL picture. Until it is ready, or without WebGL, the <img> shows.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !aspect) return;
    const phone = window.matchMedia("(pointer: coarse)").matches;
    const current = MapScene.create(canvas, aspect, phone ? 12 : 28);
    if (!current) return;
    scene.current = current;
    let alive = true;
    const onLost = (e: Event) => { e.preventDefault(); scene.current = null; setRendered(false); placeOverlay(); };
    canvas.addEventListener("webglcontextlost", onLost);
    (async () => {
      // A project may bring close-up pictures of its own: <map>/detalle.json next to <map>.webp.
      const folder = imageUrl.replace(/\.\w+$/, "");
      const detail: MapDetail | null = imageUrl.startsWith("/assets/")
        ? await fetch(`${folder}/detalle.json`).then(r => (r.ok ? r.json() : null)).catch(() => null)
        : null;
      if (!alive) return;
      if (detail) { nativeWidth.current = detail.width; current.setDetail(detail, folder); }
      const base = detail ? `${folder}/${detail.base}` : imageUrl;
      await current.load(phone || !detail ? optimized(base, phone ? 1920 : 3840) : base);
      if (!alive) return;
      current.resize(size.current);
      current.draw([view.current]);
      setRendered(true);
    })().catch(() => {});
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", onLost);
      current.destroy();
      if (scene.current === current) scene.current = null;
    };
  }, [aspect, imageUrl, placeOverlay]);

  // First sight of the map: the camera comes down onto it, then the names appear.
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !aspect || arrived) return;
    let fallback = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      const enter = () => {
        io.disconnect();
        setArrived(true);
        const home = overviewCamera();
        fly(home, { duration: 1.9, from: { ...home, ...ENTRY } });
      };
      window.clearTimeout(fallback);
      if (rendered) enter();
      else fallback = window.setTimeout(enter, 6000);
    }, { threshold: 0.35 });
    io.observe(box);
    return () => { io.disconnect(); window.clearTimeout(fallback); };
  }, [arrived, aspect, fly, overviewCamera, rendered]);

  // Going full screen or turning the phone gives what is open the new space.
  useEffect(() => {
    refit.current = () => {
      if (!arrived || !aspect) return;
      const open = zones.find(z => z.name === zone);
      const to = open ? frameZone(open.members.flatMap(m => m.pts)) : overviewCamera();
      fly(open && selected ? beside(selected, to) : to, { quiet: true, duration: 0.7, onArrive: () => { if (open) measureLots(open.members, to.r); } });
    };
  });

  const toggleFull = () => {
    setFull(!full);
    if (full) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    else if (upright) turnScreen();
  };

  // Turning the phone opens the map over the whole screen; turning it back closes it.
  useEffect(() => {
    const sideways = window.matchMedia(SIDEWAYS_PHONE), up = window.matchMedia(UPRIGHT_PHONE);
    const leave = () => setFull(was => { if (was) returning.current = true; return false; });
    const onSideways = () => { if (sideways.matches && inView.current) setFull(true); };
    const onUpright = () => { if (up.matches) leave(); };
    const onScreen = () => { if (!document.fullscreenElement) leave(); };
    sideways.addEventListener("change", onSideways);
    up.addEventListener("change", onUpright);
    document.addEventListener("fullscreenchange", onScreen);
    return () => {
      sideways.removeEventListener("change", onSideways);
      up.removeEventListener("change", onUpright);
      document.removeEventListener("fullscreenchange", onScreen);
    };
  }, []);

  useEffect(() => {
    if (full || !returning.current) return;
    returning.current = false;
    const t = window.setTimeout(() => outerRef.current?.scrollIntoView({ block: "center" }), 150);
    return () => window.clearTimeout(t);
  }, [full]);

  // The page keeps its scroll: the wheel only zooms with Ctrl/Cmd (which is
  // also what a trackpad pinch sends) or when the map is full screen.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      if (!full && !e.ctrlKey && !e.metaKey) return;
      if ((e.target as HTMLElement).closest("[data-map-panel]")) return;
      e.preventDefault();
      e.stopPropagation();
      const r = box.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016)), e.clientX - r.left, e.clientY - r.top);
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [full, zoomAt]);

  // The site's scroll badge is fixed over the left edge, exactly where the
  // lot card opens, so it steps aside while the map is on screen.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(([entry]) => { inView.current = entry.isIntersecting; root.toggleAttribute("data-map-in-view", entry.isIntersecting); }, { rootMargin: "-96px 0px -20% 0px" });
    io.observe(box);
    return () => { io.disconnect(); root.removeAttribute("data-map-in-view"); };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-map-full", full);
    return () => root.removeAttribute("data-map-full");
  }, [full]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (searching) setSearching(false);
      else if (selectedId) setSelectedId(null);
      else if (full) setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, searching, selectedId]);

  useEffect(() => () => { tween.current?.kill(); }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (flying || e.button !== 0 || (e.target as HTMLElement).closest("[data-map-panel]")) return;
    tween.current?.kill();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { startX: e.clientX, startY: e.clientY, dragging: false, suppressClick: false, pinch: 0 };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    const g = gesture.current;
    const box = boxRef.current!;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const r = box.getBoundingClientRect();
      if (g.pinch) zoomAt(dist / g.pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      g.pinch = dist;
      g.suppressClick = true;
      return;
    }
    if (!g.dragging) {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_THRESHOLD_PX) return;
      // Capturing only once it is a real drag keeps plain clicks on lots native.
      g.dragging = true;
      g.suppressClick = true;
      box.setPointerCapture(e.pointerId);
    }
    const v = view.current, s = size.current;
    const [ax, ay] = toMap(v, s, last.x, last.y), [bx, by] = toMap(v, s, e.clientX, e.clientY);
    v.x += ax - bx;
    v.y += ay - by;
    apply();
  };

  const onPointerEnd = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (gesture.current.dragging) followCenter();
    gesture.current.dragging = false;
    gesture.current.pinch = 0;
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (gesture.current.suppressClick && !(e.target as HTMLElement).closest("[data-map-panel]")) {
      e.stopPropagation();
      e.preventDefault();
    }
    gesture.current.suppressClick = false;
  };

  const onLotClick = (lot: Lot) => {
    const target = zones.find(z => z.name === lot.manzana);
    if (flying) return;
    if (target && target.name !== zone) openZone(target);
    else selectLot(lot);
  };

  const whatsappHref = (() => {
    if (!whatsapp || !selected) return null;
    const detalle = [selected.manzana && `manzana ${selected.manzana}`, selected.area && `${areaFmt.format(selected.area)} m²`].filter(Boolean).join(", ");
    const msg = `Hola, quiero información del lote ${selected.numero}${detalle ? ` (${detalle})` : ""} de ${projectName}.`;
    return `${whatsapp}${whatsapp.includes("?") ? "&" : "?"}text=${encodeURIComponent(msg)}`;
  })();

  const estado = selected ? lotEstadoInfo(selected.estado) : null;
  const openLots = zone ? lots.filter(l => l.manzana === zone) : zones.length ? [] : lots;
  const hoveredZone = hovered ? zones.find(z => z.name === hovered)?.name ?? lots.find(l => l.id === hovered)?.manzana ?? null : null;

  return (
    // The outer box keeps its place on the page while the map is full screen.
    <div ref={outerRef} className="relative h-[min(72svh,620px)] w-full short:h-[92svh]">
    <div
      ref={boxRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}
      className={`overflow-hidden bg-[#56692f] text-left select-none ${full ? "map-grow fixed inset-0 z-[100]" : "absolute inset-0 rounded-2xl"} ${zoomed ? "cursor-grab active:cursor-grabbing" : ""}`}
      // At the overview a finger still scrolls the page; once zoomed in, it moves the map.
      style={{ touchAction: full || zoomed ? "none" : "pan-y" }}
      role="group"
      aria-label={`Mapa de lotes de ${projectName}`}
    >
      <div ref={pictureRef} className={`absolute left-0 top-0 origin-top-left ${rendered ? "invisible" : ""}`}>
        <img
          ref={img => { if (img?.complete && img.naturalWidth && !aspect) setAspect(img.naturalHeight / img.naturalWidth); }}
          src={optimized(imageUrl, 1920)}
          onLoad={e => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)}
          alt={`Vista aérea de ${projectName} con sus manzanas y lotes`}
          className="absolute inset-0 h-full w-full"
          draggable={false}
        />
      </div>
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full ${rendered ? "" : "invisible"}`} aria-hidden="true" />

      <div className={`absolute inset-0 transition-[opacity,visibility] duration-[240ms] ${flying ? "invisible opacity-0" : ""}`}>
        <div ref={shapesRef} className="absolute left-0 top-0 origin-top-left">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            {zone && (
              <>
                <mask id="map-open-block" maskUnits="userSpaceOnUse" x="-50" y="-50" width="200" height="200">
                  <rect x="-50" y="-50" width="200" height="200" fill="#fff" />
                  {openLots.map(lot => <polygon key={lot.id} points={polygonPoints(lot.pts)} fill="#000" stroke="#000" vectorEffect="non-scaling-stroke" style={{ strokeWidth: "calc(5px * var(--inv, 1))" }} />)}
                </mask>
                <rect x="-50" y="-50" width="200" height="200" fill="#0E1730" fillOpacity="0.28" mask="url(#map-open-block)" className="map-fade" />
              </>
            )}
            {lots.map(lot => {
              const isSelected = lot.id === selectedId;
              const open = !zones.length || lot.manzana === zone;
              const lit = hoveredZone === zone ? hovered === lot.id : hoveredZone === lot.manzana;
              const known = open && lot.estado !== "consultar" && (!only || only === lot.estado);
              const rest = known ? 0.44 : 0;
              return (
                <polygon
                  key={lot.id}
                  points={polygonPoints(lot.pts)}
                  fill={known ? lotEstadoInfo(lot.estado).fill : open ? "#ffffff" : "#E4F3B4"}
                  stroke="#ffffff"
                  strokeOpacity={isSelected || lit ? 1 : 0}
                  vectorEffect="non-scaling-stroke"
                  style={{
                    strokeWidth: `calc(${isSelected ? 3 : 1.5}px * var(--inv, 1))`,
                    fillOpacity: isSelected ? 0.78 : lit ? (known ? 0.66 : 0.42) : rest,
                    animationDelay: `${(order.get(lot.id) ?? 0) * 16}ms`,
                  }}
                  className={`cursor-pointer transition-[fill-opacity,stroke-opacity] duration-300 ${known && !flying ? "map-wash" : ""}`}
                  onPointerEnter={() => setHovered(lot.id)}
                  onPointerLeave={() => setHovered(null)}
                  onClick={() => onLotClick(lot)}
                />
              );
            })}
          </svg>
        </div>

        <div ref={labelsRef} className="pointer-events-none absolute inset-0">
          {!flying && zones.filter(z => z.name !== zone).map(z => {
            const lit = hoveredZone === z.name;
            return (
              <div key={z.name} data-at={z.center.join(",")} className={`absolute left-0 top-0 ${lit ? "z-10" : ""}`}>
                <div className="map-pop" style={{ animationDelay: `${zone ? 0 : z.center[0] * 5}ms` }}>
                  <button
                    type="button"
                    onClick={() => openZone(z)}
                    onPointerEnter={() => setHovered(z.name)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(z.name)}
                    onBlur={() => setHovered(null)}
                    aria-label={`Manzana ${z.name}, ${z.count} lotes`}
                    className={`pointer-events-auto flex flex-col items-center rounded-md px-0.5 text-white transition-opacity [text-shadow:0_0_3px_rgba(16,24,44,0.95),0_1px_6px_rgba(16,24,44,0.9)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${zone && !lit ? "opacity-70" : ""}`}
                    style={{ transform: `translate(-50%, calc(-50% + ${zone ? 0 : labelShift.get(z.name) ?? 0}px))` }}
                  >
                    {!compact && <span className="text-[11px] font-semibold leading-[13px]">Manzana</span>}
                    <span className="text-[17px] font-semibold leading-[19px]">{z.name}</span>
                    <span className={`absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2.5 py-1.5 text-[12px] font-medium leading-none tabular-nums text-[var(--color-pf-navy)] shadow-[0_4px_14px_rgba(16,24,44,0.3)] transition-[opacity,translate] duration-200 [text-shadow:none] ${lit ? "opacity-100" : "translate-y-1 opacity-0"}`}>
                      {hasEstados ? `${z.free} de ${z.count} disponibles` : `${z.count} lotes`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}

          {!flying && openLots.map(lot => {
            const isSelected = lot.id === selectedId;
            const info = lotEstadoInfo(lot.estado);
            const known = lot.estado !== "consultar";
            return (
              <div key={lot.id} data-at={lot.center.join(",")} className={`absolute left-0 top-0 ${isSelected ? "z-10" : ""}`}>
                <div className="map-pop" style={{ animationDelay: `${120 + (order.get(lot.id) ?? 0) * 16}ms` }}>
                  <button
                    type="button"
                    onClick={() => onLotClick(lot)}
                    onPointerEnter={() => setHovered(lot.id)}
                    onPointerLeave={() => setHovered(null)}
                    aria-label={`Lote ${lot.numero}${known ? `, ${info.label.toLowerCase()}` : ""}`}
                    className={`pointer-events-auto flex -translate-x-1/2 -translate-y-1/2 items-center font-semibold leading-none tabular-nums shadow-[0_1px_3px_rgba(16,24,44,0.4)] transition-[background-color,color,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${narrowLots ? "flex-col gap-1 rounded-md px-1.5 py-1.5 text-[11px]" : "h-[21px] gap-1 rounded-md px-1.5 text-[11px] md:h-[26px] md:gap-1.5 md:rounded-lg md:px-2 md:text-[13px]"} ${isSelected ? "bg-[var(--color-pf-navy)] text-white" : "bg-white text-[var(--color-pf-navy)]"} ${only && only !== lot.estado ? "opacity-35" : ""}`}
                  >
                    {known && <span className={`rounded-full ${narrowLots ? "size-2.5" : "size-2 md:size-3"}`} style={{ backgroundColor: info.color }} />}
                    {lot.numero}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search and way back to the overview */}
      <div data-map-panel className={`absolute left-4 right-16 top-4 flex gap-2 side:right-auto side:-translate-x-1/2 side:transition-[left] side:duration-500 ${selected ? "max-lg:hidden lg:left-[calc(50%+150px)]" : "side:left-1/2"}`}>
        {zoomed && !flying && (
          <button type="button" onClick={overview} className={`${control} map-fade h-11 shrink-0 gap-1 rounded-[10px] pl-2 pr-3 text-[13px] font-medium`}>
            <Icon d={ICON.back} /> Ver todo
          </button>
        )}
        {zone && !flying && (
          <div className="map-fade flex h-11 shrink-0 items-center rounded-[10px] bg-[var(--color-pf-navy)] text-[13px] font-medium text-white max-md:flex-1 max-md:justify-between">
            <button type="button" onClick={() => stepZone(-1)} aria-label="Manzana anterior" className="flex h-11 w-10 items-center justify-center rounded-l-[10px] transition-colors hover:bg-white/15"><Icon d={ICON.back} size={16} /></button>
            <span className="min-w-[88px] text-center">Manzana {zone}</span>
            <button type="button" onClick={() => stepZone(1)} aria-label="Manzana siguiente" className="flex h-11 w-10 items-center justify-center rounded-r-[10px] transition-colors hover:bg-white/15"><Icon d={ICON.next} size={16} /></button>
          </div>
        )}
        <div className={`relative min-w-0 flex-1 transition-opacity duration-300 side:w-64 side:flex-none ${zone && !flying ? "max-md:hidden" : ""} ${flying ? "pointer-events-none opacity-0" : ""}`}>
          <label className="flex h-11 items-center gap-2 rounded-[10px] bg-white px-3 text-[var(--color-pf-navy)] shadow-[0_1px_3px_rgba(22,32,58,0.25)] focus-within:outline-2 focus-within:outline-[var(--color-pf-gold)]">
            <Icon d={ICON.search} />
            <span className="sr-only">Buscar lote por número</span>
            <input
              ref={searchRef}
              value={query}
              onChange={e => { setQuery(e.target.value); setSearching(true); }}
              onFocus={() => setSearching(true)}
              onBlur={() => setTimeout(() => setSearching(false), 150)}
              onKeyDown={e => { if (e.key === "Enter" && matches[0]) pickResult(matches[0]); }}
              placeholder="Buscar lote"
              autoComplete="off"
              className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-[var(--color-pf-dark)]/60 md:text-[14px]"
            />
          </label>
          {searching && query && (
            <ul className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-[10px] bg-white py-1 shadow-[0_8px_24px_rgba(22,32,58,0.18)]">
              {matches.map(lot => (
                <li key={lot.id}>
                  <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => pickResult(lot)} className="flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-[14px] text-[var(--color-pf-navy)] transition-colors hover:bg-[var(--color-pf-beige-light)] focus-visible:bg-[var(--color-pf-beige-light)]">
                    <span className="font-medium">Lote {lot.numero}</span>
                    <span className="text-[12px] tabular-nums text-[var(--color-pf-dark)]/70">
                      {lot.manzana && `Manzana ${lot.manzana}`}{lot.area ? `, ${areaFmt.format(lot.area)} m²` : ""}
                    </span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-3 py-2 text-[14px] text-[var(--color-pf-dark)]/70">No hay un lote {query}</li>}
            </ul>
          )}
        </div>
      </div>

      {!full && !zoomed && !selected && !flying && upright && (
        <button data-map-panel type="button" onClick={toggleFull} className="map-fade absolute bottom-4 left-4 right-[76px] flex min-h-[60px] items-center gap-3 rounded-[10px] bg-[var(--color-pf-gold)] px-3 py-2 text-left text-[var(--color-pf-navy)] shadow-[0_2px_8px_rgba(22,32,58,0.3)]">
          <TurnPhone size={40} />
          <span>
            <span className="block text-[16px] font-semibold leading-tight">Gira el celular</span>
            <span className="mt-0.5 block text-[13px] font-medium leading-tight">El mapa se ve mejor de lado</span>
          </span>
        </button>
      )}

      {!full && !zoomed && !selected && !flying && !upright && (
        <button data-map-panel type="button" onClick={toggleFull} className="map-fade absolute bottom-4 left-4 flex h-12 items-center md:left-auto md:right-[76px] gap-2 whitespace-nowrap rounded-[10px] bg-[var(--color-pf-gold)] px-5 text-[14px] font-semibold text-[var(--color-pf-navy)] shadow-[0_2px_8px_rgba(22,32,58,0.3)] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <Icon d={ICON.expand} /> Ver en pantalla completa
        </button>
      )}

      <button data-map-panel type="button" onClick={toggleFull} aria-label={full ? "Salir de pantalla completa" : "Ver en pantalla completa"} className={`${control} absolute right-4 top-4 z-40 size-11 rounded-[10px]`}>
        <Icon d={full ? ICON.shrink : ICON.expand} />
      </button>

      <div data-map-panel className="absolute bottom-4 right-4 flex flex-col overflow-hidden rounded-[10px] shadow-[0_1px_3px_rgba(22,32,58,0.25)]">
        <button type="button" onClick={() => stepZoom(1.7)} aria-label="Acercar" className={`${control} size-11 shadow-none`}><Icon d={ICON.plus} /></button>
        <span className="h-px bg-[var(--color-pf-navy)]/10" />
        <button type="button" onClick={() => stepZoom(1 / 1.7)} disabled={!zoomed || flying} aria-label="Alejar" className={`${control} size-11 shadow-none`}><Icon d={ICON.minus} /></button>
      </div>

      {estados.length > 0 && !selected && !flying && (
        <div data-map-panel role="group" aria-label="Filtrar por estado" className={`map-fade absolute bottom-4 left-4 flex flex-wrap items-center md:gap-1 rounded-[10px] bg-white p-1 text-[12px] md:text-[13px] text-[var(--color-pf-navy)] shadow-[0_1px_3px_rgba(22,32,58,0.25)] max-md:right-20 ${full || zoomed ? "" : "max-lg:bottom-20"}`}>
          {estados.map(e => (
            <button
              key={e.value}
              type="button"
              aria-pressed={only === e.value}
              onClick={() => setOnly(o => (o === e.value ? null : e.value))}
              className={`flex h-9 items-center gap-1 rounded-md px-1 transition-colors md:gap-2 md:px-2.5 ${only === e.value ? "bg-[var(--color-pf-beige)]" : "hover:bg-[var(--color-pf-beige-light)]"}`}
            >
              <span className="size-2 rounded-full md:size-2.5" style={{ backgroundColor: e.color }} />
              {e.label}
              <span className="max-md:hidden tabular-nums text-[var(--color-pf-dark)]/70">{e.count}</span>
            </button>
          ))}
          {DEMO_LOTES && <span className="px-1 text-[12px] text-[var(--color-pf-dark)]/70 max-md:w-full max-md:pb-1 md:px-2.5">Datos de ejemplo</span>}
        </div>
      )}

      {full && upright && !stayUpright && (
        <div data-map-panel role="dialog" aria-label="Gira el celular" className="map-fade absolute inset-0 z-30 flex cursor-auto flex-col items-center justify-center bg-[var(--color-pf-navy)]/92 px-8 text-center text-white">
          <TurnPhone size={104} />
          <p className="mt-6 font-serif text-[34px] leading-tight">Gira el celular</p>
          <p className="mt-3 max-w-[28ch] text-[16px] leading-[1.6]">De lado cabe el proyecto completo y los lotes se ven más grandes.</p>
          <button type="button" onClick={() => setStayUpright(true)} className="mt-8 h-12 rounded-[10px] bg-white px-6 text-[15px] font-semibold text-[var(--color-pf-navy)] transition-colors hover:bg-[var(--color-pf-beige-light)]">
            Seguir sin girar
          </button>
          <p className="mt-6 max-w-[32ch] text-[14px] leading-[1.6] text-white/80">Si la pantalla no gira, quita el bloqueo de rotación del celular.</p>
        </div>
      )}

      {selected && estado && (
        <aside
          data-map-panel
          aria-label={`Lote ${selected.numero}`}
          className="map-card absolute inset-x-0 bottom-0 z-20 max-h-[62%] cursor-auto overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 text-[var(--color-pf-dark)] shadow-[0_8px_24px_rgba(22,32,58,0.18)] select-text side:inset-x-auto side:bottom-auto side:left-4 side:top-4 side:max-h-[calc(100%-32px)] side:w-[336px] side:rounded-2xl short:w-[288px] short:p-4"
        >
          <button type="button" onClick={() => setSelectedId(null)} aria-label="Cerrar" className="absolute right-3 top-3 z-10 flex size-10 items-center justify-center rounded-lg text-[var(--color-pf-navy)] transition-colors hover:bg-[var(--color-pf-beige-light)] focus-visible:outline-2 focus-visible:outline-[var(--color-pf-navy)]">
            <Icon d={ICON.close} />
          </button>

          <div key={selected.id} className="hidden side:block short:hidden">{aspect && <LotOutline lot={selected} aspect={aspect} />}</div>

          <div className="flex items-center justify-between gap-3 pr-12 side:mt-2 side:pr-0 short:mt-0 short:pr-10">
            <h3 className="font-serif text-[28px] leading-tight text-[var(--color-pf-navy)]">Lote {selected.numero}</h3>
            <p className="flex h-8 items-center gap-2 rounded-full bg-[var(--color-pf-beige-light)] px-3 text-[13px] font-semibold text-[var(--color-pf-navy)]">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: estado.color }} />{estado.label}
            </p>
          </div>

          <dl className="mt-4 short:mt-3 [&>div]:py-3 short:[&>div]:py-2 divide-y divide-[var(--color-pf-navy)]/10 border-y border-[var(--color-pf-navy)]/10 text-[14px]">
            <div className="flex justify-between gap-4"><dt className="text-[var(--color-pf-dark)]/70">Área</dt><dd className="font-medium tabular-nums">{selected.area ? `${areaFmt.format(selected.area)} m²` : "Por confirmar"}</dd></div>
            {selected.manzana && <div className="flex justify-between gap-4"><dt className="text-[var(--color-pf-dark)]/70">Manzana</dt><dd className="font-medium">{selected.manzana}</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-[var(--color-pf-dark)]/70">Precio</dt><dd className="font-medium tabular-nums">{selected.precio ? precioFmt.format(selected.precio) : "Con un asesor"}</dd></div>
          </dl>

          {selected.estado === "vendido" ? (
            <p className="mt-4 text-[14px]">Este lote ya se vendió. Toca otro en el mapa para ver sus datos.</p>
          ) : whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-4 flex h-12 items-center justify-center rounded-[10px] bg-[var(--color-pf-navy)] text-[14px] font-semibold !text-white transition-colors hover:bg-[var(--color-pf-blue)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-pf-navy)]">
              Preguntar por este lote
            </a>
          ) : (
            <Link href="/contacto" className="mt-4 flex h-12 items-center justify-center rounded-[10px] bg-[var(--color-pf-navy)] text-[14px] font-semibold !text-white transition-colors hover:bg-[var(--color-pf-blue)]">
              Preguntar por este lote
            </Link>
          )}
          {selected.area && <p className="mt-3 text-[12px] leading-normal text-[var(--color-pf-dark)]/70 max-md:hidden short:hidden">Medidas de los lados aproximadas, tomadas del plano.</p>}
        </aside>
      )}
    </div>
    </div>
  );
}
