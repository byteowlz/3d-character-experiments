// Face driver: turns a renderer's state (core state, audible audio frame, emote, input level) into smoothed ARKit
// blend-shape weights and a head pose, once per frame. No rendering and no three.js: any renderer with ARKit-style
// targets (creator3d's ICT head, LAM's Gaussian head, a glTF game character) uses it.
//
//   speech   visemes from a phoneme track when the text is known (overlapping raised-cosine bumps), else from the
//            audible PCM with a 60 ms lookahead blended in; Oculus viseme -> ARKit recipes; critically damped springs
//            per channel (mouth ~45 ms, face slower) = co-articulation
//   life     blinks (random + on state change), relaxed lids, saccades, gaze up/aside while thinking, head drift,
//            speech beats, listening tilt; contract v0.1 expressions as ARKit poses + head gestures (affect fallback)
import { type AudioFollower, type AudioFrame, VISEMES, type VisemeWeights } from "./audio-follower.ts";
type Core = "idle" | "listening" | "thinking" | "speaking";
type Emote = { name: string; valence: number; arousal: number; start: number; until: number };

export const both = (n: string, w: number) => ({ [n + "Left"]: w, [n + "Right"]: w });

/** The 52 ARKit blend shapes. */
export const ARKIT = ["browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight", "cheekPuff", "cheekSquintLeft", "cheekSquintRight",
  "eyeBlinkLeft", "eyeBlinkRight", "eyeLookDownLeft", "eyeLookDownRight", "eyeLookInLeft", "eyeLookInRight", "eyeLookOutLeft", "eyeLookOutRight", "eyeLookUpLeft",
  "eyeLookUpRight", "eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight", "jawForward", "jawLeft", "jawOpen", "jawRight", "mouthClose", "mouthDimpleLeft",
  "mouthDimpleRight", "mouthFrownLeft", "mouthFrownRight", "mouthFunnel", "mouthLeft", "mouthLowerDownLeft", "mouthLowerDownRight", "mouthPressLeft", "mouthPressRight",
  "mouthPucker", "mouthRight", "mouthRollLower", "mouthRollUpper", "mouthShrugLower", "mouthShrugUpper", "mouthSmileLeft", "mouthSmileRight", "mouthStretchLeft",
  "mouthStretchRight", "mouthUpperUpLeft", "mouthUpperUpRight", "noseSneerLeft", "noseSneerRight", "tongueOut"] as const;

/** Oculus viseme -> ARKit weights. */
export const VISEME_RECIPES: Record<string, Record<string, number>> = {
  sil: {},
  PP: { ...both("mouthPress", 0.7), mouthRollLower: 0.35, mouthRollUpper: 0.35, mouthClose: 0.1 },
  FF: { jawOpen: 0.06, mouthRollLower: 0.7, ...both("mouthUpperUp", 0.4), mouthShrugUpper: 0.2 },
  TH: { jawOpen: 0.16, ...both("mouthUpperUp", 0.3), ...both("mouthLowerDown", 0.12), mouthFunnel: 0.1 },
  DD: { jawOpen: 0.13, ...both("mouthUpperUp", 0.35), ...both("mouthLowerDown", 0.12), ...both("mouthStretch", 0.08) },
  kk: { jawOpen: 0.2, ...both("mouthUpperUp", 0.25), ...both("mouthLowerDown", 0.1), ...both("mouthStretch", 0.1) },
  CH: { jawOpen: 0.1, mouthFunnel: 0.55, mouthPucker: 0.2, ...both("mouthUpperUp", 0.25), ...both("mouthLowerDown", 0.1) },
  SS: { jawOpen: 0.04, ...both("mouthStretch", 0.25), ...both("mouthUpperUp", 0.3), ...both("mouthLowerDown", 0.12), ...both("mouthSmile", 0.1) },
  nn: { jawOpen: 0.1, ...both("mouthUpperUp", 0.2), ...both("mouthLowerDown", 0.08) },
  RR: { jawOpen: 0.1, mouthFunnel: 0.4, mouthPucker: 0.25, ...both("mouthUpperUp", 0.1) },
  aa: { jawOpen: 0.5, ...both("mouthUpperUp", 0.45), ...both("mouthLowerDown", 0.3) },
  E: { jawOpen: 0.28, ...both("mouthStretch", 0.25), ...both("mouthUpperUp", 0.45), ...both("mouthLowerDown", 0.2), ...both("mouthSmile", 0.12) },
  I: { jawOpen: 0.14, ...both("mouthStretch", 0.35), ...both("mouthSmile", 0.2), ...both("mouthUpperUp", 0.3), ...both("mouthLowerDown", 0.12) },
  O: { jawOpen: 0.38, mouthFunnel: 0.6, mouthPucker: 0.3 },
  U: { jawOpen: 0.2, mouthFunnel: 0.4, mouthPucker: 0.7 },
};
export const MOUTH = new Set(["jawOpen", "jawForward", "mouthClose", "mouthFunnel", "mouthPucker", "mouthRollLower", "mouthRollUpper", "mouthShrugLower", "mouthShrugUpper",
  "mouthPressLeft", "mouthPressRight", "mouthUpperUpLeft", "mouthUpperUpRight", "mouthLowerDownLeft", "mouthLowerDownRight", "mouthStretchLeft", "mouthStretchRight"]);

