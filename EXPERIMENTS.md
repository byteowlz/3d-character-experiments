# Experiment index

Generated from the experiment cards. Run commands from the repository root after [setup](README.md).

**Outcome** describes the original goal: WORKING demonstrated it, PROMISING needs more evidence, LIMITED worked under constraints, DEAD END missed the goal, UNTESTED is a proposal.

**Here** describes the public files: runnable includes a self-contained example or control, bring inputs needs external models, media or integration, notes only preserves the method and outcome. A runnable control does not recreate a historical benchmark.

55 experiments.

## Animation

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [AnyMove: capture is not character creation](experiments/animation/anymove/) | LIMITED | notes only | A two-view motion solver needs a matching skeleton and detectors before it can animate your character. |
| [Why a blink flickered at 22 fps](experiments/animation/frame-rate/) | WORKING | runnable | A stable spring at 60 fps can oscillate at phone frame intervals. |
| [TalkingHead, VRM and GLB handoff](experiments/animation/talkinghead/) | LIMITED | notes only | Inspect what the file can animate rather than assuming a GLB is a talking character. |

## Blender

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Reversible sculpt layers and eye checks](experiments/blender/layers/) | WORKING | runnable | Evaluate edits against a fixed base, then save them as independently adjustable shape keys. |
| [How to review an editable head](experiments/blender/review/) | WORKING | notes only | One flattering camera hides failures that become obvious under neutral clay. |

## Bodies

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Fit a band without flattening its folds](experiments/bodies/prop-fit/) | WORKING | runnable | Measure the prop’s inner surface, not the distance of each vertex to skin. |
| [A body under a separately fitted head](experiments/bodies/wardrobe/) | LIMITED | notes only | A compatible skeleton is only part of modular clothing. The neck and garment layers need explicit ownership. |

## Creatures

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [How far can a human head stretch?](experiments/creatures/alien/) | LIMITED | notes only | Change the materials and silhouette before stretching the facial topology. |
| [From a solid fox mesh to a speaking muzzle](experiments/creatures/fox/) | PROMISING | notes only | Automatic rigging did not create an oral cavity or separate eyelids. |
| [Rigid articulation instead of blendshapes](experiments/creatures/robot/) | WORKING | notes only | For a mechanical character the joint tree is a more useful starting point than a deformable human mesh. |

## Gaussian

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [LAM: blinking, teeth and a dark chin](experiments/gaussian/lam/) | LIMITED | notes only | The same expression weights produce different visible motion on splats and a mesh. |
| [Training a talking Gaussian head](experiments/gaussian/learned-head/) | DEAD END | notes only | We stopped this route for close-up conversational quality, not because Gaussian heads cannot animate. |
| [LHM++ from one full-body image](experiments/gaussian/lhm/) | LIMITED | notes only | The available neural renderer could animate the figure, but did not provide the plain browser splat export we needed. |

## Generation

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [One image for design, another for likeness](experiments/generation/identity/) | LIMITED | notes only | A convincing full-body concept can still give you too few facial pixels to reconstruct the person. |
| [Studio portraits and camera edits](experiments/generation/portraits/) | WORKING | bring inputs | Make the input useful for fitting: flat light, a relaxed mouth and an unobstructed jaw. |
| [Would a generated character sheet replace capture?](experiments/generation/sheets/) | UNTESTED | notes only | A shot list can standardize requested angles. It cannot certify what the model actually drew. |

## Hair

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Layered cards versus individual ribbons](experiments/hair/cards/) | WORKING | runnable | For long hair, keep the groom but change what you draw. |
| [Keep hair under hats and headbands](experiments/hair/contact/) | WORKING | runnable | Compress only the hair below an accessory. Moving the entire hairstyle creates a bald patch. |
| [A few moving guides for many strands](experiments/hair/dynamics/) | WORKING | runnable | Keep the groom as the rest pose and simulate deviations, not a fresh hairstyle every frame. |
| [Adding strands to a painted scalp](experiments/hair/mesh2hair/) | PROMISING | bring inputs | A disposable scalp proxy lets you try a groom without replacing the head or expression rig. |
| [Shell fur for stubble, wool and short coats](experiments/hair/shells/) | LIMITED | notes only | Shells worked for short fibres. At longer lengths, the layers became visible in profile. |
| [Short hair without a floating cap](experiments/hair/short-cuts/) | PROMISING | notes only | Give the scalp its own colour and density before adding locks. |

## Lighting

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Offline cavity bake versus a live portrait](experiments/lighting/offline/) | PROMISING | notes only | Use a path-traced reference to locate missing contact shadows, not as evidence of browser quality. |
| [A shared light field for face and room](experiments/lighting/room/) | PROMISING | notes only | Lighting a face and its environment independently made the portrait look pasted in. |

## Lipsync

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Prebaked speech through unit selection](experiments/lipsync/pose-bank/) | LIMITED | notes only | Match the articulation that was actually rendered, not the trajectory you requested. |
| [A mouth bank that follows a turning head](experiments/lipsync/view-bank/) | PROMISING | notes only | Calibrate the projection instead of choosing a tile from yaw alone. |
| [Why loudness misses M, B and P](experiments/lipsync/visemes/) | WORKING | runnable | Give bilabial closures priority over the vowel envelope and any loudness-driven jaw floor. |

