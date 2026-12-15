# Direct3D-V3: detail versus anatomy

**LIMITED** · notes only

Refining a fitted mesh preserved the proportions we wanted to change.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Direct3D-V3 1.1, GNM Head v3 and DINOv3

![Mesh audit: resolution increased the triangle count dramatically, without fixing the proportions](../../../assets/studies/direct3d.svg)

*Mesh audit: resolution increased the triangle count dramatically, without fixing the proportions. No model geometry is embedded.*

**Method.** Use a fitted GNM head as the coarse input, then refine at 512, 1024 and 1536 with the same masked reference. Inspect the result without the reference texture.

**Result.** The final mesh had about 8 million vertices and 16 million faces. Fine surface relief improved; the underlying facial proportions did not improve enough to rig.

**Practical check.** Compare a decimated silhouette and matched clay profiles to the template. Check the image encoder and preprocessing terms independently of the model code.
