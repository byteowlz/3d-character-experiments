"""CPU playback geometry for the neutral-base pilot. See web/face.js for the browser twin."""
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np


def read_model(path, model_dir, base):
    face = json.loads(Path(path).read_text())
    sha = hashlib.sha256((Path(model_dir) / "audio.onnx").read_bytes()).hexdigest()
    if sha != face["encoder_sha256"]:
        raise ValueError("deformation was trained with a different audio encoder")
    gap = base["shape"][:, 25, 1] - base["shape"][:, 35, 1]
    if np.percentile(gap, 95) > 3:
        raise ValueError("face deformation needs a closed-mouth base")
    return face


def jaw_model(spec, rest):
    """Project the unconstrained fit onto one jaw axis. The base owns skull pose."""
    width, height, step = spec["width"], spec["height"], spec["step"]
    mouth = (rest[61] + rest[291]) / 2
    span = np.linalg.norm(rest[61] - rest[291])
    chin = rest[152]
    if span < 1 or chin[1] <= mouth[1]:
        raise ValueError("invalid jaw geometry")
    grid = (np.indices((height, width))[::-1].transpose(1, 2, 0) * step + spec["origin"])
    x, y = grid.transpose(2, 0, 1)
    # Pool the central chin, not the mouth, which moves faster than the bone.
    distance = np.linalg.norm(grid - chin, axis=2)
    region = distance <= 0.13 * span
    if not region.any():
        raise ValueError("chin outside the deformation grid")
    fields = np.reshape(spec["fields"], (spec["rank"], height, width, 2))
    basis = fields[:, :, :, 1][:, region].mean(1)
    weights = np.reshape(spec["weights"], (128, spec["rank"])) @ basis

    def ease(t):
        t = np.clip(t, 0, 1)
        return t * t * (3 - 2 * t)

    # A single vertical motion in head space. Fade toward the hinges and
    # below the chin; no speech displacement above the lip line.
    down = ease((y - mouth[1]) / (0.8 * (chin[1] - mouth[1])))
    sides = ease((1 - abs(x - mouth[0]) / span) / 0.85)
    neck = ease((chin[1] + 0.56 * span - y) / (0.52 * span))
    field = np.zeros_like(grid, dtype=np.float64)
    field[1:-1, 1:-1, 1] = (down * sides * neck)[1:-1, 1:-1]
    return dict(width=width, height=height, origin=spec["origin"], step=step, rank=1,
                weights=weights.tolist(), fields=field.round(6).ravel().tolist(), limit=float(span * 0.18))


def jaw_track(spec, emb, idle, activity):
    """Zero-phase jaw easing at 100 Hz, independent of the faster lip features."""
    raw = np.array(spec["weights"]) @ (emb - idle[:, None])
    drop = np.clip(raw, 0, spec["limit"])
    padded = np.pad(drop, 12, mode="edge")
    kernel = np.exp(-0.5 * (np.arange(-12, 13) / 3.8) ** 2)
    eased = np.convolve(padded, kernel / kernel.sum(), mode="valid")
    return eased * np.pad(activity, (0, max(0, len(raw) - len(activity))), mode="edge")[:len(raw)]


def envelope(pcm):
    """10 ms speech activity with 120 ms shoulders. Exact zero in sustained silence."""
    blocks = np.pad(pcm, (0, -len(pcm) % 160)).reshape(-1, 160)
    rms = np.sqrt(np.mean(blocks ** 2, axis=1))
    activity = np.clip((rms - 0.001) * 500, 0, 1)
    padded = np.pad(activity, 12)
    return np.maximum.reduce([padded[12+i:12+i+len(rms)] * min(1, (12 - abs(i)) / 8)
                              for i in range(-11, 12)])


def lip_matte(size, corners, drop, gain):
    """Opacity in 2x patch pixels. Constrain the model's alpha, never expand it."""
    left, right = np.asarray(corners, np.float32)
    dx, dy = right - left
    span2 = max(float(dx * dx + dy * dy), 1.0)
    cx, cy = (left + right) * 0.5
    y, x = np.ogrid[:size[0], :size[1]]
    x = x.astype(np.float32) - cx
    y = y.astype(np.float32) - cy
    # Rotate into the smoothed base lip axis. Cover both resting corners, but
    # let only the bottom of the blend follow the jaw, away from the nose.
    u = (dx * x + dy * y) / span2
    v = (dx * y - dy * x) / span2 - 0.05
    height = np.where(v < 0, 0.25, 0.26 + 1.12 * drop / span2**0.5).astype(np.float32)
    radius2 = (u / 0.53)**2 + (v / height)**2
    edge = np.clip((1.35 - radius2) / 0.40, 0, 1)
    # Activity is not opacity: half-transparent teeth expose the closed lips.
    t = min(1.0, max(0.0, (float(gain) - 0.125) * 6))
    return edge * edge * (3 - 2 * edge) * (t * t * (3 - 2 * t))


class Face:
    def __init__(self, spec, size):
        self.field = np.array(spec["fields"], np.float32).reshape(spec["height"], spec["width"], 2)
        self.step = spec["step"]
        self.origin = np.array(spec["origin"], np.float32)
        self.size = size
        self.grid = np.indices(size[::-1], np.float32)[::-1].transpose(1, 2, 0).copy()

    def warp(self, frame, matrix, drop):
        if drop == 0:
            return frame
        # Forward displacements are measured at rest. Invert once at the displaced
        # grid points, then sample the original (never a previously warped frame).
        field = self.field * np.float32(drop)
        to_grid = matrix.copy()
        to_grid[:, 2] -= self.origin
        to_grid /= self.step
        grid = cv2.transform(self.grid, to_grid)
        first = cv2.remap(field, grid, None, cv2.INTER_LINEAR)
        motion = cv2.remap(field, grid - first / self.step, None, cv2.INTER_LINEAR)
        motion = cv2.transform(motion, cv2.invertAffineTransform(matrix)[:, :2])
        return cv2.remap(frame, self.grid - motion, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
