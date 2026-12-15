# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["mediapipe==0.10.21", "opencv-python-headless==4.11.0.86", "numpy<2", "onnxruntime>=1.20"]
# ///
"""Fit a low-rank speech deformation field from neutral-anchored clips. CPU only.

uv run train_face.py MODEL_DIR BASE.npz TASK LINES.json CLIPS_DIR face.json --workers 4
Uses the frozen character audio encoder. Only train IDs are decoded. No frame cache.
"""
import argparse
import hashlib
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

from prep import C, fps, pcm16k, similarity
from render import smooth_audio

# Upper-face pose anchors; exclude eyelids, brows, jaw and cheeks.
ANCHORS = [33, 133, 362, 263, 168, 6, 197, 195, 127, 356]
RANK = 12
STEP = 8
ORIGIN = (-32, -144)
WIDTH, HEIGHT = 41, 49


def encode(pcm):
    return _encoder.run(None, {"pcm": pcm[None, None]})[0][0]


def init_worker(task, model, rest):
    global _detector, _encoder, _rest, _zero
    cv2.setNumThreads(1)
    _detector, _rest = C.detector(task), rest
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    _encoder = ort.InferenceSession(str(model), opts, providers=["CPUExecutionProvider"])
    _zero = encode(np.zeros(16000, np.float32))[:, 50]


def canonical(pts, rest):
    m = similarity(pts[ANCHORS], rest[ANCHORS])
    p = C.Crop.apply(m, pts)
    # Anchor speech near the nose even when the actor nods.
    nose = [1, 2, 4, 98, 327]
    return p - np.median(p[nose] - rest[nose], axis=0)


def observe(video):
    rate = fps(video)
    cap = cv2.VideoCapture(str(video))
    poses, times = [], []
    try:
        index = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            pts = C.points(_detector, cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            if pts is not None:
                poses.append(canonical(pts, _rest))
                times.append(index / rate)
            index += 1
    finally:
        cap.release()
    if len(poses) < 3:
        return None
    # The first and last frames are anchored to the same neutral portrait.
    neutral = np.mean([poses[0], poses[-1]], axis=0)
    if np.linalg.norm(neutral[13] - neutral[14]) > 3 or np.linalg.norm(neutral[152] - _rest[152]) > 9:
        return None
    delta = np.stack(poses) - neutral
    audio = smooth_audio(encode(pcm16k(video)))
    j = np.rint(np.array(times) * 100).astype(int)
    ok = (j < audio.shape[1]) & (np.linalg.norm(delta[:, 152], axis=1) < 38)
    return audio[:, j[ok]].T - _zero, delta.reshape(len(times), -1)[ok]


def training_paths(lines, clips):
    ids = [row["id"] for row in lines]
    if len(set(ids)) != len(ids):
        raise ValueError("duplicate line IDs")
    return [clips / (row["id"] + ".mp4") for row in lines if row["split"] == "train"]


def fit(x, y, rank=RANK):
    """No bias: a silence embedding minus itself always means zero deformation."""
    x = x.astype(np.float64)
    gram = x.T @ x
    weights = np.linalg.solve(gram + np.eye(len(gram)) * (0.03 * gram.trace() / len(gram)), x.T @ y)
    # Truncate in prediction space, not in noisy raw pose space.
    u = np.linalg.cholesky(gram + np.eye(len(gram)) * 1e-8)
    basis = np.linalg.svd(u.T @ weights, full_matrices=False)[2][:rank]
    return weights @ basis.T, basis


def field_basis(rest, basis):
    """Spread measured facial displacements onto a small lattice. Pin the eyes and fade off the face."""
    yy, xx = np.mgrid[:HEIGHT, :WIDTH]
    grid = np.column_stack((xx.ravel(), yy.ravel())) * STEP + ORIGIN
    dist2 = ((grid[:, None] - rest[None]) ** 2).sum(axis=2)
    influence = np.exp(-dist2 / (2 * 13 ** 2))
    influence[:, C.INNER] = 0  # teeth and tongue need actual texture, not stretched skin
    influence /= influence.sum(1, keepdims=True).clip(min=0.8)
    # Eye aperture, gaze and blinks belong to the behaviour track.
    eye_dist = np.min(dist2[:, [33, 133, 159, 145, 362, 263, 386, 374]], axis=1)
    influence *= np.clip((np.sqrt(eye_dist) - 18) / 22, 0, 1)[:, None]
    edge = np.minimum.reduce([xx, WIDTH - 1 - xx, yy, HEIGHT - 1 - yy]).ravel()
    influence *= np.clip(edge / 3, 0, 1)[:, None]
    return np.stack([influence @ b.reshape(-1, 2) for b in basis])


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    for key in ("model", "base", "task", "lines", "clips", "out"):
        ap.add_argument(key, type=Path)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--limit", type=int)
    args = ap.parse_args()
    base = np.load(args.base)
    rest = (base["still_pts"] - base["crop_origin"]) * base["crop_scale"]
    paths = training_paths(json.loads(args.lines.read_text()), args.clips)[:args.limit]
    encoder = args.model / "audio.onnx"
    inputs = (str(args.task), encoder, rest)
    data, used = [], []
    with ProcessPoolExecutor(args.workers, initializer=init_worker, initargs=inputs) as pool:
        for i, (path, pair) in enumerate(zip(paths, pool.map(observe, paths))):
            if pair is not None and len(pair[0]):
                data.append(pair)
                used.append(path.stem)
            if i % 10 == 0:
                print(json.dumps({"read": i + 1, "used": len(used)}), flush=True)
    if not data:
        raise ValueError("no clips with neutral anchors")
    x, y = [np.concatenate(part) for part in zip(*data)]
    weights, basis = fit(x, y)
    fields = field_basis(rest, basis)
    pred = (x @ weights @ basis).reshape(len(x), -1, 2)
    summary = {"clips": len(used), "frames": len(x), "rank": len(weights.T),
               "p90_chin": float(np.percentile(pred[:, 152, 1], 90)),
               "p90_gap": float(np.percentile(pred[:, 14, 1] - pred[:, 13, 1], 90))}
    model = dict(summary, ids=used, origin=ORIGIN, step=STEP, width=WIDTH, height=HEIGHT,
                 encoder_sha256=hashlib.sha256(encoder.read_bytes()).hexdigest(),
                 weights=weights.round(7).ravel().tolist(), fields=fields.round(7).ravel().tolist())
    args.out.write_text(json.dumps(model, allow_nan=False, separators=(",", ":")))
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
