import { describe, expect, test } from "bun:test";
import { HairSim, nearestStrands, type Collider } from "./sim";

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
/** Row-major 3x4: turn about the x axis (nod forward for positive angles), then move. */
const pitched = (deg: number, move: [number, number, number] = [0, 0, 0]) => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return new Float32Array([1, 0, 0, move[0], 0, c, -s, move[1], 0, s, c, move[2]]);
};

/**
 * Two strands of nine points hanging straight down from y = 0.1 at x = 0 and x = 0.05, 4 cm
 * between points. The first two points of each lie on the head; the rest hang free.
 */
function hanging(strands = 2, P = 9) {
  const guides = new Float32Array(strands * P * 3), distance = new Float32Array(strands * P);
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i < P; i++) {
      guides.set([s * 0.05, 0.1 - i * 0.04, 0], (s * P + i) * 3);
      distance[s * P + i] = i < 2 ? 0.005 : 0.03 * i;
    }
  }
  return { guides, distance, P };
}
const run = (sim: HairSim, seconds: number, matrix: Float32Array, colliders: Collider[] = []) => {
  for (let t = 0; t < seconds; t += 1 / 60) sim.step(1 / 60, matrix, colliders);
};
const moved = (sim: HairSim, strand: number, point: number) => {
  const o = (strand * sim.pointCount + point) * 4;
  return Math.hypot(sim.displacement[o], sim.displacement[o + 1], sim.displacement[o + 2]);
};

