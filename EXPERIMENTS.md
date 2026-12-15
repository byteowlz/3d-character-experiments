# Experiment index

Browse by subject or search this page for a model name. [Setup](README.md) · [Lessons](FINDINGS.md) · [Image sources](assets/README.md)

[![Four revisions of Henrik, from projection to scalp volume](assets/studies/henrik.jpg)](experiments/reconstruction/henrik/)

**Authoring** identifies models that contributed to implementation or evaluation in the recorded runs. **Pipeline** names the models, algorithms and tools being tested. These are not exhaustive dependency lists or claims of sole authorship.

**Outcome** describes the original goal: WORKING demonstrated it, PROMISING needs more evidence, LIMITED worked under constraints, DEAD END missed the goal, UNTESTED is a proposal.

**Access** describes the public files: runnable includes a self-contained example or control, bring inputs needs external models, media or integration, notes only preserves the method and outcome. A runnable control does not recreate a historical benchmark.

80 experiments.

## Animation

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [AnyMove: capture is not character creation](experiments/animation/anymove/)<br>LIMITED · notes only | A two-view motion solver needs a matching skeleton and detectors before it can animate your character. | AnyMove two-view solver; supplied dragon demo | GPT-6.3 Astra |
| [Why a blink flickered at 22 fps](experiments/animation/frame-rate/)<br>WORKING · runnable | A stable spring at 60 fps can oscillate at phone frame intervals. | LAM playback; analytic damping, no inference in the control | Claude Opus 5.5 |
| [TalkingHead, VRM and GLB handoff](experiments/animation/talkinghead/)<br>LIMITED · notes only | Inspect what the file can animate rather than assuming a GLB is a talking character. | MakeHuman / MPFB, VRM and TalkingHead | Claude Opus 5.5 |

## Blender

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Reversible sculpt layers and eye checks](experiments/blender/layers/)<br>WORKING · runnable | Evaluate edits against a fixed base, then save them as independently adjustable shape keys. | Blender shape keys and NumPy; Nela as the historical example | GPT-6.3 Astra via Codex |
| [Nela: sculpting a neutral head in Blender](experiments/blender/nela/)<br>PROMISING · notes only | A neutral face has to read from the side before hair or a texture can help. | Blender Human Base Meshes 1.4.1; editable Blender sculpt | GPT-6.3 Astra via Codex |
| [How to review an editable head](experiments/blender/review/)<br>WORKING · notes only | One flattering camera hides failures that become obvious under neutral clay. | Blender and C++ clay review; no learned renderer | GPT-6.3 Astra via Codex |

## Bodies

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Fit a band without flattening its folds](experiments/bodies/prop-fit/)<br>WORKING · runnable | Measure the prop’s inner surface, not the distance of each vertex to skin. | Surface normals and neighbourhood fitting | Claude Fable 5.2 |
| [A body under a separately fitted head](experiments/bodies/wardrobe/)<br>LIMITED · notes only | A compatible skeleton is only part of modular clothing. The neck and garment layers need explicit ownership. | MakeHuman body, GNM Head v3 and weight transfer | Claude Fable 5.2 |

## Creatures

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [How far can a human head stretch?](experiments/creatures/alien/)<br>LIMITED · notes only | Change the materials and silhouette before stretching the facial topology. | Qwen Image 2.1, MediaPipe Face Landmarker and GNM Head v3 | Gemini 4 Neon (High) via agy |
| [From a solid fox mesh to a speaking muzzle](experiments/creatures/fox/)<br>PROMISING · notes only | Automatic rigging did not create an oral cavity or separate eyelids. | Qwen Image 2.1 → TRELLIS.2-4B → Blender morph rig | Gemini 4 Neon (High) via agy |
| [Rigid articulation instead of blendshapes](experiments/creatures/robot/)<br>WORKING · notes only | For a mechanical character the joint tree is a more useful starting point than a deformable human mesh. | Unitree G1 URDF; procedural joint and light animation | DeepSeek V4.1 Flash |

