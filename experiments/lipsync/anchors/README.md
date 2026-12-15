# Keeper: 28 transitions instead of a movie per line

**PROMISING** · notes only

Eight mouth anchors need only 28 unordered transitions if each clip can run backward.

**Authoring:** Claude Opus 5.5

**Pipeline:** MiniMax H3 first/last-frame transitions; reversible lookup

![Eight anchors yield 28 unique pairs](../../../assets/studies/anchors.svg)

*Eight anchors yield 28 unique pairs. The lower triangle reuses the same transitions in reverse.*

**Method.** Pin a 22-frame H3 transition to the first and last mouth shape. Reverse for the other direction. Drop weak shapes until each surviving step has at least four frames.

**Result.** One Keeper line closed all three bilabials. The mouth was open on 44% of frames versus 55% for the direct H3 line. A shared endpoint guarantees position, not velocity.

**Practical check.** Inspect the jaw on both sides of each join. Compare against [unit selection](../pose-bank/) on the same sentence.
