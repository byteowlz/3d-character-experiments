# Offline acting, independent speech

**PROMISING** · notes only

When the camera is fixed, retain the whole performance and replace only what speech changes.

**Authoring:** GPT-6.3 Astra

**Pipeline:** MiniMax H3 silent acting, local neural mouth or sprite selector

![Shader control, not H3 footage: the same head turn and blink on both sides, with two jaw cues on the right](../../../assets/studies/clocks.gif)

*Shader control, not H3 footage: the same head turn and blink on both sides, with two jaw cues on the right. Neither cue restarts the motion.*

Governor and Keeper used separate neural mouth models. Marshal selected sprites. The loop above is a synthetic two-clock control, not a crop from any of those performances. Rebuild the PNG pairs with `bun experiments/procedural/sienna/render.ts out/clock-test --controls`.

**Method.** Generate quiet first/last-anchored acting clips. Track the upper face offline. Advance muted video continuously and use a separate audio clock for articulation. Cancel obsolete speech requests without seeking the video.

**Result.** The browser could interrupt, replace and repeat lines while the actor continued moving. The finite clip library still repeats. Whole-line preparation sometimes stalled the first long line.

**Practical check.** Play the same line twice. Compare the first body pose, then stop halfway through and verify that the body continues. Check endpoint velocity, not just matching endpoint pictures. This is not a free-camera 3D character.
