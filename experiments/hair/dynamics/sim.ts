// Hair physics for strand grooms.
//
// A few hundred guide strands are simulated as chains of particles; the drawn strands take the
// movement of the simulated strands rooted nearest to them (in the vertex shader, from a small
// texture), on top of their groomed shape. So the groom is what the hair looks like at rest,
// exactly, and the simulation only adds how it moves:
//
//  - Roots and hair lying against the head go with the head. Further from the head the pull back
//    to the groomed place gets weak, so the lengths lag behind a turning head and swing.
//  - Hair that hangs free keeps the way it hangs when the head tilts or turns: its groomed shape
//    is carried by the point where the strand leaves the head, not turned with the head. So the
//    lengths hang toward the ground, and drag round after a turning head.
//  - Strands keep their length (each particle follows the one above it).
//  - Hair is kept out of the body: capsules on the bones and spheres on the head. A particle may
//    be as deep in a shape as it was groomed (the shapes are rough), never deeper.
//
// No renderer dependency.

export type Collider = {
  /** End points in the space the hair is simulated in, for the current pose. */
  a: [number, number, number];
  b: [number, number, number];
  radius: number;
};

export type HairSimOptions = {
  /** How many guide strands to simulate at most. */
  strands?: number;
  /** Every `stride`-th guide point becomes a particle (the last point always does). */
  stride?: number;
  /**
   * Short cuts: hair that lies on the head is not held fast along its whole length. From a few
   * centimetres out from its root it gives, more the longer it is, so the long hair on top
   * springs when the head moves while stubble and short sides stay put.
   */
  springy?: boolean;
};

/** Pull toward the groomed place per 1/60 s: for hair on the head, and for hair hanging free. */
const PULL_ON_HEAD = 1;
const PULL_FREE = 0.03;
/** Distance from the head (metres) up to which hair counts as lying on it, and from which it hangs free. */
const ON_HEAD_M = 0.014;
const FREE_M = 0.05;
/** Springy hair on the head: the length from the root from which it starts to give and at which it gives most, and the pull it then still has. */
const GIVE_FROM_M = 0.025;
const GIVE_FULL_M = 0.1;
const PULL_GIVING = 0.07;
/** Share of velocity kept per 1/60 s. */
const DAMPING = 0.955;
/** A root that moves further than this in one step has been moved, not swung: the strand goes with it. */
const TELEPORT_M = 0.07;
/** A strand lying on the head whose tip is further from its place than this share of its length has been thrown over. */
const THROWN_OVER = 0.6;
/** Fastest a particle may travel per 1/60 s, metres. */
const MAX_STEP_M = 0.035;
/** Gap kept between hair and a collider's surface, metres. */
const SKIN_M = 0.002;

export class HairSim {
  /** Simulated strands and particles per strand. */
  readonly strandCount: number;
  readonly pointCount: number;
  /** Index of the guide strand each simulated strand is. */
  readonly guide: Uint32Array;
  /** Guide point index of each particle along its strand. */
  readonly pointIndex: Uint16Array;
  /** Groomed particle positions in the hair's own (head) space. */
  readonly rest: Float32Array;
  /** Root position of each simulated strand in head space, for mapping drawn strands onto them. */
  readonly roots: Float32Array;
  /** Movement of each particle away from its groomed place, in head space: what the shader adds. */
  readonly displacement: Float32Array;
  private readonly pos: Float32Array;
  private readonly prev: Float32Array;
  private readonly target: Float32Array;
  private readonly pull: Float32Array;
  /** 0 for hair held on the head to 1 for hair hanging free. */
  private readonly free: Float32Array;
  private readonly springy: boolean;
  /** Per strand: its length, and whether all of it lies on the head (none of it hangs free). */
  private readonly length: Float32Array;
  /** Where every particle belonged at the last step. */
  private readonly lastTarget: Float32Array;
  private readonly onHead: Uint8Array;
  /** Per strand: the last particle that lies on the head, which carries the lengths below it. */
  private readonly anchor: Uint16Array;
  private readonly segment: Float32Array;
  private allowed = new Float32Array(0);
  private colliderCount = 0;
  private warm = false;

