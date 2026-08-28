export type NaturalTornVariant = "hero-bottom" | "photo-a" | "photo-b";

type Point = [number, number];

/** PRNG determinista — mismos paths en SSR y cliente. */
function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/**
 * Puntos espaciados de forma irregular a lo largo del borde inferior.
 * Pocos puntos + curvas suaves = rasgado de papel, no sierra digital.
 */
function sampleTornEdge(from: Point, to: Point, seed: number, amp: number): Point[] {
  const rand = mulberry32(seed);
  const pts: Point[] = [from];
  const dx = to[0] - from[0];
  const len = Math.abs(dx) || 1;
  const yMid = (from[1] + to[1]) / 2;
  let x = from[0];

  while (Math.abs(x - to[0]) > 0.008) {
    const step = (0.032 + rand() * 0.05) * (dx < 0 ? -1 : 1);
    x = dx < 0 ? Math.max(to[0], x + step) : Math.min(to[0], x + step);

    const roll = rand();
    let yOff = (rand() - 0.5) * amp * 0.55;
    if (roll < 0.18) yOff += amp * (0.35 + rand() * 0.45);
    else if (roll > 0.88) yOff -= amp * (0.15 + rand() * 0.2);

    pts.push([x, yMid + yOff]);
  }

  pts.push(to);
  return pts;
}

/** Catmull-Rom → curvas cúbicas (sin M inicial; el lápiz ya está posicionado). */
function catmullRomCurves(points: Point[]): string {
  if (points.length < 2) return "";
  const ext: Point[] = [points[0], ...points, points[points.length - 1]];
  let d = "";

  for (let i = 1; i < points.length; i++) {
    const p0 = ext[i - 1];
    const p1 = ext[i];
    const p2 = ext[i + 1];
    const p3 = ext[i + 2];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(4)} ${cp1y.toFixed(4)} ${cp2x.toFixed(4)} ${cp2y.toFixed(4)} ${p2[0].toFixed(4)} ${p2[1].toFixed(4)}`;
  }

  return d;
}

function buildBottomTornFrame(seed: number, yBase: number, amp: number): string {
  const rand = mulberry32(seed);
  const startY = yBase + (rand() - 0.5) * 0.008;
  const endY = yBase + (rand() - 0.5) * 0.01;

  const bottom = sampleTornEdge([1, startY], [0, endY], seed + 1, amp).map(([x, y]) => [
    clamp(x, 0, 1),
    clamp(y, yBase - amp * 1.1, yBase + amp * 1.05),
  ] as Point);

  const last = bottom[bottom.length - 1];
  return `M 0 0 L 1 0 L 1 ${bottom[0][1].toFixed(4)}${catmullRomCurves(bottom)} L 0 ${last[1].toFixed(4)} Z`;
}

/** Fotos de sección: rasgado arriba y abajo; lados rectos. */
function buildTopBottomTornFrame(
  seed: number,
  topBase: number,
  bottomBase: number,
  amp: number
): string {
  const rand = mulberry32(seed);

  const top = sampleTornEdge(
    [0, topBase + (rand() - 0.5) * 0.008],
    [1, topBase + (rand() - 0.5) * 0.01],
    seed + 2,
    amp
  ).map(([x, y]) => [clamp(x, 0, 1), clamp(y, topBase - amp * 0.35, topBase + amp * 1.15)] as Point);

  const bottom = sampleTornEdge(
    [1, bottomBase + (rand() - 0.5) * 0.008],
    [0, bottomBase + (rand() - 0.5) * 0.01],
    seed + 3,
    amp
  ).map(([x, y]) => [clamp(x, 0, 1), clamp(y, bottomBase - amp * 1.1, bottomBase + amp * 1.05)] as Point);

  const topLast = top[top.length - 1];
  const bottomLast = bottom[bottom.length - 1];

  return `M 0 ${top[0][1].toFixed(4)}${catmullRomCurves(top)} L 1 ${topLast[1].toFixed(4)} L 1 ${bottom[0][1].toFixed(4)}${catmullRomCurves(bottom)} L 0 ${bottomLast[1].toFixed(4)} Z`;
}

const PATHS: Record<NaturalTornVariant, string> = {
  "hero-bottom": buildBottomTornFrame(4181, 0.912, 0.028),
  "photo-a": buildTopBottomTornFrame(9027, 0.078, 0.918, 0.026),
  "photo-b": buildTopBottomTornFrame(55103, 0.092, 0.905, 0.027),
};

export function getNaturalTornPath(variant: NaturalTornVariant): string {
  return PATHS[variant];
}
