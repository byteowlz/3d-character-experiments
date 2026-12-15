# Regenerating the entire lower face

**DEAD END** · notes only

Good lip timing was not enough to justify a blurred square around the mouth.

**Method.** Compare a per-character 144-pixel lower-face model and a sprite overlay on identical material. Measure cheek detail and inspect the jaw and nose during speech.

**Result.** The model retained about 0.14 of the reference cheek detail versus 0.76 for sprites in this test. The proposed phone path failed the texture and cost targets.

**Try instead.** Preserve the base skin and limit regeneration to speech-dependent detail. Use the timing as a reference rather than layering both renderers.
