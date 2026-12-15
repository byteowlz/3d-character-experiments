// Body poses and motion for the rig.
//
// A pose is written the way one would describe it: how far the arms hang from the body, how much
// the elbows bend, where the feet stand, how the hips and spine lean. `applyPose` turns that into
// bone rotations: the spine and fingers by turning the bones, the arms by aiming them, the legs
// by inverse kinematics from the feet, so the feet stay planted when the hips move.
//
// Motion is a pose that changes with time: a base pose with breathing and weight shifts layered
// on it (idle), or a cycle written out as functions of its phase (walk, wave).
//
// No renderer dependency.

import { Rig, quatAxisAngle, quatEuler, quatMul, quatRotate, vec, type Limb, type Quat, type Vec3 } from "./rig";

export type ArmPose = {
  /** Degrees the upper arm hangs away from the body (0 = straight down). */
  out: number;
  /** Degrees it swings forward (negative: back). */
  fwd: number;
  /** Degrees the elbow is bent (0 = straight). */
  elbow: number;
  /** How far the elbow points outward rather than back, 0..1 and beyond. */
  elbowOut: number;
  /** How far the elbow points down rather than back: with a raised arm this lifts the forearm. */
  elbowDown: number;
  /** Degrees the forearm and hand are turned about the forearm (positive turns the palm forward). */
  twist: number;
  /** Degrees the shoulder is raised. */
  shrug: number;
  /** Degrees each finger joint is curled. */
  curl: number;
};

export type LegPose = {
  /** Where the ankle is, relative to its place in the stance: outward, up, forward (metres). */
  foot: Vec3;
  /** Degrees the toes point outward. */
  yaw: number;
  /** Degrees the toes are lifted (negative: heel lifted). */
  pitch: number;
  /** How far the knee points outward rather than forward. */
  kneeOut: number;
  /** Degrees the toes bend up against the foot. */
  toe: number;
};

export type Turn = { pitch: number; yaw: number; roll: number };

export type BodyPose = {
  /** Half the distance between the ankles, metres. */
  stance: number;
  /** Movement of the hips (metres: to the character's left, up, forward) and their rotation. */
  hips: Turn & { shift: Vec3 };
  /** Rotation of the upper body against the hips, spread over the spine. */
  spine: Turn;
  /** Rotation of the head against the chest. */
  head: Turn;
  armL: ArmPose;
  armR: ArmPose;
  legL: LegPose;
  legR: LegPose;
};

const arm = (p: Partial<ArmPose> = {}): ArmPose => ({ out: 7, fwd: 2, elbow: 16, elbowOut: 0.3, elbowDown: 0, twist: 0, shrug: 0, curl: 24, ...p });
const leg = (p: Partial<LegPose> = {}): LegPose => ({ foot: [0, 0, 0], yaw: 9, pitch: 0, kneeOut: 0.12, toe: 0, ...p });
const turn = (pitch = 0, yaw = 0, roll = 0): Turn => ({ pitch, yaw, roll });

/**
 * Standing at ease: arms hanging, elbows and fingers loose, feet under the hips. The hips sit a
 * little lower than in the rest pose in every standing pose: the rest legs are straight, and a
 * straight leg has no reach left to keep its foot down when the hips rise.
 */
export const RELAXED: BodyPose = {
  stance: 0.088,
  hips: { ...turn(), shift: [0, -0.007, 0] },
  spine: turn(-1.5),
  head: turn(),
  armL: arm(),
  armR: arm(),
  legL: leg(),
  legR: leg(),
};

/** Weight on the left leg: that hip up, the shoulders tilted the other way, the right leg loose. */
const CONTRAPPOSTO: BodyPose = {
  stance: 0.085,
  hips: { pitch: 0, yaw: -5, roll: 5, shift: [0.038, -0.016, 0] },
  spine: turn(-1, 7, -7.5),
  head: turn(0, -2, 2.5),
  armL: arm({ out: 5, fwd: -3, elbow: 11 }),
  armR: arm({ out: 9, fwd: 7, elbow: 26, curl: 30 }),
  legL: leg({ foot: [-0.012, 0, -0.01], yaw: 6 }),
  legR: leg({ foot: [0.035, 0.006, 0.075], yaw: 24, pitch: -5, kneeOut: 0.3 }),
};

const CONFIDENT: BodyPose = {
  stance: 0.125,
  hips: { ...turn(), shift: [0, -0.012, 0] },
  spine: turn(-4),
  head: turn(-2),
  armL: arm({ out: 13, fwd: -2, elbow: 24, elbowOut: 0.9, curl: 34 }),
  armR: arm({ out: 13, fwd: -2, elbow: 24, elbowOut: 0.9, curl: 34 }),
  legL: leg({ yaw: 14 }),
  legR: leg({ yaw: 14 }),
};

