# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = ["mediapipe==0.10.21", "numpy"]
# ///
"""Detect MediaPipe face landmarks on one portrait; write pixel landmarks and the iBUG-68 subset as JSON."""
import json
import sys

import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.core.base_options import BaseOptions

# Commonly used MediaPipe-478 to iBUG-68 correspondence (jaw 0-16, brows 17-26, nose 27-35, eyes 36-47, lips 48-67).
MP68 = [162, 234, 93, 58, 172, 136, 149, 148, 152, 377, 378, 365, 397, 288, 323, 454, 389,
        71, 63, 105, 66, 107, 336, 296, 334, 293, 301,
        168, 197, 5, 4, 75, 97, 2, 326, 305,
        33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380,
        61, 39, 37, 0, 267, 269, 291, 405, 314, 17, 84, 181,
        78, 82, 13, 312, 308, 317, 14, 87]

model, image_path, out = sys.argv[1:]
options = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=model), num_faces=1,
                                       output_face_blendshapes=True, output_facial_transformation_matrixes=True)
with vision.FaceLandmarker.create_from_options(options) as detector:
    image = mp.Image.create_from_file(image_path)
    result = detector.detect(image)
if len(result.face_landmarks) != 1:
    raise SystemExit('expected exactly one face')
w, h = image.width, image.height
pts = np.array([[p.x * w, p.y * h, p.z * w] for p in result.face_landmarks[0]])
json.dump({'width': w, 'height': h, 'mp': pts.tolist(), 'ibug68': pts[MP68].tolist(),
           'blendshapes': {c.category_name: c.score for c in result.face_blendshapes[0]},
           'matrix': np.asarray(result.facial_transformation_matrixes[0]).tolist()}, open(out, 'w'))
print(json.dumps({'points': len(pts), 'jawOpen': round(result.face_blendshapes[0][25].score, 3)}))
