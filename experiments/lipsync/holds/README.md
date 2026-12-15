# Why filling the same speech gap helped only Marshal

**LIMITED** · notes only

Missing phoneme labels are not necessarily silence, but extending the prior vowel can overshoot.

**Authoring:** GPT-6.2 Astra

**Pipeline:** Wav2Vec2 alignment, waveform gate and SyncNet

![Marshal improved while Governor got worse](../../../assets/studies/holds.svg)

*Marshal improved while Governor got worse. Each pair uses the same frames, not the same actors or sample sizes.*

**Method.** Hold a sustained phone across an alignment gap only while the waveform is audible. Compare aperture errors on the frames where the hold changed the output.

**Result.** Mean error fell on 45 Marshal frames but rose on 42 Governor frames. Both sync scores rose. These are changed-frame subsets, not separate test populations.

**Practical check.** Keep the hold optional and test closures, audible vowels and genuine pauses separately.