const mirrorTurn = (t: Turn): Turn => ({ pitch: t.pitch, yaw: -t.yaw, roll: -t.roll });

/** The same pose with left and right exchanged. */
export function mirrorPose(p: BodyPose): BodyPose {
  return {
    stance: p.stance,
    hips: { ...mirrorTurn(p.hips), shift: [-p.hips.shift[0], p.hips.shift[1], p.hips.shift[2]] },
    spine: mirrorTurn(p.spine),
    head: mirrorTurn(p.head),
    armL: { ...p.armR },
    armR: { ...p.armL },
    legL: { ...p.legR, foot: [...p.legR.foot] as Vec3 },
    legR: { ...p.legL, foot: [...p.legL.foot] as Vec3 },
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixTurn = (a: Turn, b: Turn, t: number): Turn => ({ pitch: mix(a.pitch, b.pitch, t), yaw: mix(a.yaw, b.yaw, t), roll: mix(a.roll, b.roll, t) });
const mixVec = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function mixRecord<T extends Record<string, unknown>>(a: T, b: T, t: number): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(a)) {
    const va = a[key], vb = b[key];
    out[key] = typeof va === "number" ? mix(va, vb as number, t) : mixVec(va as Vec3, vb as Vec3, t);
  }
  return out as T;
}

/** Pose between two poses: every figure of the description is interpolated, not the bones. */
export function mixPose(a: BodyPose, b: BodyPose, t: number): BodyPose {
  return {
    stance: mix(a.stance, b.stance, t),
    hips: { ...mixTurn(a.hips, b.hips, t), shift: mixVec(a.hips.shift, b.hips.shift, t) },
    spine: mixTurn(a.spine, b.spine, t),
    head: mixTurn(a.head, b.head, t),
    armL: mixRecord(a.armL, b.armL, t),
    armR: mixRecord(a.armR, b.armR, t),
    legL: mixRecord(a.legL, b.legL, t),
    legR: mixRecord(a.legR, b.legR, t),
  };
}

const clonePose = (p: BodyPose): BodyPose => mixPose(p, p, 0);
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const TAU = Math.PI * 2;

export const POSES = [
  { id: "natural", label: "Natural" },
  { id: "relaxed", label: "At Ease" },
  { id: "contrapposto", label: "Weight on One Leg" },
  { id: "confident", label: "Confident" },
  { id: "rest", label: "A-Pose" },
] as const;
export type PoseId = (typeof POSES)[number]["id"];

export const ANIMATIONS = [
  { id: "idle", label: "Idle" },
  { id: "walk", label: "Walk" },
  { id: "wave", label: "Wave" },
  { id: "turn", label: "Turn Around" },
  { id: "still", label: "Hold Still" },
] as const;
export type AnimationId = (typeof ANIMATIONS)[number]["id"];

/** The pose a character stands in at time `t` (seconds) for a pose choice, before any motion. */
export function basePose(id: PoseId, t: number): BodyPose | null {
  switch (id) {
    case "rest": return null;
    case "relaxed": return RELAXED;
    case "contrapposto": return CONTRAPPOSTO;
    case "confident": return CONFIDENT;
    case "natural": {
      // People do not hold one stance: at ease, then the weight goes onto one leg, back, onto
      // the other. One round takes 44 seconds; each change takes about two.
      const round = 44, phase = (((t + 5) % round) + round) % round;
      const stops: [number, BodyPose][] = [[0, RELAXED], [9, CONTRAPPOSTO], [22, RELAXED], [29, mirrorPose(CONTRAPPOSTO)], [44, RELAXED]];
      for (let i = 0; i < stops.length - 1; i++) {
        if (phase < stops[i + 1][0]) return mixPose(stops[i][1], stops[i + 1][1], smooth((phase - (stops[i + 1][0] - 2.2)) / 2.2));
      }
      return RELAXED;
    }
  }
}

