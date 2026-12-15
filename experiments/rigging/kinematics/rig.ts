// Body skeleton math. The tests construct a small rig; no body asset is required.
//
// Every bone's rest frame is the body's own axes (x to the character's left, y up, z forward),
// so a bone's rotation is simply how far it has turned from the rest pose, and its skin matrix is
// "turn about the joint, then move the joint". Joints move with the body's shape.
//
// No renderer dependency: forward kinematics, two-bone IK and skin-weight transfer are shared
// with the unit tests.

export type Vec3 = [number, number, number];
/** Quaternion as [x, y, z, w]. */
export type Quat = [number, number, number, number];

export type RigInfo = {
  influences: number;
  /** Degrees the feet are rolled in the rest pose. */
  footRollDeg?: number;
  bones: { name: string; parent: number; head: Vec3; tail: Vec3 }[];
};

export const quatIdentity = (): Quat => [0, 0, 0, 1];

export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

export const quatConj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];

export function quatAxisAngle(axis: Vec3, radians: number): Quat {
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const s = Math.sin(radians / 2) / len;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(radians / 2)];
}

export function quatRotate(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}

/** Rotation from Euler angles in degrees: about z (lean sideways), then x (bend), then y (twist), innermost first y. */
export function quatEuler(xDeg: number, yDeg: number, zDeg: number): Quat {
  const r = Math.PI / 180;
  return quatMul(quatMul(quatAxisAngle([0, 0, 1], zDeg * r), quatAxisAngle([1, 0, 0], xDeg * r)), quatAxisAngle([0, 1, 0], yDeg * r));
}

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = dot < 0 ? -1 : 1;
  dot *= s;
  if (dot > 0.9995) return quatNormalize([a[0] + (b[0] * s - a[0]) * t, a[1] + (b[1] * s - a[1]) * t, a[2] + (b[2] * s - a[2]) * t, a[3] + (b[3] * s - a[3]) * t]);
  const theta = Math.acos(dot), sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin, wb = (Math.sin(t * theta) / sin) * s;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb, a[3] * wa + b[3] * wb];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec3): Vec3 => {
  const len = length(a) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};
export const vec = { sub, add, scale, dot, cross, length, normalize };

/** Orthonormal frame with x along `dir` and y as close to `side` as it can be. */
function frame(dir: Vec3, side: Vec3): [Vec3, Vec3, Vec3] {
  const x = normalize(dir);
  const y = normalize(sub(side, scale(x, dot(side, x))));
  return [x, y, cross(x, y)];
}

/**
 * Rotation that takes the frame (`dir0`, `side0`) onto (`dir1`, `side1`): the direction is matched
 * exactly, the side as closely as the direction allows. This is how a limb is aimed without
 * leaving its twist to chance.
 */
export function quatFromFrames(dir0: Vec3, side0: Vec3, dir1: Vec3, side1: Vec3): Quat {
  const a = frame(dir0, side0), b = frame(dir1, side1);
  // R = B * A^T, columns of A and B are the frame axes.
  const m = (r: number, c: number) => b[0][r] * a[0][c] + b[1][r] * a[1][c] + b[2][r] * a[2][c];
  const m00 = m(0, 0), m11 = m(1, 1), m22 = m(2, 2);
  const trace = m00 + m11 + m22;
  let q: Quat;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4];
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    q = [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s];
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    q = [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s];
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    q = [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s];
  }
  return quatNormalize(q);
}

/** A limb of two bones and an end (arm: upper arm, forearm, hand; leg: thigh, shin, foot). */
export type Limb = {
  upper: number;
  lower: number;
  end: number;
  /** Rest directions and lengths of the two bones, and the hinge axis the joint between them bends about. */
  upperDir: Vec3;
  lowerDir: Vec3;
  upperLength: number;
  lowerLength: number;
  hinge: Vec3;
  /** Bend of the hinge in the rest pose, radians (0 = straight). */
  restBend: number;
};