## Materials

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Correcting crossed eyes](experiments/materials/eyes/) | WORKING | notes only | Fit the eyeballs to the sockets before changing the gaze controller. |
| [Skin blur without softening the eyelashes](experiments/materials/scattering/) | LIMITED | notes only | A screen-space pass softened hard shadow edges but needed a material mask. |
| [Separating pigmentation from lighting](experiments/materials/skin/) | LIMITED | notes only | A photograph projected as colour brings its original shadows with it. |
| [Why the teeth looked too large](experiments/materials/teeth/) | WORKING | notes only | Correct the arch and exposure before darkening the whole mouth. |

## Neural rendering

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Ditto and LivePortrait on a detailed face](experiments/neural-rendering/ditto/) | DEAD END | notes only | Motion transfer moved the chin, but the decoder erased a distinctive fine skin pattern. |
| [A learned portrait over a 3D driver](experiments/neural-rendering/driver/) | LIMITED | notes only | Stabilize expression fitting before blaming the image generator for flicker. |
| [Regenerating the entire lower face](experiments/neural-rendering/feathertalk/) | DEAD END | notes only | Good lip timing was not enough to justify a blurred square around the mouth. |
| [Lip outline to mouth texture](experiments/neural-rendering/outline/) | PROMISING | notes only | Self-reconstruction avoids supervising the network with a second renderer that has moved the mouth. |

## Procedural

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Iva: a sculpt written in C++](experiments/procedural/iva/) | DEAD END | runnable | The editable surface worked. As a route to a lifelike adult portrait, this version looked like a mannequin. |
| [Sienna: a portrait in one fragment shader](experiments/procedural/sienna/) | LIMITED | runnable | A full-screen triangle can produce an expressive stylized portrait. There is no mesh to export. |
| [Can sliders replace authored characters?](experiments/procedural/sliders/) | DEAD END | notes only | A flexible editor did not by itself make distinct, recognizable faces. |

## Reconstruction

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Direct3D-V3: detail versus anatomy](experiments/reconstruction/direct3d/) | LIMITED | notes only | Refining a fitted mesh preserved the proportions we wanted to change. |
| [Portrait to articulated GNM head](experiments/reconstruction/gnm/) | PROMISING | bring inputs | Fit identity once from the front. Use other views for pose, texture coverage and the hair silhouette. |
| [ICT-FaceKit: from a neutral mesh to a speaking bust](experiments/reconstruction/ict/) | LIMITED | notes only | Sharing the topology made animation easy to reuse. It did not make the face realistic. |
| [Split the face, hair and hard surfaces](experiments/reconstruction/layered-bust/) | PROMISING | notes only | A single reconstruction spent detail on the torso and joined parts that needed to move independently. |
| [A modular game portrait](experiments/reconstruction/modular-portrait/) | LIMITED | notes only | Keep the scalp, directional fibres, eyewear and eye materials. Judge identity independently. |
| [Single-image full-body reconstruction](experiments/reconstruction/pixal3d/) | DEAD END | notes only | A rig that passes every mechanical test can still fail as a likeness. |
| [Should generated side views change the face?](experiments/reconstruction/side-views/) | DEAD END | notes only | Equal weighting of generated side views hurt shape fitting in this benchmark. |
| [Can a generated turntable recover identity?](experiments/reconstruction/synthetic-orbit/) | DEAD END | runnable | Dense depth fit the generated orbit but made the fit to real observations worse. |
| [Removing the coarse template](experiments/reconstruction/vecshape/) | LIMITED | notes only | A better front silhouette did not guarantee better eyes, jaw or hair. |

## Rigging

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Generated meshes to humanoid and creature rigs](experiments/rigging/auto/) | LIMITED | notes only | Route by topology before asking an auto-rigger for a skeleton. |
| [Two-bone IK and skin-weight transfer](experiments/rigging/kinematics/) | WORKING | runnable | A tiny procedural leg can catch rigging errors before you load a character. |

## Video avatars

| Experiment | Outcome | Here | Finding |
|---|---|---|---|
| [Fix a smile crease without freezing it](experiments/video-avatars/corners/) | PROMISING | notes only | Align central lips and move the surrounding original skin with the corners. |
| [H3 as a speech teacher, not a runtime](experiments/video-avatars/h3/) | PROMISING | notes only | Make two kinds of clips from one design. The quiet performances and the talking examples have different jobs. |
| [Whole-face wobble versus a constrained jaw](experiments/video-avatars/jaw/) | WORKING | notes only | The audio model should not move the forehead when a speaker opens their mouth. |
| [Offline acting, independent speech](experiments/video-avatars/performance/) | PROMISING | notes only | When the camera is fixed, retain the whole performance and replace only what speech changes. |
| [Audio to a reference-mixed mouth](experiments/video-avatars/reference-mixing/) | PROMISING | bring inputs | Warp and mix a character’s own reference mouths rather than reconstructing every tooth from scratch. |
| [A lightweight acoustic sprite bank](experiments/video-avatars/sprites/) | LIMITED | notes only | A sprite selector can preserve fine texture, but the speaking base must keep its lips together. |
