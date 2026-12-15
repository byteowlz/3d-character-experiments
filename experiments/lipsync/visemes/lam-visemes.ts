// Viseme recipes for LAM gaussian heads.
//
// The shared VISEME_RECIPES are tuned for rigs with a real mouth mesh; LAM's 52 ARKit shapes move splat centres on a
// translucent head and respond very unevenly, so its mouth needs its own table. Tuned 2026-12-01 from measured shape
// response, against the real
// renderer rather than by eye:
//
//   - LAM's jaw tolerance is far wider than the old `jawMax` implied: with the mouth insert (lam-mouth.ts) providing
//     cavity and teeth, the lip opening grows to jawOpen ~1.3 before it smears, and the peak opening is ~2.5x the old
//     cap. The recipes below therefore ask for a bigger jaw, and lam.ts raises the default cap to 0.9.
//   - Closures (/p b m/, /f v/) are the one place where the mouth must really shut: press + roll + close carry them,
//     and the driver's dominance step zeroes the jaw there.
//   - Width separates the visemes that LAM renders almost alike: stretch/smile widen (/i e s/), funnel/pucker narrow
//     (/o u ʃ/). The old table leaned on mouthLowerDown and mouthRoll, which barely show on LAM.
//
// Each value is an ARKit weight per unit of viseme weight; the driver sums the overlapping visemes and the springs
// smooth them, so values above 1 in combination are normal, clipped to 1 per shape.
export const LAM_VISEMES: Record<string, Record<string, number>> = {
  sil: {},
  PP: { mouthPressLeft: 0.8, mouthPressRight: 0.8, mouthRollLower: 0.5, mouthRollUpper: 0.4, mouthClose: 0.45 },
  FF: { jawOpen: 0.18, mouthRollLower: 0.55, mouthUpperUpLeft: 0.45, mouthUpperUpRight: 0.45, mouthLowerDownLeft: 0.1, mouthLowerDownRight: 0.1, mouthPressLeft: 0.2, mouthPressRight: 0.2 },
  TH: { jawOpen: 0.34, mouthUpperUpLeft: 0.42, mouthUpperUpRight: 0.42, mouthLowerDownLeft: 0.18, mouthLowerDownRight: 0.18, mouthPressLeft: 0.1, mouthPressRight: 0.1 },
  DD: { jawOpen: 0.3, mouthUpperUpLeft: 0.3, mouthUpperUpRight: 0.3, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2, mouthPressLeft: 0.18, mouthPressRight: 0.18, mouthStretchLeft: 0.1, mouthStretchRight: 0.1 },
  kk: { jawOpen: 0.38, mouthUpperUpLeft: 0.22, mouthUpperUpRight: 0.22, mouthLowerDownLeft: 0.16, mouthLowerDownRight: 0.16, mouthStretchLeft: 0.12, mouthStretchRight: 0.12 },
  CH: { jawOpen: 0.38, mouthFunnel: 0.5, mouthPucker: 0.3, mouthUpperUpLeft: 0.18, mouthUpperUpRight: 0.18, mouthLowerDownLeft: 0.1, mouthLowerDownRight: 0.1 },
  SS: { jawOpen: 0.16, mouthStretchLeft: 0.62, mouthStretchRight: 0.62, mouthSmileLeft: 0.22, mouthSmileRight: 0.22, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, mouthLowerDownLeft: 0.1, mouthLowerDownRight: 0.1 },
  nn: { jawOpen: 0.22, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, mouthLowerDownLeft: 0.12, mouthLowerDownRight: 0.12, mouthPressLeft: 0.22, mouthPressRight: 0.22 },
  RR: { jawOpen: 0.45, mouthFunnel: 0.34, mouthPucker: 0.3, mouthUpperUpLeft: 0.08, mouthUpperUpRight: 0.08 },
  aa: { jawOpen: 0.85, mouthUpperUpLeft: 0.45, mouthUpperUpRight: 0.45, mouthLowerDownLeft: 0.34, mouthLowerDownRight: 0.34, mouthStretchLeft: 0.12, mouthStretchRight: 0.12 },
  E: { jawOpen: 0.55, mouthStretchLeft: 0.5, mouthStretchRight: 0.5, mouthSmileLeft: 0.22, mouthSmileRight: 0.22, mouthUpperUpLeft: 0.42, mouthUpperUpRight: 0.42, mouthLowerDownLeft: 0.22, mouthLowerDownRight: 0.22 },
  I: { jawOpen: 0.34, mouthStretchLeft: 0.7, mouthStretchRight: 0.7, mouthSmileLeft: 0.3, mouthSmileRight: 0.3, mouthUpperUpLeft: 0.3, mouthUpperUpRight: 0.3, mouthLowerDownLeft: 0.16, mouthLowerDownRight: 0.16, mouthPressLeft: 0.1, mouthPressRight: 0.1 },
  O: { jawOpen: 0.6, mouthFunnel: 0.65, mouthPucker: 0.45, mouthUpperUpLeft: 0.08, mouthUpperUpRight: 0.08 },
  U: { jawOpen: 0.42, mouthFunnel: 0.55, mouthPucker: 0.7, mouthUpperUpLeft: 0.06, mouthUpperUpRight: 0.06 },
};

/** Keep between-phone openings: the share of the smallest viseme jaw a neighbouring phone keeps (see FaceDriver jawFloor). */
export const LAM_JAW_FLOOR = 0.07;
