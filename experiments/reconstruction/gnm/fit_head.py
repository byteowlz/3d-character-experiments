# /// script
# requires-python = ">=3.13,<3.14"
# dependencies = ["google-gnm @ git+https://github.com/google/GNM@fbd500bf0e483244f99464864b3daaf2cdecec28", "opencv-python", "scipy", "numpy"]
# ///
"""Fit Google GNM Head (Apache-2.0) to a portrait and its generated views; bake textures, mouth and hair volume.

Usage: uv run fit_head.py OUT_DIR FRONT_LM FRONT_IMG OPEN_LM OPEN_IMG [VIEW_LM VIEW_IMG ...]
- identity from the frontal image; pose-only fits for extra views; pose + lower-face expression for the open-mouth image
- soft backdrop matte, multi-band blending of views, pull-push hole filling and UV island padding
- teeth/tongue colours sampled from the open-mouth image where visible between the lips; scalp pushed out to the hair outline
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from gnm.shape import gnm_numpy, semantic_sampler as ss

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
front_lm, front_img, open_lm, open_img = sys.argv[2:6]
extra = list(zip(sys.argv[6::2], sys.argv[7::2]))
g = gnm_numpy.GNM.from_remote(version=gnm_numpy.GNMMajorVersion.V3, variant=gnm_numpy.GNMVariant.HEAD)
root = Path(gnm_numpy.__file__).parent
rows = [l.split() for l in (root / 'data/landmarks/head_sparse_68.txt').read_text().splitlines() if l.strip()]
lm_idx = np.array([[int(r[0]), int(r[2]), int(r[4])] for r in rows]); lm_w = np.array([[float(r[1]), float(r[3]), float(r[5])] for r in rows])
T = np.asarray(g.template_vertex_positions)
B = np.asarray(g.vertex_identity_basis); B = B if B.shape[0] == g.identity_dim else np.moveaxis(B, -1, 0)
E = np.asarray(g.expression_basis)                                   # [383, V, 3]
lower = np.array([n.startswith('lower_face') for n in g.expression_names])
K = 120
def bary_lm(V): return (V[lm_idx] * lm_w[..., None]).sum(1)
def landmarks(idv): return bary_lm(T + np.einsum('k,kvc->vc', idv, B[:K]))
E_lm = np.stack([bary_lm(E[i]) for i in np.where(lower)[0]])       # [150, 68, 3]
def project(p, P3): return p[3] * (P3 @ Rotation.from_rotvec(p[:3]).as_matrix().T)[:, :2] + p[4:6]
def target_of(lm):
    d = json.load(open(lm)); t = np.array(d['ibug68'])[:, :2].copy(); t[:, 1] = d['height'] - t[:, 1]; return t, d['height'], d
def init(t, L0):
    s0 = np.linalg.norm(t[45] - t[36]) / max(np.linalg.norm(L0[45, :2] - L0[36, :2]), 1e-6)
    return np.concatenate([[0, 0, 0, s0], t.mean(0) - s0 * L0[:, :2].mean(0)])
w68 = np.ones(68); w68[:17] = 0.7

t0, H0, _ = target_of(front_lm)
wf68 = w68.copy(); wf68[48:68] = 2.0   # the frontal fit sets the lip shape: weight the lip contour up
def r_front(p): return np.concatenate([((project(p, landmarks(p[6:])) - t0) * wf68[:, None]).ravel() / (H0 * .01), .6 * p[6:]])
p_front = least_squares(r_front, np.concatenate([init(t0, landmarks(np.zeros(K))), np.zeros(K)]), max_nfev=400).x
idv = np.zeros(g.identity_dim); idv[:K] = p_front[6:]
L = landmarks(p_front[6:])
# outward normals at the landmarks (from the fitted identity's mesh), to tell visible from hidden landmarks per view
_V = T + np.einsum('k,kvc->vc', p_front[6:], B[:K]); _tri = np.asarray(g.triangles); _n = np.zeros_like(_V)
_fn = np.cross(_V[_tri[:, 1]] - _V[_tri[:, 0]], _V[_tri[:, 2]] - _V[_tri[:, 0]])
for _c in range(3): np.add.at(_n, _tri[:, _c], _fn)
_n /= np.linalg.norm(_n, axis=1, keepdims=True) + 1e-12
lm_normals = (_n[lm_idx] * lm_w[..., None]).sum(1); lm_normals /= np.linalg.norm(lm_normals, axis=1, keepdims=True) + 1e-12
poses = []
MAX_VIEW_ERR = 0.012   # inner-landmark error as a share of the image height; worse views would smear the texture
for lm, img in extra:
    t, H, _ = target_of(lm); best = None
    # quarter, profile and low-angle views: start from several head turns and tilts, keep the best local optimum
    for yaw in (-1.5, -0.8, -0.4, 0.4, 0.8, 1.5):
        for tilt in (0.0, -0.45, 0.45):
            p0 = init(t, L); p0[1] = yaw; p0[0] = tilt
            f = least_squares(lambda p: ((project(p, L) - t) * w68[:, None]).ravel() / (H * .01), p0, max_nfev=300)
            if best is None or f.cost < best.cost: best = f
    # profiles: landmarks on the far side of the face are guesses by the detector; refit on the visible ones only
    vis = (lm_normals @ Rotation.from_rotvec(best.x[:3]).as_matrix().T)[:, 2] > 0.15
    if vis[17:].sum() >= 12 and not vis.all():
        wv = w68 * vis
        best = least_squares(lambda p: ((project(p, L) - t) * wv[:, None]).ravel() / (H * .01), best.x, max_nfev=300)
    inner = np.arange(68) >= 17
    err = float(np.linalg.norm(project(best.x, L) - t, axis=1)[inner & vis].mean()) / H
    if err > MAX_VIEW_ERR: print(json.dumps({'view_skipped': Path(img).name, 'inner_err': round(err, 4)})); continue
    poses.append((img, best.x, H))
# Open mouth: pose + lower-face expression, lips weighted up.
to, Ho, do = target_of(open_lm)
wo = np.ones(68); wo[:17] = 0.5; wo[48:68] = 2.0
nE = E_lm.shape[0]
def r_open(q):
    P3 = L + np.einsum('k,klc->lc', q[6:], E_lm)
    return np.concatenate([((project(q, P3) - to) * wo[:, None]).ravel() / (Ho * .01), 0.25 * q[6:]])
q = least_squares(r_open, np.concatenate([p_front[:6] * [1, 1, 1, Ho / H0, Ho / H0, Ho / H0], np.zeros(nE)]), max_nfev=500).x
e_open = np.zeros(g.expression_dim); e_open[lower] = q[6:]
eo = np.linalg.norm(project(q, L + np.einsum('k,klc->lc', q[6:], E_lm)) - to, axis=1)
print(json.dumps({'open_lip_mean_px': round(float(eo[48:].mean()), 2), 'extra_views': len(poses)}))

neutral = np.asarray(g(identity=idv[None]))[0]
opened = np.asarray(g(identity=idv[None], expression=e_open[None]))[0]
tri = np.asarray(g.triangles); tiles = np.asarray(g.triangle_udim_tiles); uvs = np.asarray(g.triangle_uvs_udim)

def person_matte(photo, soft=False):
    """Person vs studio backdrop: flood-fill the backdrop from the top and side edges (follows lighting gradients,
    stops at edges), limited to colours near the backdrop's. A flat colour threshold let shadowed backdrop beside the
    neck count as the person and painted light streaks onto the neck."""
    img = np.clip(photo, 0, 255).astype(np.uint8); h, w = img.shape[:2]
    ref = np.median(np.concatenate([img[:40, :40], img[:40, -40:]]).reshape(-1, 3).astype(np.float32), 0)
    near = np.linalg.norm(img.astype(np.float32) - ref, axis=2) < 48
    mask = np.zeros((h + 2, w + 2), np.uint8)
    seeds = [(x, 0) for x in range(0, w, 32)] + [(x, y) for y in range(0, int(h * 0.75), 32) for x in (0, w - 1)]
    for x, y in seeds:
        if near[y, x] and not mask[y + 1, x + 1]:
            cv2.floodFill(img, mask, (x, y), (0, 0, 0), (4, 4, 4), (4, 4, 4), 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8))
    backdrop = (mask[1:-1, 1:-1] > 0) & near
    backdrop = cv2.morphologyEx(backdrop.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) > 0
    person = (~backdrop).astype(np.float32)
    if not soft: return person
    return cv2.GaussianBlur(cv2.erode(person, np.ones((5, 5), np.uint8)), (0, 0), 2.0)

# ---- Hair volume (visual hull of the scalp): push scalp vertices outward until their silhouette matches the person
# matte in every view that sees them edge-on. Unconstrained scalp vertices are smoothed from their neighbours; the
# face and ears stay fixed. The textures are then baked onto the displaced head, so hair colour lands on hair volume.
def vgroup(n): return np.asarray(g.vertex_group_mask(n)).astype(bool)
skin_v = vgroup('skin')
face_v = np.zeros(len(neutral), bool)
for n in ['left_brow_region', 'middle_brow_region', 'right_brow_region', 'left_orbital_region', 'right_orbital_region', 'nose_region',
          'left_infraorbital_region', 'right_infraorbital_region', 'left_cheek_region', 'right_cheek_region', 'left_zygomatic_region',
          'right_zygomatic_region', 'upper_lip_region', 'lower_lip_region', 'chin_region', 'left_parotid_region', 'right_parotid_region', 'ears',
          'hockey_mask', 'eye_sockets', 'expression_basis_left_eye', 'expression_basis_right_eye']:
    face_v |= vgroup(n)
eye_y = float(L[36:48, 1].mean())
scalp = skin_v & ~face_v & (neutral[:, 1] > eye_y - 0.01)
vn = np.zeros_like(neutral)
fn = np.cross(neutral[tri[:, 1]] - neutral[tri[:, 0]], neutral[tri[:, 2]] - neutral[tri[:, 0]])
for c in range(3): np.add.at(vn, tri[:, c], fn)
vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
views_all = [(front_img, p_front[:6], H0)] + poses
cons_sum = np.zeros(len(neutral)); cons_n = np.zeros(len(neutral))
for img_path, p, H in views_all:
    photo = cv2.imread(img_path).astype(np.float32)
    person = person_matte(photo) > 0.5
    rot = Rotation.from_rotvec(p[:3]).as_matrix()
    cam = neutral @ rot.T; ncam = vn @ rot.T
    xy = p[3] * cam[:, :2] + p[4:6]; xy[:, 1] = H - xy[:, 1]
    d2 = ncam[:, :2] * [1, -1]; d2n = np.linalg.norm(d2, axis=1)
    edge = scalp & (np.abs(ncam[:, 2]) < 0.35) & (d2n > 0.5)
    hh, ww = person.shape
    for v in np.where(edge)[0]:
        u = d2[v] / d2n[v]; x, y = xy[v]; steps = 0
        if not (0 <= int(y) < hh and 0 <= int(x) < ww and person[int(y), int(x)]): continue
        while steps < 160:
            xi, yi = int(x + u[0] * (steps + 1)), int(y + u[1] * (steps + 1))
            if not (0 <= yi < hh and 0 <= xi < ww) or not person[yi, xi]: break
            steps += 1
        cons_sum[v] += steps / p[3] / d2n[v]; cons_n[v] += 1
known = cons_n > 0
d = np.where(known, cons_sum / np.maximum(cons_n, 1), 0.0)
d = np.minimum(d, 0.05)
nbr = [[] for _ in range(len(neutral))]
for a, b in ((0, 1), (1, 2), (2, 0)):
    for i, j in zip(tri[:, a], tri[:, b]): nbr[i].append(j); nbr[j].append(i)
nbr = [np.unique(x) for x in nbr]
fixed = known | ~scalp
for _ in range(300):
    nd = d.copy()
    for v in np.where(scalp & ~known)[0]: nd[v] = d[nbr[v]].mean()
    d = nd
# Soften the constraint noise itself, keep the hairline (face side) at zero.
for _ in range(20):
    nd = d.copy()
    for v in np.where(scalp)[0]: nd[v] = 0.5 * d[v] + 0.5 * d[nbr[v]].mean()
    d = np.where(scalp, nd, 0.0)
hair_d = d
neutral = neutral + vn * hair_d[:, None]; opened = opened + vn * hair_d[:, None]
print(json.dumps({'hair_constraints': int(known.sum()), 'hair_mm_p50_p90_max': np.round(np.percentile(hair_d[scalp] * 1000, [50, 90, 100]), 1).tolist()}))
S = 1024
def raster(tile):
    tri_id = np.full((S, S), -1, np.int32); bary = np.zeros((S, S, 3), np.float32); off = tile - 1001
    for k in np.where(tiles == tile)[0]:
        uv = (uvs[k] - [off, 0]) * S; uv[:, 1] = S - uv[:, 1]
        x0, y0 = np.maximum(np.floor(uv.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(uv.max(0)).astype(int), S - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        a, b, c = uv; m = np.array([[b[0]-a[0], c[0]-a[0]], [b[1]-a[1], c[1]-a[1]]])
        if abs(np.linalg.det(m)) < 1e-9: continue
        l = np.linalg.solve(m, np.stack([xs.ravel()-a[0], ys.ravel()-a[1]])); w = np.stack([1-l[0]-l[1], l[0], l[1]])
        ins = (w >= -1e-4).all(0); yy, xx = (ys.ravel()[ins]-.5).astype(int), (xs.ravel()[ins]-.5).astype(int)
        tri_id[yy, xx] = k; bary[yy, xx] = w[:, ins].T
    return tri_id, bary

def pull_push(img, w):
    """Fill zero-weight texels from progressively coarser weighted averages (no streaks, pads UV islands)."""
    levels = [(img * w[..., None], w)]
    while min(levels[-1][1].shape) > 2:
        a, b = levels[-1]; levels.append((cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA), cv2.resize(b, (b.shape[1] // 2, b.shape[0] // 2), interpolation=cv2.INTER_AREA)))
    c, cw = levels[-1]; col = c / np.maximum(cw, 1e-6)[..., None]
    for a, b in reversed(levels[:-1]):
        up = cv2.resize(col, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_LINEAR)
        own = a / np.maximum(b, 1e-6)[..., None]; k = np.clip(b * 4, 0, 1)[..., None]
        col = own * k + up * (1 - k)
    return col

def multiband(layers, weights, nlev=5):
    """Laplacian-pyramid blend: low frequencies mix over wide regions, details switch sharply. No visible colour seams."""
    wsum = sum(weights) + 1e-8; ws = [w / wsum for w in weights]
    def gp(x):
        p = [x]
        for _ in range(nlev): p.append(cv2.pyrDown(p[-1]))
        return p
    def lp(x):
        g_ = gp(x); return [g_[i] - cv2.pyrUp(g_[i + 1], dstsize=(g_[i].shape[1], g_[i].shape[0])) for i in range(nlev)] + [g_[nlev]]
    acc = None
    for img, w in zip(layers, ws):
        L_, W_ = lp(img), gp(w)
        part = [l * W_[i][..., None] for i, l in enumerate(L_)]
        acc = part if acc is None else [a + b for a, b in zip(acc, part)]
    res = acc[-1]
    for i in range(nlev - 1, -1, -1): res = cv2.pyrUp(res, dstsize=(acc[i].shape[1], acc[i].shape[0])) + acc[i]
    return res

def landmark_warp(src, projected, detected, sigma):
    """Where the fitted mesh's landmarks miss the photo's (a few pixels at the lips), shift the texture lookup by the
    residual, interpolated with Gaussian weights and fading out away from landmarks: the painted lip edge then sits on
    the mesh's lip edge, so the mouth opening follows the real lip contour."""
    res = (detected - projected).astype(np.float32); out = np.zeros_like(src)
    for r0 in range(0, src.shape[0], 64):
        s = src[r0:r0 + 64]                                                   # [rows, W, 2]
        d2 = ((s[..., None, :] - projected[None, None]) ** 2).sum(-1)          # [rows, W, N]
        w = np.exp(-d2 / (2 * sigma * sigma)).astype(np.float32)
        tot = w.sum(-1, keepdims=True)
        out[r0:r0 + 64] = (w @ res) / np.maximum(tot, 1e-6) * np.minimum(tot, 1.0)
    return out