describe("hair physics", () => {
  test("every strand is simulated up to the limit, with particles on every stride-th point and the tip", () => {
    const { guides, distance, P } = hanging(6, 10);
    const sim = new HairSim(guides, 6, P, distance, { strands: 3, stride: 4 });
    expect(sim.strandCount).toBe(3);
    expect(Array.from(sim.guide)).toEqual([0, 2, 4]);
    expect(Array.from(sim.pointIndex)).toEqual([0, 4, 8, 9]);
    expect(sim.roots[3]).toBeCloseTo(0.1, 6); // strand 1 is guide 2, rooted at x = 0.1
    const all = new HairSim(guides, 6, P, distance, { strands: 99 });
    expect(all.strandCount).toBe(6);
  });

  test("hair at rest stays exactly where it was groomed", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 3, IDENTITY);
    for (const v of sim.displacement) expect(Math.abs(v)).toBeLessThan(1e-6);
    // Carried along steadily with an upright head it also stays put.
    run(sim, 1, pitched(0, [0.2, 0.1, -0.3]));
    run(sim, 3, pitched(0, [0.2, 0.1, -0.3]));
    for (let i = 0; i < P; i++) expect(moved(sim, 0, i)).toBeLessThan(5e-4);
  });

  test("when the head jumps, the lengths lag behind and then catch up; the roots do not lag", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 0.5, IDENTITY);
    const there = pitched(0, [0.05, 0, 0]);
    sim.step(1 / 60, there, []);
    expect(moved(sim, 0, 0)).toBeLessThan(1e-9);
    expect(moved(sim, 0, 1)).toBeLessThan(1e-9); // lying on the head
    expect(moved(sim, 0, P - 1)).toBeGreaterThan(0.035); // the tip is still about where it was
    // The tip trails: displacement points back the way the head came.
    expect(sim.displacement[(P - 1) * 4]).toBeLessThan(-0.035);
    // It swings in without whipping: never further out than the head moved.
    let furthest = 0;
    for (let k = 0; k < 120; k++) {
      sim.step(1 / 60, there, []);
      furthest = Math.max(furthest, moved(sim, 0, P - 1));
    }
    expect(furthest).toBeLessThan(0.05);
    run(sim, 6, there);
    expect(moved(sim, 0, P - 1)).toBeLessThan(0.002);
  });

  test("a character moved in one step takes its hair along instead of whipping it", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 0.2, IDENTITY);
    const far = pitched(0, [0.6, -0.2, 0.3]);
    sim.step(1 / 60, far, []);
    for (let i = 0; i < P; i++) expect(moved(sim, 0, i)).toBeLessThan(1e-6);
  });

  test("strands keep their length while they swing", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 0.2, IDENTITY);
    for (let k = 0; k < 40; k++) {
      sim.step(1 / 60, pitched(Math.sin(k / 4) * 25, [Math.sin(k / 3) * 0.05, 0, 0]), []);
      for (let i = 1; i < P; i++) {
        const a = sim.particle(1, i - 1), b = sim.particle(1, i);
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeCloseTo(0.04, 5);
      }
    }
  });

  test("when the head tilts, hair on the head tilts with it and the lengths hang toward the ground", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 0.2, IDENTITY);
    const tilt = pitched(-35); // head tipped back: turned with it, the hair would stick out behind
    run(sim, 8, tilt);
    expect(moved(sim, 0, 1)).toBeLessThan(1e-6);
    const held = sim.particle(0, 1), tip = sim.particle(0, P - 1);
    // Turned with the head the tip would be 0.28 sin(35) = 0.16 behind the last held point.
    expect(Math.abs(tip[2] - held[2])).toBeLessThan(0.02); // it hangs straight down instead
    expect(held[1] - tip[1]).toBeGreaterThan(0.27);
    expect(moved(sim, 0, P - 1)).toBeGreaterThan(0.12);
    // Turning the body turns the hanging hair with it.
    const quarter = new Float32Array([0, 0, 1, 0, 1, 0, -1, 0, 0]); // a quarter turn about the vertical
    run(sim, 8, IDENTITY, [], quarter);
    const swung = sim.particle(1, P - 1); // groomed at x = 0.05: the offset from the anchor is all along y
    expect(Math.abs(swung[1] - (0.1 - 0.32))).toBeLessThan(0.01);
  });

  test("hair is pushed out of a body shape that moves into it, and let back when it leaves", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    // A shoulder beside the hair at rest, then moved across the strand.
    const shoulder: Collider = { a: [0.2, -0.1, 0], b: [0.3, -0.1, 0], radius: 0.05 };
    sim.setColliders(IDENTITY, [shoulder]);
    run(sim, 0.2, IDENTITY, [shoulder]);
    for (let i = 0; i < P; i++) expect(moved(sim, 0, i)).toBeLessThan(1e-6);
    shoulder.a = [-0.05, -0.1, 0.01];
    shoulder.b = [0.1, -0.1, 0.01];
    run(sim, 2, IDENTITY, [shoulder]);
    for (let i = 2; i < P; i++) {
      const p = sim.particle(0, i);
      const d = Math.hypot(p[1] + 0.1, p[2] - 0.01); // distance from the capsule's axis (it runs along x)
      expect(d).toBeGreaterThan(0.05 - 1e-4);
    }
    expect(moved(sim, 0, 5)).toBeGreaterThan(0.02);
    shoulder.a = [0.2, -0.1, 0];
    shoulder.b = [0.3, -0.1, 0];
    run(sim, 8, IDENTITY, [shoulder]);
    expect(moved(sim, 0, 5)).toBeLessThan(0.004);
  });

  test("hair groomed inside a rough shape is left where it is, and kept from going deeper", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    // The strand at x = 0 runs 2 cm from this capsule's axis, well inside its 6 cm radius.
    const chest: Collider = { a: [-0.1, -0.1, 0.02], b: [0.1, -0.1, 0.02], radius: 0.06 };
    sim.setColliders(IDENTITY, [chest]);
    run(sim, 2, IDENTITY, [chest]);
    for (let i = 0; i < P; i++) expect(moved(sim, 0, i)).toBeLessThan(1e-6);
    chest.a = [-0.1, -0.1, 0.012];
    chest.b = [0.1, -0.1, 0.012]; // the chest comes 8 mm nearer
    run(sim, 2, IDENTITY, [chest]);
    const p = sim.particle(0, 5); // groomed at y = -0.1, level with the axis
    expect(Math.hypot(p[1] + 0.1, p[2] - 0.012)).toBeGreaterThan(0.019);
  });

  test("hair lying on the head is held; in a short cut the long hair on top is left some spring", () => {
    // Two strands lying on the head all along (nothing hangs free): 12 cm and 3 cm long.
    const P = 9;
    const guides = new Float32Array(2 * P * 3), distance = new Float32Array(2 * P).fill(0.004);
    for (let i = 0; i < P; i++) {
      guides.set([0, 0.2, -i * 0.015], i * 3);
      guides.set([0.05, 0.2, -i * 0.00375], (P + i) * 3);
    }
    const shaken = (springy: boolean) => {
      const sim = new HairSim(guides, 2, P, distance, { strands: 2, stride: 1, springy });
      sim.step(1 / 60, IDENTITY, []);
      let long = 0, short = 0, mid = 0;
      // The head goes up and down four times a second by a centimetre: a brisk walk.
      for (let f = 1; f <= 90; f++) {
        sim.step(1 / 60, pitched(0, [0, 0.01 * Math.sin((f / 60) * 2 * Math.PI * 4), 0]), []);
        long = Math.max(long, moved(sim, 0, P - 1));
        mid = Math.max(mid, moved(sim, 0, 2));
        short = Math.max(short, moved(sim, 1, P - 1));
      }
      run(sim, 3, IDENTITY);
      return { long, mid, short, settled: moved(sim, 0, P - 1) };
    };
    const held = shaken(false);
    expect(held.long).toBeLessThan(1e-6);
    expect(held.short).toBeLessThan(1e-6);
    const sprung = shaken(true);
    expect(sprung.long).toBeGreaterThan(0.002); // the tip of the long strand lags by millimetres
    expect(sprung.long).toBeLessThan(0.03);
    expect(sprung.mid).toBeLessThan(sprung.long * 0.2); // near its root it is still held
    expect(sprung.short).toBeLessThan(0.0005); // three centimetres of hair do not swing
    expect(sprung.settled).toBeLessThan(0.0005); // and it comes back to the groom
  });

  test("short hair lying on the head is not left behind when the head jumps; hair that hangs free is", () => {
    // A 4 cm strand lying on the head, and one of 32 cm of which all but the first points hang free.
    const P = 9;
    const guides = new Float32Array(2 * P * 3), distance = new Float32Array(2 * P).fill(0.004);
    for (let i = 0; i < P; i++) {
      guides.set([0, 0.2, -i * 0.005], i * 3);
      guides.set([0.05, 0.1 - i * 0.04, 0], (P + i) * 3);
      if (i >= 2) distance[P + i] = 0.03 * i;
    }
    const sim = new HairSim(guides, 2, P, distance, { strands: 2, stride: 1, springy: true });
    run(sim, 0.2, IDENTITY);
    // The head jumps 6 cm along the short strand in one step: less than a move of the whole
    // character counts as, more than the strand is long.
    const there = pitched(0, [0, 0, -0.06]);
    sim.step(1 / 60, there, []);
    expect(moved(sim, 0, P - 1)).toBeLessThan(0.6 * 0.04); // not thrown over to the other side of its root
    expect(moved(sim, 1, P - 1)).toBeGreaterThan(0.04); // the long hair trails, as it should
    run(sim, 2, there);
    expect(moved(sim, 0, P - 1)).toBeLessThan(0.0005);
  });

  test("time standing still freezes the hair, and a new groom starts it again from rest", () => {
    const { guides, distance, P } = hanging();
    const sim = new HairSim(guides, 2, P, distance, { stride: 1 });
    run(sim, 0.2, IDENTITY);
    const there = pitched(0, [0.05, 0, 0]); // a jump the hair lags behind
    sim.step(1 / 60, there, []);
    const before = sim.particle(0, P - 1);
    sim.step(0, there, []);
    expect(sim.particle(0, P - 1)).toEqual(before);
    // While time stands still the head is moved (the creator is paused and another pose is
    // chosen): the hair keeps its shape and goes with the head, it does not hang where it was.
    const swing = moved(sim, 0, P - 1);
    expect(swing).toBeGreaterThan(0.03);
    const further = pitched(0, [0.05, 0.05, -0.2]);
    sim.step(0, further, []);
    expect(moved(sim, 0, P - 1)).toBeCloseTo(swing, 6);
    expect(moved(sim, 0, 0)).toBeLessThan(1e-7); // the root is on the head (to the rounding of 32-bit floats)
    expect(sim.particle(0, 0)[2]).toBeCloseTo(before[2] - 0.2, 6);
    sim.setGroom(guides, distance, P);
    sim.step(1 / 60, further, []);
    expect(moved(sim, 0, P - 1)).toBeLessThan(1e-7);
  });

  test("a drawn strand goes with the three simulated strands rooted nearest to it", () => {
    const sims = Float32Array.from([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0, 5, 5, 5]);
    const { index, weight } = nearestStrands(Float32Array.from([0.02, 0, 0, 0, 0.1, 0]), 2, sims);
    expect(Array.from(index.subarray(0, 3))).toEqual([0, 1, 2]);
    expect(weight[0]).toBeGreaterThan(weight[1]);
    expect(weight[1]).toBeGreaterThan(weight[2]);
    expect(weight[0] + weight[1] + weight[2]).toBeCloseTo(1, 6);
    expect(index[3]).toBe(2); // rooted on a simulated strand: almost all of it
    expect(weight[3]).toBeGreaterThan(0.99);
    const single = nearestStrands(Float32Array.from([1, 1, 1]), 1, Float32Array.from([0, 0, 0]));
    expect(Array.from(single.weight)).toEqual([1, 0, 0]);
  });
});
