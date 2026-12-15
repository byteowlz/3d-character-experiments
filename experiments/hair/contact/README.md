# Keep hair under hats and headbands

**WORKING** · runnable

Compress only the hair below an accessory. Moving the entire hairstyle creates a bald patch.

**Method.** Sample the prop surface, including triangle interiors. Push intersecting hair toward the scalp with a clearance limit. Preserve points outside the contact region.

**Result.** Synthetic tests cover side bands, crown pressure, absent props, hair already below the band and the stop at the scalp.

**Practical check.** Remove the prop and rebuild from the original groom. Never accumulate compression on the previous frame.

### Run from the repository root

`bun test experiments/hair/contact` runs the five contact tests in memory.
