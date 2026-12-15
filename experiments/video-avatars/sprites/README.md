# A lightweight acoustic sprite bank

**LIMITED** · notes only

A sprite selector can preserve fine texture, but the speaking base must keep its lips together.

**Authoring:** GPT-6.3 Astra (continuous playback)

**Pipeline:** Marshal: 61-cell atlas and acoustic selector

![Sienna shader cells stand in for open, rounded and pressed speech](../../../assets/studies/selection.jpg)

*Sienna shader cells stand in for open, rounded and pressed speech. Marshal used a separate 61-cell atlas, not these three renders.*

**Method.** Cut matched mouth crops, classify audio features, plan a sequence with transition costs and place the selected cell using the current frame transform.

**Result.** A 61-cell, 160-pixel sprite atlas worked as a distinct CPU path. Native mouth openings during gestures could leak through the overlay. It is not a neural mouth generator.

**Practical check.** Check silent base footage first. Compare identical rounded and closed sounds on a still head and a nodding one.
