# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["onnxruntime>=1.20", "opencv-python-headless==4.11.0.86", "numpy<2.3"]  # same decoder as prep.py
# ///
"""Offline CPU render with the exported ONNX talker (the same graphs the browser runs).

    uv run render.py MODEL_DIR BASE.npz BASE.mp4 LINE.wav OUT.mp4 [--threads 1] [--pingpong] [--fps 24]

Plays the talking base (looped or ping-pong), drives the lower face from LINE.wav and composites each crop back
into the full frame through the inverse crop matrix with the soft mask. Prints per-frame timings.
"""
import argparse
import json
import subprocess
import time
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort

from face import Face, envelope, jaw_model, jaw_track, lip_matte, read_model
from geom import hr_matrix
from masks import low_mask


def pcm16k(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()


def read_frames(path):
    cap = cv2.VideoCapture(str(path)); out = []
    while True:
        ok, f = cap.read()
        if not ok:
            return out
        out.append(f)


def smooth_audio(emb):
    """Match web/app.js: centered binomial filter at 20 ms spacing, no playback delay."""
    padded = np.pad(emb, ((0, 0), (4, 4)), mode="edge")
    return sum(weight * padded[:, i:i + emb.shape[1]]
               for i, weight in zip(range(0, 9, 2), (1, 4, 6, 4, 1))) / 16


def composite(comp, M, box, mouth, rgba):
    """Only legacy playback replaces the lower face. Both modes use high-res oral detail."""
    h, w = comp.shape[:2]
    comp = comp.astype(np.float32)
    layers = [(mouth[0], hr_matrix(M, box))]
    if rgba is not None:
        layers.insert(0, (rgba[0], M))
    for img, Mx in layers:
        out = (img[:3].transpose(1, 2, 0) * 255).clip(0, 255)[..., ::-1].astype(np.float32)
        Mi = cv2.invertAffineTransform(Mx)
        patch = cv2.warpAffine(out, Mi, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        alpha = cv2.warpAffine(np.ascontiguousarray(img[3]), Mi, (w, h), flags=cv2.INTER_LINEAR)[..., None]
        comp = patch * alpha + comp * (1 - alpha)
    return np.clip(comp + 0.5, 0, 255).astype(np.uint8)


def base_index(index, count, pingpong):
    if not pingpong or count == 1:
        return index % count
    period = 2 * count - 2
    pos = index % period
    return min(pos, period - pos)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("model"); ap.add_argument("base_npz"); ap.add_argument("base_mp4"); ap.add_argument("wav"); ap.add_argument("out")
    ap.add_argument("--threads", type=int, default=1)
    ap.add_argument("--face", help="deformation model JSON; requires a closed-mouth base")
    ap.add_argument("--pingpong", action="store_true")
    ap.add_argument("--fps", type=float, default=24.0)
    ap.add_argument("--lead", type=float, default=0.0, help="shift audio features earlier by this many seconds")
    ap.add_argument("--start", type=int, default=0, help="first base frame")
    a = ap.parse_args()
    md = Path(a.model); meta = json.loads((md / "talker.json").read_text())
    o = ort.SessionOptions(); o.intra_op_num_threads = a.threads; o.inter_op_num_threads = 1
    talker = ort.InferenceSession(str(md / "talker.onnx"), o, providers=["CPUExecutionProvider"])
    audio = ort.InferenceSession(str(md / "audio.onnx"), o, providers=["CPUExecutionProvider"])
    pcm = pcm16k(a.wav)
    t0 = time.perf_counter(); emb = smooth_audio(audio.run(None, {"pcm": pcm[None, None]})[0][0]); audio_ms = (time.perf_counter() - t0) * 1000
    base = np.load(a.base_npz); frames = read_frames(a.base_mp4)
    matrices, shapes = base["M"], base["shape"]
    nb = min(len(frames), len(matrices)); geo = meta["geometry"]
    masks = [low_mask(shapes[k], geo)[None, None] for k in range(nb)]
    box = tuple(meta["mbox"])
    n = int(np.ceil(len(pcm) / 16000 * a.fps))
    h, w = frames[0].shape[:2]
    face = None
    if a.face:
        rest = (base["still_pts"] - base["crop_origin"]) * base["crop_scale"]
        spec = jaw_model(read_model(a.face, md, base), rest)
        face = Face(spec, (w, h))
        strength = envelope(pcm)
        idle = audio.run(None, {"pcm": np.zeros((1, 1, 16000), np.float32)})[0][0, :, 50]
        drops = jaw_track(spec, emb, idle, strength)
    tmp = Path(a.out).with_suffix(".video.mp4")
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", str(a.fps),
                            "-i", "-", "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", str(tmp)], stdin=subprocess.PIPE)
    times = []
    for t in range(n):
        k = base_index(a.start + t, nb, a.pingpong)
        frame = frames[k]; M = matrices[k]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        crop = cv2.warpAffine(rgb, M, (256, 256), flags=cv2.INTER_AREA if M[0, 0] < 1 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        crop = crop.astype(np.float32).transpose(2, 0, 1)[None] / 255
        j = int(np.clip(round((t / a.fps + a.lead) * 100), 0, emb.shape[1] - 1))
        s = time.perf_counter()
        rgba, mouth = talker.run(None, {"base": crop, "mask": masks[k], "audio": emb[:, j][None]})
        times.append((time.perf_counter() - s) * 1000)
        comp = frame
        if face:
            comp = face.warp(frame, M, drops[j])
            gain = strength[min(j, len(strength) - 1)]
            corners = shapes[k, [0, 10]] * 2 - box[:2]
            mouth[0, 3] *= lip_matte(mouth.shape[-2:], corners, drops[j] * 2, gain)
            rgba = None
        enc.stdin.write(composite(comp, M, box, mouth, rgba).tobytes())
    enc.stdin.close(); enc.wait()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-i", str(a.wav), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-c:a", "aac", "-shortest", str(a.out)], check=True)
    tmp.unlink()
    ts = np.array(times)
    print(json.dumps({"out": a.out, "frames": n, "threads": a.threads, "audio_ms": round(audio_ms, 1),
                      "frame_ms_median": round(float(np.median(ts)), 1), "frame_ms_p95": round(float(np.percentile(ts, 95)), 1)}))


if __name__ == "__main__":
    main()
