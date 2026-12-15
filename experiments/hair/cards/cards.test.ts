import { describe, expect, test } from "bun:test";
import { buildStrips, hash01, relaxLocks, rowStep, stripPlace, stripRows, type HairCardAsset } from "./cards";
import { buildFibres, planFibres } from "./fibres";
import { HAIR_OVER_CLOTH_M, followBody } from "./follow";
/** Two locks of five points hanging straight down, 1 cm between points, 1 cm half width. */
function tiny(): HairCardAsset {
  const P = 5, W = 2;
  const centre = new Float32Array(W * P * 3), across = new Float32Array(W * P * 3), out = new Float32Array(W * P * 3);
  for (let w = 0; w < W; w++) {
    for (let i = 0; i < P; i++) {
      centre.set([w * 0.1, -i * 0.01, 0], (w * P + i) * 3);
      across.set([-1, 0, 0], (w * P + i) * 3); // across = direction x out, as the factory writes it
      out.set([0, 0, 1], (w * P + i) * 3);
    }
  }
  return {
    info: { schema: "test/1", id: "t", label: "t", lockCount: W, pointsPerLock: P, bodyNeighbours: 2, atlasTiles: 8, layout: [] },
    centre, across, out,
    halfWidth: new Float32Array(W * P).fill(0.01),
    headDistance: new Float32Array(W * P),
    bindTri: new Uint32Array(0), bindBary: new Float32Array(0), bindLocalOff: new Float32Array(0),
    bodyIndex: new Uint32Array(W * P * 2), bodyWeight: new Float32Array(W * P * 2),
    lockLayer: Float32Array.from([0.2, 0.9]), lockRandom: Float32Array.from([0.3, 0.7]), lockTile: Uint8Array.from([0, 6]), lockStart: Float32Array.from([0, 0.4]), lockEdge: new Float32Array(2),
  };
}

