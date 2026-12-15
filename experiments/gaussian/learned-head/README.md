# Training a talking Gaussian head

**DEAD END** · notes only

We stopped this route for close-up conversational quality, not because Gaussian heads cannot animate.

**Authoring:** Claude Opus 5.5

**Pipeline:** Custom rigged Gaussian head and MiniMax H3 training clips

![Illustration of the multi-angle input problem with five Sienna views, not a reconstruction or Gaussian render](../../../assets/studies/sweep.jpg)

*Illustration of the multi-angle input problem with five Sienna views, not a reconstruction or Gaussian render.*

**Method.** Anchor one design to a turntable. Add ten audio-locked clips across five yaw angles. Down-weight the less consistent frontal source and refit the expression mapping.

**Result.** The resulting head still failed visual review. The extra multi-angle speech clips were more useful for testing neural renderers than the head itself.

**Try instead.** Keep the angle-controlled evaluation and compare actual eyelid, tooth and silhouette motion before training another identity.
