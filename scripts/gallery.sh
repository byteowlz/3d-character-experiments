#!/usr/bin/env bash
# Assemble from fresh local renders. Writes to a new directory, never over the gallery.
set -euo pipefail
out=${1:?usage: gallery.sh NEW_DIRECTORY}
mkdir "$out"
iva=experiments/procedural/iva
clang++ -O3 -std=c++20 -Wall -Wextra -pedantic -pthread "$iva/studio.cpp" -o "$out/studio"
"$out/studio" "$iva/iva.toml" "$out/draft" draft
magick "$out"/draft/{-90,-42,0,42,90}.ppm -resize 310x +append -strip -quality 91 "$out/iva.jpg"
bash "$iva/replay.sh" "$iva/iva.toml" "$out/full"
bash "$iva/test.sh" "$out/full" "$out/controls"
magick "$out"/full/views/{0,reverse,low}.png -resize 390x +append -strip -quality 91 "$out/light.jpg"
magick "$out/controls/projection.png" -resize 850x -strip -quality 91 "$out/projection.jpg"
bun experiments/procedural/sienna/render.ts "$out/sienna" --loop
magick "$out"/sienna/{clay,neutral,turn}.png -resize 470x +append -strip -quality 93 "$out/sienna.jpg"
magick "$out"/sienna/{open,closed}.png -crop 230x125+205+290 +repage +append -strip -quality 95 "$out/lips.jpg"
ffmpeg -v error -framerate 16 -i "$out/sienna/%03d.png" -vf 'scale=280:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=3' -loop 0 "$out/turn.gif"
