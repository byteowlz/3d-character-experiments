import {test, expect} from "bun:test";
import {guide} from "./guide";

test("the part meets on one crown, even at the edge of the scalp", () => {
  for (const d of [0, .35, .9, 1]) {
    const a = guide(-1,d,0,.4,0).getPoints(48);
    const b = guide(1,d,0,.4,0).getPoints(48);
    expect(a[0].distanceTo(b[0])).toBeLessThan(.1);
    expect(a[4].x).toBeLessThan(b[4].x);
    for (const edge of [0,.5,1]) for (const side of [-1,1]) {
      const curve = guide(side,d,.1,.4,edge);
      expect(curve.getPoints(48).every(p=>p.toArray().every(Number.isFinite))).toBeTrue();
    }
  }
  expect(guide(1,0,0,.5,0).getPoint(1).z).toBeGreaterThan(guide(1,1,0,.5,0).getPoint(1).z);
});

test("intermediate points on each side descend from the shared crown", () => {
  for (const side of [-1,1]) {
    const arc = guide(side, .45, .2, .4, 0).points.slice(0,5);
    expect(arc[1].y).toBeGreaterThan(arc[2].y);
    expect(arc[2].y).toBeGreaterThan(arc[3].y);
    expect(arc[3].y).toBeGreaterThan(arc[4].y);
  }
});
