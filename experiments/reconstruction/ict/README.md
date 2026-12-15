# ICT-FaceKit: from a neutral mesh to a speaking bust

**LIMITED** · notes only

Sharing the topology made animation easy to reuse. It did not make the face realistic.

**Method.** Start with the 28,455-vertex light head and 53 expressions. Apply the same rest-shape correction to every target. Add separate eyes, mouth interior, long locks and a WebGL2 material. In the next version, fit a portrait with landmarks and a thin-plate spline.

**Result.** The first version could speak and blink but looked dated. The portrait fit improved the face. The new fibre groom had too much volume over the crown. Reducing the crown revealed how strongly the hairline influenced the perceived skull.

**Practical check.** Overlay neutral and smiling edge loops before and after the edit. Turn off textures and hair. If the jaw still reads wrong, change geometry before shading.

[ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit)
