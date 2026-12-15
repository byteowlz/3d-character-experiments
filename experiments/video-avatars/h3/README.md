# H3 as a speech teacher, not a runtime

**PROMISING** · notes only

Make two kinds of clips from one design. The quiet performances and the talking examples have different jobs.

**Authoring:** Claude Opus 5.5 (training); GPT-6.3 Astra (acting trials)

**Pipeline:** MiniMax H3 FL2VA and audio-locked H3 teacher clips

![Measured clip inventory](../../../assets/studies/h3.svg)

*Measured clip inventory. Keeper had 256 examples, Governor 74. Neither the quiet loops nor generated teacher frames are distributed.*

![Keeper reference and edited open mouth before any video work](../../../assets/studies/keeper-pair.jpg)

These are inputs, **not H3 frames**. Section V of the [H3 license](https://huggingface.co/MiniMaxAI/MiniMax-H3/blob/main/LICENSE) restricts display and distribution of outputs by territory. We show measurements instead of the generated takes. The [silent shader demonstration](../performance/) reproduces the timing idea, not H3’s appearance.

Compare the [eight-anchor bank](../../lipsync/anchors/), [German-only Governor audit](../language/) and [Marshal headset failure](../microgen/).

**Method.** For quiet acting, constrain first and last frames to a common pose. For speech examples, lock audio to a set of different lines. Align each frame to the upper face, reject drift and hold out complete utterances. Train a local mouth model separately.

**Result.** One run yielded 240 training and 16 test clips. In another, only 74 of 159 planned lines had clips. Counting prompts instead of decoded media would have more than doubled the apparent coverage.

**Practical check.** Inspect the recovered audio, actual frame count, endpoint velocity and mouth at rest. Evaluate silent acting, speech transfer and independently timed playback separately. See [training and export](../reference-mixing/).
