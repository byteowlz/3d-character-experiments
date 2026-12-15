# 3D Character Experiments

What survives a head turn, a blink or a line of speech? We tried building digital characters from portraits, parametric heads, generated meshes, code and video. Here are the methods, measurements and dead ends.

[**Experiment index**](EXPERIMENTS.md) · [**Findings**](FINDINGS.md) · [**Gallery sources and rights**](assets/README.md)

[![Procedural clay head from five angles](assets/iva.jpg)](experiments/procedural/iva/)

**[Iva · C++](experiments/procedural/iva/)** — a sculpt you can edit, export and restore exactly. It passed the eye-contact tests and still looked like a mannequin.

[![WebGL portrait turning and blinking](assets/turn.gif)](experiments/procedural/sienna/)

**[Sienna · WebGL2](experiments/procedural/sienna/)** — a moving portrait drawn by a fragment shader. No photograph, mesh or trained model. The trade-off is a limited viewing angle.

## Try it

From the repository root, with [Bun](https://bun.sh/) and [uv](https://docs.astral.sh/uv/):

```sh
mkdir -p out
bun install --frozen-lockfile
bun test experiments
bun experiments/lipsync/visemes/trace.ts
uv run --python 3.12 experiments/reconstruction/synthetic-orbit/control.py
```

The last command reconstructs an invented point cloud twice. Reverse the camera order and the depth flips, yet the median projection error is only **0.005 pixels**.

- **Make a head:** [C++ draft and full replay](experiments/procedural/iva/) or [render the shader](experiments/procedural/sienna/).
- **Fit a portrait:** [prepare ComfyUI graphs](experiments/generation/portraits/) or [fit GNM using the shader as input](experiments/reconstruction/gnm/).
- **Make things move:** [rig and IK](experiments/rigging/kinematics/), [hair cards](experiments/hair/cards/), [guide physics](experiments/hair/dynamics/), [lip closures](experiments/lipsync/visemes/).
- **Use a fixed camera:** compare [sprites](experiments/video-avatars/sprites/) with [neural reference mixing](experiments/video-avatars/reference-mixing/). These animate video, not editable 3D geometry.

With [just](https://just.systems/) and a C++20 Clang compiler, `just check` also runs the geometry and face-motion checks. First use may download packages. `just gallery` is a separate, heavier [render](assets/README.md).

The index separates **what worked** from **what you can run here**. Some entries are notes only. Historical results are not promises about new characters or devices. [MIT](LICENSE) covers our code, notes and original gallery, not external models, data or generated characters from those models.
