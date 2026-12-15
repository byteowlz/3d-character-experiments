# Shell fur for stubble, wool and short coats

**LIMITED** · notes only

Shells worked for short fibres. At longer lengths, the layers became visible in profile.

**Authoring:** Claude Fable 5.2

**Pipeline:** Instanced fibre shells; procedural shading

![Shell diagram: increasing the spacing between layers exposes the steps](../../../assets/studies/shells.svg)

*Shell diagram: increasing the spacing between layers exposes the steps. Fine short fur needs less separation.*

**Method.** Instance the host mesh at increasing offsets. Sample a jittered lattice in rest coordinates so fibre roots stay put as the mesh bends. Feather length and density around the boundary.

**Result.** Around two centimetres was a practical upper limit here. More layers could smooth the result but made long hair expensive. The shader did not travel with a standard mesh export.

**Practical check.** Rotate into a grazing angle and stretch the surface. Look for swimming, stepped tips and cut edges. Use cards or guides for long hair.
