# Portrait to articulated GNM head

**PROMISING** · bring inputs

Fit identity once from the front. Use other views for pose, texture coverage and the hair silhouette.

**Authoring:** Claude Opus 5.5

**Pipeline:** MediaPipe Face Landmarker and Google GNM Head v3

![GNM fits from three very different inputs: Henrik, Mara and the procedural Sienna stress test](../../../assets/studies/gnm.jpg)

*GNM fits from three very different inputs: Henrik, Mara and the procedural Sienna stress test.*

![Keeper in the historical GNM preview, moving through the fitted poses](../../../assets/studies/keeper.gif)

Keeper’s silent preview uses the [edited views](../../../assets/studies/keeper-views.jpg), not the shader inputs below. Compare [Henrik’s four builds](../henrik/), [Mara’s scalp](../hair-hull/) and [the strand pass](../../hair/mesh2hair/).

**Method.** Map 478 MediaPipe landmarks to 68 correspondences. Fit 120 identity coefficients, then a lower-face expression from an open mouth. Reject extra views above 1.2% image-height inner landmark error. Match colour, blend frequency bands, fill holes and pad UV islands.

**Result.** We recovered an animatable head with five mouth controls. Sampling oral colours instead of projecting the whole photo prevented a second set of teeth on the tongue. The 14° jaw hinge is an authored approximation.

**Practical check.** Compare both profiles and the underside of the jaw. Long hair, glasses and the neck need separate work. The scalp can expand but cannot hang past the shoulders.

### Run from the repository root

Install Bun dependencies, set `CHROME_BIN` to a Chrome executable and `TASK` to a local Face Landmarker task. uv runs the detector on Python 3.12 and the fit on 3.13. The fit fetches Google GNM and its head model on first use; review upstream terms first.

```sh
p=experiments/reconstruction/gnm
bun experiments/procedural/sienna/render.ts out/inputs
for v in neutral open turn; do
  uv run --python 3.12 "$p/landmarks.py" "$TASK" "out/inputs/$v.png" "out/$v.json"
done
uv run --python 3.13 "$p/fit_head.py" out/fit \
  out/neutral.json out/inputs/neutral.png out/open.json out/inputs/open.png \
  out/turn.json out/inputs/turn.png
bun "$p/preview/render.ts" out/fit out/preview --fps 3
```

This synthetic round trip produced 12 preview frames. Look for backdrop colour on the scalp: the matte assumes a simple background. In our smoke test 52.5% of the skin tile had low coverage before filling. That is a texture-space diagnostic, not a fraction of visible face. Replace the three PNGs with your own inputs for a real fit.

[GNM](https://github.com/google/GNM) · [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)
