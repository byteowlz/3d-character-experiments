"""Shared geometry for the mouth network: canonical mouth crop, masks and the lip-outline condition image.

Every frame is mapped to the character still with a similarity transform fitted on stable landmarks (eyes, brows,
forehead, nose bridge; never mouth or jaw), then a fixed square around the still's mouth is cropped. In that crop the
mouth always sits in the same place, so the network learns appearance, not position. The same transform, inverted,
pastes the painted mouth back into a base frame, so the mouth is drawn exactly where that frame's face is.
"""
from __future__ import annotations

import cv2
import mediapipe as mp
import numpy as np

ALIGN = [33, 133, 362, 263, 168, 6, 197, 195, 10, 151, 9, 70, 300, 105, 334, 234, 454, 127, 356]
OUTER = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
INNER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]
JAW = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]
SHAPE_IDS = OUTER + INNER + JAW            # the landmarks that describe a mouth shape (53 points)


def detector(task: str):
    o = mp.tasks.vision.FaceLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=task),
                                              running_mode=mp.tasks.vision.RunningMode.IMAGE, num_faces=1)
    return mp.tasks.vision.FaceLandmarker.create_from_options(o)


def points(det, rgb):
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    if not r.face_landmarks:
        return None
    h, w = rgb.shape[:2]
    return np.array([[p.x * w, p.y * h] for p in r.face_landmarks[0]], np.float32)


def read(path):
    cap = cv2.VideoCapture(str(path)); out = []
    while True:
        ok, f = cap.read()
        if not ok:
            return out
        out.append(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))


class Crop:
    """Canonical mouth crop defined on the still's landmarks."""

    def __init__(self, still_pts: np.ndarray, res: int = 160, side: float = 2.6, drop: float = 0.35):
        self.ps, self.res = still_pts, res
        self.w0 = float(np.linalg.norm(still_pts[291] - still_pts[61]))
        c = still_pts[OUTER].mean(0) + np.array([0.0, drop * self.w0])
        s = side * self.w0
        self.origin, self.scale = c - s / 2, res / s          # still px -> crop px: (x - origin) * scale

    def frame_to_still(self, pts):
        M, _ = cv2.estimateAffinePartial2D(pts[ALIGN], self.ps[ALIGN], method=cv2.LMEDS)
        return M

    def frame_to_crop(self, M_still):
        S = np.array([[self.scale, 0, -self.origin[0] * self.scale], [0, self.scale, -self.origin[1] * self.scale], [0, 0, 1]])
        return (S @ np.vstack([M_still, [0, 0, 1]]))[:2].astype(np.float32)

    def crop(self, img, M_crop):
        return cv2.warpAffine(img, M_crop, (self.res, self.res), flags=cv2.INTER_AREA if M_crop[0, 0] < 1 else cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_REFLECT)

    @staticmethod
    def apply(M, pts):
        return pts @ M[:, :2].T + M[:, 2]

    def mask(self) -> np.ndarray:
        """Soft mask of the region the network repaints: below the nose base, lips, chin and jaw; float [res,res]."""
        r = self.res
        nose_y = (self.ps[2, 1] - self.origin[1]) * self.scale + 0.12 * self.w0 * self.scale
        yy, xx = np.mgrid[0:r, 0:r].astype(np.float32)
        ell = ((xx - r * 0.5) / (r * 0.47)) ** 2 + ((yy - r * 0.62) / (r * 0.52)) ** 2
        m = np.clip((1.0 - ell) / 0.25, 0, 1) * np.clip((yy - nose_y) / (0.06 * r), 0, 1)
        edge = np.minimum.reduce([xx, r - 1 - xx, r - 1 - yy]) / (0.08 * r)   # fade out before the crop border
        return (m * np.clip(edge, 0, 1)).astype(np.float32)


def condition(shape_crop: np.ndarray, res: int) -> np.ndarray:
    """Lip-outline image from the 53 shape landmarks in crop coords: outer lip line, filled mouth opening, jaw line."""
    out = np.zeros((res, res, 3), np.uint8)
    q = np.round(shape_crop * 4).astype(np.int32)        # 2 bits of sub-pixel precision
    o, i, j = q[:20], q[20:40], q[40:]
    c0 = np.zeros((res, res), np.uint8); cv2.polylines(c0, [o], True, 255, 2, cv2.LINE_AA, 2)
    c1 = np.zeros((res, res), np.uint8); cv2.fillPoly(c1, [i], 255, cv2.LINE_AA, 2)
    c2 = np.zeros((res, res), np.uint8); cv2.polylines(c2, [j], False, 255, 2, cv2.LINE_AA, 2)
    out[..., 0], out[..., 1], out[..., 2] = c0, c1, c2
    return out
