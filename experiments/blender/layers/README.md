# Reversible sculpt layers and eye checks

**WORKING** · runnable

Evaluate edits against a fixed base, then save them as independently adjustable shape keys.

**Authoring:** GPT-6.3 Astra via Codex

**Pipeline:** Blender shape keys and NumPy; Nela as the historical example

![Nela’s Blender projection check: baseline, local edit, restoration](../../../assets/studies/depth.jpg)

*Nela’s Blender projection check: baseline, local edit, restoration. This historical sculpt is separate from the small brush example below.*

**Method.** Use ellipsoid falloffs, paired strokes and tapered contours in local coordinates. Intersect mesh edges with sagittal slices near the lids. Save, reopen and check a known change against the base.

**Result.** The neutral study could be reopened and edited. A deliberately displaced eye failed the contact test. This verifies the process, not visual acceptance of a specific face.

**Practical check.** Measure where the edit has support. The included eye screen assumes a particular millimetre coordinate frame, not arbitrary Blender axes.

### Run from the repository root

NumPy tests need no Blender. The Blender example uses the factory cube and writes a new file without activating the key.

```sh
p=experiments/blender/layers
uv run --no-project --python 3.12 --with numpy python "$p/test_layers.py"
blender -b --factory-startup --disable-autoexec --offline-mode --python-exit-code 1 \
  -P "$p/shape_key.py" -- Cube out/cube.blend 1 1 1 .5 .5 .5 .1 0 0
```

Arguments: mesh object, output, then three triples for centre, radii and offset in **object-local units**. Open the copy and move Local edit from 0 to 1. For a character, supply your own trusted scene and select a point on the skin. No study master or scans are included.
