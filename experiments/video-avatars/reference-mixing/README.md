# Audio to a reference-mixed mouth

**PROMISING** · bring inputs

Warp and mix a character’s own reference mouths rather than reconstructing every tooth from scratch.

**Authoring:** Claude Opus 5.5

**Pipeline:** MiniMax H3 teacher, custom audio encoder and reference mixer, ONNX

![Sienna control bank showing eight distinct mouth states](../../../assets/studies/bank.jpg)

*Sienna control bank showing eight distinct mouth states. These are rendered examples, not neural outputs or training images.*

**Method.** Prepare aligned 256-pixel lower-face crops and double-resolution oral patches. At 100 Hz, encode 16 kHz audio into 128 features. Predict flows and mixing weights over selected references. Export audio and image networks to ONNX.

**Result.** Identity-specific models ran offline on CPUs and in browser WASM. The original two corpora differed in size and language. One had 64 German training clips and no English ones; English playback did not demonstrate bilingual training.

**Practical check.** Reserve test utterances before selecting references. Never reuse their frames for training. Check both languages separately. Whole-utterance preparation is not streaming.

### Run from the repository root

The extracted code covers preparation, training, export, offline rendering and optional jaw regression. No browser player, footage, weights, voices or training job are included. Use authorized inputs, unique clip names and a fresh directory. Requires FFmpeg/ffprobe, uv and a local Face Landmarker task.

```sh
p=experiments/video-avatars/reference-mixing
uv run --python 3.12 "$p/prep.py" clips still.png "$TASK" out/data clips/*.mp4 --max-anchor-error 8
uv run --python 3.12 "$p/prep.py" base still.png "$TASK" out/base.npz quiet.mp4
uv run --python 3.12 "$p/pick_refs.py" out/data out/refs.npz --n 8 --holdout test01,test02
```

Use a separate CUDA environment with Python 3.12, PyTorch 2.9, matching torchvision, NumPy 1.26, OpenCV 4.11, LPIPS and ONNX. LPIPS may fetch pretrained weights. Set `TRAIN_PY` to that environment’s Python. Replace test01,test02 with actual held-out file stems in **both** commands.

```sh
uv run --no-project --python "$TRAIN_PY" python "$p/train.py" out/data out/refs.npz out/run --holdout test01,test02 --steps 40000
uv run --no-project --python "$TRAIN_PY" python "$p/export.py" out/run/ckpt.pt out/model
uv run --python 3.12 "$p/render.py" out/model out/base.npz quiet.mp4 line.wav out/result.mp4 --pingpong
```

Use only checkpoints you produced with this version: the public scripts use tensor-only loading and store metadata as plain containers. We ran the synthetic alignment and motion tests, not a new training run. Model exports embed identity-specific references; keep them private.