  /**
   * `guides` are the groomed guide strands (`guideCount` strands of `pointsPerStrand` points, head
   * space) and `headDistance` how far each guide point lies from the head's surface.
   */
  constructor(guides: Float32Array, guideCount: number, pointsPerStrand: number, headDistance: ArrayLike<number>, opts: HairSimOptions = {}) {
    const P = pointsPerStrand;
    const stride = Math.max(1, opts.stride ?? 2);
    const want = Math.max(1, Math.min(guideCount, opts.strands ?? 320));
    const step = guideCount / want;
    this.strandCount = want;
    const points: number[] = [];
    for (let i = 0; i < P - 1; i += stride) points.push(i);
    points.push(P - 1);
    this.pointIndex = Uint16Array.from(points);
    this.pointCount = points.length;
    const n = this.strandCount * this.pointCount;
    this.guide = new Uint32Array(this.strandCount);
    this.rest = new Float32Array(n * 3);
    this.roots = new Float32Array(this.strandCount * 3);
    this.displacement = new Float32Array(n * 4);
    this.pos = new Float32Array(n * 3);
    this.prev = new Float32Array(n * 3);
    this.target = new Float32Array(n * 3);
    this.pull = new Float32Array(n);
    this.free = new Float32Array(n);
    this.anchor = new Uint16Array(this.strandCount);
    this.segment = new Float32Array(n);
    for (let s = 0; s < this.strandCount; s++) this.guide[s] = Math.min(guideCount - 1, Math.floor(s * step));
    this.springy = opts.springy === true;
    this.lastTarget = new Float32Array(n * 3);
    this.length = new Float32Array(this.strandCount);
    this.onHead = new Uint8Array(this.strandCount);
    this.setGroom(guides, headDistance, P);
  }

  /** Take a new groomed shape (the head or body changed shape) and let the hair settle from it. */
  setGroom(guides: Float32Array, headDistance: ArrayLike<number>, pointsPerStrand: number) {
    const { strandCount: S, pointCount: Q } = this;
    for (let s = 0; s < S; s++) {
      let along = 0;
      for (let q = 0; q < Q; q++) {
        const src = (this.guide[s] * pointsPerStrand + this.pointIndex[q]) * 3, o = (s * Q + q) * 3;
        this.rest[o] = guides[src]; this.rest[o + 1] = guides[src + 1]; this.rest[o + 2] = guides[src + 2];
        if (q > 0) along += Math.hypot(this.rest[o] - this.rest[o - 3], this.rest[o + 1] - this.rest[o - 2], this.rest[o + 2] - this.rest[o - 1]);
        const d = headDistance[this.guide[s] * pointsPerStrand + this.pointIndex[q]];
        const t = Math.min(1, Math.max(0, (d - ON_HEAD_M) / (FREE_M - ON_HEAD_M)));
        // The root is the head; from there the hold eases off with the distance from it.
        const free = q === 0 ? 0 : t * t * (3 - 2 * t);
        this.free[s * Q + q] = free;
        this.pull[s * Q + q] = PULL_ON_HEAD + (PULL_FREE - PULL_ON_HEAD) * free;
        if (this.springy && q > 0) {
          const g = Math.min(1, Math.max(0, (along - GIVE_FROM_M) / (GIVE_FULL_M - GIVE_FROM_M)));
          this.pull[s * Q + q] = Math.min(this.pull[s * Q + q], PULL_ON_HEAD + (PULL_GIVING - PULL_ON_HEAD) * g * g * (3 - 2 * g));
        }
        if (q === 0 || (free === 0 && this.anchor[s] === q - 1)) this.anchor[s] = q;
        if (q > 0) this.segment[s * Q + q] = Math.hypot(this.rest[o] - this.rest[o - 3], this.rest[o + 1] - this.rest[o - 2], this.rest[o + 2] - this.rest[o - 1]);
      }
      this.roots.set(this.rest.subarray(s * Q * 3, s * Q * 3 + 3), s * 3);
      this.length[s] = along;
      let lies = 1;
      for (let q = 0; q < Q; q++) if (this.free[s * Q + q] > 0) lies = 0;
      this.onHead[s] = lies;
    }
    this.warm = false;
    this.displacement.fill(0);
  }

