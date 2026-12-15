// Worn things that follow the head's contour.
//
// A rigid prop is placed on a head and sized per axis (./head-anchor.ts). That keeps glasses and
// helmets the shape they were made, which is right for them and wrong for a strip of cloth tied
// round a head, or the sprung band of a headset: those lie on whatever head they are put on.
//
// Here the prop, already placed, is brought down onto this head: wherever its inner surface
// stands off the skin (or cuts into it), it is moved along the skin's normal until it lies a
// small gap from it. Each vertex moves by how far the prop's inner surface is from the skin
// where it is, not by its own distance, so the prop keeps its thickness, its folds and its knot.
// Cloth follows the skin closely; a hard band bends as a whole. What hangs away from the head (a
// bandana's tails, a microphone boom) is left as it is.
//
// Pure geometry on arrays (no renderer), so it can be tested.

export type WrapKind = "cloth" | "hard";

export const WRAP_KINDS: WrapKind[] = ["cloth", "hard"];

export type WrapHead = {
  /** Positions and normals of the head's vertices as this character has them, before expressions and pose. */
  position: ArrayLike<number>;
  normal: ArrayLike<number>;
  /** Skin vertex ids. */
  skin: ArrayLike<number>;
  /** Per head vertex: extra room under the prop, metres (hair that lies under it). */
  extra?: ArrayLike<number> | null;
};

export type WrapOptions = {
  kind: WrapKind;
  /** Room left between the prop and the skin, metres. */
  gap?: number;
  /** Inner surface nearer the skin than `near` is tied down fully, further than `far` not at all. */
  near?: number;
  far?: number;
};

export type WrapResult = {
  /** Vertices moved by more than a tenth of a millimetre. */
  moved: number;
  /** Furthest any vertex was moved, metres. */
  furthest: number;
  /** Largest and mean distance between the prop's inner surface and where it should lie, after wrapping, among what lies on the head, metres. */
  gapMax: number;
  gapMean: number;
  /** The same before wrapping: how far the placed prop stood off the head or cut into it. */
  standoffMax: number;
  standoffMean: number;
};

/** How finely each kind follows the skin: the radius over which the prop's inner surface is taken, and how often that is evened out. */
const FOLLOW: Record<WrapKind, { radius: number; passes: number }> = {
  cloth: { radius: 0.007, passes: 1 },
  hard: { radius: 0.03, passes: 4 },
};

type Grid = { cell: number; cells: Map<number, number[]> };

/** One number for a cell of the grid (cells within a few metres of the origin). */
const cellKey = (x: number, y: number, z: number) => (x + 2048) + (y + 2048) * 4096 + (z + 2048) * 16777216;

function gridOf(points: ArrayLike<number>, ids: ArrayLike<number> | null, count: number, cell: number): Grid {
  const cells = new Map<number, number[]>();
  for (let k = 0; k < count; k++) {
    const v = ids ? ids[k] : k;
    const key = cellKey(Math.floor(points[v * 3] / cell), Math.floor(points[v * 3 + 1] / cell), Math.floor(points[v * 3 + 2] / cell));
    const list = cells.get(key);
    if (list) list.push(v);
    else cells.set(key, [v]);
  }
  return { cell, cells };
}

function near(grid: Grid, x: number, y: number, z: number, visit: (v: number) => void) {
  const gx = Math.floor(x / grid.cell), gy = Math.floor(y / grid.cell), gz = Math.floor(z / grid.cell);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = grid.cells.get(cellKey(gx + dx, gy + dy, gz + dz));
        if (list) for (const v of list) visit(v);
      }
    }
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Bring a placed prop down onto the head. `position` holds `count` vertices in the head's own
 * space (before expressions and pose) and is changed in place.
 */
