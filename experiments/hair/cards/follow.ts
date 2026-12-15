// Hair that lies on the body goes with it: lock points near the body move with the body's shape
// and are lifted onto whatever is worn there.
//
// No renderer dependency.

/** Gap kept between hair and the clothes it lies on, metres. */
export const HAIR_OVER_CLOTH_M = 0.008;
/** Cloth this far to the side of a hair point still counts as lying under or over it, metres. */
const CLOTH_REACH_M = 0.028;

/**
 * The body as hair sees it: current and fitted-on vertex positions, and optionally its normals
 * with the vertices of what is worn (one array per garment), so hair comes to lie on the clothes.
 */
export type BodyUnderHair = { pos: Float32Array; restPos: Float32Array; nrm?: Float32Array; cloth?: Float32Array[] };

/** How hair points are bound to the body: `neighbours` body vertices per point and their weights (0 far from the body). */
export type BodyBinding = { neighbours: number; bodyIndex: Uint32Array; bodyWeight: Float32Array; pointsPerStrand: number };

/**
 * Move hair points (`points`, xyz triples, strands of `pointsPerStrand`) with the body around
 * them: its current positions against the ones the groom was made on, the way garments follow.
 * Points far from the body carry no weight and stay where the head put them.
 *
 * The groom only clears the bare body. Where clothes lie further out than a hair point, the
 * point is lifted along the body's normal until it lies on them; the lift is evened out along
 * each strand so it bends instead of kinking.
 */
export function followBody(binding: BodyBinding, points: Float32Array, body: BodyUnderHair) {
  const { bodyIndex, bodyWeight, neighbours: k } = binding;
  if (k <= 0) return;
  const { pos, restPos, nrm } = body;
  const count = points.length / 3;
  const cloth = nrm && body.cloth && body.cloth.length > 0 ? clothGrid(body.cloth) : null;
  const lift = cloth ? new Float32Array(count) : null;
  const normal = cloth ? new Float32Array(count * 3) : null;
  for (let i = 0; i < count; i++) {
    let dx = 0, dy = 0, dz = 0, sum = 0;
    let nx = 0, ny = 0, nz = 0;
    for (let j = i * k, end = j + k; j < end; j++) {
      const w = bodyWeight[j];
      if (w === 0) continue;
      const b = bodyIndex[j] * 3;
      dx += w * (pos[b] - restPos[b]);
      dy += w * (pos[b + 1] - restPos[b + 1]);
      dz += w * (pos[b + 2] - restPos[b + 2]);
      sum += w;
      if (cloth) {
        nx += w * nrm![b]; ny += w * nrm![b + 1]; nz += w * nrm![b + 2];
      }
    }
    const o = i * 3;
    points[o] += dx;
    points[o + 1] += dy;
    points[o + 2] += dz;
    if (!cloth || sum <= 0) continue;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-6) continue;
    nx /= len; ny /= len; nz /= len;
    normal![o] = nx; normal![o + 1] = ny; normal![o + 2] = nz;
    const out = cloth.outermost(points[o], points[o + 1], points[o + 2], nx, ny, nz);
    // Hair that only brushes the body (low weight) is lifted less than hair lying on it.
    if (out > -HAIR_OVER_CLOTH_M) lift![i] = (out + HAIR_OVER_CLOTH_M) * Math.min(1, sum * 2);
  }
  if (!lift || !normal) return;
  const P = binding.pointsPerStrand;
  for (let g = 0; g < count; g += P) {
    // Spread each lift to its neighbours along the strand until it is a gentle rise, then apply.
    for (let pass = 0; pass < 4; pass++) {
      let prev = lift[g];
      for (let i = g + 1; i < g + P - 1; i++) {
        const here = lift[i];
        lift[i] = Math.max(here, 0.5 * (prev + lift[i + 1]));
        prev = here;
      }
    }
    for (let i = g; i < g + P; i++) {
      if (lift[i] <= 0) continue;
      points[i * 3] += normal[i * 3] * lift[i];
      points[i * 3 + 1] += normal[i * 3 + 1] * lift[i];
      points[i * 3 + 2] += normal[i * 3 + 2] * lift[i];
    }
  }
}

/** Garment vertices in a uniform grid, to ask how far out the cloth lies around a point. */
function clothGrid(cloth: Float32Array[]) {
  const cell = CLOTH_REACH_M;
  const key = (x: number, y: number, z: number) => (Math.floor(x / cell) * 73856093) ^ (Math.floor(y / cell) * 19349663) ^ (Math.floor(z / cell) * 83492791);
  const cells = new Map<number, number[]>();
  for (const verts of cloth) {
    for (let i = 0; i < verts.length; i += 3) {
      const h = key(verts[i], verts[i + 1], verts[i + 2]);
      let list = cells.get(h);
      if (!list) cells.set(h, (list = []));
      list.push(verts[i], verts[i + 1], verts[i + 2]);
    }
  }
  const reach2 = CLOTH_REACH_M * CLOTH_REACH_M;
  return {
    /**
     * Distance along the direction `n` from the point to the outermost cloth beside it (negative
     * when the cloth lies behind the point), or -Infinity when there is none within reach.
     */
    outermost(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
      let best = -Infinity;
      for (let cx = -1; cx <= 1; cx++) for (let cy = -1; cy <= 1; cy++) for (let cz = -1; cz <= 1; cz++) {
        const list = cells.get(key(x + cx * cell, y + cy * cell, z + cz * cell));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 3) {
          const vx = list[i] - x, vy = list[i + 1] - y, vz = list[i + 2] - z;
          const along = vx * nx + vy * ny + vz * nz;
          if (along <= best || along > 0.08) continue;
          if (vx * vx + vy * vy + vz * vz - along * along < reach2) best = along;
        }
      }
      return best;
    },
  };
}
