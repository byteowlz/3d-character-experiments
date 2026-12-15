# A learned portrait over a 3D driver

**LIMITED** · notes only

Stabilize expression fitting before blaming the image generator for flicker.

**Authoring:** Claude Opus 5.5

**Pipeline:** Rig-conditioned neural renderer and smaller CPU students

![Range endpoints across still-pair controls, not uncertainty intervals](../../../assets/studies/driver.svg)

*Range endpoints across still-pair controls, not uncertainty intervals. A stable driver does not guarantee sharp output.*

**Method.** Render the rig into control buffers with a neural texture. Fit gaze, eyelids and brows with a temporal prior. Hold out speaking clips near 35° and 60°. Compare the full network to CPU students.

**Result.** False lid motion on still pairs fell from 9–33% to 0–3% in the controls. Talking while turned improved where training evidence existed. Small students softened skin and teeth; uncovered profiles smeared.

**Practical check.** Compare the raw control, a smoothed control and the neural output at the same timestamps. Separate missing training views from runtime cost.
