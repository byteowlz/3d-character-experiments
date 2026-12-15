# Lip outline to mouth texture

**PROMISING** · notes only

Self-reconstruction avoids supervising the network with a second renderer that has moved the mouth.

**Authoring:** Claude Opus 5.5 (pilot); GPT-6.2 Astra (follow-up)

**Pipeline:** MiniMax H3 clips, 2.5M U-Net and optional PatchGAN

![Schematic of the registration test: hold the coordinate system fixed as the mouth is masked and the target contour is supplied](../../../assets/studies/outline.svg)

*Schematic of the registration test: hold the coordinate system fixed as the mouth is masked and the target contour is supplied.*

**Method.** Align clips on stable landmarks. Mask the mouth and condition a small U-Net on lip outlines. Weight gradients and the oral gap more strongly. Compare with and without an adversarial patch loss.

**Result.** The crop, target and outline shared a coordinate frame. This removed a teacher-registration problem, but a separate driver still had to predict realistic trajectories from speech.

**Practical check.** Test with predicted outlines on unseen lines. Reconstruction from exact target landmarks is an upper bound, not a speech benchmark.
