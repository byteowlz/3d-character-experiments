# Inpaint only the seam around a borrowed mouth

**DEAD END** · notes only

A clean join on one frame can still flicker through a sentence.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** MiniMax H3 donors, Qwen-Image-Edit 2511 and Differential Diffusion

![Mask diagram: preserve the centre, repair the surrounding ring, then inspect the same boundary across frames](../../../assets/studies/seam-ring.svg)

*Mask diagram: preserve the centre, repair the surrounding ring, then inspect the same boundary across frames.*

**Method.** Paste a matched mouth from the same actor. Inpaint the transition ring on spaced keyframes, then interpolate the correction. Later versions tempered bright teeth and locked a single repaired patch to upper-face motion.

**Result.** The first comparison looked encouraging except for Governor’s bright teeth. Marshal’s beard still twitched. The final locked version was judged worse than the earlier sprites.

**Try instead.** Play the unblended viseme alone. If it already jumps, smoothing the selector cannot fix it.