/** Specific expressions: ARKit weights + head gesture. Others fall back to affect (valence/arousal). */
export const EXPRESSIONS: Record<string, { face: Record<string, number>; head?: "nod" | "shake" | "tilt" | "down" | "back" }> = {
  happy: { face: { ...both("mouthSmile", 0.75), ...both("cheekSquint", 0.45), ...both("eyeSquint", 0.25), browInnerUp: 0.1 } },
  laugh: { face: { ...both("mouthSmile", 0.9), jawOpen: 0.3, ...both("cheekSquint", 0.6), ...both("eyeSquint", 0.5) }, head: "back" },
  giggle: { face: { ...both("mouthSmile", 0.6), ...both("cheekSquint", 0.4), ...both("eyeSquint", 0.3) }, head: "tilt" },
  surprised: { face: { browInnerUp: 0.8, ...both("browOuterUp", 0.8), ...both("eyeWide", 0.7), jawOpen: 0.25, mouthFunnel: 0.2 }, head: "back" },
  confused: { face: { browDownLeft: 0.6, browOuterUpRight: 0.5, ...both("mouthPress", 0.3), mouthLeft: 0.25 }, head: "tilt" },
  skeptical: { face: { browOuterUpLeft: 0.7, browDownRight: 0.4, eyeSquintRight: 0.4, mouthPressLeft: 0.4, mouthLeft: 0.2 }, head: "tilt" },
  curious: { face: { browInnerUp: 0.5, ...both("browOuterUp", 0.3), ...both("eyeWide", 0.2) }, head: "tilt" },
  sympathetic: { face: { browInnerUp: 0.7, ...both("mouthFrown", 0.25), ...both("mouthPress", 0.2) }, head: "tilt" },
  apologetic: { face: { browInnerUp: 0.6, ...both("mouthFrown", 0.2), ...both("mouthPress", 0.35) }, head: "down" },
  shy: { face: { ...both("mouthSmile", 0.35), ...both("eyeLookDown", 0.4) }, head: "down" },
  wink: { face: { eyeBlinkLeft: 1, ...both("mouthSmile", 0.4), cheekSquintLeft: 0.5, mouthLeft: 0.15 } },
  proud: { face: { ...both("mouthSmile", 0.4), ...both("mouthPress", 0.2), ...both("eyeSquint", 0.15) }, head: "back" },
  excited: { face: { ...both("mouthSmile", 0.8), ...both("eyeWide", 0.4), browInnerUp: 0.4, jawOpen: 0.15 }, head: "nod" },
  delighted: { face: { ...both("mouthSmile", 0.85), ...both("cheekSquint", 0.5), browInnerUp: 0.3 }, head: "nod" },
  greeting: { face: { ...both("mouthSmile", 0.55), browInnerUp: 0.3, ...both("browOuterUp", 0.3) }, head: "nod" },
  goodbye: { face: { ...both("mouthSmile", 0.45) }, head: "nod" },
  nod_agree: { face: { ...both("mouthSmile", 0.25) }, head: "nod" },
  shake_head: { face: { ...both("mouthPress", 0.3), ...both("browDown", 0.3) }, head: "shake" },
  sleeping: { face: { ...both("eyeBlink", 1), jawOpen: 0.05 }, head: "down" },
};

export const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Value noise in 1D (head drift). */
export function noise1(x: number, seed: number) {
  const h = (n: number) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (h(i) * (1 - u) + h(i + 1) * u) * 2 - 1;
}

/**
 * One step of a critically damped spring toward `target` with angular frequency `w`, EXACT for any dt (closed form).
 * The explicit Euler step used before went unstable once w*dt approached 2 (eyelids w = 40 at the iPhone page's
 * 20-24 fps): the weights then alternated every frame between overshoot and clamp (eyes/mouth A-B-A flicker, 2026-11-15).
 */
