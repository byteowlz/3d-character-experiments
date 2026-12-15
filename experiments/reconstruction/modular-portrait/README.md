# A modular game portrait

**LIMITED** · notes only

Keep the scalp, directional fibres, eyewear and eye materials. Judge identity independently.

**Authoring:** GPT-6.3 Astra

**Pipeline:** GNM fitting, texture projection and procedural fibres

![Assembly diagram only](../../../assets/studies/modular-portrait.svg)

*Assembly diagram only. Changing a groom and glasses changes the silhouette without changing the face underneath.*

**Method.** Fit 110 identity components across five views. Add ear anchors and profile constraints. Bake a 3072² atlas, build separate scalp and beard fibres, then add glasses and clothing.

**Result.** A compact export contained 17 meshes and 99,626 triangles. Hair and presentation improved substantially. The underlying likeness still failed visual review.

**Practical check.** Hide glasses and hair, reverse the light, then compare chin, nose and cheek silhouette to independent evidence. Do not iterate on accessories to fix the skull.
