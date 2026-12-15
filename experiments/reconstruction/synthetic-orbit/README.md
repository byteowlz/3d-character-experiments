# Can a generated turntable recover identity?

**DEAD END** · runnable

Dense depth fit the generated orbit but made the fit to real observations worse.

**Authoring:** GPT-6.3 Astra

**Pipeline:** MiniMax H3 orbit, COLMAP and held-out landmark fitting

![In both groups, four real views beat the dense orbit](../../../assets/studies/synthetic-orbit.svg)

*In both groups, four real views beat the dense orbit. Lower is better. No identity imagery is included.*

**Method.** Register 96 views sampled from a generated H3 orbit using COLMAP. Compare corrections to one common head against two groups of withheld frames from the same recording. Fit camera pose per test frame; average regional median landmark errors normalized by outer eye spacing.

**Result.** All 96 cameras registered. A 359.9° total hid a 30° local jump. Real-only corrections beat the baseline on all 11 held-out frames. These are correlated observations of one identity, not a recognition test.

**Try instead.** Inspect angular increments and withhold genuine observations. A generated orbit conditioned directly on photographs was later inspected visually only; it was not tested as a mesh.

### Run from the repository root

Historical comparison (percent of eye spacing, lower is better). Groups A and B have five and six frames respectively. No personal media, landmarks or identity parameters are included.

| Fit | Group A | Group B |
|---|---:|---:|
| Initial | 4.069 | 4.016 |
| Real frames | **3.072** | **3.340** |
| Synthetic landmarks | 3.883 | 3.932 |
| Synthetic dense | 4.412 | 4.354 |
| Combined | 3.361 | 3.510 |

```sh
uv run --python 3.12 experiments/reconstruction/synthetic-orbit/control.py
```

The runnable **negative control** uses invented points and orthographic cameras, not the historical recording. Corrupt one view, then reverse camera order. Reprojection stays tiny even though depth reverses. This explains why we also check physical geometry.

[COLMAP](https://colmap.github.io/)