def view(img_path, p, H, V, tri_id, bary, matte=True, warp=None):
    photo = cv2.imread(img_path).astype(np.float32)
    soft = person_matte(photo, soft=True) if matte else None
    rot = Rotation.from_rotvec(p[:3]).as_matrix()
    xy = p[3] * (V @ rot.T)[:, :2] + p[4:6]; xy[:, 1] = H - xy[:, 1]
    n = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]) @ rot.T
    facing = n[:, 2] / (np.linalg.norm(n, axis=1) + 1e-12)
    valid = tri_id >= 0; k = np.where(valid, tri_id, 0)
    src = np.einsum('hwc,hwcd->hwd', bary, xy[tri[k]]).astype(np.float32)
    if warp is not None: src = src + landmark_warp(src, *warp)
    col = cv2.remap(photo, src[..., 0], src[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    m = cv2.remap(soft, src[..., 0], src[..., 1], cv2.INTER_LINEAR, borderValue=0) if matte else 1.0
    face = np.clip((facing[k] - 0.05) / 0.6, 0, 1) ** 2
    return col, face * valid * m, src

center = neutral.mean(0); chin_y = float(L[8, 1])
textures = {}
# Skin: frontal plus side views, multi-band blended; side views only where the frontal photo sees the surface poorly.
tri_id, bary = raster(1001); valid = tri_id >= 0; kk = np.where(valid, tri_id, 0)
texel_y = np.einsum('hwc,hwc->hw', bary, neutral[tri[kk]][..., 1])
to_img = lambda P2, H: np.stack([P2[:, 0], H - P2[:, 1]], 1)
front_warp = (to_img(project(p_front, L), H0)[17:], to_img(t0, H0)[17:], 0.035 * H0)   # brows, nose, eyes, lips; not the jaw contour
fcol, fw, _ = view(front_img, p_front[:6], H0, neutral, tri_id, bary, warp=front_warp)
layers, weights = [pull_push(fcol, fw)], [fw]
above = np.clip((texel_y - (chin_y - 0.08)) / 0.015, 0, 1) * valid   # side views also wrap the neck, but not the clothing below it
fill = np.clip(1 - fw / 0.35, 0, 1)
def lab(x): return cv2.cvtColor(np.clip(x, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
for img, p, H in poses:
    col, w, _ = view(img, p, H, neutral, tri_id, bary)
    both = (w > .3) & (fw > .3) & (above > .5)
    if both.sum() > 500:
        a, b = lab(col)[both], lab(fcol)[both]
        col = cv2.cvtColor(np.clip((lab(col) - a.mean(0)) / (a.std(0) + 1e-3) * b.std(0) + b.mean(0), 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
    w = w * fill * above * 0.9
    layers.append(pull_push(col, w)); weights.append(w)
blend = multiband(layers, [cv2.GaussianBlur(w, (0, 0), 3) for w in weights])
cover = sum(weights)
tex = pull_push(blend, np.clip(cover * 20, 0, 1))                   # anything still unseen: smooth fill, also pads UV islands
cv2.imwrite(str(out / 'tile-1001.png'), np.clip(tex, 0, 255).astype(np.uint8)); textures[1001] = round(float((cover < .01).mean()), 3)
for tile in (1002, 1004):
    tid, bb = raster(tile); col, w, _ = view(front_img, p_front[:6], H0, neutral, tid, bb, matte=False)
    cv2.imwrite(str(out / f'tile-{tile}.png'), np.clip(pull_push(col, w), 0, 255).astype(np.uint8))

# Mouth interior from the open-mouth image, only where it is visible between the lips.
INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
mp_pts = np.array(do['mp'])[:, :2]
lip_mask = np.zeros((int(Ho), int(do['width'])), np.uint8); cv2.fillPoly(lip_mask, [mp_pts[INNER].astype(np.int32)], 255)
lip_mask = cv2.erode(lip_mask, np.ones((3, 3), np.uint8))
# Colours only, no projection: projecting the photo's mouth onto GNM's teeth and tongue painted a second set of teeth
# onto the tongue ("double teeth") and lip/cavity pixels onto the teeth. The 3D teeth, gums and tongue get plain colours
# sampled between the lips and are shaded by depth in the renderer.
open_photo = cv2.imread(open_img)
px = open_photo[lip_mask > 0].reshape(-1, 1, 3)
mouth = {'teeth': '#c9bfae', 'gums': '#a8635f', 'tongue': '#9a5550', 'cavity': '#2e1614', 'pixels': int(len(px))}
if len(px) > 200:
    hsv = cv2.cvtColor(px, cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32); bgr = px.reshape(-1, 3).astype(np.float32)
    v, s = hsv[:, 2], hsv[:, 1]
    hexc = lambda c: '#%02x%02x%02x' % tuple(int(x) for x in np.clip(c, 0, 255)[::-1])
    teeth = (v >= np.percentile(v, 85)) & (s < 90)
    if teeth.sum() > 30:
        c = np.median(bgr[teeth], 0)
        mouth['teeth'] = hexc(c * min(1.0, 205 / max(c.max(), 1)))        # never brighter than the face around it reads
    red = (s > 60) & (v > np.percentile(v, 30)) & (v < np.percentile(v, 80))
    if red.sum() > 30:
        c = np.median(bgr[red], 0); mouth['tongue'] = hexc(c); mouth['gums'] = hexc(c * 1.12)
    dark = v <= np.percentile(v, 15)
    if dark.sum() > 30: mouth['cavity'] = hexc(np.maximum(np.median(bgr[dark], 0), [18, 18, 34]))

# Mouth shapes: GNM's semantic sampler plus the fitted open expression itself (a real open mouth for this face).
rng = np.random.default_rng(7); sampler = ss.ExpressionSampler()
def shape(label):
    e = np.where(lower, sampler.sample_expression(label, num_samples=32, rng=rng).mean(0), 0.0)
    return (np.asarray(g(identity=idv[None], expression=e[None]))[0] + vn * hair_d[:, None] - neutral).astype(np.float32)   # same hair offset as neutral: mouth shapes must not move the hair
morphs = {'open': (opened - neutral).astype(np.float32), 'round': shape(ss.Expression.FUNNELER), 'pucker': shape(ss.Expression.PUCKER),
          'wide': shape(ss.Expression.SMILE_WIDE), 'press': shape(ss.Expression.LIPS_ROLL_IN)}
# ---- Jaw: GNM Head has no jaw joint, and the open shape fitted to one photo barely moves the lower teeth. Build a real
# hinge instead: lower teeth, gums and tongue swing rigidly about the jaw joint (in front of the ears) by JAW_DEG at full
# open; the skin follows the fitted open expression, scaled so the chin drops by the same angle.
JAW_DEG = 14.0
mask = lambda n: np.asarray(g.vertex_group_mask(n)).astype(bool)
jaw_parts = mask('lower_teeth_and_gums') | mask('tongue')
ears = neutral[mask('ears')]
pivot = np.array([0.0, ears[:, 1].mean() - 0.006, ears[:, 2].mean() + 0.012])
def rot_x(P, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); d = P - pivot
    return np.stack([P[:, 0], pivot[1] + d[:, 1] * c - d[:, 2] * s, pivot[2] + d[:, 1] * s + d[:, 2] * c], 1)
tip = np.argmax(np.where(mask('lower_teeth_and_gums'), neutral[:, 2], -np.inf))          # front of the lower incisors
v0, v1 = neutral[tip] - pivot, opened[tip] - pivot
fit_deg = float(np.degrees(np.arctan2(v0[1], v0[2]) - np.arctan2(v1[1], v1[2])))
skin_scale = float(np.clip(JAW_DEG / max(fit_deg, 1.0), 0.5, 3.0))
# The mouth interior's lower half rides on the jaw too, so no gap opens behind the lower teeth.
corner_y = float(L[[48, 54], 1].mean())
sock = mask('mouth_sock')
half_w = float(np.abs(L[[48, 54], 0] - L[[48, 54], 0].mean()).mean())
corner_fade = np.clip((half_w - np.abs(neutral[:, 0] - L[[48, 54], 0].mean())) / (0.45 * half_w), 0, 1)   # corners follow the lips, not the jaw
w_jaw = np.where(jaw_parts, 1.0, np.where(sock, np.clip((corner_y - neutral[:, 1]) / 0.008, 0, 1) * corner_fade, 0.0))[:, None]
open_morph = (w_jaw * (rot_x(neutral, JAW_DEG) - neutral) + (1 - w_jaw) * (opened - neutral) * skin_scale).astype(np.float32)
morphs['open'] = open_morph
print(json.dumps({'jaw': {'fitted_open_deg': round(fit_deg, 1), 'full_open_deg': JAW_DEG, 'skin_scale': round(skin_scale, 2)}}))
grp = {n: np.asarray(g.vertex_group_mask(n)).astype(bool) for n in ['mouth_sock', 'teeth', 'gums', 'tongue', 'skin', 'left_eye', 'right_eye']}
flat = tri.reshape(-1)
part = np.select([grp['teeth'][tri].all(1), grp['gums'][tri].all(1), grp['tongue'][tri].all(1), grp['mouth_sock'][tri].any(1)], [1, 2, 3, 4], 0)
eyes = {s: (neutral[grp[s + '_eye']].mean(0) - center).round(5).tolist() for s in ('left', 'right')}
skin_pts = (neutral[grp['skin']] - center).astype(np.float32)
json.dump({'positions': (neutral[flat] - center).astype(np.float32).ravel().tolist(), 'uv': uvs.reshape(-1, 2).astype(np.float32).ravel().tolist(),
           'tile': np.repeat(tiles, 3).astype(int).tolist(), 'part': np.repeat(part, 3).tolist(), 'eyes': eyes, 'chinY': chin_y - float(center[1]),
           'skin': skin_pts[::3].round(5).ravel().tolist(), 'mouthColors': mouth,
           'morphs': {k: v[flat].ravel().round(6).tolist() for k, v in morphs.items()}}, open(out / 'mesh.json', 'w'))
# pose and landmarks of the frontal fit, so other tools (video tracking, compositing onto a base video) can place this
# head: image = project(pose, model_point) with project() above; mesh.json positions are model points minus center
json.dump({'pose_front': p_front[:6].tolist(), 'center': center.tolist(), 'lm68': L.tolist(), 'height': float(H0),
           'projection': 'weak-perspective: s * (R(rotvec) @ X)[:2] + t, image y up (y_img = height - y)'},
          open(out / 'fit.json', 'w'))
print(json.dumps({'unseen_skin': textures[1001], 'mouth_texels': mouth, 'open_chin_mm': round(float(np.linalg.norm((opened - neutral)[grp['skin']], axis=1).max() * 1000), 1)}))