## Gaussian

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [LAM: blinking, teeth and a dark chin](experiments/gaussian/lam/)<br>LIMITED · notes only | The same expression weights produce different visible motion on splats and a mesh. | LAM / FLAME, SyncNet evaluation | Claude Opus 5.5 (insert); DeepSeek V4.1 Flash (response sweep) |
| [Training a talking Gaussian head](experiments/gaussian/learned-head/)<br>DEAD END · notes only | We stopped this route for close-up conversational quality, not because Gaussian heads cannot animate. | Custom rigged Gaussian head and MiniMax H3 training clips | Claude Opus 5.5 |
| [LHM++ from one full-body image](experiments/gaussian/lhm/)<br>LIMITED · notes only | The available neural renderer could animate the figure, but did not provide the plain browser splat export we needed. | LHM++ 700M; separate body and face priors | Claude Opus 5.5 |

## Generation

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [One image for design, another for likeness](experiments/generation/identity/)<br>LIMITED · notes only | A convincing full-body concept can still give you too few facial pixels to reconstruct the person. | Krea and compositing; GPT Image for a separate frontal edit | GPT-6.3 Astra |
| [Studio portraits and camera edits](experiments/generation/portraits/)<br>WORKING · bring inputs | Make the input useful for fitting: flat light, a relaxed mouth and an unobstructed jaw. | MOSS-Image SFT, Qwen-Image-Edit 2511 and multiple-angles LoRA | Claude Opus 5.5 |
| [Would a generated character sheet replace capture?](experiments/generation/sheets/)<br>UNTESTED · notes only | A shot list can standardize requested angles. It cannot certify what the model actually drew. | Proposed only: H3 Character Sheet Designer and Ideogram 4.6 workflows | Not run |

## Hair

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Layered cards versus individual ribbons](experiments/hair/cards/)<br>WORKING · runnable | For long hair, keep the groom but change what you draw. | Procedural guide strips and a fibre atlas | Claude Fable 5.2 |
| [Keep hair under hats and headbands](experiments/hair/contact/)<br>WORKING · runnable | Compress only the hair below an accessory. Moving the entire hairstyle creates a bald patch. | Sampled prop surface and scalp clearance | Claude Fable 5.2 |
| [Sol: one scalp instead of two peaks](experiments/hair/crown/)<br>WORKING · runnable | Two independently lifted banks made the part look like a pair of rolls. | Sol: fitted ICT-FaceKit head and Catmull–Rom guides | GPT-6.3 Astra |
| [A few moving guides for many strands](experiments/hair/dynamics/)<br>WORKING · runnable | Keep the groom as the rest pose and simulate deviations, not a fresh hairstyle every frame. | Particle guides, constrained lengths and body colliders | Claude Fable 5.2 |
| [When to spend triangles on flyaways](experiments/hair/fibres/)<br>WORKING · runnable | Use the card for mass. Add loose hairs where the viewer can see the outline. | Deterministic fibre planner over split strips | Claude Fable 5.2 |
| [Seat the rim without shrinking the groom](experiments/hair/hairline/)<br>WORKING · notes only | The visible gap was at the forehead. Scaling the whole cap changed the wrong part. | Scalp-distance correction on imported caps | Claude Fable 5.2 |
| [Astra: overlapping locks with free tips](experiments/hair/locks/)<br>WORKING · runnable | Hair that follows the skull all the way to the nape curls inward like a helmet. | Procedural Blender locks; independent Three.js control | GPT-6.2 Astra via Codex |
| [Adding strands to a painted scalp](experiments/hair/mesh2hair/)<br>PROMISING · bring inputs | A disposable scalp proxy lets you try a groom without replacing the head or expression rig. | Mara: Qwen Image 2.1 portrait, GNM Head v3 and Mesh2Hair | GPT-6.3 Astra |
| [Shell fur for stubble, wool and short coats](experiments/hair/shells/)<br>LIMITED · notes only | Shells worked for short fibres. At longer lengths, the layers became visible in profile. | Instanced fibre shells; procedural shading | Claude Fable 5.2 |
| [Short hair without a floating cap](experiments/hair/short-cuts/)<br>PROMISING · notes only | Give the scalp its own colour and density before adding locks. | Scalp map, stubble and tapered locks | Claude Fable 5.2 |
| [Long hair before cards: guide and child strands](experiments/hair/strand-guides/)<br>LIMITED · notes only | Storing only the parent curves saved space on disk, not the cost of drawing all their children. | Gravity-grown guides with seeded child ribbons | Claude Fable 5.2 |

