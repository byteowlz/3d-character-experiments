# LAM: blinking, teeth and a dark chin

**LIMITED** · notes only

The same expression weights produce different visible motion on splats and a mesh.

**Method.** Measure mouth width, aperture and blinking from rendered crops. Replace unstable frame stepping with an exact damped update. Restrict eyeball and oral corrections to the affected regions.

**Result.** Wide darkening painted the chin. Eyeballs showed through shut lids. Fixing amplitude improved articulation, but one sync metric preferred the visibly smaller mouth.

**Practical check.** Sweep one channel at a time. Compare an actual blink and a speaking turn at 20–24 fps. See the [recipe table](../../lipsync/visemes/lam-visemes.ts); no LAM or FLAME data is included.

[LAM](https://github.com/aigc3d/LAM)
