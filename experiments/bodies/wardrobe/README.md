# A body under a separately fitted head

**LIMITED** · notes only

A compatible skeleton is only part of modular clothing. The neck and garment layers need explicit ownership.

**Authoring:** Claude Fable 5.2

**Pipeline:** MakeHuman body, GNM Head v3 and weight transfer

![Neck seam diagram](../../../assets/studies/wardrobe.svg)

*Neck seam diagram. The collar needs transferred weights and the covered body must not poke through the cloth.*

**Method.** Fit a parametric MakeHuman body in metres. Align the neck ring. Transfer nearby skin weights to garments, anchor the collar to the neck and hide covered body surfaces. Export and reload a GLB.

**Result.** Body proportions, clothing and a 52-bone body rig could be exported together. Shoulder compression, layered bottoms and hair passing through clothing remained stress cases.

**Practical check.** Raise both arms, turn the neck and sit. Test the exported file outside the authoring tool. See [weight transfer](../../rigging/kinematics/rig.ts).
