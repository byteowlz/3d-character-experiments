import { describe, expect, test } from "bun:test";
import { BodyMotion, POSES, RELAXED, applyPose, basePose, headRotation, idleMotion, measureRig, mirrorPose, mixPose, walkPose, wavePose } from "./motion";
import { Rig, quatAxisAngle, quatEuler, quatFromFrames, quatMul, quatRotate, skinPoints, transferSkinWeights, vec, type Vec3 } from "./rig";

const close = (a: Vec3, b: Vec3, digits = 5) => {
  for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], digits);
};

/** A leg hanging from a root: hip at the origin, knee 0.4 below and a little forward, ankle 0.8 below. */
function leg() {
  return new Rig({
    influences: 2,
    bones: [
      { name: "Hips", parent: -1, head: [0, 0, 0], tail: [0, 0.1, 0] },
      { name: "Thigh", parent: 0, head: [0.1, 0, 0], tail: [0.1, -0.4, 0.02] },
      { name: "Shin", parent: 1, head: [0.1, -0.4, 0.02], tail: [0.1, -0.8, 0] },
      { name: "Foot", parent: 2, head: [0.1, -0.8, 0], tail: [0.1, -0.85, 0.15] },
    ],
  });
}

describe("rig math", () => {
  test("Euler turns follow the body's axes: bend forward, twist to the left, lean to the right", () => {
    close(quatRotate(quatEuler(90, 0, 0), [0, 1, 0]), [0, 0, 1]);
    close(quatRotate(quatEuler(0, 90, 0), [0, 0, 1]), [1, 0, 0]);
    close(quatRotate(quatEuler(0, 0, 90), [0, 1, 0]), [-1, 0, 0]);
  });

  test("a frame-to-frame rotation matches the direction exactly and the side as far as it can", () => {
    const q = quatFromFrames([0, -1, 0], [1, 0, 0], [0, 0, 1], [1, 0.3, 0.4]);
    close(quatRotate(q, [0, -1, 0]), [0, 0, 1]);
    const side = quatRotate(q, [1, 0, 0]);
    expect(side[2]).toBeCloseTo(0, 6);
    close(side, vec.normalize([1, 0.3, 0]));
    // Opposite direction: the half-turn case of the matrix-to-quaternion conversion.
    const flip = quatFromFrames([0, -1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0]);
    close(quatRotate(flip, [0, -1, 0]), [0, 1, 0]);
    close(quatRotate(flip, [1, 0, 0]), [1, 0, 0]);
  });

  test("forward kinematics carries children with their parents", () => {
    const rig = leg();
    rig.local[rig.bone("Thigh")] = quatAxisAngle([1, 0, 0], -Math.PI / 2); // thigh swung forward
    rig.rootOffset = [0, 0.5, 0];
    rig.update();
    close(rig.joint(rig.bone("Thigh")), [0.1, 0.5, 0]);
    close(rig.joint(rig.bone("Shin")), [0.1, 0.52, 0.4]);
    close(rig.joint(rig.bone("Foot")), [0.1, 0.5, 0.8]);
    close(rig.tip(rig.bone("Foot")), [0.1, 0.65, 0.85]);
    rig.reset();
    rig.update();
    close(rig.joint(rig.bone("Foot")), [0.1, -0.8, 0]);
  });

  test("a bone given a rotation in body space ends up with it whatever its parents do", () => {
    const rig = leg();
    rig.local[0] = quatEuler(20, 30, -10);
    rig.local[1] = quatEuler(-40, 0, 5);
    rig.update();
    const want = quatEuler(0, 15, 0);
    rig.setWorldRotation(rig.bone("Foot"), want);
    close(quatRotate(rig.worldRot[rig.bone("Foot")], [0, 0, 1]), quatRotate(want, [0, 0, 1]));
  });

  test("inverse kinematics puts the foot on its target with the knee pointing forward", () => {
    const rig = leg();
    const limb = rig.limb("Foot");
    expect(limb.upperLength).toBeCloseTo(Math.hypot(0.4, 0.02), 6);
    expect(limb.hinge[0]).toBeGreaterThan(0.99); // knees bend about the body's x axis
    for (const target of [[0.1, -0.7, 0.05], [0.25, -0.6, -0.1], [0.1, -0.5, 0.3]] as Vec3[]) {
      rig.reset();
      rig.rootOffset = [0, 0.03, 0];
      rig.local[0] = quatEuler(4, -6, 3);
      rig.update();
      const miss = rig.reachLimb(limb, target, [0, 0, 1]);
      expect(miss).toBeLessThan(1e-5);
      close(rig.joint(limb.end), target, 4);
      // The knee lies in front of the line from hip to ankle.
      const hip = rig.joint(limb.upper), knee = rig.joint(limb.lower);
      const mid = vec.scale(vec.add(hip, target), 0.5);
      expect(knee[2] - mid[2]).toBeGreaterThan(0.01);
      // Bone lengths are kept.
      expect(vec.length(vec.sub(knee, hip))).toBeCloseTo(limb.upperLength, 5);
      expect(vec.length(vec.sub(target, knee))).toBeCloseTo(limb.lowerLength, 4);
    }
  });

  test("a target out of reach is approached with a straight leg", () => {
    const rig = leg();
    const limb = rig.limb("Foot");
    rig.update();
    const miss = rig.reachLimb(limb, [0.1, -1.5, 0], [0, 0, 1]);
    const reach = limb.upperLength + limb.lowerLength;
    expect(miss).toBeCloseTo(1.5 - reach, 3);
    expect(rig.joint(limb.end)[1]).toBeCloseTo(-reach, 3);
  });

  test("aiming a limb bends its joint by the angle asked for", () => {
    const rig = leg();
    const limb = rig.limb("Foot");
    rig.update();
    rig.aimLimb(limb, [0, -1, 0], [0, 0, 1], Math.PI / 2);
    rig.update();
    close(rig.joint(limb.lower), [0.1, -limb.upperLength, 0]);
    close(rig.joint(limb.end), [0.1, -limb.upperLength, -limb.lowerLength]); // shin straight back
  });

  test("skin matrices leave the rest pose alone and turn points about their joint", () => {
    const rig = leg();
    const rest = Float32Array.from([0.1, -0.2, 0, 0.1, -0.6, 0.05, 0.1, -0.4, 0.02]);
    const index = [1, 0, 2, 0, 1, 2], weight = [1, 0, 1, 0, 0.5, 0.5];
    const out = new Float32Array(rest.length);
    rig.update();
    skinPoints(rig.skinMatrices(), index, weight, 2, rest, out);
    for (let i = 0; i < rest.length; i++) expect(out[i]).toBeCloseTo(rest[i], 6);
    rig.local[rig.bone("Shin")] = quatAxisAngle([1, 0, 0], Math.PI / 2); // knee bent back
    rig.update();
    skinPoints(rig.skinMatrices(), index, weight, 2, rest, out);
    close([out[0], out[1], out[2]], [0.1, -0.2, 0]); // on the thigh: unmoved
    close([out[3], out[4], out[5]], [0.1, -0.43, -0.18]); // on the shin: swung back about the knee
    close([out[6], out[7], out[8]], [0.1, -0.4, 0.02]); // at the knee itself both bones agree
  });

  test("a garment takes the blended weights of the body under it, and its collar goes to the neck", () => {
    // Body vertex 0 follows bone 1, vertex 1 follows bones 1 and 2 equally, vertex 2 bone 3.
    const bodyIndex = [1, 0, 1, 2, 3, 0], bodyWeight = [1, 0, 0.5, 0.5, 1, 0];
    const binding = { neighbours: 2, bodyIndex: Uint32Array.from([0, 1, 1, 2, 2, 2]), bodyWeight: Float32Array.from([0.5, 0.5, 0.25, 0.75, 1, 0]) };
    const plain = transferSkinWeights(binding, bodyIndex, bodyWeight, 2, 5);
    const of = (w: { skinIndex: Uint16Array; skinWeight: Float32Array }, v: number) =>
      Object.fromEntries([0, 1].map((i) => [w.skinIndex[v * 2 + i], +w.skinWeight[v * 2 + i].toFixed(4)]).filter(([, x]) => (x as number) > 0));
    expect(of(plain, 0)).toEqual({ 1: 0.75, 2: 0.25 });
    // Three bones contend for vertex 1 (bone 3: 0.75, bones 1 and 2: 0.125 each): the two strongest stay.
    expect(Object.keys(of(plain, 1)).length).toBe(2);
    expect(of(plain, 1)[3]).toBeCloseTo(0.75 / 0.875, 4);
    expect(of(plain, 2)).toEqual({ 3: 1 });
    for (let v = 0; v < 3; v++) expect(plain.skinWeight[v * 2] + plain.skinWeight[v * 2 + 1]).toBeCloseTo(1, 6);
    const collar = transferSkinWeights(binding, bodyIndex, bodyWeight, 2, 5, { bone: 4, share: [1, 0.5, 0] });
    expect(of(collar, 0)).toEqual({ 4: 1 });
    expect(of(collar, 1)[4]).toBeGreaterThan(0.5);
    expect(of(collar, 2)).toEqual({ 3: 1 });
  });
});