## Lighting

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Offline cavity bake versus a live portrait](experiments/lighting/offline/)<br>PROMISING · notes only | Use a path-traced reference to locate missing contact shadows, not as evidence of browser quality. | Ember: ICT-FaceKit, Qwen-Image portrait, WebGL and Cycles | GPT-6.3 Astra |
| [A shared light field for face and room](experiments/lighting/room/)<br>PROMISING · notes only | Lighting a face and its environment independently made the portrait look pasted in. | Sol / Loft: ICT-FaceKit and WebGL lighting | GPT-6.3 Astra |

## Lipsync

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Keeper: 28 transitions instead of a movie per line](experiments/lipsync/anchors/)<br>PROMISING · notes only | Eight mouth anchors need only 28 unordered transitions if each clip can run backward. | MiniMax H3 first/last-frame transitions; reversible lookup | Claude Opus 5.5 |
| [Governor: a closed mouth wins the wrong benchmark](experiments/lipsync/calibration/)<br>LIMITED · notes only | A constant closed mouth beat a moving rig on average error because many reference frames were closed. | LAM rig, measured aperture and fitted channel gains | GPT-6.2 Astra |
| [Keeper: does the same control work on a floating head?](experiments/lipsync/detached/)<br>LIMITED · notes only | Removing the neck and shoulders changed how strongly the video model followed the face dots. | Qwen-Image-Edit and MiniMax H3 dot control | Claude Opus 5.5 |
| [Why filling the same speech gap helped only Marshal](experiments/lipsync/holds/)<br>LIMITED · notes only | Missing phoneme labels are not necessarily silence, but extending the prior vowel can overshoot. | Wav2Vec2 alignment, waveform gate and SyncNet | GPT-6.2 Astra |
| [Henrik: immediate speech or aligned lips?](experiments/lipsync/latency/)<br>LIMITED · notes only | Starting the voice immediately left the mouth waiting for alignment. | Henrik: LAM playback and Wav2Vec2 phoneme alignment | GPT-6.2 Astra |
| [Can a perfect selector rescue a mouth bank?](experiments/lipsync/oracle/)<br>LIMITED · notes only | Let the selector see the answer to separate a prediction problem from a representation problem. | Reusable donor bank and SyncNet evaluation | GPT-6.2 Astra |
| [Prebaked speech through unit selection](experiments/lipsync/pose-bank/)<br>LIMITED · notes only | Match the articulation that was actually rendered, not the trajectory you requested. | MiniMax H3 dot-controlled clips and beam search | Claude Opus 5.5 |
| [Henrik: measure the lips after rendering](experiments/lipsync/rails/)<br>PROMISING · notes only | Five-view projection lost accuracy as the face turned. Detecting each rendered mouth was more reliable. | LAM bake, MediaPipe landmarks and lip-border alignment | GPT-6.2 Astra |
| [Keep a small mouth bank ready before playback](experiments/lipsync/resident/)<br>WORKING · notes only | Missing one texture deadline can flash the resting mouth in the middle of a word. | LAM view bank and WebGL texture playback | GPT-6.2 Astra |
| [Governor and Marshal: transferring teeth without a second lip](experiments/lipsync/transfer/)<br>DEAD END · notes only | Stretching a donor mouth to the target opening stretched the teeth too. | Donor lip projection and native LAM mouth | GPT-6.2 Astra |
| [A mouth bank that follows a turning head](experiments/lipsync/view-bank/)<br>PROMISING · notes only | Calibrate the projection instead of choosing a tile from yaw alone. | LAM view bank and WebGL texture playback | GPT-6.2 Astra |
| [Why loudness misses M, B and P](experiments/lipsync/visemes/)<br>WORKING · runnable | Give bilabial closures priority over the vowel envelope and any loudness-driven jaw floor. | Wav2Vec2 XLSR-53 espeak CV-FT, CTC alignment and viseme curves | Claude Opus 5.5 (driver); DeepSeek V4.1 Flash (LAM recipes) |

