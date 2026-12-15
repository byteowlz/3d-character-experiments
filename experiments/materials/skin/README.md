# Separating pigmentation from lighting

**LIMITED** · notes only

A photograph projected as colour brings its original shadows with it.

**Method.** Compare unlit projection, added skin response and a clay pass. Blend oblique texture contributions at several frequency bands, fill gaps and pad UV islands before mipmapping.

**Result.** Blending removed many seams and speckles. Baked highlights still moved with the surface at large angles. Covering a mesh in microdetail did not repair its proportions.

**Practical check.** Rotate only the light. Track which highlights remain fixed on the skin. Keep cavity detail separate from moving gloss.
