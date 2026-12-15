# Why glasses cast a black halo

**WORKING** · notes only

A thin frame looked like a wall to screen-space ambient occlusion.

**Authoring:** Claude Fable 5.2

**Pipeline:** Screen-space ambient occlusion; no learned model

![Occlusion diagram: treating a narrow frame as a solid blocker creates a wide shadow on the cheek](../../../assets/studies/glasses.svg)

*Occlusion diagram: treating a narrow frame as a solid blocker creates a wide shadow on the cheek.*

**Method.** Separate thin foreground accessories from the skin in the occlusion pass. Test clear frames and opaque sunglasses at the same camera distance.

**Result.** The wide dark outline around the frames receded. This was a shading fix, not a change to the frame position.

**Practical check.** Toggle ambient occlusion before editing geometry. Check that the actual contact at the bridge still reads.
