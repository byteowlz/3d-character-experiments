# Keeper: does the same control work on a floating head?

**LIMITED** · notes only

Removing the neck and shoulders changed how strongly the video model followed the face dots.

**Authoring:** Claude Opus 5.5

**Pipeline:** Qwen-Image-Edit and MiniMax H3 dot control

![The same dot gain gave a weaker response after removing the neck and shoulders](../../../assets/studies/detached.svg)

*The same dot gain gave a weaker response after removing the neck and shoulders.*

**Method.** Repeat a dot sweep on a full portrait and an edited floating head at identical control gain. Measure the correlation between the command and visible motion.

**Result.** The detached sweep retained detail but its response correlation fell from 0.66 to 0.22. Head drift was 4.8 px on the detached trial.

**Practical check.** Recalibrate after changing the framing. Do not copy a gain from a full portrait onto a floating head.
