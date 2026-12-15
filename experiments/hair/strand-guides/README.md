# Long hair before cards: guide and child strands

**LIMITED** · notes only

Storing only the parent curves saved space on disk, not the cost of drawing all their children.

**Authoring:** Claude Fable 5.2

**Pipeline:** Gravity-grown guides with seeded child ribbons

![Related control using the extracted Sol guide curves, not the original strand renderer](../../../assets/studies/guides.svg)

*Related control using the extracted Sol guide curves, not the original strand renderer. The same 60 guides are projected at three angles.*

`bun scripts/groom.ts out/groom` draws the geometry controls in a fresh directory.

**Method.** Grow guides from a part under gravity. Stop them at the cut line, avoiding head, ears and shoulders. Rebuild children from root offsets and deterministic seeds and draw them as camera-facing ribbons.

**Result.** A full style reached roughly 1.2 million vertices. The hair did not swing or survive ordinary mesh export. The next design kept the scalp and guide paths but changed the [visible geometry](../cards/).

**Practical check.** Inspect the ends on a broad shoulder and a thick jacket. A static clearance margin is not collision handling.
