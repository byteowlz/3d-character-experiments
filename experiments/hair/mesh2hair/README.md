# Adding strands to a painted scalp

**PROMISING** · bring inputs

A disposable scalp proxy lets you try a groom without replacing the head or expression rig.

**Authoring:** GPT-6.3 Astra

**Pipeline:** Mara: Qwen Image 2.1 portrait, GNM Head v3 and Mesh2Hair

![Mara R5, from left: original GNM scalp, Mesh2Hair strands only, then relighting and less painted glare](../../../assets/studies/stages.jpg)

*Mara R5, from left: original GNM scalp, Mesh2Hair strands only, then relighting and less painted glare.*

![Matched turn, original on the left and strands with lighting on the right](../../../assets/studies/strands.gif)

The motion pair includes the lighting change. Use the first two stills above to isolate the groom. Check the temples and the ridge at the crown.

![Mara from three angles before and after the combined change](../../../assets/studies/angles.jpg)

See the [earlier scalp-only study](../../reconstruction/hair-hull/).

**Method.** Select scalp triangles from position and dark pixels on skin tile 1001. Send a manual mask to Mesh2Hair, restore normalized coordinates, lift the tips and shade across the tangent. Compare baseline, strands and strands plus lighting.

**Result.** The first 10,515 curves were mostly buried. The revised short cut produced 15,935 strands and 637,400 triangles. Three hair-only comparisons left the mouth pixels unchanged. The crown shelf and painted temples remained.

**Practical check.** Use matched camera and morph weights. This is a fixed groom, not a physics or frame-rate result. Recalibrate the height and colour cutoffs for each hairstyle.

### Run from the repository root

[attach.js](attach.js) is an adapter, not a bundled copy of Mesh2Hair. Supply the conversion function from the linked revision and the objects in the [GNM preview](../../reconstruction/gnm/preview/page.ts). In your own browser entry, once the textures and renderer exist:

```js
const trial = attach({ THREE, convertMeshToHair, mesh, head, skin, renderer });
trial.show(1); // 0 original, 1 hair, 2 hair with relighting
renderer.render(scene, camera);
console.log(trial.measure);
```

Use the non-indexed mesh in metres. The adapter expects the ribbon attributes and normalization of the pinned implementation. No hairstyle, subject textures or plugin code included.

[Mesh2Hair source](https://github.com/vibegameengine/mesh-2-hair/tree/c69c2dc07ac0b5427f53033d3f540f6cc7204ee5/packages/plugin-mesh2hair/src/mesh2hair)
