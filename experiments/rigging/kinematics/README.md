# Two-bone IK and skin-weight transfer

**WORKING** · runnable

A tiny procedural leg can catch rigging errors before you load a character.

**Authoring:** Claude Fable 5.2

**Pipeline:** Forward kinematics, two-bone IK and skin weights

![Two equal-length links in a plane](../../../assets/studies/kinematics.svg)

*Two equal-length links in a plane. The last two legs reach the same foot target with opposite knee bends.*

**Method.** Represent a rest frame in body axes. Propagate rotations through parents, solve a two-bone target with a knee pole, and blend body weights onto garments.

**Result.** The tests check rest-pose identity, reachable and unreachable feet, rotation order and collar binding. Pose tests also check mirrored movement and loop continuity.

**Practical check.** Use metres, +Y up, +Z forward and +X toward the character’s left. Inspect the deformed vertex, not only the target joint.

### Run from the repository root

`bun test experiments/rigging/kinematics` exercises the TypeScript rig and pose functions without a skeleton download.
