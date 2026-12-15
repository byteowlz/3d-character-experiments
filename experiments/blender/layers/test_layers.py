"""Small tests independent of bpy. The Blender reload suite tests real geometry."""
import unittest

import numpy as np

from geometry import section
from sculpt import projection
from sculpt import Surface, fade


class StudioTest(unittest.TestCase):
    def test_reverse_fade(self):
        values = np.array([-1, 0, 1, 2, 3])
        np.testing.assert_array_equal(fade(values, 2, 0), [1, 1, .5, 0, 0])

    def test_paired_displacement(self):
        points = np.array([[-12., 1, 2], [12., 1, 2], [0., 1, 2]])
        layer = Surface(points)
        layer.bilateral((12, 1, 2), (3, 3, 3), (2, 3, 4))
        np.testing.assert_allclose(layer.delta[0], layer.delta[1] * [-1, 1, 1])
        self.assertEqual(layer.delta[2, 0], 0)

    def test_contour(self):
        points = np.array([[x, 0., 0.] for x in range(6)])
        layer = Surface(points)
        knots = [(1, 0, 0, 1, 0), (3, 0, 0, 1, 1), (4, 0, 0, 1, 0)]
        layer.ribbon(knots, (0, 1, 0))
        self.assertEqual(layer.delta[3, 1], 1)
        self.assertEqual(layer.delta[5, 1], 0)
        with self.assertRaises(ValueError):
            layer.ribbon(knots[::-1], (0, 1, 0))

    def test_blending_preserves_translation(self):
        points = np.array([[0., 0, 0], [1, 2, 3], [4, -5, 9], [10, 7, 23]])
        layer = Surface(points)
        layer.current = points + [1, -3, 4]
        layer.blend_forms(5, np.ones(len(points)))
        np.testing.assert_allclose(layer.delta, 0, atol=1e-12)

    def test_local_control(self):
        points = np.array([[0., 41, -35], [0, 41, -52], [16, 40, -36],
                           [0, 23, -35], [0, 40, -15], [2, -60, -35]])
        layer = Surface(points)
        layer.current = points
        projection(layer)
        np.testing.assert_array_equal(layer.delta[0], [0, 3, 0])
        np.testing.assert_array_equal(layer.delta[1:], 0)

    def test_plane_intersection(self):
        p = np.array([[-1., 0, 0], [1, 2, 4], [2, 0, 1]])
        edges = np.array([[0, 1], [1, 2]])
        np.testing.assert_array_equal(section(p, edges, 0), [[0, 1, 2]])


if __name__ == '__main__':
    unittest.main()
