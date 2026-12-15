# Gallery provenance

![The extracted guides in front, oblique and side view](studies/guides.svg)

## Original six-file replay

The six files below are our own procedural renders, released under the repository’s [MIT license](../LICENSE). No external meshes, face models, portraits, recordings, fonts or texture packs were used. The example names refer to invented characters.

| Files | Source and operation |
|---|---|
| [iva.jpg](iva.jpg) | [C++ sculpt and recipe](../experiments/procedural/iva/), five draft views in yaw order |
| [light.jpg](light.jpg) | Same sculpt, review camera, original key, reverse key and low view |
| [projection.jpg](projection.jpg) | Same sculpt, cropped before, edited and restored profiles |
| [sienna.jpg](sienna.jpg) | [GLSL portrait](../experiments/procedural/sienna/), clay, neutral, turned |
| [lips.jpg](lips.jpg) | Same shader, mouth crops at fixed jaw opening |
| [turn.gif](turn.gif) | Same shader, 48 silent frames at 16 fps, palette reduced for GitHub |

## Regenerate

Run [gallery.sh](../scripts/gallery.sh) via `just gallery` from the root after `bun install --frozen-lockfile`. Use a fresh `out/gallery` path. Allow at least 1 GiB of scratch space. The script does not overwrite these assets. GPU, browser, compiler and encoder differences can change the pixels.

Requires Bash, Clang with C++20, ImageMagick 7, FFmpeg with libx264, ffprobe, gzip, shasum, awk, cmp, ripgrep and a WebGL2-capable Chrome executable (set `CHROME_BIN` to its path).

## Study figures

Original diagrams, charts and procedural controls are covered by [MIT](../LICENSE). Charts redraw observations from the linked experiments; they are not new evaluations. Historical render comparisons are research illustrations, **not** MIT-licensed character assets, textures or training data. No audio, source photographs, character meshes or checkpoints are included.

