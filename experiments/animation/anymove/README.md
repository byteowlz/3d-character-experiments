# AnyMove: capture is not character creation

**LIMITED** · notes only

A two-view motion solver needs a matching skeleton and detectors before it can animate your character.

**Authoring:** GPT-6.3 Astra

**Pipeline:** AnyMove two-view solver; supplied dragon demo

![Two-view schematic: the same bent arm has different projected lengths from the front and side](../../../assets/studies/anymove.svg)

*Two-view schematic: the same bent arm has different projected lengths from the front and side. The upstream demo was a dragon, not human capture.*

**Method.** Use synchronized front and side observations, a rig-specific keypoint mapping, joint constraints and contact points. Bake the solved frames for cheap playback.

**Result.** We ran the upstream dragon example: 124 frames and 42 bones. A separate human rig passed static compatibility checks. We did not establish human performance capture or detailed facial animation.

**Practical check.** Verify axis and scale with a deliberate displacement. Check foot contacts in both cameras before adding smoothing. Keep mouth and finger channels separate.

[AnyMove](https://github.com/patch-gg/anymove/tree/8b42c4818ea702de90edd7f2cb22195b6a34dbf0)
