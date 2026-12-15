"""Synthetic checks of the neutral-base fit, guardrails and idle playback."""
import hashlib
import json
import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from face import Face, envelope, jaw_model, jaw_track, lip_matte, read_model
from train_face import HEIGHT, WIDTH, canonical, field_basis, fit, training_paths


class FaceTests(unittest.TestCase):
    def test_only_training_ids(self):
        rows = [dict(id="a", split="test"), dict(id="b", split="train"), dict(id="c", split="dev")]
        self.assertEqual(training_paths(rows, Path(".")), [Path("b.mp4")])
        with self.assertRaises(ValueError):
            training_paths(rows + [dict(id="a", split="train")], Path("."))

    def test_pose_is_not_speech(self):
        rest = np.random.default_rng(42).uniform(-80, 200, (478, 2))
        m = cv2.getRotationMatrix2D((40, 100), 13, 1.1)
        posed = rest @ m[:, :2].T + m[:, 2]
        np.testing.assert_allclose(canonical(posed, rest), rest, atol=1e-6)

    def test_fit_moves_chin_not_eyes(self):
        rest = np.full((478, 2), [128., 96.])
        rest[152] = [128, 176]
        rest[33] = [48, -24]
        x = np.random.default_rng(3).normal(size=(250, 128))
        targets = np.zeros((len(x), 478, 2))
        targets[:, 152, 1] = x[:, 0] * 8
        targets[:, 33, 1] = x[:, 0] * 2
        w, basis = fit(x, targets.reshape(len(x), -1))
        fields = field_basis(rest, basis)
        motion = (w[0] @ fields.reshape(len(basis), -1)).reshape(HEIGHT, WIDTH, 2)
        self.assertGreater(motion[40, 20, 1], 6)
        np.testing.assert_array_equal(motion[15, 10], 0)
        np.testing.assert_array_equal(motion[[0, -1]], 0)


class LipMatteTests(unittest.TestCase):
    def test_keep_folds_and_cover_resting_lips(self):
        corners = np.array([[30, 50], [130, 50]])
        closed = lip_matte((130, 160), corners, 0, 1)
        opened = lip_matte((130, 160), corners, 16, 1)
        np.testing.assert_array_equal(closed[50, [15, 145]], 0)
        np.testing.assert_array_equal(opened[:, :16], 0)
        np.testing.assert_array_equal(closed[50, 30:131], 1)
        np.testing.assert_array_equal(closed[:55], opened[:55])
        self.assertEqual(closed[92, 80], 0)
        self.assertEqual(opened[92, 80], 1)
        self.assertTrue(0 < closed[50, 24] < 1)

    def test_follow_the_tilt_without_ghosting(self):
        corners = np.array([[30, 60], [130, 40]])
        full = lip_matte((130, 160), corners, 0, 1)
        self.assertGreater(full[69, 30], full[69, 130])
        np.testing.assert_array_equal(lip_matte(full.shape, corners, 0, 0), 0)
        self.assertEqual(lip_matte(full.shape, corners, 0, .38)[55, 80], 1)
        np.testing.assert_array_equal(lip_matte(full.shape, corners, 0, .125), 0)


class JawPlaybackTests(unittest.TestCase):
    def test_speech_can_only_move_the_jaw(self):
        # Even a fit predicting downward and sideways motion everywhere must
        # leave the head, nose, cheekbones and silhouette anchors alone.
        rest = np.zeros((478, 2))
        rest[61], rest[291], rest[152] = [78, 90], [178, 90], [128, 176]
        spec = dict(width=WIDTH, height=HEIGHT, step=8, origin=[-32, -144], rank=1,
                    weights=[1]*128, fields=[1]*(WIDTH * HEIGHT * 2))
        model = jaw_model(spec, rest)
        field = np.array(model["fields"]).reshape(HEIGHT, WIDTH, 2)
        np.testing.assert_array_equal(field[:, :, 0], 0)
        np.testing.assert_array_equal(field[:29], 0)
        np.testing.assert_array_equal(field[:, :8], 0)
        self.assertAlmostEqual(field[40, 20, 1], 1)
        self.assertTrue(np.all(field[:, :, 1] >= 0))

    def test_fast_fluctuations_do_not_rattle_the_jaw(self):
        audio = np.zeros((128, 100))
        audio[0, ::2] = 100
        activity = np.ones(100)
        activity[70:] = 0
        spec = dict(weights=[1]*128, limit=17)
        track = jaw_track(spec, audio, np.zeros(128), activity)
        self.assertLess(np.ptp(track[20:50]), 0.1)
        self.assertTrue(np.all((track >= 0) & (track <= 17)))
        self.assertGreater(track[30], 5)
        np.testing.assert_array_equal(track[70:], 0)

    def test_idle_identity_and_gate(self):
        pcm = np.zeros(16000, np.float32)
        pcm[8000:8160] = 0.1
        level = envelope(pcm)
        np.testing.assert_array_equal(level[[0, 38, 42, 50, 58, 62, 99]], [0, 0, .5, 1, .5, 0, 0])
        spec = dict(width=5, height=5, origin=[0, 0], rank=1, step=8, weights=[1]*128, fields=[1]*50)
        image = np.random.default_rng(3).integers(0, 256, (32, 32, 3), dtype=np.uint8)
        out = Face(spec, (32, 32)).warp(image, np.eye(2, 3, dtype=np.float32), 0)
        np.testing.assert_array_equal(out, image)

    def test_reject_talking_base_and_wrong_encoder(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            (folder / "audio.onnx").write_bytes(b"fixture")
            model = folder / "face.json"
            model.write_text(json.dumps({"encoder_sha256": hashlib.sha256(b"fixture").hexdigest()}))
            base = {"shape": np.zeros((4, 53, 2))}
            read_model(model, folder, base)
            base["shape"][:, 25, 1] = 8
            with self.assertRaisesRegex(ValueError, "closed-mouth"):
                read_model(model, folder, base)
            (folder / "audio.onnx").write_bytes(b"other")
            with self.assertRaisesRegex(ValueError, "encoder"):
                read_model(model, folder, base)


if __name__ == "__main__":
    unittest.main()