| Files | Source and operation |
|---|---|
| [shape.jpg](studies/shape.jpg), [clay.jpg](studies/clay.jpg), [controls.jpg](studies/controls.jpg) | Iva C++ review: three angles, uniform-clay profiles, then the displaced-eye test. |
| [morph.jpg](studies/morph.jpg), [bank.jpg](studies/bank.jpg), [selection.jpg](studies/selection.jpg) | Sienna expression controls: whole states, eight mouth crops and three selected crops. |
| [sweep.jpg](studies/sweep.jpg), [poses.jpg](studies/poses.jpg), [clocks.gif](studies/clocks.gif) | Sienna `--controls`: five angles, matched jaw crops and two 48-frame sequences at 16 fps. Not video-model output. |
| [locks.svg](studies/locks.svg) | Original [lock illustration](../experiments/hair/locks/demo.ts), invented support, not the historical game asset. |
| [cards.svg](studies/cards.svg), [fibres.svg](studies/fibres.svg), [guides.svg](studies/guides.svg), [contact.svg](studies/contact.svg), [dynamics.svg](studies/dynamics.svg) | [Groom controls](../scripts/groom.ts): real strip and fibre outputs, Sol curves, headband pressure and 60 Hz simulation. |
| [frame-rate.svg](studies/frame-rate.svg) | Analytic damping curve for the four intervals in the blink test. |
| [cavity.svg](studies/cavity.svg), [transfer.svg](studies/transfer.svg), [outline.svg](studies/outline.svg), [seam-ring.svg](studies/seam-ring.svg) | Original diagrams: LAM insert, enamel transfer, outline conditioning and seam masking. Not footage. |
| [anchors.svg](studies/anchors.svg), [packed-atlas.svg](studies/packed-atlas.svg) | Transition reuse across eight poses and single-clock packing of forty cells, schematically. |
| [alien.svg](studies/alien.svg), [fox.svg](studies/fox.svg), [robot.svg](studies/robot.svg), [auto.svg](studies/auto.svg) | Original mask, muzzle, joint motion and hierarchy diagrams. No concept art or imported mesh. |
| [anymove.svg](studies/anymove.svg), [kinematics.svg](studies/kinematics.svg), [lhm.svg](studies/lhm.svg), [pixal3d.svg](studies/pixal3d.svg), [wardrobe.svg](studies/wardrobe.svg) | Two-view solving, bend direction, root sweep, mechanical checks and collar layers, schematically. |
| [hairline.svg](studies/hairline.svg), [short-cuts.svg](studies/short-cuts.svg), [shells.svg](studies/shells.svg), [glasses.svg](studies/glasses.svg), [scattering.svg](studies/scattering.svg) | Illustrated edge cases: rim seating, ear clearance, shell spacing, occlusion and channel-dependent blur. |
| [layered-bust.svg](studies/layered-bust.svg), [modular-portrait.svg](studies/modular-portrait.svg), [sliders.svg](studies/sliders.svg) | Original diagrams of the hidden join, accessory layers and face-only comparison. Not historical subjects. |
| [lam.svg](studies/lam.svg), [prop-fit.svg](studies/prop-fit.svg), [side-error.svg](studies/side-error.svg) | Historical LAM aperture, band clearance and 12-portrait side-weight measurements. |
| [direct3d.svg](studies/direct3d.svg), [vecshape.svg](studies/vecshape.svg), [synthetic-orbit.svg](studies/synthetic-orbit.svg) | Historical mesh counts, silhouette overlaps and held-out projection errors. No geometry or identity imagery. |
| [ditto.svg](studies/ditto.svg), [driver.svg](studies/driver.svg), [feathertalk.svg](studies/feathertalk.svg) | Cheek-detail ratios and eyelid stability from separate neural-rendering trials. |
| [detached.svg](studies/detached.svg), [pose-bank.svg](studies/pose-bank.svg), [h3.svg](studies/h3.svg), [language.svg](studies/language.svg) | Keeper control response and line openings; Keeper and Governor decoded clip counts and language split. |
| [calibration.svg](studies/calibration.svg), [holds.svg](studies/holds.svg), [oracle.svg](studies/oracle.svg) | Governor and Marshal aperture baselines, changed-frame errors and held-out sync scores. |
| [rails.svg](studies/rails.svg), [view-bank.svg](studies/view-bank.svg), [resident.svg](studies/resident.svg), [latency.svg](studies/latency.svg) | Yaw error, bank ablation, resident playback skips and Henrik first-audio timings. |
| [jaw.svg](studies/jaw.svg), [corners.svg](studies/corners.svg) | Keeper forehead drift and side-band pixel changes. These describe different motion tests. |
| [live-warp.svg](studies/live-warp.svg), [latent-sync.svg](studies/latent-sync.svg), [microgen.svg](studies/microgen.svg) | Reported live-warp correlations, six-shape vs direct confidence ranges and D3/D4 sharpness ratios. Historical runs, not reruns. |
| [nela.jpg](studies/nela.jpg), [depth.jpg](studies/depth.jpg), [lids.jpg](studies/lids.jpg) | Nela 29, neutral, projection and eye controls. Original Blender sculpt based on Dan Ulrich’s realistic head, [Blender Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes-bundle-v1.4.1.zip) (CC0). |
| [ict.jpg](studies/ict.jpg) | Rhea, original WebGL study on the [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) rig (MIT). |
| [crown.jpg](studies/crown.jpg), [sol.gif](studies/sol.gif), [room.jpg](studies/room.jpg) | Sol crown pair and excerpt, then Sol vs Loft lighting. ICT rig fitted to a synthetic Qwen-Image portrait. The paired movies use the same timeline; the excerpt is silent. |
| [offline.jpg](studies/offline.jpg), [eyes.jpg](studies/eyes.jpg), [teeth.jpg](studies/teeth.jpg) | Ember, based on the Sol fit: Cycles reference pair, WebGL gaze comparison, then three dental crops. |
| [skin.jpg](studies/skin.jpg), [sides.jpg](studies/sides.jpg) | Portrait benchmark and profile examples: synthetic Qwen-Image inputs, Qwen-Image-Edit 2511 turns, GNM fits. The third benchmark panel overlays landmark positions. |
| [keeper-pair.jpg](studies/keeper-pair.jpg), [keeper-views.jpg](studies/keeper-views.jpg), [keeper.gif](studies/keeper.gif) | Keeper: MOSS-Image SFT portrait (seed 7301), Qwen-Image-Edit 2511 edits and multiple-angles adapter, then the silent GNM preview. No H3 frames. |
| [projection.jpg](studies/projection.jpg) | Round trip: original Sienna shader as input to MediaPipe Face Landmarker and [Google GNM Head v3](https://github.com/google/GNM). |
| [henrik.jpg](studies/henrik.jpg), [hair-limit.jpg](studies/hair-limit.jpg), [gnm.jpg](studies/gnm.jpg) | Henrik R1–R4, the scalp stress test and a fit comparison. Original Qwen Image 2.1 portrait inputs and Google GNM; the third GNM example uses Sienna instead. |
| [stages.jpg](studies/stages.jpg), [angles.jpg](studies/angles.jpg), [strands.gif](studies/strands.gif) | Mara R5. Same synthetic portrait and fitted GNM head as R4, then [Mesh2Hair](https://github.com/vibegameengine/mesh-2-hair) and local shading. GIF sampled at 12 fps from the 50 Hz matched turn. |

### Scope of the evidence

- The GNM and ICT images show rendered outputs, not the underlying meshes. Source portraits are fictional. The final two rows use generated inputs from [Qwen Image 2.1](https://huggingface.co/Qwen/Qwen-Image-2.1/blob/main/LICENSE); its research terms are distinct from the earlier Qwen-Image models. No commercial clearance is asserted.
- [MiniMax H3 terms, section V](https://huggingface.co/MiniMaxAI/MiniMax-H3/blob/main/LICENSE) restrict where outputs can be displayed. H3 studies use measurements, pre-video inputs or separate procedural controls. The LAM figures are original drawings and plots, not FLAME data or renders.
- Authoring labels identify contributions confirmed in session records and implementation artifacts. They are not exhaustive. Model names in the pipeline column describe the historical study, not necessarily the illustration or the minimal example.

## Other inputs

The graphs, integration code and descriptions are not a grant of rights to upstream tools, weights, data or outputs. Check each component separately, including encoders, adapters and body priors. Use authorized media and keep identifiable inputs, fitted heads and model exports outside Git. No third-party model or trained checkpoint is distributed.
