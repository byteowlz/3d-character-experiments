# Findings

These are observations from individual experiments, not a leaderboard. The input, camera, metric and device matter. Follow each link for the limitations.

## A camera can fit the wrong head

![Measured side error as generated side landmarks gain influence](assets/studies/side-error.svg)

The extra portraits were useful for texture. They were less reliable as evidence of depth. [Sienna’s round trip](experiments/reconstruction/round-trip/) makes the distinction visible without anyone’s photograph.

![Shader source followed by three reconstructed views](assets/studies/projection.jpg)

| Question | Observation | Decision |
|---|---|---|
| [More generated views?](experiments/reconstruction/side-views/) | Across 12 portraits, increasing side-view weight from 0 to ¼ to 1 raised mean side error from 2.60% to 2.97% to 3.20% of eye spacing. | Let those views fill texture gaps, not vote equally on shape. |
| [A generated 360° turn?](experiments/reconstruction/synthetic-orbit/) | 96 registered cameras hid a local 30° jump. Four real observations beat the dense synthetic correction on two held-out groups. | Check local camera steps and reserve genuine observations. |
| [Millions more triangles?](experiments/reconstruction/direct3d/) | Refinement retained the proportions of the coarse head. [Dropping the template](experiments/reconstruction/vecshape/) improved silhouette overlap but damaged the eyes and jaw. | Review untextured profiles before adding detail. |
| [A valid rig?](experiments/reconstruction/pixal3d/) | Two full-body reconstructions passed mechanical checks and failed likeness review. | Approve the face separately before connecting a body. |

## A LAM head needs its own mouth calibration

![Schematic of a missing cavity, a dark chin and a bounded insert](assets/studies/cavity.svg)

A mask that hid the missing mouth interior also painted the chin. Restricting it to the opening fixed that artifact. The next mistake was assuming the jaw settings from a mesh would work on [LAM](experiments/gaussian/lam/).

![Closed speaking frames fell from 31 percent to 1 percent](assets/studies/lam.svg)

With the new recipe the vowels became easier to tell apart, even as SyncNet confidence fell from 3.23 to 2.86. Inspect the opening **and** the consonant closures. A single score can reward the wrong result.

## Look at motion, not only the neutral frame

![Same jaw, open and pressed lips](assets/lips.jpg)

Left and right use the same jaw opening in [Sienna](experiments/procedural/sienna/). Closing the lips is its own action. In a **separate** German [timing experiment](experiments/lipsync/visemes/), explicit closures and new timing improved commanded M/B/P contact from 0/8 to 8/8. A rig still has to turn that command into visible contact.

- [Blink instability](experiments/animation/frame-rate/) appeared only at long frame intervals. Test with delayed frames, not just at 60 Hz.
- [Confining the jaw](experiments/video-avatars/jaw/) reduced unintended forehead drift. [Registering the lips](experiments/video-avatars/corners/) then exposed a different failure: the corners stopped moving.
- [Offline acting](experiments/video-avatars/performance/) can keep a fixed-camera character alive during a speech interruption. It cannot provide a new camera angle or react to arbitrary light.

## The same speech fix can help one actor and hurt another

![Holding a vowel across audible gaps helped Marshal but hurt Governor](assets/studies/holds.svg)

[Holding the previous phone](experiments/lipsync/holds/) improved sync confidence for both actors, but Governor’s visible opening got worse. [Henrik’s timing trial](experiments/lipsync/latency/) exposed another trade-off: fewer frames waiting for lip cues meant later sound.

![Marshal mouth sharpness before and after the full-resolution pass](assets/studies/microgen.svg)

In [Marshal’s last trial](experiments/video-avatars/microgen/), the beard sharpened while the headset bent. Review the worst turn at full frame before accepting a mouth crop. The source footage is not distributed.

## Fix the groom before the shader

![Sol’s crown before and after combing over one scalp](assets/studies/crown.jpg)

[Sol](experiments/hair/crown/) needed one continuous scalp arc, not more strands. [Mara](experiments/hair/mesh2hair/) had a different problem: the first 10,515 strands sat mostly inside a painted scalp. Compare the first two panels for hair alone, then the third for lighting.

![Mara baseline, hair only, hair plus lighting](assets/studies/stages.jpg)

## Preserve the useful parts of a failed experiment

![Original profile, five-millimetre edit, restored profile](assets/projection.jpg)

The [C++ head](experiments/procedural/iva/) missed the visual goal. Its replay test is still useful: move only the nose, restore the original and verify the profile byte for byte. Then displace the eye and require a specific contact failure.

![A projection edit on Nela and its restoration](assets/studies/depth.jpg)

The separate [Blender study](experiments/blender/nela/) used the same review principle on editable layers. Passing restoration is a mechanical check, not a vote on the face.

![The same guide as a single card and three split strips](assets/studies/cards.svg)

[Cards](experiments/hair/cards/) cut a long groom from 844,016 hair triangles to 21,120 in one profile. [Shells](experiments/hair/shells/) worked better for short fibres. [Wrapping a band](experiments/bodies/prop-fit/) and [compressing the hair under it](experiments/hair/contact/) needed different operations. All three are easier to inspect with the face held constant.
