# Fitting a shader portrait to a real mesh

**WORKING** · bring inputs

Use a known synthetic input to expose the fitter’s assumptions before trying photographs.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Sienna shader → MediaPipe → GNM Head v3

![Left: the original Sienna shader](../../../assets/studies/projection.jpg)

*Left: the original Sienna shader. Right: three frames of the fitted GNM head. The silhouette is no longer the same.*

**Method.** Render Sienna neutral, turned and open-mouthed. Detect landmarks on each image, fit GNM and capture a short Three.js preview.

**Result.** The fit and twelve preview frames completed. The fitter reported 52.5% low coverage on the skin tile before filling. Hair became part of the skull and the background leaked onto the crown.

**Practical check.** Compare the hair outline and brow in the same orientation. The coverage number is a texture diagnostic, not visible face area.

### Run from the repository root

Follow [the GNM commands](../gnm/). No personal portrait is needed, but the external GNM and detector models are required.
