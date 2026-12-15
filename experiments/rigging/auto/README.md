# Generated meshes to humanoid and creature rigs

**LIMITED** · notes only

Route by topology before asking an auto-rigger for a skeleton.

**Authoring:** Gemini 4 Neon (High) via agy (creature tests)

**Pipeline:** TRELLIS.2, UniRig for creatures and Make-It-Animatable for humanoids

![Topology control: the same number of segments can give a wing the wrong parent](../../../assets/studies/auto.svg)

*Topology control: the same number of segments can give a wing the wrong parent. Check attachments before counting joints.*

**Method.** Turn a concept into a TRELLIS.2 mesh. For humanoids, use Make-It-Animatable and check expected limbs. For other creatures, sample UniRig candidates and classify limb chains before selecting a rig.

**Result.** Humanoid exports could reuse motion. Creature extraction was seed-sensitive: plausible bone counts could coexist with branches attached to the wrong end of the body.

**Practical check.** Check parent order, orientation and joint motion under load. A count of long chains is a rejection filter, not evidence that a creature walks. Review encoder, template and extension terms separately.

[TRELLIS.2](https://github.com/microsoft/TRELLIS.2) · [UniRig](https://github.com/VAST-AI-Research/UniRig)
