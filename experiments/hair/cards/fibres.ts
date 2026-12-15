import { hash01, type HairCardAsset } from "./cards";

/** Points along a fibre. */
export const FIBRE_POINTS = 14;
/** Width of a hair, metres. */
const HAIR_WIDTH_M = 0.00011;

export type FibreKind = "length" | "flyaway" | "root";

/** What one fibre is: its lock, where across it, which stretch of it, and how it leaves it. */
export type FibreSpec = { lock: number; across: number; from: number; to: number; lift: number; peel: number; wave: number; phase: number; kind: FibreKind };

/**
 * Choose the fibres for a hairstyle. Outer locks get most of them (inner ones are hidden), in
 * proportion to their width. One in nine is a flyaway and one in fourteen a short hair at the
 * roots; the rest run with the lengths and end raggedly near the tip.
 */
export function planFibres(asset: HairCardAsset, count: number): FibreSpec[] {
  const { lockCount: W, pointsPerLock: P } = asset.info;
  const weight = new Float64Array(W);
  let total = 0;
  for (let w = 0; w < W; w++) {
    let width = 0;
    for (let i = 0; i < P; i++) width += asset.halfWidth[w * P + i];
    // ... and locks at the hairline more, where single hairs are what the hairline is made of.
    total += weight[w] = (width / P) * (0.05 + 0.95 * asset.lockLayer[w] ** 2.5) * (1 + 2 * asset.lockEdge[w]);
  }
  // Loose hairs stand off in proportion to the hair's length: a centimetre on long hair, a millimetre on a crop.
  const lengths = new Float64Array(W);
  for (let lock = 0; lock < W; lock++) {
    for (let i = 1; i < P; i++) {
      const a = (lock * P + i) * 3;
      lengths[lock] += Math.hypot(asset.centre[a] - asset.centre[a - 3], asset.centre[a + 1] - asset.centre[a - 2], asset.centre[a + 2] - asset.centre[a - 1]);
    }
    lengths[lock] = Math.max(lengths[lock], 1e-4);
  }
  const reach = (lock: number) => Math.min(1, Math.max(0.12, lengths[lock] / 0.3));
  const fibres: FibreSpec[] = [];
  let w = 0, acc = weight[0];
  for (let f = 0; f < count; f++) {
    // Evenly through the locks by weight, so every outer lock gets its share.
    const target = ((f + 0.5) / count) * total;
    while (acc < target && w < W - 1) acc += weight[++w];
    const r = (salt: number) => hash01(f, salt);
    const pick = r(1);
    const kind: FibreKind = pick < 0.11 ? "flyaway" : pick < 0.18 + 0.3 * asset.lockEdge[w] ? "root" : "length";
    const from = kind === "root" ? 0 : kind === "flyaway" ? r(2) * 0.7 : r(2) < 0.75 ? 0 : r(3) * 0.5;
    // A short hair at the roots is a centimetre or two long, whatever the length of the lock.
    const to = kind === "root" ? Math.min(0.6, (0.008 + r(4) * 0.014) / lengths[w]) : kind === "flyaway" ? Math.min(1, from + 0.12 + r(4) * 0.3) : 0.7 + 0.3 * Math.sqrt(r(4));
    fibres.push({
      lock: w,
      across: (r(5) * 2 - 1) * 1.05,
      from,
      to: Math.max(to, from + 0.04),
      // Above the strips: far enough to be in front of them, near enough to belong to them.
      lift: (0.0006 + r(6) * 0.0028) * (0.35 + 0.65 * reach(w)),
      peel: (kind === "flyaway" ? 0.004 + r(7) * 0.016 : kind === "root" ? 0.002 + r(7) * 0.006 : 0) * reach(w),
      wave: (0.0003 + r(8) * 0.0011) * reach(w),
      phase: r(9) * Math.PI * 2,
      kind,
    });
  }
  return fibres;
}

/**
 * Centre lines of the fibres for the current lock centre lines: `FIBRE_POINTS` points each,
 * written to `out`, with the place along the lock (0..1) of each point in `along`.
 */
export function buildFibres(asset: HairCardAsset, centre: Float32Array, fibres: FibreSpec[], out: Float32Array, along: Float32Array) {
  const P = asset.info.pointsPerLock;
  for (let f = 0; f < fibres.length; f++) {
    const fibre = fibres[f];
    const base = fibre.lock * P;
    for (let j = 0; j < FIBRE_POINTS; j++) {
      const t = j / (FIBRE_POINTS - 1);
      const s = fibre.from + (fibre.to - fibre.from) * t;
      const x = s * (P - 1), i0 = Math.min(P - 2, Math.floor(x)), u = x - i0;
      const a = (base + i0) * 3, b = a + 3;
      const mix = (arr: Float32Array, k: number) => arr[a + k] * (1 - u) + arr[b + k] * u;
      const half = asset.halfWidth[base + i0] * (1 - u) + asset.halfWidth[base + i0 + 1] * u;
      // Across the lock, a little above it, waving on its own; flyaways and root hairs peel away.
      const side = fibre.across * half + Math.sin(fibre.phase + s * 23) * fibre.wave;
      const lift = fibre.lift + Math.cos(fibre.phase * 1.7 + s * 17) * fibre.wave + fibre.peel * t * t * (fibre.kind === "root" ? 1 : 1 + 0.6 * Math.sin(fibre.phase + t * 4));
      const o = (f * FIBRE_POINTS + j) * 3;
      for (let k = 0; k < 3; k++) out[o + k] = mix(centre, k) + mix(asset.across, k) * side + mix(asset.out, k) * lift;
      along[f * FIBRE_POINTS + j] = s;
    }
  }
}