describe("hair cards", () => {
  test("a strip has a row at every step along the lock and always one at the tip", () => {
    expect(stripRows(5, 1)).toEqual([0, 1, 2, 3, 4]);
    expect(stripRows(5, 2)).toEqual([0, 1, 3, 4]); // the second point, on the scalp, is always a row
    expect(stripRows(6, 2)).toEqual([0, 1, 3, 5]);
    expect(stripRows(24, 2).length).toBe(13);
    expect(stripRows(3, 9)).toEqual([0, 1, 2]);
  });

  test("each row is two edges and a raised middle, square to the lock", () => {
    const asset = tiny();
    const rows = [0, 2, 4];
    const n = 2 * rows.length * 3;
    const position = new Float32Array(n * 3), tangent = new Float32Array(n * 3), out = new Float32Array(n * 3);
    expect(buildStrips(asset, asset.centre, rows, 1, position, tangent, out)).toBe(n);
    const at = (v: number) => Array.from(position.subarray(v * 3, v * 3 + 3));
    // First row of the first lock: edges 1 cm either side of the centre, the middle lifted out of the hair.
    const [left, middle, right] = [at(0), at(1), at(2)];
    expect(Math.abs(left[0])).toBeCloseTo(0.01, 6);
    expect(left[0]).toBeCloseTo(-right[0], 6);
    expect(left[2]).toBeCloseTo(0, 6);
    expect(middle[0]).toBeCloseTo(0, 6);
    expect(middle[2]).toBeGreaterThan(0.002);
    // The lock runs down, and so does every vertex's direction.
    for (let v = 0; v < n; v++) {
      expect(tangent[v * 3 + 1]).toBeCloseTo(-1, 6);
      expect(out[v * 3 + 2]).toBeCloseTo(1, 6);
    }
    // The second lock sits 10 cm over; its last row is at the tip.
    expect(at(rows.length * 3 + 1)[0]).toBeCloseTo(0.1, 6);
    expect(at(n - 2)[1]).toBeCloseTo(-0.04, 6);
  });

  test("a frame that leans is squared up against the lock's direction", () => {
    const asset = tiny();
    for (let i = 0; i < asset.out.length; i += 3) asset.out.set([0, -0.6, 0.8], i); // leaning down the lock
    const rows = stripRows(5, 1);
    const n = 2 * rows.length * 3;
    const position = new Float32Array(n * 3), tangent = new Float32Array(n * 3), out = new Float32Array(n * 3);
    buildStrips(asset, asset.centre, rows, 1, position, tangent, out);
    for (let v = 0; v < n; v++) {
      const dot = tangent[v * 3] * out[v * 3] + tangent[v * 3 + 1] * out[v * 3 + 1] + tangent[v * 3 + 2] * out[v * 3 + 2];
      expect(Math.abs(dot)).toBeLessThan(1e-6);
      expect(Math.hypot(out[v * 3], out[v * 3 + 1], out[v * 3 + 2])).toBeCloseTo(1, 6);
    }
  });

  test("a lock split in three is three narrower strips side by side, each at its own depth", () => {
    const asset = tiny();
    const rows = stripRows(5, 1);
    const n = 2 * 3 * rows.length * 3;
    const position = new Float32Array(n * 3), tangent = new Float32Array(n * 3), out = new Float32Array(n * 3);
    expect(buildStrips(asset, asset.centre, rows, 3, position, tangent, out)).toBe(n);
    const places = [0, 1, 2].map((k) => stripPlace(0, k, 3));
    expect(places[0].offset).toBeLessThan(places[1].offset);
    expect(places[1].offset).toBeLessThan(places[2].offset);
    for (const place of places) {
      expect(place.half).toBeLessThan(0.75); // narrower than the lock
      expect(place.half).toBeGreaterThan(0.4); // but wide enough to overlap its neighbours
    }
    // No two strips of a lock share a depth: they would flicker through each other.
    expect(Math.abs(places[0].lift - places[1].lift)).toBeGreaterThan(0.0004);
    expect(Math.abs(places[1].lift - places[2].lift)).toBeGreaterThan(0.0004);
    expect(stripPlace(7, 0, 1)).toEqual({ offset: 0, half: 1, lift: 0, wobble: 0 });
    // At the tip (last row) the middles of the three strips are spread across the lock and lie at different depths.
    const mid = (strip: number) => Array.from(position.subarray(((strip * rows.length + rows.length - 1) * 3 + 1) * 3, ((strip * rows.length + rows.length - 1) * 3 + 2) * 3));
    expect(mid(0)[0]).toBeGreaterThan(mid(1)[0]); // across points to -x here
    expect(mid(1)[0]).toBeGreaterThan(mid(2)[0]);
    expect(mid(0)[0] - mid(2)[0]).toBeGreaterThan(0.008);
    expect(new Set([0, 1, 2].map((k) => mid(k)[2].toFixed(4))).size).toBe(3);
    // The repeatable random numbers behind it.
    expect(hash01(5, 1)).toBe(hash01(5, 1));
    expect(hash01(5, 1)).not.toBe(hash01(5, 2));
    const mean = Array.from({ length: 2000 }, (_, i) => hash01(i, 3)).reduce((a, b) => a + b, 0) / 2000;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });

  test("single hairs run along their lock, above it, and some peel away or stop short", () => {
    const asset = tiny();
    const fibres = planFibres(asset, 600);
    expect(fibres.length).toBe(600);
    const kinds = { length: 0, flyaway: 0, root: 0 };
    for (const f of fibres) {
      kinds[f.kind]++;
      expect(f.to).toBeGreaterThan(f.from);
      expect(f.to).toBeLessThanOrEqual(1);
      expect(f.lift).toBeGreaterThan(0);
      if (f.kind === "root") expect(f.to * 0.04).toBeLessThan(0.0225); // at most a couple of centimetres of a 4 cm lock
      if (f.kind === "length") expect(f.peel).toBe(0);
    }
    expect(kinds.length).toBeGreaterThan(420);
    expect(kinds.flyaway).toBeGreaterThan(30);
    expect(kinds.root).toBeGreaterThan(15);
    // The outer lock (layer 0.9) gets most of them; the inner one (0.2) few.
    const outer = fibres.filter((f) => f.lock === 1).length;
    expect(outer).toBeGreaterThan(450);
    expect(outer).toBeLessThan(600);

    const out = new Float32Array(600 * 14 * 3), along = new Float32Array(600 * 14);
    const peel: number[] = [];
    buildFibres(asset, asset.centre, fibres, out, along);
    for (let f = 0; f < 600; f++) {
      const fibre = fibres[f];
      const first = f * 14, last = first + 13;
      expect(along[first]).toBeCloseTo(fibre.from, 5);
      expect(along[last]).toBeCloseTo(fibre.to, 5);
      // The lock hangs down from y = 0 over 4 cm: the fibre covers its own stretch of that.
      expect(out[first * 3 + 1]).toBeCloseTo(-fibre.from * 0.04, 3);
      expect(out[last * 3 + 1]).toBeCloseTo(-fibre.to * 0.04, 3);
      // Across the lock within a little over its half width (1 cm), and never below its strips.
      expect(Math.abs(out[first * 3] - fibre.lock * 0.1)).toBeLessThan(0.0125);
      for (let j = 0; j < 14; j++) expect(out[(first + j) * 3 + 2]).toBeGreaterThan(-0.0015);
      if (fibre.kind === "flyaway") peel.push(out[last * 3 + 2] - out[first * 3 + 2]);
    }
    // Flyaways end further out of the hair than they start (each also waves a little on its own).
    expect(peel.reduce((a, b) => a + b, 0) / peel.length).toBeGreaterThan(0.0005);
  });

  test("relaxing a lock takes out a corner and leaves its start on the scalp alone", () => {
    const asset = tiny();
    const centre = new Float32Array(asset.centre);
    centre[3 * 3] += 0.02; // the fourth point of the first lock knocked 2 cm sideways
    relaxLocks(centre, 2, 5, 3);
    expect(Math.abs(centre[3 * 3])).toBeLessThan(0.012);
    expect(centre[2 * 3]).toBeGreaterThan(0.002); // its neighbour took up some of it
    expect(Array.from(centre.subarray(0, 6))).toEqual(Array.from(asset.centre.subarray(0, 6)));
    expect(Array.from(centre.subarray(15, 30))).toEqual(Array.from(asset.centre.subarray(15, 30))); // the other lock is untouched
  });

});
describe("hair on the body", () => {
  const binding = (P: number, index: number[], weight: number[]) => ({ neighbours: 2, bodyIndex: Uint32Array.from(index), bodyWeight: Float32Array.from(weight), pointsPerStrand: P });
  /** One strand of five points hanging from y = 0; its last two points lie on the body (fully, then half). */
  const strand = () => {
    const P = 5;
    const points = Float32Array.from(Array.from({ length: P }, (_, i) => [0, -i * 0.01, 0]).flat());
    const index = new Array(P * 2).fill(0), weight = new Array(P * 2).fill(0);
    index[(P - 1) * 2] = 0; index[(P - 1) * 2 + 1] = 1; weight[(P - 1) * 2] = 0.75; weight[(P - 1) * 2 + 1] = 0.25;
    index[(P - 2) * 2] = 1; weight[(P - 2) * 2] = 0.5;
    return { P, points, bind: binding(P, index, weight) };
  };
  const restPos = Float32Array.from([0, 0, 0, 1, 0, 0]);

  test("points near the body move with it, the rest stay with the head", () => {
    const { P, points, bind } = strand();
    const before = new Float32Array(points);
    const pos = Float32Array.from([0.04, 0, 0, 1, -0.02, 0]); // vertex 0 moved 4 cm in x, vertex 1 2 cm down
    followBody(bind, points, { pos, restPos });
    expect(points[(P - 1) * 3]).toBeCloseTo(before[(P - 1) * 3] + 0.03, 6);
    expect(points[(P - 1) * 3 + 1]).toBeCloseTo(before[(P - 1) * 3 + 1] - 0.005, 6);
    expect(points[(P - 2) * 3 + 1]).toBeCloseTo(before[(P - 2) * 3 + 1] - 0.01, 6);
    for (let i = 0; i < (P - 2) * 3; i++) expect(points[i] + 0).toBe(before[i] + 0);
  });

  test("cloth lying further out lifts the hair onto it; cloth behind it or far to the side does not", () => {
    const { P, points, bind } = strand();
    const nrm = Float32Array.from([0, 0, 1, 0, 0, 1]);
    const tipOf = (arr: Float32Array) => Array.from(arr.subarray((P - 1) * 3, P * 3));
    const [tx, ty, tz] = tipOf(points);
    const sheet = (dz: number) => Float32Array.from([tx, ty, tz + dz, tx + 0.01, ty, tz + dz, tx, ty - 0.01, tz + dz]);
    const lifted = new Float32Array(points);
    followBody(bind, lifted, { pos: restPos, restPos, nrm, cloth: [sheet(0.02)] });
    expect(tipOf(lifted)[2]).toBeCloseTo(tz + 0.02 + HAIR_OVER_CLOTH_M, 6);
    expect(lifted[(P - 2) * 3 + 2]).toBeGreaterThan(0.005); // the point above rises too, so the strand bends
    expect(lifted[2]).toBe(points[2]); // the root does not
    const layered = new Float32Array(points);
    followBody(bind, layered, { pos: restPos, restPos, nrm, cloth: [sheet(0.01), sheet(0.03)] });
    expect(tipOf(layered)[2]).toBeCloseTo(tz + 0.03 + HAIR_OVER_CLOTH_M, 6); // onto the outer of two layers
    const clear = new Float32Array(points);
    followBody(bind, clear, { pos: restPos, restPos, nrm, cloth: [sheet(-0.03), Float32Array.from([tx + 0.2, ty, tz + 0.05])] });
    expect(tipOf(clear)[2]).toBeCloseTo(tz, 6);
  });
});