  /**
   * How deep each particle may go into each collider: the collider's radius, or less where the
   * groom itself lies inside it. `matrix` and `colliders` describe the pose the groom was made
   * for (head upright on the resting body).
   */
  setColliders(matrix: Float32Array, colliders: Collider[]) {
    const n = this.strandCount * this.pointCount;
    this.colliderCount = colliders.length;
    this.allowed = new Float32Array(n * colliders.length);
    const p: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      transform(matrix, this.rest, i * 3, p);
      for (let c = 0; c < colliders.length; c++) {
        const d = distanceToSegment(p, colliders[c]);
        this.allowed[i * colliders.length + c] = Math.min(colliders[c].radius + SKIN_M, Math.max(0, d - 0.0005));
      }
    }
  }

  /**
   * Advance by `dt` seconds. `matrix` (row-major 3x4) carries the hair's own space into the space
   * of the colliders for the current pose; `colliders` must be the ones given to `setColliders`,
   * in the same order, at their current places. `upright` (row-major 3x3, the identity when
   * omitted) is how hair that hangs free is turned: with the body, not with the head.
   */
  step(dt: number, matrix: Float32Array, colliders: Collider[], upright: Float32Array = UPRIGHT) {
    const { strandCount: S, pointCount: Q, pos, prev, target, rest } = this;
    const p: [number, number, number] = [0, 0, 0];
    for (let s = 0; s < S; s++) {
      const a = (s * Q + this.anchor[s]) * 3;
      transform(matrix, rest, a, p);
      const ax = p[0], ay = p[1], az = p[2];
      for (let q = 0; q < Q; q++) {
        const i = s * Q + q, o = i * 3;
        transform(matrix, rest, o, p);
        const free = this.free[i];
        if (free > 0) {
          // Hanging from the anchor as groomed, turned only as the body is.
          const x = rest[o] - rest[a], y = rest[o + 1] - rest[a + 1], z = rest[o + 2] - rest[a + 2];
          p[0] += (ax + upright[0] * x + upright[1] * y + upright[2] * z - p[0]) * free;
          p[1] += (ay + upright[3] * x + upright[4] * y + upright[5] * z - p[1]) * free;
          p[2] += (az + upright[6] * x + upright[7] * y + upright[8] * z - p[2]) * free;
        }
        target[o] = p[0]; target[o + 1] = p[1]; target[o + 2] = p[2];
      }
    }
    if (!this.warm || dt <= 0) {
      if (!this.warm) {
        // First frame: the hair is where it was groomed.
        pos.set(target);
        prev.set(target);
        this.warm = true;
      } else {
        // Time standing still (the creator is paused): the hair keeps the shape it has, on the
        // head. If the head is moved meanwhile (another pose, a turn of the stage), the hair
        // goes with it. Left where it was, it hung in the air beside the head.
        const last = this.lastTarget;
        for (let i = 0; i < pos.length; i++) {
          const moved = target[i] - last[i];
          pos[i] += moved;
          prev[i] += moved;
        }
      }
      this.lastTarget.set(target);
      this.writeDisplacement(matrix);
      return;
    }
    const h = Math.min(dt, 1 / 30);
    const frames = h * 60;
    const damping = Math.pow(DAMPING, frames);
    const maxStep = MAX_STEP_M * frames;
    const useColliders = colliders.length === this.colliderCount && this.colliderCount > 0;
    for (let s = 0; s < S; s++) {
      for (let q = 0; q < Q; q++) {
        const i = s * Q + q, o = i * 3;
        if (q === 0) {
          const jx = target[o] - pos[o], jy = target[o + 1] - pos[o + 1], jz = target[o + 2] - pos[o + 2];
          if (jx * jx + jy * jy + jz * jz > TELEPORT_M * TELEPORT_M) {
            // The character was moved (a cut to another pose): the whole strand goes along.
            for (let k = o; k < o + Q * 3; k += 3) {
              pos[k] += jx; pos[k + 1] += jy; pos[k + 2] += jz;
              prev[k] += jx; prev[k + 1] += jy; prev[k + 2] += jz;
            }
          }
          prev[o] = pos[o]; prev[o + 1] = pos[o + 1]; prev[o + 2] = pos[o + 2];
          pos[o] = target[o]; pos[o + 1] = target[o + 1]; pos[o + 2] = target[o + 2];
          continue;
        }
        const pull = this.pull[i];
        const hold = 1 - Math.pow(1 - pull, frames);
        let vx = (pos[o] - prev[o]) * damping, vy = (pos[o + 1] - prev[o + 1]) * damping, vz = (pos[o + 2] - prev[o + 2]) * damping;
        const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (speed > maxStep) {
          const f = maxStep / speed;
          vx *= f; vy *= f; vz *= f;
        }
        let x = pos[o] + vx, y = pos[o + 1] + vy, z = pos[o + 2] + vz;
        prev[o] = pos[o]; prev[o + 1] = pos[o + 1]; prev[o + 2] = pos[o + 2];
        x += (target[o] - x) * hold; y += (target[o + 1] - y) * hold; z += (target[o + 2] - z) * hold;
        // Out of the body, then back to its length from the particle above; twice, so that
        // neither undoes the other.
        for (let pass = 0; pass < 2; pass++) {
          if (useColliders) {
            for (let c = 0; c < colliders.length; c++) {
              const col = colliders[c];
              const limit = this.allowed[i * this.colliderCount + c];
              if (limit <= 0) continue;
              const abx = col.b[0] - col.a[0], aby = col.b[1] - col.a[1], abz = col.b[2] - col.a[2];
              const len2 = abx * abx + aby * aby + abz * abz;
              let t = len2 > 0 ? ((x - col.a[0]) * abx + (y - col.a[1]) * aby + (z - col.a[2]) * abz) / len2 : 0;
              t = t < 0 ? 0 : t > 1 ? 1 : t;
              const dx = x - (col.a[0] + abx * t), dy = y - (col.a[1] + aby * t), dz = z - (col.a[2] + abz * t);
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= limit * limit || d2 < 1e-12) continue;
              const push = limit / Math.sqrt(d2);
              x = col.a[0] + abx * t + dx * push; y = col.a[1] + aby * t + dy * push; z = col.a[2] + abz * t + dz * push;
            }
          }
          const len = this.segment[i];
          const ux = x - pos[o - 3], uy = y - pos[o - 2], uz = z - pos[o - 1];
          const cur = Math.sqrt(ux * ux + uy * uy + uz * uz);
          if (cur > 1e-9) {
            const f = len / cur;
            x = pos[o - 3] + ux * f; y = pos[o - 2] + uy * f; z = pos[o - 1] + uz * f;
          } else {
            x = pos[o - 3]; y = pos[o - 2]; z = pos[o - 1];
          }
        }
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      }
      if (this.onHead[s]) {
        // Hair that lies on the head gives a little; it is not left behind. A tip further from
        // its place than most of the strand is long has been thrown over (the head jumped to
        // another pose, another head was put under it), and from the far side of its own root
        // it does not find the way back round the head: the scalp shows where it lay. Put back.
        const tip = (s * Q + Q - 1) * 3;
        const dx = pos[tip] - target[tip], dy = pos[tip + 1] - target[tip + 1], dz = pos[tip + 2] - target[tip + 2];
        const limit = THROWN_OVER * this.length[s];
        if (dx * dx + dy * dy + dz * dz > limit * limit) {
          const from = s * Q * 3, to = from + Q * 3;
          pos.set(target.subarray(from, to), from);
          prev.set(target.subarray(from, to), from);
        }
      }
    }
    this.lastTarget.set(target);
    this.writeDisplacement(matrix);
  }

  /** Put the hair back where it was groomed. */
  reset() {
    this.warm = false;
    this.displacement.fill(0);
  }

  /** Current particle position in the simulation's space (for checks). */
  particle(strand: number, point: number): [number, number, number] {
    const o = (strand * this.pointCount + point) * 3;
    return [this.pos[o], this.pos[o + 1], this.pos[o + 2]];
  }

  /**
   * Movement of every particle from where the head alone would carry it (`matrix` applied to
   * its groomed place), turned back into the hair's own space, which is what the shader adds.
   */
  private writeDisplacement(m: Float32Array) {
    const { pos, rest, displacement } = this;
    const p: [number, number, number] = [0, 0, 0];
    for (let i = 0, n = this.strandCount * this.pointCount; i < n; i++) {
      transform(m, rest, i * 3, p);
      const dx = pos[i * 3] - p[0], dy = pos[i * 3 + 1] - p[1], dz = pos[i * 3 + 2] - p[2];
      displacement[i * 4] = m[0] * dx + m[4] * dy + m[8] * dz;
      displacement[i * 4 + 1] = m[1] * dx + m[5] * dy + m[9] * dz;
      displacement[i * 4 + 2] = m[2] * dx + m[6] * dy + m[10] * dz;
    }
  }
}

