# Lip outline to mouth texture

**PROMISING** · notes only

Self-reconstruction avoids supervising the network with a second renderer that has moved the mouth.

**Method.** Align clips on stable landmarks. Mask the mouth and condition a small U-Net on lip outlines. Weight gradients and the oral gap more strongly. Compare with and without an adversarial patch loss.

**Result.** The crop, target and outline shared a coordinate frame. This removed a teacher-registration problem, but a separate driver still had to predict realistic trajectories from speech.

**Practical check.** Test with predicted outlines on unseen lines. Reconstruction from exact target landmarks is an upper bound, not a speech benchmark.
