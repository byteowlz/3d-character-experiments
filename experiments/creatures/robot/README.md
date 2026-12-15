# Rigid articulation instead of blendshapes

**WORKING** · notes only

For a mechanical character the joint tree is a more useful starting point than a deformable human mesh.

**Authoring:** DeepSeek V4.1 Flash

**Pipeline:** Unitree G1 URDF; procedural joint and light animation

![Kinematic sketch: the elbow stays attached to the shoulder as the forearm rotates](../../../assets/studies/robot.svg)

*Kinematic sketch: the elbow stays attached to the shoulder as the forearm rotates. The status light can change independently.*

**Method.** Import the manufacturer’s URDF and meshes locally. Preserve joint origins and axes. Drive gestures through the hierarchy and modulate a light with speech instead of adding lips.

**Result.** This supported rest, wave, point and hand poses in a browser. It was visual playback only; no hardware commands were involved.

**Practical check.** Rotate one joint at a time and inspect the pivot. Keep physical limits and visual effects separate. No manufacturer assets are bundled.
