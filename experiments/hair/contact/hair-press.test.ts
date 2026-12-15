import { describe, expect, test } from "bun:test";
import { pressUnderProps, sampleSurface } from "./press";

const CORE: [number, number, number] = [0, 0.11, 0];

/** A ring of `n` points at height y and radius r round the vertical axis: a headband seen from inside. */
function ring(y: number, r: number, n = 180, heights = [-0.01, -0.005, 0, 0.005, 0.01]): Float32Array {
  const out: number[] = [];
  for (const h of heights) for (let i = 0; i < n; i++) out.push(Math.cos((i / n) * 2 * Math.PI) * r, y + h, Math.sin((i / n) * 2 * Math.PI) * r);
  return Float32Array.from(out);
}

describe("hair under props", () => {
  test("a large triangle is sampled across, a small one is its corners", () => {
    const small = sampleSurface([0, 0, 0, 0.003, 0, 0, 0, 0.003, 0], [0, 1, 2], 0.005);
    expect(small.length).toBe(9);
    const large = sampleSurface([0, 0, 0, 0.04, 0, 0, 0, 0.04, 0], [0, 1, 2], 0.005);
    expect(large.length / 3).toBeGreaterThan(30);
    // Every sample lies in the triangle.
    for (let i = 0; i < large.length; i += 3) {
      expect(large[i]).toBeGreaterThanOrEqual(-1e-9);
      expect(large[i + 1]).toBeGreaterThanOrEqual(-1e-9);
      expect(large[i] + large[i + 1]).toBeLessThanOrEqual(0.04 + 1e-6);
    }
    expect(sampleSurface([1, 2, 3], null).length).toBe(3);
  });

  test("hair that stands outside a headband is pressed in under it; hair above and below the band is left alone", () => {
    // A lock running down the side of the head at radius 9.5 cm, from y = 0.10 to y = 0.02, 2 cm off the skull.
    const P = 17;
    const centre = new Float32Array(P * 3), distance = new Float32Array(P).fill(0.02);
    for (let i = 0; i < P; i++) centre.set([0.095, 0.10 - i * 0.005, 0], i * 3);
    const before = Float32Array.from(centre);
    // A band 2 cm high round the head at y = 0.06 whose inner surface is at radius 8.5 cm.
    const got = pressUnderProps(centre, P, distance, ring(0.06, 0.085), { core: CORE });
    expect(got.pressed).toBeGreaterThanOrEqual(4);
    expect(got.outside).toBe(0);
    for (let i = 0; i < P; i++) {
      const y = centre[i * 3 + 1], r = Math.hypot(centre[i * 3], centre[i * 3 + 2]);
      if (Math.abs(y - 0.06) <= 0.01) expect(r).toBeLessThan(0.085 - 0.003); // under the band, with room for the lock's strips
      if (Math.abs(before[i * 3 + 1] - 0.06) > 0.022) expect(r).toBeCloseTo(0.095, 6); // clear of it: untouched
      expect(y).toBeCloseTo(before[i * 3 + 1], 6); // on the side of the head hair moves in, not up or down
    }
    expect(got.deepest).toBeCloseTo(0.014, 3);
  });

  test("hair that already lies under a prop is not moved, and no prop means no change", () => {
    const centre = Float32Array.from([0.07, 0.06, 0, 0.0, 0.06, 0.07]);
    const before = Float32Array.from(centre);
    const got = pressUnderProps(centre, 2, [0.01, 0.01], ring(0.06, 0.085), { core: CORE });
    expect(got).toEqual({ pressed: 0, outside: 0, deepest: 0 });
    expect(Array.from(centre)).toEqual(Array.from(before));
    expect(pressUnderProps(centre, 2, [0.01, 0.01], new Float32Array(0), { core: CORE }).pressed).toBe(0);
  });

  test("hair is never pressed into the head: it stops just off the scalp and is reported", () => {
    // 4 mm off the skull, and the band's inner surface is a centimetre further in than the hair.
    const centre = Float32Array.from([0.095, 0.06, 0]);
    const got = pressUnderProps(centre, 1, [0.004], ring(0.06, 0.085), { core: CORE });
    expect(got.pressed).toBe(1);
    expect(centre[0]).toBeCloseTo(0.095 - (0.004 - 0.0008), 6);
    expect(got.outside).toBe(1);
  });

  test("on top of the head hair is pressed down toward the crown's centre under a hat", () => {
    // Hair standing 3 cm above a skull whose top is at y = 0.20; a hat's inner surface at y = 0.215.
    const centre = Float32Array.from([0, 0.23, 0, 0.02, 0.228, 0.01]);
    const hat: number[] = [];
    for (let x = -0.05; x <= 0.05; x += 0.004) for (let z = -0.05; z <= 0.05; z += 0.004) hat.push(x, 0.215, z);
    const got = pressUnderProps(centre, 2, [0.03, 0.028], Float32Array.from(hat), { core: CORE });
    expect(got.pressed).toBe(2);
    expect(centre[1]).toBeLessThan(0.215 - 0.003);
    expect(centre[4]).toBeLessThan(0.213);
    expect(centre[0]).toBeCloseTo(0, 6); // straight down at the crown
  });
});
