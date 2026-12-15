# Removing the coarse template

**LIMITED** · notes only

A better front silhouette did not guarantee better eyes, jaw or hair.

**Authoring:** GPT-6.3 Astra

**Pipeline:** VecShape with DINOv2 → Direct3D-V3 refinement

![The front outline improved](../../../assets/studies/vecshape.svg)

*The front outline improved. This metric cannot detect the eye distortion or the seam under the jaw.*

**Method.** Hold the front image fixed and replace the fitted coarse head with a template-free VecShape volume at 320³, then run the same refinement. Use standard attention rather than optional restricted acceleration.

**Result.** Front silhouette IoU improved from 0.851 to 0.954. The 8.6-million-vertex result still fused hair, shortened the face and showed a jaw seam and distorted eyes.

**Practical check.** Measure visible regions separately. Check the eyelid and jaw with a moving key light before spending time on retopology.
