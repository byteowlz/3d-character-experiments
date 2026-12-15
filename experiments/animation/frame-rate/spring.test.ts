import { expect, test } from "bun:test";
import { critStep } from "../../lipsync/visemes/face-driver";

test("a 22 Hz display and a delayed frame do not cause the lid to overshoot", () => {
  const lid = { x: 0, v: 0 };
  const expected = { ...lid };
  const intervals = [1/22, 1/22, 0.125, 1/22];
  for (const dt of intervals) {
    const before = lid.x;
    critStep(lid, 1, 40, dt);
    expect(lid.x).toBeGreaterThan(before);
    expect(lid.x).toBeLessThanOrEqual(1);
  }
  critStep(expected, 1, 40, intervals.reduce((a,b) => a+b));
  expect(lid.x).toBeCloseTo(expected.x, 10);
  expect(lid.v).toBeCloseTo(expected.v, 10);
});
