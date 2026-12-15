default:
    @just --list

# Rebuild the catalogue from experiment.toml files
index:
    bun scripts/index.ts

# Local controls only: no portrait, detector task, trained weights or GPU
check:
    bun scripts/index.ts --check
    uv run --no-project --python 3.12 --with pillow python scripts/check_media.py
    bun test experiments
    uv run --python 3.12 experiments/reconstruction/synthetic-orbit/control.py
    uv run --no-project --python 3.12 --with numpy python experiments/blender/layers/test_layers.py
    uv run --no-project --python 3.12 --with mediapipe==0.10.21 --with opencv-python-headless==4.11.0.86 --with 'numpy<2' --with onnxruntime python -m unittest discover -s experiments/video-avatars/reference-mixing
    clang++ -std=c++20 -Wall -Wextra -pedantic -fsyntax-only experiments/procedural/iva/studio.cpp experiments/procedural/iva/controls.cpp
    bash -n scripts/gallery.sh

# Render original work in a new directory, without modifying assets/
gallery:
    mkdir -p out
    bash scripts/gallery.sh out/gallery
