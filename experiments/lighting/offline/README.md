# Offline cavity bake versus a live portrait

**PROMISING** · notes only

Use a path-traced reference to locate missing contact shadows, not as evidence of browser quality.

**Method.** Bake local cavity information from mesh intersections. Match the camera in Cycles and the browser. Alternate the key light and inspect the lid line, nostrils, lips and corners.

**Result.** Contact cues were reusable in the live renderer. The reference also revealed gaze and dental problems that lighting could not remove.

**Practical check.** Freeze geometry and camera when changing materials. Keep stable occlusion separate from moving jaw shadows.