## Materials

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Correcting crossed eyes](experiments/materials/eyes/)<br>WORKING · notes only | Fit the eyeballs to the sockets before changing the gaze controller. | Ember: fitted ICT-FaceKit geometry and WebGL | GPT-6.3 Astra |
| [Why glasses cast a black halo](experiments/materials/glasses/)<br>WORKING · notes only | A thin frame looked like a wall to screen-space ambient occlusion. | Screen-space ambient occlusion; no learned model | Claude Fable 5.2 |
| [Skin blur without softening the eyelashes](experiments/materials/scattering/)<br>LIMITED · notes only | A screen-space pass softened hard shadow edges but needed a material mask. | Depth-gated skin blur; no learned model | Claude Fable 5.2 |
| [Separating pigmentation from lighting](experiments/materials/skin/)<br>LIMITED · notes only | A photograph projected as colour brings its original shadows with it. | Qwen-Image and GNM Head v3; procedural skin shading | Claude Fable 5.2 (portrait benchmark); Claude Opus 5.5 (multiband fit) |
| [Why the teeth looked too large](experiments/materials/teeth/)<br>WORKING · notes only | Correct the arch and exposure before darkening the whole mouth. | Ember: fitted ICT-FaceKit geometry and WebGL | GPT-6.3 Astra |

## Neural rendering

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Ditto and LivePortrait on a detailed face](experiments/neural-rendering/ditto/)<br>DEAD END · notes only | Motion transfer moved the chin, but the decoder erased a distinctive fine skin pattern. | Ditto / LivePortrait warp and decoder | Claude Opus 5.5 |
| [A learned portrait over a 3D driver](experiments/neural-rendering/driver/)<br>LIMITED · notes only | Stabilize expression fitting before blaming the image generator for flicker. | Rig-conditioned neural renderer and smaller CPU students | Claude Opus 5.5 |
| [Regenerating the entire lower face](experiments/neural-rendering/feathertalk/)<br>DEAD END · notes only | Good lip timing was not enough to justify a blurred square around the mouth. | FeatherTalk per-character U-Net and sprite baseline | Claude Opus 5.5 |
| [Lip outline to mouth texture](experiments/neural-rendering/outline/)<br>PROMISING · notes only | Self-reconstruction avoids supervising the network with a second renderer that has moved the mouth. | MiniMax H3 clips, 2.5M U-Net and optional PatchGAN | Claude Opus 5.5 (pilot); GPT-6.2 Astra (follow-up) |

## Procedural

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Iva: a sculpt written in C++](experiments/procedural/iva/)<br>DEAD END · runnable | The editable surface worked. As a route to a lifelike adult portrait, this version looked like a mannequin. | C++20 CPU sculpt and rasterizer; no pretrained geometry | GPT-6.3 Astra via Codex |
| [Sienna: a portrait in one fragment shader](experiments/procedural/sienna/)<br>LIMITED · runnable | A full-screen triangle can produce an expressive stylized portrait. There is no mesh to export. | WebGL2 / GLSL procedural portrait; no learned inference | GPT-6.3 Astra |
| [Can sliders replace authored characters?](experiments/procedural/sliders/)<br>DEAD END · notes only | A flexible editor did not by itself make distinct, recognizable faces. | GNM Head v3 parametric controls and wardrobe slots | Gemini 4 Neon (High) via agy (stress test) |

