#!/usr/bin/env bash
# One fresh output tree per study. All rendering is CPU C++.
set -euo pipefail
umask 077
export MAGICK_THREAD_LIMIT=3
if [[ $# != 2 || ! -f $1 || -e $2 ]]; then
    echo "usage: bash replay.sh path/to/identity.toml NEW_DIRECTORY" >&2
    exit 1
fi
src=$(cd "$(dirname "$0")" && pwd)
mkdir "$2"
out=$(cd "$2" && pwd)
cp "$1" "$out/identity.toml"
clang++ -O3 -std=c++20 -Wall -Wextra -pedantic -pthread "$src/studio.cpp" -o "$out/studio"
cd "$out"
./studio identity.toml . test >contact.json
./studio identity.toml . mesh
./studio identity.toml views review
for f in views/*.ppm; do magick "$f" -strip "${f%.ppm}.png"; done
magick views/{-90,-42,0,42,90}.png -resize 660x +append -strip comparison.png
magick views/uniform{-90,-42,0,42,90}.png -resize 660x +append -strip uniform.png
magick views/{eye,lip,nose}.png -resize 900x -append -strip details.png
magick views/{0,reverse,low}.png -resize 660x +append -strip light.png
./studio identity.toml . turn | gzip -n -1 -c >frames.ppm.gz
gzip -dc frames.ppm.gz | ffmpeg -v error -threads 1 -filter_threads 1 -f image2pipe -c:v ppm -framerate 24 -i - \
    -an -c:v libx264 -threads 4 -pix_fmt yuv420p -crf 15 -movflags +faststart turn.mp4
ffprobe -v error -show_entries stream=codec_type,width,height,nb_frames,duration -of json turn.mp4 >motion.json
[[ $(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 turn.mp4) == 193 ]]
shasum -a 256 identity.toml head.obj head.mtl views/*.ppm frames.ppm.gz turn.mp4 >checksums.txt
