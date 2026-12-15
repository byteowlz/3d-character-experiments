"""Numerical screens for the editable surface. All distances in millimetres."""
from hashlib import sha256

import numpy as np


def digest(array):
    return sha256(np.ascontiguousarray(array, dtype='<f8').tobytes()).hexdigest()


def section(p, edges, x):
    """Where the editable mesh edges cross an eye's sagittal slice."""
    a, b = edges.T
    dx = p[:, 0] - x
    hit = (dx[a] >= 0) != (dx[b] >= 0)
    a, b = a[hit], b[hit]
    t = dx[a] / (dx[a] - dx[b])
    return p[a] + t[:, None] * (p[b] - p[a])


def lid_test(p, edges, center, radius):
    """Gross globe seating near the central aperture of this neutral.

    Measure the inner and outer extents of a 1.3 mm band near each rim.
    A small overlap of the shell with the sphere closes the visual joint.
    This ignores the small corneal relief, tear ducts and canthi.
    """
    samples = []
    for dx in (-6, -3, 0, 3, 6):
        cut = section(p, edges, center[0] + dx)
        eye = cut[(cut[:, 1] > 0) & (abs(cut[:, 2]) < 12)]
        sample = dict(offset=dx)
        for label, direction in [('upper', 1), ('lower', -1)]:
            side = eye[direction * eye[:, 2] > .35]
            if not len(side):
                return dict(passed=False, samples=samples, missing=label)
            tip = (direction * side[:, 2]).min()
            rim = side[direction * side[:, 2] < tip + 1.3]
            gaps = np.linalg.norm(rim - center, axis=1) - radius
            sample[label] = dict(z=float(direction * tip),
                                 inner=float(gaps.min()), outer=float(gaps.max()))
        span = sample['upper']['z'] - sample['lower']['z']
        sample['passed'] = 5 < span < 13 and all(
            -2 < sample[label]['inner'] < .45 and sample[label]['outer'] > .4
            for label in ('upper', 'lower')
        )
        samples.append(sample)
    return dict(passed=all(s['passed'] for s in samples), samples=samples)


def surface_report(base, p, edges):
    """Compare local differential coordinates of corresponding vertices."""
    a, b = edges.T
    src, dst = np.r_[a, b], np.r_[b, a]
    degree = np.bincount(dst, minlength=len(p)).clip(min=1)

    def differential(points):
        mean = [np.bincount(dst, col[src], minlength=len(p)) / degree
                for col in points.T]
        return points - np.column_stack(mean)

    u, d, z = p.T
    u = abs(u)
    regions = dict(
        ear=(u > 69) & (d < -60) & (d > -107) & (abs(z+18) < 33),
        lids=(abs(u-31) < 15) & (d > 3) & (abs(z) < 10),
        nose=(u < 17) & (d > 24) & (abs(z+33) < 14),
        mouth=(u < 26) & (d > 17) & (abs(z+66) < 10),
        cheek=(abs(u-39) < 14) & (d > 2) & (abs(z+33) < 14),
    )
    before, after = differential(base), differential(p)
    local = {}
    for name, mask in regions.items():
        x, y = before[mask], after[mask]
        local[name] = dict(
            count=int(mask.sum()),
            initial_rms=float(np.linalg.norm(x) / np.sqrt(len(x))),
            final_rms=float(np.linalg.norm(y) / np.sqrt(len(y))),
            cosine=float((x*y).sum() / (np.linalg.norm(x) * np.linalg.norm(y))),
        )
    motion = np.linalg.norm(p-base, axis=1)
    stretch = (np.linalg.norm(p[a]-p[b], axis=1)
               / np.linalg.norm(base[a]-base[b], axis=1))
    return dict(vertices=len(p), edges=len(edges), head=digest(p), base=digest(base),
                movement_mm_min_median_max=np.percentile(motion, [0, 50, 100]).tolist(),
                edge_ratio_min_median_max=np.percentile(stretch, [0, 50, 100]).tolist(),
                local=local)
