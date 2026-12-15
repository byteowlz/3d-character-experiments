# H3 as a speech teacher, not a runtime

**PROMISING** · notes only

Make two kinds of clips from one design. The quiet performances and the talking examples have different jobs.

**Method.** For quiet acting, constrain first and last frames to a common pose. For speech examples, lock audio to a set of different lines. Align each frame to the upper face, reject drift and hold out complete utterances. Train a local mouth model separately.

**Result.** One run yielded 240 training and 16 test clips. In another, only 74 of 159 planned lines had clips. Counting prompts instead of decoded media would have more than doubled the apparent coverage.

**Practical check.** Inspect the recovered audio, actual frame count, endpoint velocity and mouth at rest. Evaluate silent acting, speech transfer and independently timed playback separately. See [training and export](../reference-mixing/).
