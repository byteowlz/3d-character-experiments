# Gallery provenance

All six files are our own procedural renders, released under the repository’s [MIT license](../LICENSE). No external meshes, face models, portraits, recordings, fonts or texture packs were used. The example names refer to invented characters.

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

## Other inputs

The graphs, integration code and descriptions are not a grant of rights to upstream tools, weights, data or outputs. Check each component separately, including encoders, adapters and body priors. Use authorized media and keep identifiable inputs, fitted heads and model exports outside Git. No third-party model or trained checkpoint is distributed.
