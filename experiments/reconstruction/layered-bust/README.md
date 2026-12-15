# Split the face, hair and hard surfaces

**PROMISING** · notes only

A single reconstruction spent detail on the torso and joined parts that needed to move independently.

**Authoring:** Not verified

**Pipeline:** Qwen-Image-Edit 2511, Pixal3D and BiRefNet masks

![Section diagram: a frontal join can expose the empty space behind the jaw during a turn](../../../assets/studies/layered-bust.svg)

*Section diagram: a frontal join can expose the empty space behind the jaw during a turn.*

**Method.** Reconstruct the head and neck at their own resolution. Fit an expressive face inside the shell, keep the hair and hard surfaces separate, project colour per part, then assemble with the torso.

**Result.** The face survived larger close-ups, but oblique views exposed holes behind the jaw and ears. Closing only the visible front contour was insufficient.

**Practical check.** Orbit from behind and below with the jaw fully open. Model the face opening as a socket with an inner wall; inspect the return under the chin.
