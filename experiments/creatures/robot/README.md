# Rigid articulation instead of blendshapes

**WORKING** · notes only

For a mechanical character the joint tree is a more useful starting point than a deformable human mesh.

**Method.** Import the manufacturer’s URDF and meshes locally. Preserve joint origins and axes. Drive gestures through the hierarchy and modulate a light with speech instead of adding lips.

**Result.** This supported rest, wave, point and hand poses in a browser. It was visual playback only; no hardware commands were involved.

**Practical check.** Rotate one joint at a time and inspect the pivot. Keep physical limits and visual effects separate. No manufacturer assets are bundled.
