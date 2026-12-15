# Single-image full-body reconstruction

**DEAD END** · notes only

A rig that passes every mechanical test can still fail as a likeness.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Pixal3D and a separate 22-bone rig

![Mechanical checks and visual review answer different questions](../../../assets/studies/pixal3d.svg)

*Mechanical checks and visual review answer different questions. The two human reconstructions passed the former and failed the latter.*

**Method.** Compare two Pixal3D routes: fit a separate head and transfer texture, then reconstruct a whole person from a selected front image. Verify bind pose, weights, 22 bones, 27 solver points and six contacts.

**Result.** Both generations had functional skeletons. Neither preserved a recognizable face. Pasting the face back onto an incorrect skull hid the mismatch in one view.

**Try instead.** Spend the resolution budget on a separate neutral head. Require a clay turn and a textured turn before connecting the body. Keep the rig tests.
