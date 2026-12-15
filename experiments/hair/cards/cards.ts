// Geometry kernel. All lengths are in metres. See cards.test.ts for a minimal groom.
type LayoutEntry = { name: string; offset: number; dtype: string; length: number };

export type HairCardInfo = {
  schema: string;
  id: string;
  label: string;
  lockCount: number;
  pointsPerLock: number;
  bodyNeighbours: number;
  atlasTiles: number;
  /** The settings the hair factory grew this style with. */
  generator?: { side_length_m?: number | null };
  layout: LayoutEntry[];
};

export type HairCardAsset = {
  info: HairCardInfo;
  /** Centre line of every lock (`lockCount` x `pointsPerLock` points). */
  centre: Float32Array;
  /** Unit vectors across the lock and out of the hair, per point. */
  across: Float32Array;
  out: Float32Array;
  halfWidth: Float32Array;
  /** Distance of every point from the head, metres. */
  headDistance: Float32Array;
  bindTri: Uint32Array;
  bindBary: Float32Array;
  bindLocalOff: Float32Array;
  bodyIndex: Uint32Array;
  bodyWeight: Float32Array;
  /** Per lock: depth in the hair (0 against the head, 1 outside), a random value, the atlas tile. */
  lockLayer: Float32Array;
  lockRandom: Float32Array;
  lockTile: Uint8Array;
  /** Per lock: where along its bundle in the atlas it starts (0: the bundle's root). */
  lockStart: Float32Array;
  /** Per lock: how near the hairline it is rooted (1 at it, 0 two centimetres inside). Zeros in assets written before it existed. */
  lockEdge: Float32Array;
};
export function rowStep(pointStep: number, cropped: boolean): number {
  return pointStep + (cropped && pointStep > 1 ? 1 : 0);
}

/**
 * Rows of a strip for a lock of `points` points at a given step: indices into the lock. The
 * first two points are always rows (that is where the lock lies on the scalp and overlaps its
 * neighbours), and so is the tip.
 */
export function stripRows(points: number, step: number): number[] {
  const rows: number[] = [0];
  for (let i = 1; i < points - 1; i += Math.max(1, step)) rows.push(i);
  rows.push(points - 1);
  return rows;
}

/** How far the middle of a strip stands out of the plane of its edges, as a share of its half width. */
const BULGE = 0.32;

/** A repeatable random number in 0..1 for the `n`-th thing of a kind. */
export function hash01(n: number, salt = 0): number {
  let x = (Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d) >>> 0;
  x ^= x >>> 12;
  return (x >>> 0) / 4294967296;
}

/**
 * Where strip `k` of `split` lies on its lock: its offset across the lock and its half width (both
 * as shares of the lock's half width), and how far out of the hair it is lifted at the tip (metres).
 */
export function stripPlace(lock: number, k: number, split: number): { offset: number; half: number; lift: number; wobble: number } {
  if (split <= 1) return { offset: 0, half: 1, lift: 0, wobble: 0 };
  const i = lock * split + k;
  return {
    offset: (k - (split - 1) / 2) * (1.5 / split) + (hash01(i, 1) - 0.5) * 0.35,
    half: 1.25 / split + 0.2,
    // Each strip at its own depth: strips of one lock that lie in one plane flicker through each other.
    lift: (k - (split - 1) / 2) * 0.0014 + (hash01(i, 2) - 0.5) * 0.001,
    wobble: (hash01(i, 3) - 0.5) * 0.005,
  };
}

/**
 * Vertices of the hair's strips for the current centre lines: three per row (one edge, the
 * raised middle, the other edge), with the lock's direction at each. `centre` holds the current
 * centre lines; frames and widths come from the asset. Each lock is `split` strips. Returns the
 * number of vertices written.
 */
export function buildStrips(asset: HairCardAsset, centre: Float32Array, rows: number[], split: number, position: Float32Array, tangent: Float32Array, out: Float32Array): number {
  const { lockCount: W, pointsPerLock: P } = asset.info;
  let v = 0;
  for (let w = 0; w < W; w++) {
    // A strip sways a few millimetres off its lock over the length of long hair; a short lock would be bent into a hook by that.
    let length = 0;
    for (let j = 1; j < P; j++) {
      const p = (w * P + j) * 3;
      length += Math.sqrt((centre[p] - centre[p - 3]) ** 2 + (centre[p + 1] - centre[p - 2]) ** 2 + (centre[p + 2] - centre[p - 1]) ** 2);
    }
    const sway = Math.min(1, length / 0.12);
    for (let k = 0; k < split; k++) {
      const place = stripPlace(w, k, split);
      for (const j of rows) {
        const i = w * P + j, o = i * 3;
        const a = (w * P + Math.max(0, j - 1)) * 3, b = (w * P + Math.min(P - 1, j + 1)) * 3;
        let tx = centre[b] - centre[a], ty = centre[b + 1] - centre[a + 1], tz = centre[b + 2] - centre[a + 2];
        const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;
        // The stored frame, squared up against the current direction.
        let nx = asset.out[o], ny = asset.out[o + 1], nz = asset.out[o + 2];
        const d = nx * tx + ny * ty + nz * tz;
        nx -= tx * d; ny -= ty * d; nz -= tz * d;
        const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const ax = ty * nz - tz * ny, ay = tz * nx - tx * nz, az = tx * ny - ty * nx;
        const h = asset.halfWidth[i];
        // The strips of a lock start together and fan out a little toward the tip.
        const t = j / (P - 1);
        const across = (place.offset * (1 + 0.3 * t) * h + place.wobble * sway * Math.sin(t * 5.1 + w)) * Math.min(1, t * 6 + 0.35);
        const lifted = place.lift * Math.min(1, t * 3);
        const cx = centre[o] + ax * across + nx * lifted, cy = centre[o + 1] + ay * across + ny * lifted, cz = centre[o + 2] + az * across + nz * lifted;
        const half = h * place.half;
        for (let side = -1; side <= 1; side++) {
          const bulge = side === 0 ? BULGE * half : 0;
          position[v * 3] = cx + ax * half * side + nx * bulge;
          position[v * 3 + 1] = cy + ay * half * side + ny * bulge;
          position[v * 3 + 2] = cz + az * half * side + nz * bulge;
          tangent[v * 3] = tx; tangent[v * 3 + 1] = ty; tangent[v * 3 + 2] = tz;
          out[v * 3] = nx; out[v * 3 + 1] = ny; out[v * 3 + 2] = nz;
          v++;
        }
      }
    }
  }
  return v;
}

/**
 * Even out corners along every lock (the body and its clothes push single points about): each
 * point moves toward the middle of its neighbours. The first two points, on the scalp, stay.
 */
export function relaxLocks(centre: Float32Array, lockCount: number, points: number, passes: number) {
  const row = new Float32Array(points * 3);
  for (let w = 0; w < lockCount; w++) {
    const o = w * points * 3;
    for (let pass = 0; pass < passes; pass++) {
      row.set(centre.subarray(o, o + points * 3));
      for (let i = 2; i < points - 1; i++) {
        for (let a = 0; a < 3; a++) centre[o + i * 3 + a] = 0.25 * row[(i - 1) * 3 + a] + 0.5 * row[i * 3 + a] + 0.25 * row[(i + 1) * 3 + a];
      }
    }
  }
}
