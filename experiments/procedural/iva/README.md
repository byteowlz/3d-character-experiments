# Iva: a sculpt written in C++

**DEAD END** · runnable

The editable surface worked. As a route to a lifelike adult portrait, this version looked like a mannequin.

**Authoring:** GPT-6.3 Astra via Codex

**Pipeline:** C++20 CPU sculpt and rasterizer; no pretrained geometry

![Procedural eye seated and deliberately displaced](../../../assets/studies/controls.jpg)

The displaced eye is a negative control. Uniform clay removes the darker eye material.

![Iva in uniform clay from three angles](../../../assets/studies/clay.jpg)

![Five views of the procedural head](../../../assets/iva.jpg)

**Method.** Interpolate skull cross-sections, layer local strokes in millimetres and construct eye and mouth regions. Render on the CPU. Review five angles, uniform clay, reversed lighting and a continuous turn.

**Result.** After 40 revisions, the visual target remained out of reach. The renderer and controls are reusable: a 5 mm nose edit moved 58,846 vertices inside its support, none outside. Reloading restored the original mesh and profile byte for byte.

**Try instead.** Keep the edit and the deliberately displaced eye as regression tests. Good surface continuity does not establish believable anatomy.

### Run from the repository root

Quick draft: Bash, Clang with C++20 and ImageMagick 7.

```sh
p=experiments/procedural/iva
clang++ -O3 -std=c++20 -pthread "$p/studio.cpp" -o out/studio
out/studio "$p/iva.toml" out/draft draft
magick out/draft/0.ppm out/front.png
```

Full replay additionally needs FFmpeg with libx264, ffprobe, gzip, shasum, awk, cmp and rg. Allow 1 GiB of scratch space. Use fresh output folders.

```sh
bash "$p/replay.sh" "$p/iva.toml" out/review
bash "$p/test.sh" out/review out/checks
```

The review includes an OBJ, a 193-frame silent turn and uncompressed views. The test expects the displaced eye to fail explicitly, not merely crash.

![Original, projection edit, restored](../../../assets/projection.jpg)
