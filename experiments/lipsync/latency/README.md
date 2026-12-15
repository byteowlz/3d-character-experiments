# Henrik: immediate speech or aligned lips?

**LIMITED** · notes only

Starting the voice immediately left the mouth waiting for alignment.

**Authoring:** GPT-6.2 Astra

**Pipeline:** Henrik: LAM playback and Wav2Vec2 phoneme alignment

![Adding 400 ms to alignment responses barely changed first sound](../../../assets/studies/latency.svg)

*Adding 400 ms to alignment responses barely changed first sound. The wait policy itself cost over 600 ms.*

**Method.** Replay six lines through two desktop browser engines under normal and delayed alignment. Compare instant playback with a bounded 750 ms wait. Count waiting frames separately from a quiet tail.

**Result.** With normal alignment, waiting frames fell from 338 to 11 but median first audio rose from 315 to 960 ms. A separate acoustic guess caught just one of 45 measurable bilabial centres.

**Practical check.** Measure first sound and first visibly aligned frame. Do not hide preparation time inside a video export.
