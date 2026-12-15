"""Per-frame lower-face mask in crop coordinates.

Top edge and mouth-corner extent come from the character still (the crop is aligned on the upper face, so the nose
does not move in crop coordinates); sides and bottom follow that frame's own jaw landmarks, pulled inward, so the
silhouette against hair, background and neck always comes from the base frame. Below the chin the mask extends past
the jaw to leave room for the chin to drop when the mouth opens. Shape indices follow common.SHAPE_IDS
(0-19 outer lips, 20-39 inner lips, 40-52 jaw 172..397).
"""
import cv2
import numpy as np

LOW = 64  # masks travel at quarter resolution and are upsampled inside the model


def still_geometry(still_pts, origin, scale):
    p = (np.asarray(still_pts, np.float64) - origin) * scale
    w = float(np.linalg.norm(p[291] - p[61]))
    return {"w": w, "top": float(p[2, 1] + 0.10 * w), "xl": float(p[61, 0] - 0.30 * w), "xr": float(p[291, 0] + 0.30 * w),
            "mouth": ((p[61] + p[291]) / 2).tolist()}


def mask_poly(shape, g):
    jaw = np.asarray(shape, np.float64)[40:53]; c = jaw.mean(0); w = g["w"]
    pts = [(g["xl"], g["top"]), (g["xr"], g["top"])]
    half = max(1.0, np.ptp(jaw[:, 0]) / 2)
    for p in jaw:
        side = min(1.0, abs(p[0] - c[0]) / half)
        q = p + (c - p) * (0.08 + 0.16 * side)
        pts.append(q); pts.append(q + np.array([0.0, 0.30 * w * (1 - side) ** 2]))
    return cv2.convexHull(np.round(np.array(pts) * 8).astype(np.int32))  # 3 bits subpixel


def soft_mask(shape, g, res=256, feather=12.0):
    hard = np.zeros((res, res), np.uint8)
    cv2.fillConvexPoly(hard, mask_poly(shape, g), 1, cv2.LINE_8, 3)
    return np.clip(cv2.distanceTransform(hard, cv2.DIST_L2, 5) / feather, 0, 1).astype(np.float32)


def low_mask(shape, g, res=256):
    return cv2.resize(soft_mask(shape, g, res), (res // 4, res // 4), interpolation=cv2.INTER_AREA)