/** Breathing, small weight shifts and loose arms on top of a standing pose. */
export function idleMotion(base: BodyPose, t: number): BodyPose {
  const p = clonePose(base);
  const breath = Math.sin((TAU * t) / 4.2);
  const sway = Math.sin((TAU * t) / 7.3) * 0.7 + Math.sin((TAU * t) / 11.9 + 1.3) * 0.3;
  const drift = Math.sin((TAU * t) / 9.1 + 0.6);
  p.spine.pitch -= 0.9 * breath;
  p.hips.shift[1] += 0.0012 * breath;
  p.hips.shift[0] += 0.007 * sway;
  p.hips.shift[2] += 0.004 * drift;
  p.hips.roll += 0.9 * sway;
  p.spine.roll -= 1.3 * sway;
  p.spine.yaw += 1.2 * drift;
  p.head.roll += 0.4 * sway;
  p.head.yaw -= 0.8 * drift;
  for (const [a, phase] of [[p.armL, 0], [p.armR, 2.1]] as const) {
    a.shrug += 0.7 * breath;
    a.out += 0.5 * breath + 0.5 * Math.sin((TAU * t) / 6.1 + phase);
    a.fwd += 1.6 * Math.sin((TAU * t) / 8.3 + phase);
    a.elbow += 1.8 * Math.sin((TAU * t) / 5.7 + phase);
    a.curl += 2.5 * Math.sin((TAU * t) / 6.7 + phase);
  }
  return p;
}

/** One walking cycle in place; `phase` runs 0..1 and starts with the left heel striking. */
export function walkPose(phase: number): BodyPose {
  const p = clonePose(RELAXED);
  const stride = 0.46, stanceShare = 0.6;
  const footAt = (ph: number): Pick<LegPose, "foot" | "pitch" | "toe"> => {
    const f = ((ph % 1) + 1) % 1;
    if (f < stanceShare) {
      // On the ground, carried back under the body: heel strike, flat, heel off.
      const s = f / stanceShare;
      const roll = s < 0.18 ? mix(14, 0, smooth(s / 0.18)) : s > 0.62 ? mix(0, -32, smooth((s - 0.62) / 0.38)) : 0;
      const lift = s > 0.62 ? 0.035 * smooth((s - 0.62) / 0.38) : 0;
      return { foot: [0, lift, mix(stride / 2, -stride / 2, s)], pitch: roll, toe: s > 0.62 ? 26 * smooth((s - 0.62) / 0.38) : 0 };
    }
    // In the air, swung forward.
    const s = (f - stanceShare) / (1 - stanceShare);
    return { foot: [0, 0.035 + 0.06 * Math.sin(Math.PI * s) - 0.035 * smooth(s), mix(-stride / 2, stride / 2, smooth(s))], pitch: mix(-32, 14, smooth(s * 1.15)), toe: 26 * (1 - smooth(s * 3)) };
  };
  Object.assign(p.legL, footAt(phase), { yaw: 6 });
  Object.assign(p.legR, footAt(phase + 0.5), { yaw: 6 });
  p.stance = 0.07;
  const c = Math.cos(TAU * phase), s = Math.sin(TAU * (phase - 0.05));
  // Lowest with both feet down, highest over the standing leg; over to the standing side.
  p.hips.shift = [0.016 * s, -0.022 + 0.014 * Math.cos(2 * TAU * (phase - 0.3)), 0];
  p.hips.yaw = -5 * c;
  p.hips.roll = 3 * s;
  p.hips.pitch = 2;
  p.spine = { pitch: 2, yaw: 9 * c, roll: -3.5 * s };
  p.head = { pitch: -2, yaw: -3 * c, roll: 0.6 * s };
  // Arms swing against the legs; the elbow opens behind the body and closes in front of it.
  p.armL = arm({ out: 6, fwd: 3 - 19 * c, elbow: 24 - 12 * c, curl: 34 });
  p.armR = arm({ out: 6, fwd: 3 + 19 * c, elbow: 24 + 12 * c, curl: 34 });
  return p;
}

/** A wave with the right hand; `phase` runs 0..1 over one raise, wave and lowering. */
export function wavePose(base: BodyPose, phase: number): BodyPose {
  const p = clonePose(base);
  const up = smooth(phase / 0.16) * (1 - smooth((phase - 0.72) / 0.16));
  const wag = Math.sin(TAU * phase * 9) * smooth((phase - 0.12) / 0.08) * (1 - smooth((phase - 0.66) / 0.08));
  const raised = arm({ out: 58, fwd: 28, elbow: 104 + 18 * wag, elbowOut: 0, elbowDown: 4, twist: 60, shrug: 7, curl: 6 });
  p.armR = mixRecord(p.armR, raised, up);
  p.spine.roll += 2.5 * up;
  p.spine.yaw -= 3 * up;
  p.head.roll -= 3 * up;
  p.head.yaw -= 4 * up;
  return p;
}

