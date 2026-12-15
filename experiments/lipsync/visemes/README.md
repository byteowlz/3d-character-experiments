# Why loudness misses M, B and P

**WORKING** · runnable

Give bilabial closures priority over the vowel envelope and any loudness-driven jaw floor.

**Authoring:** Claude Opus 5.5 (driver); DeepSeek V4.1 Flash (LAM recipes)

**Pipeline:** Wav2Vec2 XLSR-53 espeak CV-FT, CTC alignment and viseme curves

![Illustration of why a jaw value is not lip contact: the shader with and without lip closure](../../../assets/lips.jpg)

*Separate shader diagnostic, not footage of the measured line.*

**Method.** Map timed phonemes to overlapping viseme curves. Lead the sound by 50 ms, suppress jaw contributions during contact and use a closed-form damped step to avoid low-frame-rate oscillation.

**Result.** On one 16.9-second German line the old audio path achieved 0/8 commanded closures. The aligned driver with the timing and spring changes achieved 8/8. This measures controls; it does not prove rendered lip contact.

**Practical check.** At 60 Hz, inspect the /m/ between two vowels. The open vowel should press neither lip. Then check the actual pixels on your own rig.

### Run from the repository root

Bun, no audio or model required.

```sh
bun test experiments/lipsync/visemes
bun experiments/lipsync/visemes/trace.ts
```

Events use seconds: `{t: 0.38, v: "PP", d: 0.08}`. A track owns its sentence span. Set it to null on cancellation. Audio analysis and alignment are not included.
