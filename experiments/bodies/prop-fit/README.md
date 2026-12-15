# Fit a band without flattening its folds

**WORKING** · runnable

Measure the prop’s inner surface, not the distance of each vertex to skin.

**Authoring:** Claude Fable 5.2

**Pipeline:** Surface normals and neighbourhood fitting

![The largest remaining gap was much bigger than the wrapped mean](../../../assets/studies/prop-fit.svg)

*The largest remaining gap was much bigger than the wrapped mean. Check the outliers near seams.*

**Method.** Place the prop rigidly, then move nearby vertices along the skin normal. Use a short neighbourhood for cloth and a broader one for a springy headset. Fade motion away from the head so loose ends keep their shape.

**Result.** Across six heads, a bandana went from 7–8 mm mean standoff to about 0.1 mm. The hard band improved less near the ear cups. Wrapped geometry still needs appropriate normals after large bends.

**Practical check.** Inspect thickness, not just clearance. A single-surface shrinkwrap can score well while destroying a double-walled band.

### Run from the repository root

`bun test experiments/bodies/prop-fit` fits synthetic circular bands to oval heads, including one that starts inside the skin.
