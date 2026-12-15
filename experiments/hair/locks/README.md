# Astra: overlapping locks with free tips

**WORKING** · runnable

Hair that follows the skull all the way to the nape curls inward like a helmet.

**Authoring:** GPT-6.2 Astra via Codex

**Pipeline:** Procedural Blender locks; independent Three.js control

![Runnable side study of the Codex groom](../../../assets/studies/locks.svg)

*Runnable side study of the Codex groom. Left: the tips turn toward the neck. Right: they carry on along the shaft.*

The [later Sol experiment](../crown/) solved a different problem: the two banks rose independently at the part.

**Method.** The Codex grooming pass used three layers of broad, medium and narrow locks. Place roots inside the hair mask, smooth each path, lift the outer layers and camber the cross-section. Extend the last quarter along the shaft instead of following the neck inward.

**Result.** The original game export had 244 separate locks. The fringe needed less travel and a shorter taper. Separate locks improved the silhouette, but still missed the finest wisps.

**Practical check.** Look at the negative space below the tips. Reversing the direction of sway must not move the roots.

### Run from the repository root

`bun experiments/hair/locks/demo.ts out/locks.svg` draws a deterministic study on an invented curved support. It demonstrates the taper, camber and release rule, not the original character or its measured geometry.
