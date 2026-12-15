"""Crop geometry shared by prep, reference picking and renderers (no MediaPipe import)."""
import cv2
import numpy as np


def hr_matrix(m, box, margin=0):
    """frame -> 2x mouth-box crop matrix from a frame -> canonical crop matrix."""
    m2 = np.asarray(m, np.float64) * 2.0
    m2[0, 2] -= box[0] - margin; m2[1, 2] -= box[1] - margin
    return m2.astype(np.float32)


def hr_crop(img, m, box, margin=0):
    size = (box[2] - box[0] + 2 * margin, box[3] - box[1] + 2 * margin)
    return cv2.warpAffine(img, hr_matrix(m, box, margin), size, flags=cv2.INTER_AREA if m[0, 0] * 2 < 1 else cv2.INTER_CUBIC,
                          borderMode=cv2.BORDER_REPLICATE)
