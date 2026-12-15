# Fix a smile crease without freezing it

**PROMISING** · notes only

Align central lips and move the surrounding original skin with the corners.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Keeper: projected rank-12 regression and local resampling

![Registration kept the cheek close to the base but also froze the corners](../../../assets/studies/corners.svg)

*Registration kept the cheek close to the base but also froze the corners. The next pass moved the surrounding skin separately.*

On Keeper, the follow-up predicted two coordinates per corner from existing audio features. Registered lips stayed in place while the surrounding skin moved. The extra pass cost time: the desktop median rose from 36.44 to 38.28 ms and p95 from 38.62 to 41.06 ms, close to the 41.67 ms budget at 24 fps.

**Method.** Compare the old blend, the complete lower-face output and registered lips. Project an existing motion field to four corner tracks and resample a local cheek patch. Keep the teeth and upper face fixed.

**Result.** Registration alone made the smile lines continuous but nearly froze the corners. Tracking 336 patches in 168 matched frames confirmed that the added warp moved the tissue. It did not establish phonetic accuracy.

**Practical check.** Freeze on rounded, spread and closed sounds. Toggle zero additional motion and compare the same body frame. Then play through the transition at normal speed.
