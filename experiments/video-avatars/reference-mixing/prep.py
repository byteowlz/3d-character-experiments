# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["mediapipe==0.10.21", "opencv-python-headless==4.11.0.86", "numpy<2.3"]
# ///
"""Per-character talker data: pose-normalised lower-face crops, a 2x mouth crop, mouth landmarks and the clip's audio.

    uv run prep.py clips STILL.png TASK OUT_DIR CLIP.mp4 [...] [--max-anchor-error 8]
    uv run prep.py base  STILL.png TASK OUT.npz BASE.mp4

Two crops per frame, both from one similarity transform fitted on the upper face (canonical crop, side 2.6,
drop 0.35 mouth widths): x = the whole lower face at 256 px (layout, jaw, chin), xm = the mouth box at twice that
scale (about native pixels for a 768 px portrait), where lips, teeth and tongue need their real detail.
clips: one OUT_DIR/<stem>.npz per speech clip, with the clip's own 16 kHz audio decoded from the same file.
base: every frame of a talking base with its frame->crop matrix, for compositing at render time.
"""
import argparse
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np

import common as C  # noqa: E402
from geom import hr_crop  # noqa: E402

RES = 256


def pcm16k(path: Path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()


def fps(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True).stdout.strip()
    a, b = out.split("/")
    return float(a) / float(b)


def similarity(src, dst):
    """Least-squares frame -> still, using every anchor instead of jumping between LMEDS inlier sets."""
    src, dst = np.asarray(src, np.float64), np.asarray(dst, np.float64)
    x, y = src - src.mean(0), dst - dst.mean(0)
    # A rotation with uniform scale has rows (a, -b), (b, a).
    norm = np.sum(x * x)
    if norm < 1e-8:
        raise ValueError("degenerate face anchors")
    a = np.sum(x * y) / norm
    b = np.sum(x[:, 0] * y[:, 1] - x[:, 1] * y[:, 0]) / norm
    linear = np.array([[a, -b], [b, a]])
    return np.column_stack((linear, dst.mean(0) - linear @ src.mean(0)))


def smooth(values, sigma=1.2):
    """Zero-phase Gaussian along time; reflect at ping-pong turns."""
    radius = int(np.ceil(3 * sigma))
    kernel = np.exp(-0.5 * (np.arange(-radius, radius + 1) / sigma) ** 2)
    kernel /= kernel.sum()
    return np.apply_along_axis(
        lambda v: np.convolve(np.pad(v, radius, mode="reflect"), kernel, mode="valid"), 0, values)


def stable_matrices(crop, points):
    """Smooth scale, angle and translation, never the RGB frames."""
    anchors = crop.ps[C.ALIGN]
    fits = np.stack([similarity(p[C.ALIGN], anchors) for p in points])
    a, b = fits[:, 0, 0], fits[:, 1, 0]
    scale = np.exp(smooth(np.log(np.hypot(a, b))))
    angle = smooth(np.unwrap(np.arctan2(b, a)))
    c, s = scale * np.cos(angle), scale * np.sin(angle)
    fits[:, 0, 0] = fits[:, 1, 1] = c
    fits[:, 0, 1], fits[:, 1, 0] = -s, s
    fits[:, :, 2] = smooth(fits[:, :, 2])
    return np.stack([crop.frame_to_crop(m) for m in fits])


def nose_motion(prev, curr, grid):
    """Residual translation in crop pixels. Ignore ambiguous tracks and large jumps."""
    q, ok, error = cv2.calcOpticalFlowPyrLK(prev, curr, grid, None, winSize=(19, 19), maxLevel=2)
    delta = q - grid
    good = (ok.ravel() == 1) & (error.ravel() < 16) & (np.linalg.norm(delta, axis=1) < 12)
    return np.median(delta[good], axis=0) if good.sum() >= len(grid) // 2 else np.zeros(2)


def base_matrices(crop, points, frames):
    """Restore fast real head motion lost to smoothing without accumulating optical-flow drift."""
    matrices = stable_matrices(crop, points)
    nose = (crop.ps[1] - crop.origin) * crop.scale
    grid = (nose + np.mgrid[-32:33:8, -16:9:8].reshape(2, -1).T).astype(np.float32)
    motion = [np.zeros(2)]
    prev = None
    for frame, m in zip(frames, matrices):
        curr = cv2.cvtColor(crop.crop(frame, m), cv2.COLOR_RGB2GRAY)
        if prev is not None:
            motion.append(nose_motion(prev, curr, grid))
        prev = curr
    track = np.cumsum(motion, axis=0)
    matrices[:, :, 2] += smooth(track, sigma=3) - track
    return matrices


def anchor_error(still, first):
    s = lambda img: cv2.resize(img, (96, 96), interpolation=cv2.INTER_AREA).astype(np.float32)  # noqa: E731
    return float(np.abs(s(still) - s(first)).mean())


def mouth_box(crop):
    """Mouth box in 2x canonical coordinates (x0, y0, x1, y1), multiples of 8."""
    p = (crop.ps - crop.origin) * crop.scale; w = np.linalg.norm(p[291] - p[61]); c = (p[61] + p[291]) / 2
    r8 = lambda v: int(round(v / 8.0)) * 8  # noqa: E731
    return r8(2 * (c[0] - 0.78 * w)), r8(2 * (c[1] - 0.42 * w)), r8(2 * (c[0] + 0.78 * w)), r8(2 * (c[1] + 0.62 * w))


def landmarks(det, frames):
    """Preserve the time axis for filtering; don't train on filled frames."""
    points = [C.points(det, img) for img in frames]
    valid = [i for i, p in enumerate(points) if p is not None]
    if valid:
        last = points[valid[0]]
        for i, p in enumerate(points):
            if p is not None:
                last = p
            points[i] = last
    return points, valid


def prepare_clip(v, dst, frames, det, crop, common, err):
    points, valid = landmarks(det, frames)
    if not valid:
        print(json.dumps({"clip": v.stem, "skip": "no face"}))
        return
    rate = fps(v)
    matrices = stable_matrices(crop, points)[valid]
    crops, mouths, shapes = [], [], []
    for k, m in zip(valid, matrices):
        crops.append(crop.crop(frames[k], m))
        mouths.append(hr_crop(frames[k], m, common["mbox"]))
        shapes.append(C.Crop.apply(m, points[k][C.SHAPE_IDS]))
    np.savez(dst, x=np.stack(crops), xm=np.stack(mouths), shape=np.array(shapes, np.float32),
             t=(np.array(valid) / rate).astype(np.float32), M=matrices, frame=np.array(valid),
             pcm=pcm16k(v), fps=rate, anchor_error=err, source=str(v), **common)
    print(json.dumps({"clip": v.stem, "frames": len(valid), "missing": len(frames) - len(valid),
                      "anchor_error": round(err, 2)}), flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["clips", "base"])
    ap.add_argument("still"); ap.add_argument("task"); ap.add_argument("out")
    ap.add_argument("videos", nargs="+")
    ap.add_argument("--max-anchor-error", type=float, default=None)
    a = ap.parse_args()
    det = C.detector(a.task)
    still = cv2.cvtColor(cv2.imread(a.still), cv2.COLOR_BGR2RGB)
    ps = C.points(det, still)
    crop = C.Crop(ps, RES, side=2.6, drop=0.35)
    box = mouth_box(crop)
    common = dict(res=RES, crop_origin=crop.origin, crop_scale=crop.scale, still_pts=ps, mbox=np.array(box))
    if a.mode == "base":
        v = Path(a.videos[0])
        frames = C.read(v)
        points, valid = landmarks(det, frames)
        if not valid:
            ap.error(f"no face detected in {v}")
        matrices = base_matrices(crop, points, frames)
        X = [crop.crop(img, m) for img, m in zip(frames, matrices)]
        shapes = [C.Crop.apply(m, p[C.SHAPE_IDS]) for p, m in zip(points, matrices)]
        np.savez(a.out, x=np.stack(X), shape=smooth(shapes).astype(np.float32), M=matrices, fps=fps(v), **common)
        print(json.dumps({"base": str(v), "frames": len(X), "mbox": box}))
        return
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    for v in map(Path, a.videos):
        dst = out / f"{v.stem}.npz"
        if dst.exists():
            continue
        frames = C.read(v)
        if not frames:
            print(json.dumps({"clip": v.stem, "skip": "empty"})); continue
        err = anchor_error(still, frames[0])
        if a.max_anchor_error is not None and err > a.max_anchor_error:
            print(json.dumps({"clip": v.stem, "skip": "anchor", "error": round(err, 2)})); continue
        prepare_clip(v, dst, frames, det, crop, common, err)


if __name__ == "__main__":
    main()