/** What `applyPose` needs to know about a rig; measured again whenever the body's shape changes. */
export type RigLayout = {
  hips: number;
  spine: number[];
  neck: number;
  arms: { limb: Limb; shoulder: number; hand: number; fingers: { bone: number; axis: Vec3; thumb: boolean }[] }[];
  legs: { limb: Limb; toe: number; ankle: Vec3; hip: Vec3 }[];
  /** Degrees the feet are rolled in the rest pose (the legs were brought in from MakeHuman's wide stance). */
  footRoll: number;
};

const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

export function measureRig(rig: Rig, footRollDeg = 0): RigLayout {
  const side = (s: "Left" | "Right") => {
    const hand = rig.bone(`${s}Hand`);
    const wrist = rig.restJoint(hand);
    const at = (name: string) => rig.restJoint(rig.bone(`${s}Hand${name}`));
    // The palm's normal: across the knuckles and along the hand, pointing to the thumb's side.
    let palm = vec.normalize(vec.cross(vec.sub(at("Middle1"), wrist), vec.sub(at("Index1"), at("Pinky1"))));
    if (vec.dot(vec.sub(at("Thumb3"), wrist), palm) < 0) palm = vec.scale(palm, -1);
    const fingers: RigLayout["arms"][number]["fingers"] = [];
    for (const finger of FINGERS) {
      for (let k = 1; k <= 3; k++) {
        const bone = rig.bone(`${s}Hand${finger}${k}`);
        const dir = vec.normalize([rig.tail[bone * 3], rig.tail[bone * 3 + 1], rig.tail[bone * 3 + 2]]);
        // Curling turns the finger toward the palm.
        fingers.push({ bone, axis: vec.normalize(vec.cross(dir, palm)), thumb: finger === "Thumb" });
      }
    }
    return { limb: rig.limb(`${s}Hand`), shoulder: rig.bone(`${s}Shoulder`), hand, fingers };
  };
  const legOf = (s: "Left" | "Right") => {
    const limb = rig.limb(`${s}Foot`);
    return { limb, toe: rig.bone(`${s}ToeBase`), ankle: rig.restJoint(limb.end), hip: rig.restJoint(limb.upper) };
  };
  return {
    hips: rig.bone("Hips"),
    spine: [rig.bone("Spine"), rig.bone("Spine1"), rig.bone("Spine2")],
    neck: rig.bone("Neck"),
    arms: [side("Left"), side("Right")],
    legs: [legOf("Left"), legOf("Right")],
    footRoll: footRollDeg,
  };
}

const RAD = Math.PI / 180;

/** Pose the rig. Returns how far each foot ended from where the pose wanted it (metres), left then right. */
export function applyPose(rig: Rig, layout: RigLayout, pose: BodyPose | null): [number, number] {
  rig.reset();
  if (!pose) {
    rig.update();
    return [0, 0];
  }
  rig.rootOffset = [...pose.hips.shift] as Vec3;
  rig.local[layout.hips] = quatEuler(pose.hips.pitch, pose.hips.yaw, pose.hips.roll);
  const third = (t: Turn) => quatEuler(t.pitch / 3, t.yaw / 3, t.roll / 3);
  for (const b of layout.spine) rig.local[b] = third(pose.spine);
  const arms = [pose.armL, pose.armR];
  for (let s = 0; s < 2; s++) {
    // Raising a shoulder turns the collar bone up about the body's forward axis.
    rig.local[layout.arms[s].shoulder] = quatAxisAngle([0, 0, 1], (s === 0 ? 1 : -1) * arms[s].shrug * RAD);
  }
  rig.update();

  for (let s = 0; s < 2; s++) {
    const a = arms[s], { limb, hand, fingers, shoulder } = layout.arms[s];
    const sign = s === 0 ? 1 : -1;
    // Directions are given against the chest, so the arms go with the upper body.
    const chest = rig.worldRot[rig.parent[shoulder]];
    const out = a.out * RAD, fwd = a.fwd * RAD;
    const dir = quatRotate(chest, [sign * Math.sin(out), -Math.cos(out) * Math.cos(fwd), Math.cos(out) * Math.sin(fwd)]);
    const pole = quatRotate(chest, [sign * a.elbowOut, -a.elbowDown, -1]);
    rig.aimLimb(limb, dir, pole, a.elbow * RAD);
    // The turn of the forearm is shared between the forearm and the hand.
    const twist = quatAxisAngle(limb.lowerDir, sign * a.twist * 0.5 * RAD);
    rig.local[limb.lower] = quatMul(rig.local[limb.lower], twist);
    rig.local[hand] = twist;
    for (const f of fingers) rig.local[f.bone] = quatAxisAngle(f.axis, a.curl * (f.thumb ? 0.35 : 1) * RAD);
  }

  const legs = [pose.legL, pose.legR];
  const miss: [number, number] = [0, 0];
  const hipsRot = rig.worldRot[layout.hips];
  for (let s = 0; s < 2; s++) {
    const l = legs[s], { limb, toe, ankle } = layout.legs[s];
    const sign = s === 0 ? 1 : -1;
    const target: Vec3 = [sign * (pose.stance + l.foot[0]), ankle[1] + l.foot[1], ankle[2] + l.foot[2]];
    // The knee points where the foot does, a little outward, and goes with the hips.
    const yaw = sign * l.yaw * RAD;
    const pole = quatRotate(hipsRot, [Math.sin(yaw) + sign * l.kneeOut, 0, Math.cos(yaw)]);
    miss[s] = rig.reachLimb(limb, target, pole);
    // The foot keeps its own orientation whatever the shin does: flat, turned out, rolled heel to toe.
    const flat: Quat = quatAxisAngle([0, 0, 1], sign * layout.footRoll * RAD);
    const foot = quatMul(quatMul(quatAxisAngle([0, 1, 0], yaw), quatAxisAngle([1, 0, 0], -l.pitch * RAD)), flat);
    rig.setWorldRotation(limb.end, foot);
    rig.local[toe] = quatAxisAngle([1, 0, 0], -l.toe * RAD);
  }
  rig.update();
  return miss;
}