export function critStep(s: { x: number; v: number }, target: number, w: number, dt: number) {
  const x0 = s.x - target, e = Math.exp(-w * dt), k = s.v + w * x0;
  s.x = target + (x0 + k * dt) * e;
  s.v = (s.v - w * k * dt) * e;
}

export type VisemeTrack = { startAt: number; duration?:number; events: { t: number; v: string; d: number }[] };

/** Lips lead the sound: the mouth shape of a phoneme is formed slightly before it is heard (seconds). */
export const TRACK_LEAD = 0.05;

/**
 * Jaw opening above the rig's comfortable maximum: a soft knee instead of a hard cut, so open vowels stay ordered
 * (a > o > e > i) rather than all landing on the same clipped value. Linear for small openings, saturates at max.
 */
export function limitJaw(jaw: number, max: number) { return jaw <= 0 ? 0 : max * (1 - Math.exp(-jaw / max)); }

/** What the driver reads each frame (BaseRenderer fields). */
export type FaceInput = {
  core: Core; stateAge: number; level: number; inputLevel: number; audio: AudioFrame; emote: Emote | null; emoteAmount: number;
  attached: boolean; clock: number; follower: AudioFollower;
};

export type FaceDriverOptions = {
  /** resting upper-lid closure (0 = wide open); a resting face is not wide-eyed. Default 0.22 */
  lids?: number;
  /** multiplies every mouth channel (some rigs need more or less) */
  mouthGain?: number;
  /** multiplies head motion (radians) */
  headGain?: number;
  /** viseme -> ARKit weights; default VISEME_RECIPES (tuned for rigs with a real mouth). Renderers whose mouth shapes
   * respond differently pass their own table, e.g. LAM. */
  recipes?: Record<string, Record<string, number>>;
  /** extra jaw that keeps the mouth from shutting between phones while a track speaks (0 = off, default 0) */
  jawFloor?: number;
};