## Reconstruction

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Direct3D-V3: detail versus anatomy](experiments/reconstruction/direct3d/)<br>LIMITED · notes only | Refining a fitted mesh preserved the proportions we wanted to change. | Direct3D-V3 1.1, GNM Head v3 and DINOv3 | GPT-6.3 Astra |
| [Portrait to articulated GNM head](experiments/reconstruction/gnm/)<br>PROMISING · bring inputs | Fit identity once from the front. Use other views for pose, texture coverage and the hair silhouette. | MediaPipe Face Landmarker and Google GNM Head v3 | Claude Opus 5.5 |
| [Where scalp displacement stops working](experiments/reconstruction/hair-hull/)<br>LIMITED · notes only | A scalp can expand around short hair but cannot turn into a shoulder-length groom. | Qwen Image 2.1 synthetic inputs and GNM Head v3 | Claude Opus 5.5 |
| [Henrik: four passes from portrait to GNM](experiments/reconstruction/henrik/)<br>PROMISING · notes only | A good frontal projection hid a sliding beard edge and glasses that bent with the cheeks. | Qwen Image 2.1 synthetic inputs and GNM Head v3 | Claude Opus 5.5 |
| [ICT-FaceKit: from a neutral mesh to a speaking bust](experiments/reconstruction/ict/)<br>LIMITED · notes only | Sharing the topology made animation easy to reuse. It did not make the face realistic. | ICT-FaceKit and authored WebGL materials | GPT-6.3 Astra |
| [Split the face, hair and hard surfaces](experiments/reconstruction/layered-bust/)<br>PROMISING · notes only | A single reconstruction spent detail on the torso and joined parts that needed to move independently. | Qwen-Image-Edit 2511, Pixal3D and BiRefNet masks | Not verified |
| [A modular game portrait](experiments/reconstruction/modular-portrait/)<br>LIMITED · notes only | Keep the scalp, directional fibres, eyewear and eye materials. Judge identity independently. | GNM fitting, texture projection and procedural fibres | GPT-6.3 Astra |
| [Single-image full-body reconstruction](experiments/reconstruction/pixal3d/)<br>DEAD END · notes only | A rig that passes every mechanical test can still fail as a likeness. | Pixal3D and a separate 22-bone rig | GPT-6.3 Astra |
| [Fitting a shader portrait to a real mesh](experiments/reconstruction/round-trip/)<br>WORKING · bring inputs | Use a known synthetic input to expose the fitter’s assumptions before trying photographs. | Sienna shader → MediaPipe → GNM Head v3 | GPT-6.3 Astra |
| [Should generated side views change the face?](experiments/reconstruction/side-views/)<br>DEAD END · notes only | Equal weighting of generated side views hurt shape fitting in this benchmark. | Qwen-Image, Qwen-Image-Edit 2511 and GNM Head v3 | Claude Fable 5.2 |
| [Can a generated turntable recover identity?](experiments/reconstruction/synthetic-orbit/)<br>DEAD END · runnable | Dense depth fit the generated orbit but made the fit to real observations worse. | MiniMax H3 orbit, COLMAP and held-out landmark fitting | GPT-6.3 Astra |
| [Removing the coarse template](experiments/reconstruction/vecshape/)<br>LIMITED · notes only | A better front silhouette did not guarantee better eyes, jaw or hair. | VecShape with DINOv2 → Direct3D-V3 refinement | GPT-6.3 Astra |

## Rigging

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Generated meshes to humanoid and creature rigs](experiments/rigging/auto/)<br>LIMITED · notes only | Route by topology before asking an auto-rigger for a skeleton. | TRELLIS.2, UniRig for creatures and Make-It-Animatable for humanoids | Gemini 4 Neon (High) via agy (creature tests) |
| [Two-bone IK and skin-weight transfer](experiments/rigging/kinematics/)<br>WORKING · runnable | A tiny procedural leg can catch rigging errors before you load a character. | Forward kinematics, two-bone IK and skin weights | Claude Fable 5.2 |

