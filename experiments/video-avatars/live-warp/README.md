# A sharp beard on a moving 2D rig

**LIMITED** · notes only

Keeping original pixels preserved texture, but the deformation spread into the neck.

**Authoring:** Gemini 4 Neon (High) via agy

**Pipeline:** PCA motion basis and a shared temporal convolutional network

![The warp followed opening on three reserved lines](../../../assets/studies/live-warp.svg)

*The warp followed opening on three reserved lines. The measurement did not cover neck motion or lip clipping.*

Follow the sequence: [six baked shapes](../latent-sync/) → [inpainted borders](../seam-ring/) → [packed atlas](../packed-atlas/) → [neural flow and paint](../microgen/). Each fixed a different symptom.

**Method.** Fit 14 principal motion modes to the lower face. Train a shared temporal convolutional network on speech features and warp the current frame. Evaluate two Governor lines and one Marshal line separately.

**Result.** On Marshal, mouth opening correlated 0.900 with the reference. Review still caught the neck moving and a clipped upper lip. A good landmark trace did not protect nearby objects.

**Practical check.** Track an independent collar point and inspect the upper lip at the largest opening. Compare the later [bounded jaw](../jaw/).