/** Row-major 3x3 rotation of the head against the chest, for the head model's own neck. */
export function headRotation(pose: BodyPose | null, out = new Float32Array(9)): Float32Array {
  const [x, y, z, w] = pose ? quatEuler(pose.head.pitch, pose.head.yaw, pose.head.roll) : [0, 0, 0, 1];
  out[0] = 1 - 2 * (y * y + z * z); out[1] = 2 * (x * y - z * w); out[2] = 2 * (x * z + y * w);
  out[3] = 2 * (x * y + z * w); out[4] = 1 - 2 * (x * x + z * z); out[5] = 2 * (y * z - x * w);
  out[6] = 2 * (x * z - y * w); out[7] = 2 * (y * z + x * w); out[8] = 1 - 2 * (x * x + y * y);
  return out;
}

/** A body's motion over time: which pose it stands in and which animation plays on it. */
export class BodyMotion {
  pose: PoseId = "natural";
  animation: AnimationId = "idle";
  /** Playback speed of the animation. */
  speed = 1;
  /** Seconds of motion played so far. */
  time = 0;
  /** Rotation of the whole character about the vertical axis, degrees (the Turn Around animation). */
  turn = 0;
  private from: BodyPose | null = null;
  private fade = 1;
  private last: BodyPose | null = null;

  /** Change pose or animation; the body moves over from where it is in `seconds`. */
  set(change: { pose?: PoseId; animation?: AnimationId }, seconds = 0.6) {
    if ((change.pose ?? this.pose) === this.pose && (change.animation ?? this.animation) === this.animation) return;
    this.from = this.last;
    this.fade = seconds > 0 && this.last ? 0 : 1;
    this.fadeSeconds = seconds;
    if (change.pose) this.pose = change.pose;
    if (change.animation) this.animation = change.animation;
  }
  private fadeSeconds = 0.6;

  /** The pose at the current time, without advancing it. */
  current(): BodyPose | null {
    const base = basePose(this.pose, this.time);
    if (!base) return null;
    switch (this.animation) {
      case "still": return base;
      case "walk": return walkPose(this.time / 1.08);
      case "wave": return wavePose(idleMotion(base, this.time), (this.time / 5.2) % 1);
      default: return idleMotion(base, this.time);
    }
  }

  /** Advance by `dt` seconds and return the pose to show (null: the rig's rest pose). */
  step(dt: number): BodyPose | null {
    this.time += dt * this.speed;
    const target = this.current();
    // Turning comes back to the front the short way round when the animation ends.
    if (this.animation === "turn") this.turn = (this.turn + dt * this.speed * 40) % 360;
    else this.turn = (this.turn > 180 ? this.turn - 360 : this.turn) * Math.max(0, 1 - dt * 4);
    if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / Math.max(this.fadeSeconds, 1e-3));
    // The rest pose is not a description to blend with: it is cut to.
    const shown = target && this.from && this.fade < 1 ? mixPose(this.from, target, smooth(this.fade)) : target;
    this.last = shown;
    return shown;
  }
}
