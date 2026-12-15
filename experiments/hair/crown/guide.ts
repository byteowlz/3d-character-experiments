import * as T from "three";

// Centimetres. Each row describes a cross-section of the part, not a tube:
// outer guides fall onto the back, the face framing guides pass the clavicle.
type Point = [number, number, number];
// Fit to the upper skin of the portrait (cm), not the bounding box of the
// hair. At each depth the strands travel along one continuous skull arc.
function scalp(z: number) {
  return Math.sqrt(Math.max(0, 1 - ((z - 0.26) / 11.52) ** 2));
}

export function guide(side: number, d: number, phase: number, reach: number, e: number) {
  const back = T.MathUtils.smoothstep(d, 0.37, 0.77);
  const bulk = Math.sin(Math.PI * d);
  const x = (width: number) => width * side;
  const part = -1.12 + 0.5 * d + 0.09 * Math.sin(d * 28);
  const root = part + x(e * (side > 0 ? 6.86 : 5.1));
  const z = e > 0 ? 10.71 - 0.076 * root * root : 10.57 - 15.4 * d;
  const start = Math.asin(T.MathUtils.clamp(root / (8.37 * scalp(z)), -1, 1));
  // A small parting, then comb outward and slightly back. The two sides
  // share a crown; the fuller side gets more sweep, not its own peak.
  function arc(t: number, volume: number): Point {
    const angle = T.MathUtils.lerp(start, side * 1.46, t);
    const depth = T.MathUtils.lerp(z, 8.54 - 14 * d - 0.4 * e + 0.17 * Math.sin(phase), t);
    const section = scalp(depth);
    const lift = volume * (0.5 + 0.075 * Math.sin(phase) + 0.035 * side);
    return [
      (8.37 * section + lift) * Math.sin(angle),
      5.88 + (9.68 * section + lift) * Math.cos(angle),
      depth,
    ];
  }
  const lengths = reach * 6 + 5 * back;
  const fall = 11.7 - 18 * back;
  const wave = (u: number) => Math.sin(phase + u) * (1.08 + reach * 0.63);
  const knots: Point[] = [
    arc(0, e > 0 ? -0.18 : 0.72),
    arc(0.12, e > 0 ? 0.95 : 1),
    arc(0.38, 1.11),
    arc(0.68, 1.19),
    arc(1, 1.18),
    [x(6.66 + bulk * 2.51), 2.56 + bulk * 0.84, 8.32 - 14 * d],
    [x(7.14 + bulk * 2.48 + 0.54 * wave(0)), -2.5, 8.86 - 14 * d + wave(1)],
    [x(8.17 + bulk * 3.14 + wave(2)), -7.3, fall * 0.73 + wave(2)],
    [x(8.84 + bulk * 3.7 + wave(3.7)), -12.1, fall + wave(3)],
    [x(9.4 + bulk * 3.83 + wave(5.5)), -16.3 - lengths * 0.27, fall + 1.7 + wave(4.5)],
    [x(9.86 + bulk * 4.52 + wave(7.3)), -19 - lengths * 0.48, fall + 1.9 + wave(6.4)],
    [x(10.24 + bulk * 4 + wave(9.3)), -22 - lengths, fall + 2.7 + wave(7)],
  ];
  return new T.CatmullRomCurve3(knots.map((p) => new T.Vector3(...p)));
}
