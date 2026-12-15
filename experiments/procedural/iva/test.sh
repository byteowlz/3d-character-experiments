#!/usr/bin/env bash
# Exercise the supplied Iva controls in separate processes after replay.
set -euo pipefail
umask 077
export MAGICK_THREAD_LIMIT=3
if [[ $# != 2 || ! -f $1/head.obj || -e $2 ]]; then
    echo "usage: bash test.sh REPLAY_DIRECTORY NEW_TEST_DIRECTORY" >&2
    exit 1
fi
src=$(cd "$(dirname "$0")" && pwd)
base=$(cd "$1" && pwd)
mkdir "$2"
cd "$2"
clang++ -O3 -std=c++20 -Wall -Wextra -pedantic "$src/controls.cpp" -o controls

# Reload the same identity in every process. No in-memory undo.
awk '$1=="nose_projection" { $3+=5 } { print }' "$base/identity.toml" >projected.toml
./controls "$base/identity.toml" projected.toml >difference.json
"$base/studio" projected.toml projected profile
if cmp -s projected/90.ppm "$base/views/90.ppm"; then
    echo "projection edit invisible" >&2
    exit 1
fi
cp "$base/identity.toml" restored.toml
"$base/studio" restored.toml restored profile
"$base/studio" restored.toml restored mesh
cmp "$base/head.obj" restored/head.obj
cmp "$base/head.mtl" restored/head.mtl
cmp "$base/views/90.ppm" restored/90.ppm
magick "$base/views/90.ppm" projected/90.ppm restored/90.ppm \
    -crop 330x410+0+500 +repage +append -strip projection.png

# A test process crash or parse failure cannot count as a rejection.
awk '$1=="globe_offset" { $3=4 } { print }' restored.toml >invalid.toml
rc=0
"$base/studio" invalid.toml displaced test >displaced.json || rc=$?
[[ $rc == 2 ]]
rg -q '"contact":false' displaced.json
"$base/studio" invalid.toml displaced draft
magick displaced/eye.ppm -strip displaced.png
"$base/studio" restored.toml restored test >restored.json
cmp "$base/contact.json" restored.json
cat difference.json displaced.json restored.json
