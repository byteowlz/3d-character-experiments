# Separating pigmentation from lighting

**LIMITED** · notes only

A photograph projected as colour brings its original shadows with it.

**Authoring:** Claude Fable 5.2 (portrait benchmark); Claude Opus 5.5 (multiband fit)

**Pipeline:** Qwen-Image and GNM Head v3; procedural skin shading

![A synthetic portrait, its fitted bust and overlaid landmarks](../../../assets/studies/skin.jpg)

*A synthetic portrait, its fitted bust and overlaid landmarks. Compare the sheen on the cheeks with the original illumination.*

**Method.** Compare unlit projection, added skin response and a clay pass. Blend oblique texture contributions at several frequency bands, fill gaps and pad UV islands before mipmapping.

**Result.** Blending removed many seams and speckles. Baked highlights still moved with the surface at large angles. Covering a mesh in microdetail did not repair its proportions.

**Practical check.** Rotate only the light. Track which highlights remain fixed on the skin. Keep cavity detail separate from moving gloss.
