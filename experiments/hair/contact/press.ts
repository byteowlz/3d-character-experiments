// Hair under things worn on the head.
//
// A headband, a hat, a headset, the arms of glasses or the strap of an eyepatch lie on the hair
// and press it down. The groom knows nothing of them: left alone, hair stands through a band as
// if the band were not there. Here the lock points that lie outside a prop's inner surface are
// moved in under it, toward the axis the hair hangs around, as far as the scalp allows.
//
// Pure geometry in the head's rest space (no renderer), so it can be tested.

/** Points on a prop's surface: its vertices and, on triangles larger than `spacing`, points across them. */
export function sampleSurface(position: ArrayLike<number>, index: ArrayLike<number> | null, spacing = 0.005): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < position.length; i++) out.push(position[i]);
  if (!index) return Float32Array.from(out);
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const ab = Math.hypot(position[b] - position[a], position[b + 1] - position[a + 1], position[b + 2] - position[a + 2]);
    const ac = Math.hypot(position[c] - position[a], position[c + 1] - position[a + 1], position[c + 2] - position[a + 2]);
    const bc = Math.hypot(position[c] - position[b], position[c + 1] - position[b + 1], position[c + 2] - position[b + 2]);
    const n = Math.min(12, Math.ceil(Math.max(ab, ac, bc) / spacing));
    if (n < 2) continue;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n - i; j++) {
        if ((i === 0 && j === 0) || (i === n && j === 0) || (i === 0 && j === n)) continue; // the corners are vertices
        const u = i / n, v = j / n, w = 1 - u - v;
        for (let k = 0; k < 3; k++) out.push(position[a + k] * w + position[b + k] * u + position[c + k] * v);
      }
    }
  }
  return Float32Array.from(out);
}

export type PressOptions = {
  /** The axis the hair hangs around: x and z of a vertical line, and the height of its top (the crown's centre). */
  core: [number, number, number];
  /** How far to the side of a hair point a piece of prop still counts as lying over it, metres. */
  reach?: number;
  /** Room left between a lock's centre line and the prop's inner surface, metres: the lock's strips stand a few millimetres off its centre line. */
  margin?: number;
  /** Hair is not pressed nearer to the head than this, metres. */
  floor?: number;
};

export type PressResult = {
  /** Points moved in under a prop. */
  pressed: number;
  /** Points that still lie outside a prop's inner surface because the head is in the way. */
  outside: number;
  /** Furthest any point was moved, metres. */
  deepest: number;
};

/**
 * Move the points of the locks' centre lines in under the props worn on the head. `centre` holds
 * `count` points; `headDistance` how far each lay from the head as groomed; `samples` points on
 * the props' surfaces (see `sampleSurface`), all in the head's rest space. Changes `centre`.
 */
export function pressUnderProps(centre: Float32Array, count: number, headDistance: ArrayLike<number>, samples: Float32Array, opts: PressOptions): PressResult {
  const reach = opts.reach ?? 0.008, margin = opts.margin ?? 0.004, floor = opts.floor ?? 0.0008;
  const result: PressResult = { pressed: 0, outside: 0, deepest: 0 };
  const n = samples.length / 3;
  if (n === 0) return result;
  // A grid over the samples; a point looks into its own cell and the ones round it.
  const cell = reach * 2;
  const key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const grid = new Map<string, number[]>();
  for (let s = 0; s < n; s++) {
    const k = key(samples[s * 3], samples[s * 3 + 1], samples[s * 3 + 2]);
    const list = grid.get(k);
    if (list) list.push(s);
    else grid.set(k, [s]);
  }
  const [cx, cyTop, cz] = opts.core;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const px = centre[o], py = centre[o + 1], pz = centre[o + 2];
    // Out of the hair: away from the axis, and from its top over the crown.
    const cy = Math.min(cyTop, py);
    let ox = px - cx, oy = py - cy, oz = pz - cz;
    const r = Math.hypot(ox, oy, oz);
    if (r < 1e-6) continue;
    ox /= r; oy /= r; oz /= r;
    // The innermost piece of prop over this point: nearest to the axis along the way out.
    let inner = Infinity;
    const gx = Math.floor(px / cell), gy = Math.floor(py / cell), gz = Math.floor(pz / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const list = grid.get(`${gx + dx},${gy + dy},${gz + dz}`);
          if (!list) continue;
          for (const s of list) {
            const vx = samples[s * 3] - px, vy = samples[s * 3 + 1] - py, vz = samples[s * 3 + 2] - pz;
            const along = vx * ox + vy * oy + vz * oz;
            if (vx * vx + vy * vy + vz * vz - along * along > reach * reach) continue;
            if (along < inner) inner = along;
          }
        }
      }
    }
    // `inner` is how far the prop's inner surface lies beyond the point (negative: the point is outside it).
    const over = margin - inner;
    if (inner === Infinity || over <= 0) continue;
    const room = Math.max(0, headDistance[i] - floor);
    const move = Math.min(over, room);
    if (move > 0) {
      centre[o] -= ox * move;
      centre[o + 1] -= oy * move;
      centre[o + 2] -= oz * move;
      result.pressed++;
      result.deepest = Math.max(result.deepest, move);
    }
    if (over - move > 0.0005) result.outside++;
  }
  return result;
}

export type HeadSkin = {
  /** Positions and normals of the head's vertices at rest, and which of them are skin. */
  position: Float32Array;
  normal: Float32Array;
  vertices: ArrayLike<number>;
};

/**
 * Keep the hair out of the head. A groom is bound to the head it was grown on and follows
 * another head's shape only as well as that binding does: on a head fitted to a face, whose
 * skull is its own, hair cut close can end up under the skin, and the scalp shows through it as
 * a bald patch. Every point is put back at least as far off the skin as it was groomed (up to
 * `keep` metres; hair groomed further out is left to hang as it does). Changes `centre`; returns
 * how many points were lifted.
 */
export function keepOffHead(centre: Float32Array, count: number, headDistance: ArrayLike<number>, skin: HeadSkin, keep = 0.004): number {
  const cell = 0.012;
  const grid = new Map<string, number[]>();
  const { position, normal, vertices } = skin;
  for (let k = 0; k < vertices.length; k++) {
    const v = vertices[k] * 3;
    const key = `${Math.floor(position[v] / cell)},${Math.floor(position[v + 1] / cell)},${Math.floor(position[v + 2] / cell)}`;
    const list = grid.get(key);
    if (list) list.push(v);
    else grid.set(key, [v]);
  }
  let lifted = 0;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const px = centre[o], py = centre[o + 1], pz = centre[o + 2];
    const gx = Math.floor(px / cell), gy = Math.floor(py / cell), gz = Math.floor(pz / cell);
    let best = -1, bestD = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const list = grid.get(`${gx + dx},${gy + dy},${gz + dz}`);
          if (!list) continue;
          for (const v of list) {
            const d = (position[v] - px) ** 2 + (position[v + 1] - py) ** 2 + (position[v + 2] - pz) ** 2;
            if (d < bestD) {
              bestD = d;
              best = v;
            }
          }
        }
      }
    }
    if (best < 0) continue; // nowhere near the head
    const off = (px - position[best]) * normal[best] + (py - position[best + 1]) * normal[best + 1] + (pz - position[best + 2]) * normal[best + 2];
    const want = Math.min(headDistance[i], keep);
    if (off >= want) continue;
    const move = want - off;
    centre[o] += normal[best] * move;
    centre[o + 1] += normal[best + 1] * move;
    centre[o + 2] += normal[best + 2] * move;
    lifted++;
  }
  return lifted;
}
