# Layered cards versus individual ribbons

**WORKING** · runnable

For long hair, keep the groom but change what you draw.

**Authoring:** Claude Fable 5.2

**Pipeline:** Procedural guide strips and a fibre atlas

![The strip builder on one wavy guide: centre line, single card and three split strips](../../../assets/studies/cards.svg)

*The strip builder on one wavy guide: centre line, single card and three split strips. Edges are outlined for inspection.*

`bun scripts/groom.ts out/groom` draws the geometry controls in a fresh directory.

**Method.** Compare 30,000 camera-facing ribbons against layered curved strips. Build a raised middle and two edges per row. Split the strip at higher detail and add selected length, root and flyaway fibres.

**Result.** In one throttled desktop profile at 390 × 844, hair went from 844,016 to 21,120 triangles; physics from 6.97 to 0.89 ms per frame; hair download from 10.2 to 1.2 MB. This was not a physical phone test.

**Practical check.** Inspect grazing angles and the hairline, not just the triangle count. Lower detail must keep the last row at the tip.

### Run from the repository root

`bun test experiments/hair/cards` exercises geometry, fibre placement and garment clearance on a small procedural groom. It does not recreate the historical timing.
