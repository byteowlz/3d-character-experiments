import { describe, expect, test } from "bun:test";
import { emptyVisemes } from "./audio-follower.ts";
import { FaceDriver, type FaceInput, limitJaw, type VisemeTrack } from "./face-driver.ts";

const silentFollower = { frameAt: () => ({ level: 0, bands: [], visemes: emptyVisemes(), speaking: false }) } as unknown as FaceInput["follower"];

/** Steps the driver at 60 fps through a phoneme track; returns the weights at each probe time (seconds). */
function run(track: VisemeTrack | null, probes: number[], level = 0) {
  const face = new FaceDriver();
  face.track = track;
  const dt = 1 / 60, out: Record<number, Record<string, number>> = {};
  const want = [...probes].sort((a, b) => a - b);
  for (let i = 0, t = 0; want.length; i++, t = i * dt) {
    face.update({ core: "speaking", stateAge: t, level, inputLevel: 0, audio: { level, bands: [], visemes: emptyVisemes(), speaking: true }, emote: null,
      emoteAmount: 0, attached: true, clock: t, follower: silentFollower }, t, dt);
    while (want.length && t >= want[0]) out[want.shift()!] = { ...face.weights };
  }
  return out;
}

// "a m a": open vowel, a short bilabial closure (80 ms), open vowel
const ama: VisemeTrack = { startAt: 0, events: [{ t: 0.2, v: "aa", d: 0.18 }, { t: 0.38, v: "PP", d: 0.08 }, { t: 0.46, v: "aa", d: 0.18 }] };

describe("FaceDriver lip-sync from a phoneme track", () => {
  test("a closure between open vowels closes the jaw and presses the lips", () => {
    const w = run(ama, [0.29, 0.42, 0.55]);
    expect(w[0.42].jawOpen).toBeLessThan(0.06);
    expect((w[0.42].mouthPressLeft + w[0.42].mouthPressRight) / 2).toBeGreaterThan(0.4);
    expect(w[0.29].jawOpen).toBeGreaterThan(3 * w[0.42].jawOpen);
    expect(w[0.55].jawOpen).toBeGreaterThan(3 * w[0.42].jawOpen);
  });

  test("a closure releases with its sound, not ahead of it", () => {
    // the /m/ is heard 0.38..0.46: the lips are still together shortly before the release
    expect(run(ama, [0.445])[0.445].jawOpen).toBeLessThan(0.08);
  });

  test("lips lead the sound: the vowel is already opening before it is heard", () => {
    const vowel: VisemeTrack = { startAt: 0, events: [{ t: 0.3, v: "aa", d: 0.2 }] };
    const w = run(vowel, [0.3]);
    expect(w[0.3].jawOpen).toBeGreaterThan(0.15);
  });

  test("loudness adds no jaw when a track drives the mouth", () => {
    const closure: VisemeTrack = { startAt: 0, events: [{ t: 0.1, v: "PP", d: 0.3 }] };
    expect(run(closure, [0.3], 0.9)[0.3].jawOpen).toBeLessThan(0.03);
  });

  test("without a track the loudness still opens the jaw (audio path unchanged)", () => {
    expect(run(null, [0.3], 0.9)[0.3].jawOpen).toBeGreaterThan(0.05);
  });
});

