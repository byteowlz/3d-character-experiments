"""Synthetic motion regressions; no videos, model weights or detector task needed."""
import unittest

import cv2
import numpy as np

import prep


class MotionTest(unittest.TestCase):
    def setUp(self):
        points = np.random.default_rng(42).uniform(30, 200, (478, 2))
        points[61], points[291] = (80, 95), (176, 95)
        points[1] = (128, 45)
        points[prep.C.OUTER[1:10] + prep.C.OUTER[11:]] = (128, 95)
        self.crop = prep.C.Crop(points, 256)

    def test_known_pose(self):
        m = cv2.getRotationMatrix2D((120, 110), 12, 1.07)
        src = self.crop.apply(cv2.invertAffineTransform(m), self.crop.ps)
        np.testing.assert_allclose(prep.stable_matrices(self.crop, [src])[0], self.crop.frame_to_crop(m), atol=1e-5)

    def test_noisy_marks_and_fast_real_motion(self):
        # A stationary textured face jerks right and back. The measured landmarks
        # also alternate left/right. The paste should follow the former only.
        img = np.random.default_rng(7).integers(0, 256, (256, 256, 3), dtype=np.uint8)
        shifts = [0] * 8 + [5, 6, 4] + [0] * 8
        frames = [np.roll(img, x, axis=1) for x in shifts]
        points = [self.crop.ps + [x + (-1) ** i * 2, 0] for i, x in enumerate(shifts)]
        matrices = prep.base_matrices(self.crop, points, frames)
        nose = [self.crop.apply(m, self.crop.ps[1] + [x, 0]) for x, m in zip(shifts, matrices)]
        self.assertLess(np.ptp(nose, axis=0).max(), 1.0)

    def test_no_texture_falls_back_to_landmarks(self):
        frames = [np.zeros((256, 256, 3), np.uint8)] * 4
        points = [self.crop.ps] * len(frames)
        np.testing.assert_allclose(prep.base_matrices(self.crop, points, frames), prep.stable_matrices(self.crop, points))


if __name__ == "__main__":
    unittest.main()
