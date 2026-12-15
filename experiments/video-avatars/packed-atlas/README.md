# One video clock for forty moving mouth cells

**DEAD END** · notes only

Packing the head and mouth atlas together fixed a timing problem, not the wobble in the artwork.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** LivePortrait offline; packed video and WebGL at playback

![Packing schematic: one timestamp selects both the head frame and its forty pose-matched mouth cells](../../../assets/studies/packed-atlas.svg)

*Packing schematic: one timestamp selects both the head frame and its forty pose-matched mouth cells.*

**Method.** Use LivePortrait offline to bake mouths onto changing head poses. Replace separately decoded streams with a single packed video containing a five-by-eight cell grid and the base.

**Result.** The earlier two-stream player stalled and jumped on repeat. The packed player wrapped through the test loop, but blends still ghosted and the result failed visual review.

**Try instead.** Inspect a single held cell, two adjacent cells and their midpoint while the head turns. Keep decode timing separate from interpolation quality.
