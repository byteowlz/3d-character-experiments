# A few moving guides for many strands

**WORKING** · runnable

Keep the groom as the rest pose and simulate deviations, not a fresh hairstyle every frame.

**Method.** Pin roots to the head, simulate a subset of guide points, enforce segment length and resolve sphere and capsule contacts. Interpolate displacement from nearby roots.

**Result.** Tests reproduce lag after rotation, root attachment, gravity, contact release, zero elapsed time and teleport recovery without a human mesh.

**Practical check.** Compare a normal head turn and a one-frame position jump. The former should trail; the latter should reset without whipping.

### Run from the repository root

`bun test experiments/hair/dynamics` exercises the solver and guide assignment.
