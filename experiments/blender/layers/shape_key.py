"""Add an editable, initially muted sculpt layer to one local mesh in Blender."""
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sculpt import Surface  # noqa: E402


def layer(obj, center, radii, move):
    if obj.type != "MESH" or obj.mode != "OBJECT":
        raise ValueError("Select an object-mode mesh")
    if min(radii) <= 0 or not np.isfinite([center, radii, move]).all():
        raise ValueError("Use finite local coordinates and positive radii")
    keys = obj.data.shape_keys
    if keys and not keys.use_relative:
        raise ValueError("Relative keys required")
    base = keys.reference_key if keys else obj.shape_key_add(name="Basis")
    points = np.empty(3 * len(base.data), dtype=np.float32)
    base.data.foreach_get("co", points)
    brush = Surface(points.reshape(-1, 3).astype(float))
    brush.grab(center, radii, move)
    peak = np.linalg.norm(brush.delta, axis=1).max()
    if not peak:
        raise ValueError("Brush missed the mesh or displacement was zero")
    key = obj.shape_key_add(name="Local edit", from_mix=False)
    key.data.foreach_set("co", (brush.base + brush.delta).astype(np.float32).ravel())
    key.value = 0.0
    return key, peak


if __name__ == "__main__":
    name, path, *values = sys.argv[sys.argv.index("--") + 1:]
    out = Path(path).resolve()
    if out.exists() or out.suffix != ".blend":
        raise ValueError("Choose a new .blend output")
    center, radii, move = np.array(values, dtype=float).reshape(3, 3)
    key, peak = layer(bpy.data.objects[name], center, radii, move)
    print(key.name, "peak displacement", peak)
    if "FINISHED" not in bpy.ops.wm.save_as_mainfile(filepath=str(out), copy=True):
        raise RuntimeError("Save failed")
