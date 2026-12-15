# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["opencv-python-headless==4.11.0.86", "numpy<2.3"]  # same decoder as prep.py (mediapipe pin)
# ///
"""Choose the fixed reference mouths for one character and cut them at both scales.

    uv run pick_refs.py DATA_DIR OUT.npz [--n 12] [--holdout a,b] [--margin 40]

STAR-like: within each mouth-opening band keep the sharper half, then farthest-point sampling over (opening, width,
teeth, cavity) weighted by sharpness, starting from the sharpest closed mouth. The 2x mouth crops (with a margin for
the flow) are re-cut from the source clips so their detail is the original's.
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

from geom import hr_crop


def features(x, s, w0):
    inner = np.round(s[20:40]).astype(np.int32)
    m = np.zeros(x.shape[:2], np.uint8); cv2.fillPoly(m, [inner], 1)
    gray = cv2.cvtColor(x, cv2.COLOR_RGB2GRAY).astype(np.float32); hsv = cv2.cvtColor(x, cv2.COLOR_RGB2HSV)
    area = max(1, m.sum())
    teeth = float(((gray > 150) & (hsv[..., 1] < 70) & (m > 0)).sum() / area)
    cavity = float(((gray < 60) & (m > 0)).sum() / area)
    x0, y0 = np.maximum(s[:20].min(0).astype(int) - 6, 0); x1, y1 = s[:20].max(0).astype(int) + 6
    sharp = float(cv2.Laplacian(gray[y0:y1, x0:x1], cv2.CV_32F).var())
    return np.array([(s[25, 1] - s[35, 1]) / w0, np.linalg.norm(s[10] - s[0]) / w0, teeth, cavity]), sharp


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("data"); ap.add_argument("out")
    ap.add_argument("--n", type=int, default=12); ap.add_argument("--holdout", default=""); ap.add_argument("--margin", type=int, default=40)
    a = ap.parse_args(); hold = set(filter(None, a.holdout.split(",")))
    rows, feats, sharp = [], [], []
    for f in sorted(Path(a.data).glob("*.npz")):
        if f.stem in hold:
            continue
        d = np.load(f); w0 = 256 / 2.6
        for k in range(0, len(d["x"]), 2):
            fe, sh = features(d["x"][k], d["shape"][k], w0); feats.append(fe); sharp.append(sh); rows.append((f, k))
    feats = np.array(feats); sharp = np.array(sharp)
    z = (feats - feats.mean(0)) / (feats.std(0) + 1e-6)
    bins = np.digitize(feats[:, 0], np.quantile(feats[:, 0], np.linspace(0, 1, 9)[1:-1]))
    keep = np.zeros(len(feats), bool)
    for b in np.unique(bins):
        ix = np.flatnonzero(bins == b); keep[ix[sharp[ix] >= np.median(sharp[ix])]] = True
    cand = np.flatnonzero(keep)
    closed = cand[np.argsort(feats[cand, 0])[: max(5, len(cand) // 50)]]
    chosen = [int(closed[np.argmax(sharp[closed])])]
    sn = (sharp - sharp.min()) / (np.ptp(sharp) + 1e-6)
    while len(chosen) < a.n:
        dist = np.min(np.linalg.norm(z[cand, None] - z[chosen][None], axis=2), 1) * (0.6 + 0.4 * sn[cand])
        chosen.append(int(cand[np.argmax(dist)]))
    refs, refs_hr, src = [], [], []
    for j in chosen:
        f, k = rows[j]; d = np.load(f); box = tuple(int(v) for v in d["mbox"])
        cap = cv2.VideoCapture(str(d["source"]))
        for _ in range(int(d["frame"][k]) + 1):  # sequential decode: exact frame, no keyframe seek
            ok, bgr = cap.read()
        cap.release()
        if not ok:
            raise RuntimeError(f"cannot read {d['source']} frame {d['frame'][k]}")
        img = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        refs.append(d["x"][k]); refs_hr.append(hr_crop(img, d["M"][k], box, a.margin)); src.append(f"{f.stem}:{k}")
    np.savez(a.out, refs=np.stack(refs), refs_hr=np.stack(refs_hr), src=np.array(src), mbox=np.array(box), margin=a.margin)
    cv2.imwrite(str(Path(a.out).with_suffix(".jpg")), cv2.cvtColor(np.concatenate(refs_hr, 1), cv2.COLOR_RGB2BGR))
    print(json.dumps({"refs": src, "hr": list(refs_hr[0].shape), "candidates": int(len(cand))}))


if __name__ == "__main__":
    main()
