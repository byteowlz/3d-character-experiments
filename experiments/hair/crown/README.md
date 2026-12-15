# Sol: one scalp instead of two peaks

**WORKING** · runnable

Two independently lifted banks made the part look like a pair of rolls.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Sol: fitted ICT-FaceKit head and Catmull–Rom guides

![Sol before and after the shared-arc groom](../../../assets/studies/crown.jpg)

*Sol before and after the shared-arc groom. The part now sits on one crown instead of two raised rolls.*

![Matched Sol clips showing the old and new crown during a turn](../../../assets/studies/sol.gif)

Watch the top edge during the turn, then inspect the [actual guide curves](../../../assets/studies/guides.svg). Compare with the [earlier Codex locks](../locks/) and [Mara’s short groom](../mesh2hair/).

`bun scripts/groom.ts out/groom` draws the geometry controls in a fresh directory.

**Method.** Astra’s next groom fitted one crown cross-section at each depth. Sweep the roots outward along the shared arc. Put asymmetry in the length and sweep instead of a second peak. Clamp the inverse sine near the boundary.

**Result.** The 13,888 tapered ribbons kept the long waves. The new profile lowered the central shelf. Individual fibres still shimmer at distance; this is authored movement, not a collision solver.

**Practical check.** Freeze the camera. Compare the part, temple and brow clearance before looking at colour.

### Run from the repository root

`bun test experiments/hair/crown` samples the extracted centimetre-scale guide curves. It checks finite coordinates, distinct front and rear locks and continuity of the fitted crown.