describe("FaceDriver with one track per sentence", () => {
  test("each sentence drives its own span; between them the audio drives the mouth again", () => {
    const face = new FaceDriver();
    // sentence 1 at 1.0 s: a long closure; sentence 2 at 3.0 s: a long closure; loud audio throughout
    face.addTrack({ startAt: 1.0, events: [{ t: 0, v: "PP", d: 0.6 }] });
    face.addTrack({ startAt: 3.0, events: [{ t: 0, v: "PP", d: 0.6 }] });
    const dt = 1 / 60, seen: Record<string, { jaw: number; track: boolean }> = {};
    for (let i = 0; i <= 4 * 60; i++) {
      const t = i * dt;
      face.update({ core: "speaking", stateAge: t, level: 0.9, inputLevel: 0, audio: { level: 0.9, bands: [], visemes: { ...emptyVisemes(), sil: 0, aa: 1 }, speaking: true }, emote: null,
        emoteAmount: 0, attached: true, clock: t, follower: silentFollower }, t, dt);
      for (const probe of [1.3, 2.3, 3.3]) if (Math.abs(t - probe) < dt / 2) seen[probe] = { jaw: face.weights.jawOpen, track: face.debug.fromTrack };
    }
    expect(seen[1.3]).toEqual({ jaw: expect.any(Number), track: true });
    expect(seen[1.3].jaw).toBeLessThan(0.03);
    expect(seen[2.3].track).toBe(false); // between the sentences
    expect(seen[2.3].jaw).toBeGreaterThan(0.1);
    expect(seen[3.3].track).toBe(true);
    expect(seen[3.3].jaw).toBeLessThan(0.03);
  });

  test("setting track to null clears every sentence (a cancelled reply)", () => {
    const face = new FaceDriver();
    face.addTrack({ startAt: 1, events: [{ t: 0, v: "aa", d: 0.2 }] });
    face.addTrack({ startAt: 2, events: [{ t: 0, v: "aa", d: 0.2 }] });
    expect(face.tracks).toHaveLength(2);
    face.track = null;
    expect(face.tracks).toHaveLength(0);
  });
});

describe("limitJaw", () => {
  test("keeps open vowels ordered instead of clipping them to one value", () => {
    const [a, o, e, i] = [0.5, 0.38, 0.28, 0.14].map((j) => limitJaw(j, 0.3));
    expect(a).toBeGreaterThan(o); expect(o).toBeGreaterThan(e); expect(e).toBeGreaterThan(i);
    expect(a).toBeLessThan(0.3);
    expect(limitJaw(0, 0.3)).toBe(0);
    expect(limitJaw(0.03, 0.3)).toBeCloseTo(0.03, 2);
  });
});

describe("FaceDriver with a renderer's own viseme recipes", () => {
  test("a recipe override replaces the shared table, and jawFloor keeps the mouth from shutting between phones", () => {
    const face = new FaceDriver({ recipes: { aa: { jawOpen: 0.9 }, PP: {} }, jawFloor: 0.15 });
    face.track = { startAt: 0, events: [{ t: 0.2, v: "aa", d: 0.4 }] };
    const dt = 1 / 60;
    let mid = 0, late = 0;
    for (let i = 0, t = 0; t < 1.2; i++, t = i * dt) {
      face.update({ core: "speaking", stateAge: t, level: 0, inputLevel: 0, audio: { level: 0, bands: [], visemes: emptyVisemes(), speaking: true },
        emote: null, emoteAmount: 0, attached: true, clock: t, follower: silentFollower }, t, dt);
      if (t > 0.35 && t < 0.45) mid = face.weights.jawOpen;
      if (t > 0.62 && t < 0.68) late = face.weights.jawOpen;
    }
    // the override's 0.9 jaw opens further than the shared aa recipe (0.5) would
    expect(mid).toBeGreaterThan(0.6);
    // after the phone the floor holds a small opening instead of a shut mouth
    expect(late).toBeGreaterThan(0.1);
  });

  test("a closure still wins over the jaw floor", () => {
    const face = new FaceDriver({ jawFloor: 0.3 });
    face.track = { startAt: 0, events: [{ t: 0.1, v: "aa", d: 0.2 }, { t: 0.3, v: "PP", d: 0.2 }, { t: 0.5, v: "aa", d: 0.2 }] };
    const dt = 1 / 60;
    for (let i = 0, t = 0; t < 0.85; i++, t = i * dt) {
      face.update({ core: "speaking", stateAge: t, level: 0, inputLevel: 0, audio: { level: 0, bands: [], visemes: emptyVisemes(), speaking: true },
        emote: null, emoteAmount: 0, attached: true, clock: t, follower: silentFollower }, t, dt);
      if (t > 0.38 && t < 0.42) { expect(face.weights.jawOpen).toBeLessThan(0.06); break; }
    }
  });
});
