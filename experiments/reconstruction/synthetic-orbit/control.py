# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=1.26"]
# ///
"""Robust triangulation and a counterexample: reversing a symmetric orbit flips depth."""

import numpy as np


def project(P, x):
    a = np.einsum("nij,mj->nmi", P[:, :, :3], x) + P[:, None, :, 3]
    return a[:, :, :2] / a[:, :, 2:]


def solve(P, xy, weights):
    A = xy[:, :, :, None] * P[:, None, 2:, :] - P[:, None, :2, :]
    A = A * np.sqrt(weights)[:, :, None, None]
    A = A.transpose(1, 0, 2, 3).reshape(xy.shape[1], -1, 4)
    _, _, v = np.linalg.svd(A, full_matrices=False)
    return v[:, -1, :3] / v[:, -1, 3:]


def robust(P, xy):
    w = np.ones(xy.shape[:2])
    for delta in [50, 16, 6, 3, 3, 3]:
        X = solve(P, xy, w)
        err = np.linalg.norm(project(P, X) - xy, axis=2)
        w = 1 / (1 + (err / delta) ** 2)
    return X, err


def cameras():
    # Orthographic yaw sweep. Reversing the camera order is exactly equivalent
    # to reflecting the relief z -> -z. Pixel fit cannot disambiguate these.
    angles = np.radians(np.arange(-48, 49, 4))
    P = np.array(
        [[[np.cos(a), 0, np.sin(a), 320], [0, 1, 0, 320], [0, 0, 0, 1]] for a in angles]
    )
    # Condition the homogeneous solve: object coordinates near unit scale,
    # report errors in the original units (one unit per pixel at yaw zero).
    P[:, :, :3] *= 60
    return P


def check():
    rng = np.random.default_rng(42)
    xyz = rng.uniform(-60, 60, (478, 3))
    views = cameras()
    obs = project(views, xyz / 60)
    clean, _ = robust(views, obs)
    np.testing.assert_allclose(clean * 60, xyz, atol=1e-7)
    obs[4] += [70, -90]
    recovered, _ = robust(views, obs)
    reverse, residual = robust(views, obs[::-1])

    def median(p):
        return np.median(np.linalg.norm(p * 60 - xyz, axis=1))

    np.testing.assert_allclose(reverse, recovered * [1, 1, -1], atol=1e-6)
    corr = np.corrcoef(reverse[:, 2], xyz[:, 2])[0, 1]
    if not (
        median(recovered) < 0.2
        and median(reverse) > 40
        and corr < -0.99
        and np.median(residual) < 0.2
    ):
        raise AssertionError("Control no longer exposes the sign ambiguity")
    print(
        f"Median position error: {median(recovered):.3f} vs reversed {median(reverse):.3f} units"
    )
    print(
        f"Reversed: median projection error {np.median(residual):.3f} px; depth correlation {corr:.3f}"
    )


if __name__ == "__main__":
    check()
