# Prebaked speech through unit selection

**LIMITED** · notes only

Match the articulation that was actually rendered, not the trajectory you requested.

**Method.** Render silent landmark-driven sentences. Measure mouth shape per frame, calibrate the driver, then use a beam search favouring adjacent frames. Require real lip contact on bilabials.

**Result.** A 70-sentence bank contained 5,586 frames. One held-out line hit 3/3 closures, but average contiguous runs lasted only five frames. The source clips occupied about 239 MB.

**Practical check.** Inspect joins in motion and compare against a native continuous line. Check both skin detail and motion continuity.