describe("poses", () => {
  test("mirroring exchanges the sides and mixing meets in the middle", () => {
    const lean = basePose("contrapposto", 0)!;
    const other = mirrorPose(lean);
    expect(other.hips.shift[0]).toBe(-lean.hips.shift[0]);
    expect(other.hips.roll).toBe(-lean.hips.roll);
    expect(other.armL).toEqual(lean.armR);
    expect(mirrorPose(other)).toEqual(lean);
    const half = mixPose(lean, other, 0.5);
    expect(half.hips.shift[0]).toBeCloseTo(0, 9);
    expect(half.spine.roll).toBeCloseTo(0, 9);
    expect(half.armL.elbow).toBeCloseTo((lean.armL.elbow + lean.armR.elbow) / 2, 9);
    expect(mixPose(lean, other, 0)).toEqual(lean);
  });

  test("the natural stance moves between at ease and either leg and loops without a jump", () => {
    const at = (t: number) => basePose("natural", t)!;
    const shifts = Array.from({ length: 440 }, (_, i) => at(i / 10).hips.shift[0]);
    expect(Math.max(...shifts)).toBeGreaterThan(0.03);
    expect(Math.min(...shifts)).toBeLessThan(-0.03);
    for (let i = 1; i < shifts.length; i++) expect(Math.abs(shifts[i] - shifts[i - 1])).toBeLessThan(0.004);
    expect(Math.abs(at(44 - 5).hips.shift[0] - at(-5 + 0.0001).hips.shift[0])).toBeLessThan(0.001);
    expect(basePose("rest", 3)).toBeNull();
    for (const p of POSES) if (p.id !== "rest") expect(basePose(p.id, 1)).not.toBeNull();
  });

  test("changing pose crosses over instead of jumping, and the rest pose is the rig's own", () => {
    const motion = new BodyMotion();
    motion.set({ pose: "relaxed", animation: "still" }, 0);
    const before = motion.step(0.016)!;
    motion.set({ pose: "confident" }, 0.5);
    const first = motion.step(0.016)!;
    expect(Math.abs(first.stance - before.stance)).toBeLessThan(0.003);
    let last = first;
    for (let i = 0; i < 60; i++) last = motion.step(0.016)!;
    expect(last.stance).toBeCloseTo(basePose("confident", 0)!.stance, 6);
    motion.set({ pose: "rest" });
    expect(motion.step(0.016)).toBeNull();
    const r = headRotation(null);
    expect(Array.from(r)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  test("turning around spins the character and comes back to the front the short way", () => {
    const motion = new BodyMotion();
    motion.set({ animation: "turn" }, 0);
    for (let i = 0; i < 100; i++) motion.step(0.05);
    expect(motion.turn).toBeCloseTo(200, 3);
    motion.set({ animation: "idle" }, 0);
    motion.step(0.05);
    expect(motion.turn).toBeLessThan(0); // 200 degrees is nearer to the front going on than going back
    for (let i = 0; i < 200; i++) motion.step(0.05);
    expect(Math.abs(motion.turn)).toBeLessThan(0.01);
  });
});
