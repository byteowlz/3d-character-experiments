# LAM: blinking, teeth and a dark chin

**LIMITED** · notes only

The same expression weights produce different visible motion on splats and a mesh.

**Authoring:** Claude Opus 5.5 (insert); DeepSeek V4.1 Flash (response sweep)

**Pipeline:** LAM / FLAME, SyncNet evaluation

![Anatomy diagram, not a LAM render](../../../assets/studies/cavity.svg)

*Anatomy diagram, not a LAM render. A broad dark mask spills over the chin; a bounded insert leaves the surrounding skin alone.*

![LAM speaking frames shut before and after the recipe change](../../../assets/studies/lam.svg)

On the same line, the jaw cap went from 0.3 to 0.9 alongside a head-specific recipe and a small between-phone floor. The new /a/ opened to 28 px. SyncNet confidence went **down** from 3.23 to 2.86 even though the vowels were easier to distinguish. Only five of eight closures fell fully below the test threshold. The [commanded closure test](../../lipsync/visemes/) measures a different stage.

**Method.** Measure mouth width, aperture and blinking from rendered crops. Replace unstable frame stepping with an exact damped update. Restrict eyeball and oral corrections to the affected regions.

**Result.** Wide darkening painted the chin. Eyeballs showed through shut lids. Fixing amplitude improved articulation, but one sync metric preferred the visibly smaller mouth.

**Practical check.** Sweep one channel at a time. Compare an actual blink and a speaking turn at 20–24 fps. See the [recipe table](../../lipsync/visemes/lam-visemes.ts); no LAM or FLAME data is included.

[LAM](https://github.com/aigc3d/LAM)