export function wrapOntoHead(position: Float32Array, count: number, head: WrapHead, opts: WrapOptions): WrapResult {
  const gap = opts.gap ?? 0.0012, nearEdge = opts.near ?? 0.014, farEdge = opts.far ?? 0.04;
  const follow = FOLLOW[opts.kind];
  const result: WrapResult = { moved: 0, furthest: 0, gapMax: 0, gapMean: 0, standoffMax: 0, standoffMean: 0 };
  if (count === 0 || head.skin.length === 0) return result;
  // Only the skin the prop is near, in cells wide enough that a vertex always finds the skin within `far` of it.
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count * 3; i++) {
    lo[i % 3] = Math.min(lo[i % 3], position[i]);
    hi[i % 3] = Math.max(hi[i % 3], position[i]);
  }
  const reach = farEdge + 0.005;
  const close: number[] = [];
  for (let k = 0; k < head.skin.length; k++) {
    const v = head.skin[k];
    let inside = true;
    for (let c = 0; c < 3; c++) if (head.position[v * 3 + c] < lo[c] - reach || head.position[v * 3 + c] > hi[c] + reach) inside = false;
    if (inside) close.push(v);
  }
  if (close.length === 0) return result;
  // Fine cells, searched in widening shells: most of a prop lies within a centimetre of the skin.
  const skinCell = 0.011;
  const shells = Math.ceil(reach / skinCell);
  const skinGrid = gridOf(head.position, close, close.length, skinCell);
  const start = Float32Array.from(position.subarray(0, count * 3));
  // Per vertex: distance from the skin (along its normal), that normal, and the room wanted there.
  const off = new Float32Array(count), nx = new Float32Array(count), ny = new Float32Array(count), nz = new Float32Array(count), room = new Float32Array(count);
  const inner = new Float32Array(count), evened = new Float32Array(count);
  const lies = new Uint8Array(count);
  const { position: hp, normal: hn } = head;

  const measure = () => {
    for (let i = 0; i < count; i++) {
      const px = position[i * 3], py = position[i * 3 + 1], pz = position[i * 3 + 2];
      // The three skin vertices nearest: their planes, weighted by nearness.
      let b0 = -1, b1 = -1, b2 = -1, d0 = Infinity, d1 = Infinity, d2 = Infinity;
      const gx = Math.floor(px / skinCell), gy = Math.floor(py / skinCell), gz = Math.floor(pz / skinCell);
      for (let shell = 0; shell <= shells; shell++) {
        // Everything nearer than `shell` cells has been seen: three found within that are the three nearest.
        if (d2 <= (shell * skinCell) ** 2) break;
        for (let dx = -shell; dx <= shell; dx++) {
          for (let dy = -shell; dy <= shell; dy++) {
            const edge = Math.abs(dx) === shell || Math.abs(dy) === shell;
            for (let dz = -shell; dz <= shell; dz += edge ? 1 : Math.max(1, 2 * shell)) {
              const list = skinGrid.cells.get(cellKey(gx + dx, gy + dy, gz + dz));
              if (!list) continue;
              for (const v of list) {
                const d = (hp[v * 3] - px) ** 2 + (hp[v * 3 + 1] - py) ** 2 + (hp[v * 3 + 2] - pz) ** 2;
                if (d < d0) { b2 = b1; d2 = d1; b1 = b0; d1 = d0; b0 = v; d0 = d; }
                else if (d < d1) { b2 = b1; d2 = d1; b1 = v; d1 = d; }
                else if (d < d2) { b2 = v; d2 = d; }
              }
            }
          }
        }
      }
      if (b0 < 0) {
        off[i] = Infinity;
        continue;
      }
      let sum = 0, o = 0, ax = 0, ay = 0, az = 0, extra = 0;
      for (const [v, d] of [[b0, d0], [b1, d1], [b2, d2]] as const) {
        if (v < 0) continue;
        const w = 1 / (d + 1e-8);
        const vx = hn[v * 3], vy = hn[v * 3 + 1], vz = hn[v * 3 + 2];
        o += w * ((px - hp[v * 3]) * vx + (py - hp[v * 3 + 1]) * vy + (pz - hp[v * 3 + 2]) * vz);
        ax += w * vx; ay += w * vy; az += w * vz;
        extra += w * (head.extra ? head.extra[v] : 0);
        sum += w;
      }
      const len = Math.hypot(ax, ay, az) || 1;
      off[i] = o / sum;
      nx[i] = ax / len; ny[i] = ay / len; nz[i] = az / len;
      room[i] = gap + extra / sum;
    }
  };

  const r2 = follow.radius * follow.radius;
  /** The prop's inner surface where each vertex is: the least distance from the skin (less the room wanted) among the vertices round it. */
  const findInner = (propGrid: Grid) => {
    for (let i = 0; i < count; i++) {
      if (off[i] === Infinity) {
        inner[i] = Infinity;
        continue;
      }
      const px = position[i * 3], py = position[i * 3 + 1], pz = position[i * 3 + 2];
      let least = off[i] - room[i];
      near(propGrid, px, py, pz, (j) => {
        if (off[j] === Infinity) return;
        if ((position[j * 3] - px) ** 2 + (position[j * 3 + 1] - py) ** 2 + (position[j * 3 + 2] - pz) ** 2 > r2) return;
        if (off[j] - room[j] < least) least = off[j] - room[j];
      });
      inner[i] = least;
    }
  };

  // Twice: after the first move the vertices stand over other skin, with other normals.
  for (let round = 0; round < 2; round++) {
    measure();
    const propGrid = gridOf(position, null, count, follow.radius);
    findInner(propGrid);
    if (round === 0) {
      let n = 0;
      for (let i = 0; i < count; i++) {
        // What lies on the head: tied down by more than half. Tails and booms are not counted.
        lies[i] = inner[i] !== Infinity && inner[i] < (nearEdge + farEdge) / 2 ? 1 : 0;
        if (!lies[i]) continue;
        result.standoffMean += Math.abs(inner[i]);
        result.standoffMax = Math.max(result.standoffMax, Math.abs(inner[i]));
        n++;
      }
      result.standoffMean = n > 0 ? result.standoffMean / n : 0;
    }
    // Evened out, so neighbours move together and the prop does not crease.
    for (let pass = 0; pass < follow.passes; pass++) {
      for (let i = 0; i < count; i++) {
        if (inner[i] === Infinity) {
          evened[i] = Infinity;
          continue;
        }
        const px = position[i * 3], py = position[i * 3 + 1], pz = position[i * 3 + 2];
        let sum = 0, n = 0;
        near(propGrid, px, py, pz, (j) => {
          if (inner[j] === Infinity) return;
          if ((position[j * 3] - px) ** 2 + (position[j * 3 + 1] - py) ** 2 + (position[j * 3 + 2] - pz) ** 2 > r2) return;
          sum += inner[j];
          n++;
        });
        evened[i] = n > 0 ? sum / n : inner[i];
      }
      inner.set(evened);
    }
    for (let i = 0; i < count; i++) {
      if (inner[i] === Infinity) continue;
      // What lies on the head is tied down; what hangs away from it is not. What cuts into the head is always brought out.
      const tied = inner[i] < 0 ? 1 : 1 - smooth(nearEdge, farEdge, inner[i]);
      const move = inner[i] * tied;
      position[i * 3] -= nx[i] * move;
      position[i * 3 + 1] -= ny[i] * move;
      position[i * 3 + 2] -= nz[i] * move;
    }
  }

  // What is left between the inner surface and where it should be, where the prop lies on the head.
  measure();
  findInner(gridOf(position, null, count, follow.radius));
  let tiedCount = 0;
  for (let i = 0; i < count; i++) {
    const moved = Math.hypot(position[i * 3] - start[i * 3], position[i * 3 + 1] - start[i * 3 + 1], position[i * 3 + 2] - start[i * 3 + 2]);
    if (moved > 0.0001) result.moved++;
    if (moved > result.furthest) result.furthest = moved;
    if (!lies[i] || inner[i] === Infinity) continue;
    const left = Math.abs(inner[i]);
    result.gapMean += left;
    if (left > result.gapMax) result.gapMax = left;
    tiedCount++;
  }
  result.gapMean = tiedCount > 0 ? result.gapMean / tiedCount : 0;
  return result;
}
