# Six moving visemes instead of a render per line

**LIMITED** · notes only

Baking six continuous mouth performances made playback cheap but lost much of the direct render’s articulation.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** LatentSync 1.6, Whisper tiny and optical flow

![Ranges from the two-actor review](../../../assets/studies/latent-sync.svg)

*Ranges from the two-actor review. Not every line had a direct render, so these are not paired averages.*

**Method.** Use LatentSync to bake closed, AA, OO, EE, FV and UH on the same head motion. Pack them into a companion video. Predict the blend from the audio driver and interpolate with optical flow.

**Result.** The companion file was about 1.15 MB in the trial. SyncNet confidence ranged from 3.08 to 3.99, below the direct GPU render range of 5.91 to 8.49. A zero estimated offset did not close the gap.

**Practical check.** Compare the same line on both a restrained and a nodding performance. Check the in-between mouth shapes at full size.
