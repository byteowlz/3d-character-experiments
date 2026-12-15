# Skin blur without softening the eyelashes

**LIMITED** · notes only

A screen-space pass softened hard shadow edges but needed a material mask.

**Authoring:** Claude Fable 5.2

**Pipeline:** Depth-gated skin blur; no learned model

![Filter diagram](../../../assets/studies/scattering.svg)

*Filter diagram. Keep the red kernel wider than blue, but stop every channel at the depth discontinuity.*

**Method.** Mark the skin in an offscreen alpha channel. Blur with 22 taps, spreading red farther than green and keeping blue nearly local. Reject samples across a depth jump.

**Result.** Blurring everything softened the eyes and silhouette. A separate skin mask let hair and other opaque surfaces cover the blur. This approximates scattering; it does not estimate tissue properties.

**Practical check.** Compare the edge of a nostril, a backlit ear and a strand crossing the cheek. Resolve the final frame to opaque alpha.
