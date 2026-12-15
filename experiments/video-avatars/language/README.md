# Governor: English playback is not English training

**LIMITED** · notes only

A bilingual demo concealed a German-only teacher set.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Governor: German-trained audio encoder and mouth mixer

![The 74 decoded clips did not include an English example](../../../assets/studies/language.svg)

*The 74 decoded clips did not include an English example. The other 85 planned lines are not counted.*

**Method.** Join the planned lines, teacher jobs and decoded clips by ID. Count only clips that exist, then inspect the training and held-out splits separately.

**Result.** All 64 training and 10 test clips in the inspected run were German. English playback was judged weaker. This is a plausible contributor, not proof of cause or of the ancestry of earlier checkpoints.

**Practical check.** Use matched German and English lines with the same acting. Reserve unseen lines in each language before training.
