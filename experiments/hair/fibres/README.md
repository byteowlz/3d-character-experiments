# When to spend triangles on flyaways

**WORKING** · runnable

Use the card for mass. Add loose hairs where the viewer can see the outline.

**Authoring:** Claude Fable 5.2

**Pipeline:** Deterministic fibre planner over split strips

![Actual geometry control: strips alone, 160 planned fibres, then the combined silhouette](../../../assets/studies/fibres.svg)

*Actual geometry control: strips alone, 160 planned fibres, then the combined silhouette.*

`bun scripts/groom.ts out/groom` draws the geometry controls in a fresh directory.

**Method.** Split each lock into three strips with different depths and atlas tiles. Prefer outer locks when placing fibres. About 11% peel away. Short root hairs become more frequent near an exposed edge.

**Result.** The later Standard preset spent 40 MB of geometry on individual hairs alone, Cinematic 83 MB. Draft skipped them. These are not the earlier card-only budget numbers.

**Practical check.** Check against both a bright and dark background. A solid strip with a few loose hairs is still a solid strip.

### Run from the repository root

`bun test experiments/hair/cards` checks fibre spans, separation and paths. See [the planner](../cards/fibres.ts).
