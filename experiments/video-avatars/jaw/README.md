# Whole-face wobble versus a constrained jaw

**WORKING** · notes only

The audio model should not move the forehead when a speaker opens their mouth.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Keeper: rank-12 field, chin pooling and bounded warp

![Limiting the support to the chin removed most forehead movement on both lines](../../../assets/studies/jaw.svg)

*Limiting the support to the chin removed most forehead movement on both lines.*

The [corner test](../corners/) checks the opposite failure: suppressing too much motion. The separate [Marshal trial](../microgen/) illustrates why a crop alone is not enough.

**Method.** Fit a rank-12 displacement field from 21,733 accepted frames across 240 training clips. Pool vertical movement near the chin, smooth over time and limit the spatial support.

**Result.** Across 394 comparison frames, forehead drift at the 95th percentile dropped from 9.43/11.22 px to 0.46/0.54 px on two lines. Lip-gap correlation changed from 0.910 to 0.913.

**Practical check.** Check the collar, nose and forehead as negative controls. The regression and bounded field code live in [reference mixing](../reference-mixing/face.py).