export class Rig {
  readonly count: number;
  readonly names: string[];
  readonly parent: Int16Array;
  /** Joint positions for the current body shape, rest pose. */
  readonly rest: Float32Array;
  /** Far end of each bone relative to its joint, rest pose. */
  readonly tail: Float32Array;
  /** Rotation of each bone relative to its parent (identity = rest). */
  readonly local: Quat[];
  /** Movement of the root joint (the hips) from its rest place. */
  rootOffset: Vec3 = [0, 0, 0];
  /** After `update`: rotation of each bone and where its joint is. */
  readonly worldRot: Quat[];
  readonly worldPos: Float32Array;
  private readonly index = new Map<string, number>();
  private readonly base: Float32Array;

  constructor(readonly info: RigInfo) {
    this.count = info.bones.length;
    this.names = info.bones.map((b) => b.name);
    this.parent = Int16Array.from(info.bones.map((b) => b.parent));
    this.base = Float32Array.from(info.bones.flatMap((b) => b.head));
    this.rest = new Float32Array(this.base);
    this.tail = Float32Array.from(info.bones.flatMap((b) => sub(b.tail, b.head)));
    this.local = info.bones.map(() => quatIdentity());
    this.worldRot = info.bones.map(() => quatIdentity());
    this.worldPos = new Float32Array(this.base);
    info.bones.forEach((b, i) => {
      if (b.parent >= i) throw new Error(`rig bone ${b.name} comes before its parent`);
      this.index.set(b.name, i);
    });
  }

  bone(name: string): number {
    const i = this.index.get(name);
    if (i === undefined) throw new Error(`no bone '${name}' in the rig`);
    return i;
  }

  has(name: string): boolean {
    return this.index.has(name);
  }

  /** Joint positions for a body shape: the unshaped joints plus weighted per-target offsets. */
  setShape(targets: Iterable<[Float32Array, number]>) {
    this.rest.set(this.base);
    for (const [delta, weight] of targets) {
      for (let i = 0; i < this.rest.length; i++) this.rest[i] += delta[i] * weight;
    }
  }