export class FaceDriver {
  /** smoothed ARKit weights after update() */
  readonly weights: Record<string, number> = Object.fromEntries(ARKIT.map((k) => [k, 0]));
  /** smoothed head pose in radians after update() */
  readonly head = { yaw: 0, pitch: 0, roll: 0 };
  /** diagnostics: the visemes used this frame, and whether a phoneme track drove them */
  debug = { visemes: {} as Record<string, number>, fromTrack: false };
  /** phoneme tracks, one per spoken sentence (startAt on the audio clock); outside them the audio drives the mouth */
  tracks: VisemeTrack[] = [];
  /** a single track (replaces all); null clears them, e.g. when a reply is cancelled */
  get track(): VisemeTrack | null { return this.tracks[0] ?? null; }
  set track(t: VisemeTrack | null) { this.tracks = t ? [t] : []; }
  /** Adds one sentence's track; tracks that ended long before it are dropped. */
  addTrack(t: VisemeTrack) {
    const end = (x: VisemeTrack) => x.startAt + x.events.reduce((m, e) => Math.max(m, e.t + e.d), 0);
    this.tracks = [...this.tracks.filter((x) => end(x) > t.startAt - 5), t].sort((a, b) => a.startAt - b.startAt);
  }
  private springs = new Map<string, { x: number; v: number }>();
  private target = new Map<string, number>();
  private blinkAt = 1.5;
  private blinkT = -1;
  private gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0.5 };
  private hv = { y: 0, p: 0, r: 0 };
  private nodEnergy = 0;
  private lastLevel = 0;
  private lastCore: Core = "idle";

  constructor(readonly opts: FaceDriverOptions = {}) {}

  trackVisemes(t: number): VisemeWeights | null {
    // the sentence whose span (with a little lead-in and release) covers t; the latest one wins where two touch
    let tr: VisemeTrack | undefined;
    for (const x of this.tracks) {
      const rel = t - x.startAt;
      if (rel >= -0.2 && rel <= x.events.reduce((m, e) => Math.max(m, e.t + e.d), 0) + 0.3) tr = x;
    }
    if (!tr) return null;
    const rel = t - tr.startAt;
    const out = Object.fromEntries(VISEMES.map((v) => [v, 0])) as VisemeWeights;
    for (const e of tr.events) {
      // the track is read TRACK_LEAD ahead; a closure (/p b m/, /f v/) still releases with its sound, so it keeps its end
      const d = e.v === "PP" || e.v === "FF" ? e.d + TRACK_LEAD : e.d;
      const c = e.t + d / 2, half = d / 2 + 0.05;
      const x = Math.abs(rel - c) / half;
      if (x < 1 && e.v in out) out[e.v as keyof VisemeWeights] = Math.max(out[e.v as keyof VisemeWeights], 0.5 + 0.5 * Math.cos(Math.PI * x));
    }
    let s = 0; for (const v of VISEMES) s += out[v];
    if (s < 0.05) out.sil = 1;
    return out;
  }

  private spring(name: string, target: number, dt: number, fast = false) {
    let s = this.springs.get(name);
    if (!s) { s = { x: 0, v: 0 }; this.springs.set(name, s); }
    // with a phoneme track the timing is known, so the mouth may move as fast as real lips (a /p/ closes in ~60 ms)
    const w = MOUTH.has(name) ? (fast ? (target > s.x ? 42 : 38) : target > s.x ? 26 : 20) : name.startsWith("eyeBlink") ? 40 : 9;
    critStep(s, target, w, dt);
    return s.x;
  }

  update(r: FaceInput, t: number, dt: number) {
    const T = this.target; T.clear();
    const add = (k: string, v: number) => T.set(k, (T.get(k) ?? 0) + v);
    const core = r.core, mg = this.opts.mouthGain ?? 1, recipes = this.opts.recipes ?? VISEME_RECIPES;
    // ---- speech
    let vis: VisemeWeights = r.audio.visemes;
    const fromTrack = r.attached ? this.trackVisemes(r.clock + TRACK_LEAD) : null;
    if (fromTrack) vis = fromTrack;
    else if (r.attached && r.audio.speaking) {
      const ahead = r.follower.frameAt(r.clock + 0.06).visemes;
      vis = Object.fromEntries(VISEMES.map((v) => [v, 0.6 * r.audio.visemes[v] + 0.4 * ahead[v]])) as VisemeWeights;
    }
    const level = r.level;
    const speakGain = fromTrack ? 1 : Math.min(1, 0.35 + level * 1.2);
    for (const v of VISEMES) {
      const w = vis[v] * speakGain * mg;
      if (w < 0.01) continue;
      for (const [k, x] of Object.entries(recipes[v] ?? {})) add(k, w * x);
    }
    if (!fromTrack && (core === "speaking" || level > 0.05)) add("jawOpen", level * 0.12 * mg);
    // a real mouth does not snap shut between neighbouring phones: a small floor under the jaw while a track speaks
    // (closures still win - see the dominance step below)
    const floor = this.opts.jawFloor ?? 0;
    if (fromTrack && floor > 0 && core === "speaking") { const jawNow = T.get("jawOpen") ?? 0; if (jawNow < floor) T.set("jawOpen", floor); }
    // dominance: a closure (/p b m/, and /f v/ against the upper teeth) wins over the open vowels around it, otherwise
    // the neighbours' jaw keeps the lips apart and the closure is never seen
    if (fromTrack) {
      const shut = Math.min(1, vis.PP), half = Math.min(1, vis.FF) * 0.6;
      // a closure pair only holds while it is really closed: let a weak neighbour weight keep its jaw
      const keep = 1 - Math.max(shut, half);
      for (const k of ["jawOpen", "mouthLowerDownLeft", "mouthLowerDownRight", "mouthUpperUpLeft", "mouthUpperUpRight", "mouthFunnel"]) if (T.has(k)) T.set(k, T.get(k)! * (k.startsWith("mouthUpperUp") ? 1 - shut : keep));
    }
    this.debug.visemes = Object.fromEntries(VISEMES.map((v) => [v, +vis[v].toFixed(3)]));
    this.debug.fromTrack = !!fromTrack;
    // ---- expression
    const e = r.emote, amt = r.emoteAmount, speaking = core === "speaking";
    let gesture: string | undefined;
    if (e && amt > 0) {
      const spec = EXPRESSIONS[e.name];
      const face = spec?.face ?? { ...both("mouthSmile", Math.max(0, e.valence) * 0.6), ...both("mouthFrown", Math.max(0, -e.valence) * 0.5), browInnerUp: Math.max(0, e.arousal) * 0.4 };
      for (const [k, x] of Object.entries(face)) add(k, x * amt * (speaking && MOUTH.has(k) ? 0.0 : speaking && k.startsWith("mouthSmile") ? 0.45 : 1));
      gesture = spec?.head;
    }
    // ---- states
    const age = r.stateAge;
    if (core === "listening") { add("browInnerUp", 0.18 * smoothstep(0, 0.6, age)); add("eyeWideLeft", 0.1); add("eyeWideRight", 0.1); }
    if (core === "thinking") { add("browDownLeft", 0.25); add("browDownRight", 0.18); add("mouthPressLeft", 0.25); add("mouthPressRight", 0.25); add("eyeSquintLeft", 0.15); add("eyeSquintRight", 0.15); }
    if (speaking) { const em = Math.max(0, level - 0.55) * 1.2; add("browInnerUp", em * 0.5); add("browOuterUpLeft", em * 0.4); add("browOuterUpRight", em * 0.4); }
    // ---- blinks
    if (core !== this.lastCore) { this.lastCore = core; if (Math.random() < 0.6) this.blinkAt = Math.min(this.blinkAt, t + 0.05); }
    if (t > this.blinkAt) { this.blinkT = t; this.blinkAt = t + 2 + Math.random() * 4 + (Math.random() < 0.15 ? -1.7 : 0); }
    const bt = t - this.blinkT;
    const blink = bt >= 0 && bt < 0.22 ? Math.sin((bt / 0.22) * Math.PI) : 0;
    const rest = this.opts.lids ?? 0.22;
    const lids = e && (e.name === "surprised" || e.name === "excited") ? 0 : core === "listening" ? rest * 0.55 : rest;
    if (!(e?.name === "sleeping")) { add("eyeBlinkLeft", Math.max(blink, lids)); add("eyeBlinkRight", Math.max(blink, lids)); }
    // ---- gaze
    const G = this.gaze;
    if (t > G.next) {
      const away = core === "thinking" ? 1 : core === "listening" ? 0.15 : 0.4;
      if (core === "thinking") { G.tx = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.3); G.ty = 0.35 + Math.random() * 0.25; }
      else { G.tx = (Math.random() - 0.5) * 0.25 * away; G.ty = (Math.random() - 0.6) * 0.16 * away; }
      G.next = t + (core === "thinking" ? 1.2 + Math.random() * 1.5 : 0.6 + Math.random() * 2.2);
    }
    const k = 1 - Math.exp(-dt / 0.04); G.x += (G.tx - G.x) * k; G.y += (G.ty - G.y) * k;
    const gx = G.x, gy = G.y;
    add(gx > 0 ? "eyeLookOutLeft" : "eyeLookInLeft", Math.abs(gx)); add(gx > 0 ? "eyeLookInRight" : "eyeLookOutRight", Math.abs(gx));
    add(gy > 0 ? "eyeLookUpLeft" : "eyeLookDownLeft", Math.abs(gy)); add(gy > 0 ? "eyeLookUpRight" : "eyeLookDownRight", Math.abs(gy));
    // ---- springs -> weights
    for (const name of ARKIT) this.weights[name] = this.spring(name, Math.min(1, Math.max(-0.2, T.get(name) ?? 0)), dt, !!fromTrack);
    // ---- head pose
    let yaw = noise1(t * 0.23, 1) * 0.035, pitch = noise1(t * 0.19, 2) * 0.025, roll = noise1(t * 0.17, 3) * 0.02;
    if (speaking) {
      const onset = Math.max(0, level - this.lastLevel);
      this.nodEnergy = Math.min(1, this.nodEnergy * Math.exp(-dt / 0.35) + onset * 1.6);
      pitch += this.nodEnergy * 0.045 + level * 0.02; yaw += noise1(t * 0.9, 4) * 0.04 * level;
    } else this.nodEnergy *= Math.exp(-dt / 0.3);
    this.lastLevel = level;
    if (core === "listening") { roll += 0.05 * smoothstep(0, 0.8, age); pitch += 0.02 + r.inputLevel * 0.03 * Math.sin(t * 9); }
    if (core === "thinking") { roll -= 0.03; yaw += G.x * 0.12; pitch -= 0.04; }
    if (gesture && amt > 0 && e) {
      const ph = performance.now() / 1000 - e.start;
      if (gesture === "nod") pitch += Math.sin(ph * 11) * 0.07 * amt * smoothstep(1.6, 0.8, ph);
      if (gesture === "shake") yaw += Math.sin(ph * 10) * 0.1 * amt * smoothstep(1.8, 1.0, ph);
      if (gesture === "tilt") roll += 0.08 * amt;
      if (gesture === "down") pitch += 0.12 * amt;
      if (gesture === "back") pitch -= 0.06 * amt;
    }
    const hg = this.opts.headGain ?? 1, H = this.head, V = this.hv, w = 7;
    const sp = (cur: number, v: number, tgt: number): [number, number] => { const st = { x: cur, v }; critStep(st, tgt * hg, w, dt); return [st.x, st.v]; };
    [H.yaw, V.y] = sp(H.yaw, V.y, yaw); [H.pitch, V.p] = sp(H.pitch, V.p, pitch); [H.roll, V.r] = sp(H.roll, V.r, roll);
  }
}
