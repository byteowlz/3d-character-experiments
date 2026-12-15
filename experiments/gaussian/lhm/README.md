# LHM++ from one full-body image

**LIMITED** · notes only

The available neural renderer could animate the figure, but did not provide the plain browser splat export we needed.

**Method.** Generate a single portrait, infer the 700M variant, apply body motion and sweep the root through 120 angles under a fixed camera.

**Result.** The rendered sequence demonstrated body motion. The expected plain export depended on a different variant. The body and face priors and weights have independent terms.

**Practical check.** Verify the exact checkpoint, export format and target viewer before designing the runtime. An offline movie is not a benchmark of interactive rendering.

[LHM++](https://github.com/aigc3d/LHM-plusplus)