  restJoint(i: number): Vec3 {
    return [this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]];
  }

  joint(i: number): Vec3 {
    return [this.worldPos[i * 3], this.worldPos[i * 3 + 1], this.worldPos[i * 3 + 2]];
  }

  /** Far end of a bone in the current pose. */
  tip(i: number): Vec3 {
    return add(this.joint(i), quatRotate(this.worldRot[i], [this.tail[i * 3], this.tail[i * 3 + 1], this.tail[i * 3 + 2]]));
  }

  /** Back to the rest pose. */
  reset() {
    for (const q of this.local) {
      q[0] = q[1] = q[2] = 0;
      q[3] = 1;
    }
    this.rootOffset = [0, 0, 0];
  }

  /** Forward kinematics: world rotations and joint positions from the local rotations. */
  update(from = 0) {
    for (let i = from; i < this.count; i++) this.updateBone(i);
  }

  private updateBone(i: number) {
    const p = this.parent[i];
    if (p < 0) {
      this.worldRot[i] = [...this.local[i]] as Quat;
      this.worldPos[i * 3] = this.rest[i * 3] + this.rootOffset[0];
      this.worldPos[i * 3 + 1] = this.rest[i * 3 + 1] + this.rootOffset[1];
      this.worldPos[i * 3 + 2] = this.rest[i * 3 + 2] + this.rootOffset[2];
      return;
    }
    this.worldRot[i] = quatMul(this.worldRot[p], this.local[i]);
    const o = quatRotate(this.worldRot[p], [this.rest[i * 3] - this.rest[p * 3], this.rest[i * 3 + 1] - this.rest[p * 3 + 1], this.rest[i * 3 + 2] - this.rest[p * 3 + 2]]);
    this.worldPos[i * 3] = this.worldPos[p * 3] + o[0];
    this.worldPos[i * 3 + 1] = this.worldPos[p * 3 + 1] + o[1];
    this.worldPos[i * 3 + 2] = this.worldPos[p * 3 + 2] + o[2];
  }

  /** Give a bone a rotation in body space; its local rotation follows from its parent's. Parents must be up to date. */
  setWorldRotation(i: number, q: Quat) {
    const p = this.parent[i];
    this.local[i] = p < 0 ? ([...q] as Quat) : quatMul(quatConj(this.worldRot[p]), q);
    this.updateBone(i);
  }

  /** Where a point of the rest pose bound entirely to bone `i` is in the current pose. */
  transformPoint(i: number, p: Vec3): Vec3 {
    return add(this.joint(i), quatRotate(this.worldRot[i], sub(p, this.restJoint(i))));
  }

  /** The two-bone chain ending at `end` (a hand or a foot), measured on the current shape. */
  limb(end: string): Limb {
    const e = this.bone(end), lower = this.parent[e], upper = this.parent[lower];
    const a = this.restJoint(upper), b = this.restJoint(lower), c = this.restJoint(e);
    const upperDir = normalize(sub(b, a)), lowerDir = normalize(sub(c, b));
    const bend = Math.acos(Math.min(1, Math.max(-1, dot(upperDir, lowerDir))));
    // The joint bends about the normal of the plane its two bones span. Nearly straight in the
    // rest pose, that plane is undefined: knees then bend about the body's x axis.
    const hinge = bend > 0.05 ? normalize(cross(upperDir, lowerDir)) : normalize(sub([1, 0, 0], scale(upperDir, upperDir[0])));
    return { upper, lower, end: e, upperDir, lowerDir, upperLength: length(sub(b, a)), lowerLength: length(sub(c, b)), hinge, restBend: bend };
  }

  /**
   * Aim a limb: the upper bone along `dir` (body space), the joint bent by `bend` radians with
   * the elbow or knee pointing as close to `pole` as the direction allows.
   */
  aimLimb(limb: Limb, dir: Vec3, pole: Vec3, bend: number) {
    const d = normalize(dir);
    let side = sub(pole, scale(d, dot(pole, d)));
    if (length(side) < 1e-5) side = sub([0, 0, 1], scale(d, d[2]));
    side = normalize(side);
    // The joint points along `side`, so the lower bone swings away from it about this axis.
    const hinge = cross(side, d);
    this.setWorldRotation(limb.upper, quatFromFrames(limb.upperDir, limb.hinge, d, hinge));
    const lower = quatRotate(quatAxisAngle(hinge, bend), d);
    this.setWorldRotation(limb.lower, quatFromFrames(limb.lowerDir, limb.hinge, lower, hinge));
  }

  /**
   * Two-bone inverse kinematics: place the limb's end joint at `target` (body space), with the
   * elbow or knee pointing toward `pole`. A target out of reach is approached as far as the limb
   * stretches. Returns how far the end joint is left from the target.
   */
  reachLimb(limb: Limb, target: Vec3, pole: Vec3): number {
    const root = this.joint(limb.upper);
    const to = sub(target, root);
    const l1 = limb.upperLength, l2 = limb.lowerLength;
    const dist = Math.min(Math.max(length(to), Math.abs(l1 - l2) + 1e-4), l1 + l2 - 1e-4);
    const d = normalize(to);
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
    const cosK = Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2)));
    let side = sub(pole, scale(d, dot(pole, d)));
    if (length(side) < 1e-5) side = sub([0, 0, 1], scale(d, d[2]));
    side = normalize(side);
    const sinA = Math.sqrt(1 - cosA * cosA);
    const upperDir = add(scale(d, cosA), scale(side, sinA));
    this.aimLimb(limb, upperDir, side, Math.PI - Math.acos(cosK));
    this.updateBone(limb.end);
    return length(sub(this.joint(limb.end), target));
  }

  /**
   * Skin matrices for a GPU or CPU skinner, row-major 3x4 per bone: `p' = R (p - joint) + posed joint`.
   */
  skinMatrices(out: Float32Array = new Float32Array(this.count * 12)): Float32Array {
    for (let i = 0; i < this.count; i++) {
      const [x, y, z, w] = this.worldRot[i];
      const o = i * 12;
      const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - z * w), r02 = 2 * (x * z + y * w);
      const r10 = 2 * (x * y + z * w), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - x * w);
      const r20 = 2 * (x * z - y * w), r21 = 2 * (y * z + x * w), r22 = 1 - 2 * (x * x + y * y);
      const jx = this.rest[i * 3], jy = this.rest[i * 3 + 1], jz = this.rest[i * 3 + 2];
      out[o] = r00; out[o + 1] = r01; out[o + 2] = r02; out[o + 3] = this.worldPos[i * 3] - (r00 * jx + r01 * jy + r02 * jz);
      out[o + 4] = r10; out[o + 5] = r11; out[o + 6] = r12; out[o + 7] = this.worldPos[i * 3 + 1] - (r10 * jx + r11 * jy + r12 * jz);
      out[o + 8] = r20; out[o + 9] = r21; out[o + 10] = r22; out[o + 11] = this.worldPos[i * 3 + 2] - (r20 * jx + r21 * jy + r22 * jz);
    }
    return out;
  }
}

