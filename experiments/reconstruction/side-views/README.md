# Should generated side views change the face?

**DEAD END** · notes only

Equal weighting of generated side views hurt shape fitting in this benchmark.

**Authoring:** Claude Fable 5.2

**Pipeline:** Qwen-Image, Qwen-Image-Edit 2511 and GNM Head v3

![The side views produced a worse shape estimate as their contribution increased](../../../assets/studies/side-error.svg)

*The side views produced a worse shape estimate as their contribution increased. Lower is better.*

![Rendered profile examples from the portrait pipeline](../../../assets/studies/sides.jpg)

These are texture examples, not measured profile references.

**Method.** Fit shared identity and independent poses. Vary only the contribution of the side landmarks. Measure side-view landmark distance as a percentage of eye spacing.

**Result.** On known synthetic geometry, three clean views improved recovery from 1.00 to 0.76 mm. On 12 portrait sets with generated turns, mean side error was 2.60% at zero side weight, 2.97% at quarter weight and 3.20% at full weight. Different tests, different units.

**Try instead.** Use generated turns for texture. Reserve shape constraints for verified views or silhouettes. Evaluate a held-out view before accepting extra constraints.
