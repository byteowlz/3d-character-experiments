# Marshal: the beard stopped melting, the headset moved

**DEAD END** · notes only

An improved mouth crop can hide a worse full frame.

**Authoring:** Gemini 4 Neon (High) via agy (D1–D3, evaluation); Claude Opus 5.5 via agy (D4 implementation)

**Pipeline:** LivePortrait pose preparation, custom flow and inpainting networks

![The crop reached reference sharpness, while a rigid earcup visibly deformed outside it](../../../assets/studies/microgen.svg)

*The crop reached reference sharpness, while a rigid earcup visibly deformed outside it. A ratio above one is not a quality score.*

**Method.** Compare a flow-and-residual model, masked generation, multi-view rectification and a fourth version that moves native pixels at full resolution and paints only the mouth interior. Revisit the steep tilt at frame 24.

**Result.** The last pass preserved beard texture better. Its broad flow region also caught the rigid earcup. Review stopped the experiment despite improved local sharpness.

**Try instead.** Check the largest turn with the entire headset visible, not only the mouth crop. Require zero movement on rigid objects relative to the head.