/** Linear blend skinning of rest-pose points on the CPU (what the GPU does for the drawn meshes). */
export function skinPoints(matrices: Float32Array, skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number>, influences: number, rest: Float32Array, out: Float32Array) {
  for (let v = 0, n = rest.length / 3; v < n; v++) {
    const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2];
    let ox = 0, oy = 0, oz = 0;
    for (let k = 0; k < influences; k++) {
      const w = skinWeight[v * influences + k];
      if (w === 0) continue;
      const m = skinIndex[v * influences + k] * 12;
      ox += w * (matrices[m] * x + matrices[m + 1] * y + matrices[m + 2] * z + matrices[m + 3]);
      oy += w * (matrices[m + 4] * x + matrices[m + 5] * y + matrices[m + 6] * z + matrices[m + 7]);
      oz += w * (matrices[m + 8] * x + matrices[m + 9] * y + matrices[m + 10] * z + matrices[m + 11]);
    }
    out[v * 3] = ox; out[v * 3 + 1] = oy; out[v * 3 + 2] = oz;
  }
}

/**
 * Skin weights for a garment from the body it is bound to: each garment vertex takes the blended
 * weights of the body vertices it follows, cut to the strongest `influences` and renormalised.
 * `toBone` hands a share of each vertex to one bone (the collar, which rides the head, to the neck).
 */
export function transferSkinWeights(
  binding: { neighbours: number; bodyIndex: Uint32Array; bodyWeight: Float32Array },
  bodySkinIndex: ArrayLike<number>,
  bodySkinWeight: ArrayLike<number>,
  influences: number,
  boneCount: number,
  toBone?: { bone: number; share: ArrayLike<number> | null },
): { skinIndex: Uint16Array; skinWeight: Float32Array } {
  const k = binding.neighbours;
  const n = binding.bodyIndex.length / k;
  const skinIndex = new Uint16Array(n * influences);
  const skinWeight = new Float32Array(n * influences);
  const acc = new Float32Array(boneCount);
  const touched: number[] = [];
  for (let v = 0; v < n; v++) {
    touched.length = 0;
    for (let j = v * k; j < (v + 1) * k; j++) {
      const b = binding.bodyIndex[j], w = binding.bodyWeight[j];
      for (let i = 0; i < influences; i++) {
        const sw = bodySkinWeight[b * influences + i];
        if (sw === 0) continue;
        const bone = bodySkinIndex[b * influences + i];
        if (acc[bone] === 0) touched.push(bone);
        acc[bone] += w * sw;
      }
    }
    const share = toBone?.share ? Math.min(1, Math.max(0, toBone.share[v])) : 0;
    if (toBone && share > 0) {
      for (const bone of touched) acc[bone] *= 1 - share;
      if (acc[toBone.bone] === 0) touched.push(toBone.bone);
      acc[toBone.bone] += share;
    }
    touched.sort((a, b) => acc[b] - acc[a]);
    let sum = 0;
    for (let i = 0; i < influences && i < touched.length; i++) sum += acc[touched[i]];
    for (let i = 0; i < influences; i++) {
      const bone = touched[i];
      skinIndex[v * influences + i] = bone ?? 0;
      skinWeight[v * influences + i] = bone === undefined || sum === 0 ? 0 : acc[bone] / sum;
    }
    for (const bone of touched) acc[bone] = 0;
  }
  return { skinIndex, skinWeight };
}
