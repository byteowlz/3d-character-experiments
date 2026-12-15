import { describe, expect, test } from "bun:test";
import { wrapOntoHead, type WrapHead } from "./wrap";

/** A head as an ellipsoid with half axes (a, b, c), centred at the origin: vertices and outward normals. */
function ellipsoid(a: number, b: number, c: number, rings = 60, segments = 120): WrapHead & { position: Float32Array; normal: Float32Array } {
  const position: number[] = [], normal: number[] = [];
  for (let r = 1; r < rings; r++) {
    const phi = (r / rings) * Math.PI;
    for (let s = 0; s < segments; s++) {
      const theta = (s / segments) * 2 * Math.PI;
      const x = Math.sin(phi) * Math.cos(theta), y = Math.cos(phi), z = Math.sin(phi) * Math.sin(theta);
      position.push(a * x, b * y, c * z);
      const n = [x / a, y / b, z / c], len = Math.hypot(n[0], n[1], n[2]);
      normal.push(n[0] / len, n[1] / len, n[2] / len);
    }
  }
  const count = position.length / 3;
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), skin: Uint32Array.from({ length: count }, (_, i) => i) };
}

/** A circular band of radius r round the vertical axis at height 0: inner and outer surface 2 mm apart, 2.4 cm high. */
function band(r: number, thick = 0.002): Float32Array {
  const out: number[] = [];
  for (const rr of [r, r + thick]) for (let h = -0.012; h <= 0.0121; h += 0.004) for (let s = 0; s < 200; s++) out.push(Math.cos((s / 200) * 2 * Math.PI) * rr, h, Math.sin((s / 200) * 2 * Math.PI) * rr);
  return Float32Array.from(out);
}

/** Distance of a point from the ellipsoid's surface along the way out from the centre (good enough near the equator). */
const outside = (p: ArrayLike<number>, i: number, a: number, c: number) => {
  const x = p[i * 3], z = p[i * 3 + 2], r = Math.hypot(x, z);
  const surface = 1 / Math.hypot(x / r / a, z / r / c); // radius of the ellipse in that direction (at height ~0)
  return r - surface;
};

describe("wrapping a prop onto the head", () => {
  test("a round band lies down on an oval head: against the skin all the way round, and as thick as it was", () => {
    // The head is 16 cm wide and 20 cm deep; the band is a circle that touches it front and back and stands 2 cm off at the sides.
    const head = ellipsoid(0.08, 0.12, 0.1);
    const pos = band(0.1);
    const n = pos.length / 3, half = n / 2;
    const before = Array.from({ length: half }, (_, i) => outside(pos, i, 0.08, 0.1));
    expect(Math.max(...before)).toBeGreaterThan(0.018);
    const got = wrapOntoHead(pos, n, head, { kind: "cloth" });
    expect(got.moved).toBeGreaterThan(n / 2);
    expect(got.furthest).toBeGreaterThan(0.015);
    // The inner surface is within a millimetre of the wanted gap everywhere.
    for (let i = 0; i < half; i++) {
      const d = outside(pos, i, 0.08, 0.1);
      expect(d).toBeGreaterThan(0.0002);
      expect(d).toBeLessThan(0.0025);
    }
    // The outer surface is still two millimetres further out: the cloth kept its thickness.
    for (let i = 0; i < half; i += 7) expect(outside(pos, half + i, 0.08, 0.1) - outside(pos, i, 0.08, 0.1)).toBeCloseTo(0.002, 3);
    expect(got.gapMax).toBeLessThan(0.0015);
  });

  test("a band that cuts into a wider head is brought out of it", () => {
    const head = ellipsoid(0.095, 0.12, 0.105);
    const pos = band(0.088);
    const n = pos.length / 3;
    expect(Math.min(...Array.from({ length: n / 2 }, (_, i) => outside(pos, i, 0.095, 0.105)))).toBeLessThan(-0.006);
    wrapOntoHead(pos, n, head, { kind: "cloth" });
    for (let i = 0; i < n / 2; i++) expect(outside(pos, i, 0.095, 0.105)).toBeGreaterThan(0);
  });

  test("what hangs away from the head keeps its shape: a tail five centimetres off is not pulled in", () => {
    const head = ellipsoid(0.08, 0.12, 0.1);
    const ring = band(0.1);
    const tail: number[] = [];
    for (let k = 0; k < 40; k++) tail.push(0.002 * Math.sin(k), -0.01 - k * 0.004, -0.16 - k * 0.0005);
    const pos = Float32Array.from([...ring, ...tail]);
    const n = pos.length / 3, first = ring.length / 3;
    wrapOntoHead(pos, n, head, { kind: "cloth" });
    for (let k = 0; k < 40; k++) for (let c = 0; c < 3; c++) expect(pos[(first + k) * 3 + c]).toBeCloseTo(tail[k * 3 + c], 6);
  });

  test("a hard band bends as a whole where cloth follows every bump", () => {
    // The same head with a ridge down one side (a bump 4 mm high, 1 cm wide).
    const head = ellipsoid(0.08, 0.12, 0.1);
    for (let v = 0; v < head.position.length / 3; v++) {
      const x = head.position[v * 3], z = head.position[v * 3 + 2];
      if (x > 0 && Math.abs(z) < 0.005) for (let c = 0; c < 3; c++) head.position[v * 3 + c] += head.normal[v * 3 + c] * 0.004 * (1 - Math.abs(z) / 0.005);
    }
    const roughness = (kind: "cloth" | "hard") => {
      const pos = band(0.1);
      wrapOntoHead(pos, pos.length / 3, head, { kind });
      // Radius of the inner surface along the side with the ridge: how much it wobbles over 3 cm.
      const radii: number[] = [];
      for (let i = 0; i < 200; i++) {
        const x = pos[i * 3], z = pos[i * 3 + 2];
        if (x > 0 && Math.abs(z) < 0.015) radii.push(Math.hypot(x, z));
      }
      return Math.max(...radii) - Math.min(...radii);
    };
    const cloth = roughness("cloth"), hard = roughness("hard");
    expect(cloth).toBeGreaterThan(0.0015); // cloth rides over the ridge
    expect(hard).toBeLessThan(cloth * 0.6); // the hard band spans it
  });

  test("hair under the prop is given room, and nothing near means nothing moves", () => {
    const head = ellipsoid(0.08, 0.12, 0.1);
    const extra = new Float32Array(head.position.length / 3).fill(0.003);
    const pos = band(0.1);
    wrapOntoHead(pos, pos.length / 3, { ...head, extra }, { kind: "cloth" });
    for (let i = 0; i < 200; i += 5) expect(outside(pos, i, 0.08, 0.1)).toBeGreaterThan(0.003);
    const far = Float32Array.from([1, 1, 1, 1.01, 1, 1]);
    expect(wrapOntoHead(far, 2, head, { kind: "cloth" }).moved).toBe(0);
    expect(Array.from(far)).toEqual([1, 1, 1, 1.0099999904632568, 1, 1]);
  });
});
