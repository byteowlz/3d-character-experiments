# Sienna: a portrait in one fragment shader

**LIMITED** · runnable

A full-screen triangle can produce an expressive stylized portrait. There is no mesh to export.

**Authoring:** GPT-6.3 Astra

**Pipeline:** WebGL2 / GLSL procedural portrait; no learned inference

![Clay and shaded variants](../../../assets/sienna.jpg)

![Neutral, open and pressed states of Sienna](../../../assets/studies/morph.jpg)

For matched, independent jaw and head-motion examples, use the [two-clock control](../../video-avatars/performance/).

**Method.** Concatenate the anatomy, paint, hair and stage layers after common.glsl. Trace the head field, shade analytic eyes and oral surfaces, and layer curved locks. Set expression weights directly.

**Result.** The same jaw command can expose teeth or seal the lips. The bust and hair are view-dependent; use roughly ±32° for the portrait, not a free orbit.

**Practical check.** Hold jaw opening at 0.66 and compare open.png with closed.png. Look at the cavity, not just the control value.

### Run from the repository root

Install Bun dependencies. Set `CHROME_BIN` to an installed WebGL2-capable Chrome executable or use Playwright's matching Chromium.

```sh
bun experiments/procedural/sienna/render.ts out/sienna --loop
```

The five PNGs isolate clay, neutral, turn, jaw opening and lip closure. Optional frames 000–047 use an authored silent motion, not speech inference. See [gallery.sh](../../../scripts/gallery.sh) for encoding.

![Same open jaw, with and without lip closure](../../../assets/lips.jpg)