const UPRIGHT = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

function transform(m: Float32Array, src: Float32Array, o: number, out: [number, number, number]) {
  const x = src[o], y = src[o + 1], z = src[o + 2];
  out[0] = m[0] * x + m[1] * y + m[2] * z + m[3];
  out[1] = m[4] * x + m[5] * y + m[6] * z + m[7];
  out[2] = m[8] * x + m[9] * y + m[10] * z + m[11];
}

function distanceToSegment(p: [number, number, number], c: Collider): number {
  const abx = c.b[0] - c.a[0], aby = c.b[1] - c.a[1], abz = c.b[2] - c.a[2];
  const len2 = abx * abx + aby * aby + abz * abz;
  let t = len2 > 0 ? ((p[0] - c.a[0]) * abx + (p[1] - c.a[1]) * aby + (p[2] - c.a[2]) * abz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p[0] - (c.a[0] + abx * t), p[1] - (c.a[1] + aby * t), p[2] - (c.a[2] + abz * t));
}

/**
 * For each of `count` roots (xyz triples), the three simulated strands rooted nearest and how
 * much of each one's movement the strand takes (inverse distance, summing to one).
 */
export function nearestStrands(roots: Float32Array, count: number, simRoots: Float32Array): { index: Float32Array; weight: Float32Array } {
  const S = simRoots.length / 3;
  const index = new Float32Array(count * 3), weight = new Float32Array(count * 3);
  for (let c = 0; c < count; c++) {
    const x = roots[c * 3], y = roots[c * 3 + 1], z = roots[c * 3 + 2];
    let i0 = 0, i1 = 0, i2 = 0, d0 = Infinity, d1 = Infinity, d2 = Infinity;
    for (let s = 0; s < S; s++) {
      const dx = simRoots[s * 3] - x, dy = simRoots[s * 3 + 1] - y, dz = simRoots[s * 3 + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < d0) { i2 = i1; d2 = d1; i1 = i0; d1 = d0; i0 = s; d0 = d; }
      else if (d < d1) { i2 = i1; d2 = d1; i1 = s; d1 = d; }
      else if (d < d2) { i2 = s; d2 = d; }
    }
    const w0 = 1 / (Math.sqrt(d0) + 1e-4), w1 = S > 1 ? 1 / (Math.sqrt(d1) + 1e-4) : 0, w2 = S > 2 ? 1 / (Math.sqrt(d2) + 1e-4) : 0;
    const sum = w0 + w1 + w2;
    index.set([i0, i1, i2], c * 3);
    weight.set([w0 / sum, w1 / sum, w2 / sum], c * 3);
  }
  return { index, weight };
}
