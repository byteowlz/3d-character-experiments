# Where scalp displacement stops working

**LIMITED** · notes only

A scalp can expand around short hair but cannot turn into a shoulder-length groom.

**Authoring:** Claude Opus 5.5

**Pipeline:** Qwen Image 2.1 synthetic inputs and GNM Head v3

![Mara, a long-haired portrait and a stylized courier, all using R4 scalp displacement](../../../assets/studies/hair-limit.jpg)

*Mara, a long-haired portrait and a stylized courier, all using R4 scalp displacement.*

**Method.** At each silhouette, constrain the scalp vertices seen nearly edge-on. Smooth unconstrained regions. Keep the face and ears fixed, then reproject the texture onto the changed geometry.

**Result.** Mara gained short-hair volume. Long waves were truncated by the support and stylized spikes lost their separated tips.

**Practical check.** Compare the outline, not only the colour. Move long locks onto separate guides; use a scalp proxy for short strands.
