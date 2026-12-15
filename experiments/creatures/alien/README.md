# How far can a human head stretch?

**LIMITED** · notes only

Change the materials and silhouette before stretching the facial topology.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** Qwen Image 2.1, MediaPipe Face Landmarker and GNM Head v3

![Illustration of the luminance failure: a brightness threshold cannot distinguish a dark face from the background](../../../assets/studies/alien.svg)

*Illustration of the luminance failure: a brightness threshold cannot distinguish a dark face from the background.*

**Method.** Keep the expression rig. Vary sclera, pupil shape, scattering tint, head-space markings and separate cranial accessories. Compare a fixed blink and smile after each change.

**Result.** A simple low-luminance cutoff erased charcoal skin. Human landmarks still helped on humanoid designs; a muzzle required another facial structure.

**Practical check.** Inspect the segmentation mask on dark skin and contrasting markings. Reject a map that turns eyebrows or markings into holes, even if landmark detection succeeds.
