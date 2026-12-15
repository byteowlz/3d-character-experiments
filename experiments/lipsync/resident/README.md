# Keep a small mouth bank ready before playback

**WORKING** · notes only

Missing one texture deadline can flash the resting mouth in the middle of a word.

**Authoring:** GPT-6.2 Astra

**Pipeline:** LAM view bank and WebGL texture playback

![No texture went missing in 480 simulator plays](../../../assets/studies/resident.svg)

*No texture went missing in 480 simulator plays. Four plays skipped 3, 3, 1 and 9 audio indices respectively.*

**Method.** Compare loading a new tile on demand with keeping a lower-resolution set of whole views in memory. Track texture misses separately from skips in the audio clock.

**Result.** High-resolution streaming missed two to four overlays on some simulator runs. At half scale, 480 plays including 120 interruptions had zero texture misses, but 16 skipped indices across four plays. This was an iOS simulator, not a physical phone.

**Practical check.** Block further texture requests after loading and turn the head during a line. Test Stop before startup as well as mid-sentence.
