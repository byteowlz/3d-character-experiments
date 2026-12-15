# Layered cards versus individual ribbons

**WORKING** · runnable

For long hair, keep the groom but change what you draw.

**Method.** Compare 30,000 camera-facing ribbons against layered curved strips. Build a raised middle and two edges per row. Split the strip at higher detail and add selected length, root and flyaway fibres.

**Result.** In one throttled desktop profile at 390 × 844, hair went from 844,016 to 21,120 triangles; physics from 6.97 to 0.89 ms per frame; hair download from 10.2 to 1.2 MB. This was not a physical phone test.

**Practical check.** Inspect grazing angles and the hairline, not just the triangle count. Lower detail must keep the last row at the tip.

### Run from the repository root

`bun test experiments/hair/cards` exercises geometry, fibre placement and garment clearance on a small procedural groom. It does not recreate the historical timing.