## Video avatars

| Experiment / access | Finding | Pipeline | Authoring |
|---|---|---|---|
| [Fix a smile crease without freezing it](experiments/video-avatars/corners/)<br>PROMISING · notes only | Align central lips and move the surrounding original skin with the corners. | Keeper: projected rank-12 regression and local resampling | GPT-6.3 Astra |
| [H3 as a speech teacher, not a runtime](experiments/video-avatars/h3/)<br>PROMISING · notes only | Make two kinds of clips from one design. The quiet performances and the talking examples have different jobs. | MiniMax H3 FL2VA and audio-locked H3 teacher clips | Claude Opus 5.5 (training); GPT-6.3 Astra (acting trials) |
| [Whole-face wobble versus a constrained jaw](experiments/video-avatars/jaw/)<br>WORKING · notes only | The audio model should not move the forehead when a speaker opens their mouth. | Keeper: rank-12 field, chin pooling and bounded warp | GPT-6.3 Astra |
| [Governor: English playback is not English training](experiments/video-avatars/language/)<br>LIMITED · notes only | A bilingual demo concealed a German-only teacher set. | Governor: German-trained audio encoder and mouth mixer | GPT-6.3 Astra |
| [Six moving visemes instead of a render per line](experiments/video-avatars/latent-sync/)<br>LIMITED · notes only | Baking six continuous mouth performances made playback cheap but lost much of the direct render’s articulation. | LatentSync 1.6, Whisper tiny and optical flow | Gemini 4 Neon (High) via agy |
| [A sharp beard on a moving 2D rig](experiments/video-avatars/live-warp/)<br>LIMITED · notes only | Keeping original pixels preserved texture, but the deformation spread into the neck. | PCA motion basis and a shared temporal convolutional network | Gemini 4 Neon (High) via agy |
| [Marshal: the beard stopped melting, the headset moved](experiments/video-avatars/microgen/)<br>DEAD END · notes only | An improved mouth crop can hide a worse full frame. | LivePortrait pose preparation, custom flow and inpainting networks | Gemini 4 Neon (High) via agy (D1–D3, evaluation); Claude Opus 5.5 via agy (D4 implementation) |
| [One video clock for forty moving mouth cells](experiments/video-avatars/packed-atlas/)<br>DEAD END · notes only | Packing the head and mouth atlas together fixed a timing problem, not the wobble in the artwork. | LivePortrait offline; packed video and WebGL at playback | Gemini 4 Neon (High) via agy |
| [Offline acting, independent speech](experiments/video-avatars/performance/)<br>PROMISING · notes only | When the camera is fixed, retain the whole performance and replace only what speech changes. | MiniMax H3 silent acting, local neural mouth or sprite selector | GPT-6.3 Astra |
| [Audio to a reference-mixed mouth](experiments/video-avatars/reference-mixing/)<br>PROMISING · bring inputs | Warp and mix a character’s own reference mouths rather than reconstructing every tooth from scratch. | MiniMax H3 teacher, custom audio encoder and reference mixer, ONNX | Claude Opus 5.5 |
| [Inpaint only the seam around a borrowed mouth](experiments/video-avatars/seam-ring/)<br>DEAD END · notes only | A clean join on one frame can still flicker through a sentence. | MiniMax H3 donors, Qwen-Image-Edit 2511 and Differential Diffusion | Gemini 4 Neon (High) via agy |
| [A lightweight acoustic sprite bank](experiments/video-avatars/sprites/)<br>LIMITED · notes only | A sprite selector can preserve fine texture, but the speaking base must keep its lips together. | Marshal: 61-cell atlas and acoustic selector | GPT-6.3 Astra (continuous playback) |
