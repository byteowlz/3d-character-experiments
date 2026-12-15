"""Train a per-character talker on prep.py clip files (GPU host).

    python train.py DATA_DIR REFS.npz OUT_DIR --holdout take01,take02 [--steps 40000] [--init CKPT]

Self-supervised on the character's own audio-locked speech clips: target = frame k, base = frame k+delta of the same
clip (delta mostly small, sometimes large) so the visible upper face cannot tell the model the mouth shape and it
must come from the audio. Writes OUT/ckpt.pt (model + audio encoder + references + mask) and sample sheets.
"""
import argparse
import json
import math
import random
import time
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F

from masks import low_mask, soft_mask, still_geometry
from model import AudioEncoder, Discriminator, Talker

JAW = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]
WIN = 20480  # 1.28 s of 16 kHz audio around each frame


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data"); ap.add_argument("refs"); ap.add_argument("out")
    ap.add_argument("--holdout", default="")
    ap.add_argument("--steps", type=int, default=40000)
    ap.add_argument("--batch", type=int, default=12)
    ap.add_argument("--gan-from", type=int, default=6000)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--init")
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    torch.manual_seed(a.seed); rng = np.random.default_rng(a.seed); random.seed(a.seed)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    hold = set(filter(None, a.holdout.split(",")))
    clips = []
    for f in sorted(Path(a.data).glob("*.npz")):
        if f.stem in hold:
            continue
        d = np.load(f)
        clips.append({"id": f.stem, "x": d["x"], "xm": d["xm"], "shape": d["shape"], "t": d["t"], "pcm": d["pcm"]})
        meta = d
    res = int(meta["res"]); scale_c = float(meta["crop_scale"])
    geo = still_geometry(meta["still_pts"], meta["crop_origin"], float(meta["crop_scale"])); w_still = geo["w"]; mouth_c = np.array(geo["mouth"])
    print(json.dumps({"clips": len(clips), "frames": sum(len(c["x"]) for c in clips), "holdout": sorted(hold)}), flush=True)
    index = [(i, k) for i, c in enumerate(clips) for k in range(len(c["x"]))]
    rz = np.load(a.refs); refs = rz["refs"]; refs_hr = rz["refs_hr"]; ref_src = [str(v) for v in rz["src"]]
    mbox = tuple(int(v) for v in rz["mbox"]); margin = int(rz["margin"])
    union = np.zeros((res, res), bool)
    for j in rng.choice(len(index), min(3000, len(index)), replace=False):
        i, k = index[j]; union |= soft_mask(clips[i]["shape"][k], geo) > 0
    ys_, xs_ = np.nonzero(union)
    roi = [max(0, (ys_.min() - 8) // 8 * 8), min(res, -(-(ys_.max() + 9) // 8) * 8), max(0, (xs_.min() - 8) // 8 * 8), min(res, -(-(xs_.max() + 9) // 8) * 8)]
    roi = (min(roi[0], mbox[1] // 2 // 8 * 8), max(roi[1], -(-mbox[3] // 2 // 8) * 8), min(roi[2], mbox[0] // 2 // 8 * 8), max(roi[3], -(-mbox[2] // 2 // 8) * 8))
    cv2.imwrite(str(out / "mask.jpg"), cv2.cvtColor((refs[0] * (1 - union[..., None] * 0.5)).astype(np.uint8), cv2.COLOR_RGB2BGR))
    dev = torch.device("cuda")
    refs_t = torch.from_numpy(refs).permute(0, 3, 1, 2).float().div(255)
    refs_hr_t = torch.from_numpy(refs_hr).permute(0, 3, 1, 2).float().div(255)
    G = Talker(refs_t, roi, refs_hr_t, mbox, margin).to(dev)
    A = AudioEncoder().to(dev)
    aux = torch.nn.Sequential(torch.nn.Linear(128, 256), torch.nn.LeakyReLU(0.1), torch.nn.Linear(256, 80)).to(dev)
    D = Discriminator().to(dev)
    import lpips
    lp = lpips.LPIPS(net="vgg").to(dev).eval()
    for q in lp.parameters():
        q.requires_grad_(False)
    params = list(G.parameters()) + list(A.parameters()) + list(aux.parameters())
    opt = torch.optim.AdamW(params, lr=a.lr, betas=(0.5, 0.99), weight_decay=1e-4)
    optd = torch.optim.AdamW(D.parameters(), lr=a.lr, betas=(0.5, 0.99))
    start = 0
    if a.init:
        ck = torch.load(a.init, map_location=dev, weights_only=True)
        names = dict(G.named_parameters())
        G.load_state_dict({k: v for k, v in ck["G"].items() if k in names and v.shape == names[k].shape}, strict=False)
        A.load_state_dict(ck["A"]); aux.load_state_dict(ck["aux"]); D.load_state_dict(ck["D"])
    y0, y1, x0, x1 = G.roi
    print(json.dumps({"roi": G.roi, "refs": ref_src}), flush=True)

    def batch():
        B = a.batch; tg, bs, au, sh, mw, tg2, au2, mk, th, hw = [], [], [], [], [], [], [], [], [], []
        for _ in range(B):
            i, k = index[rng.integers(len(index))]; c = clips[i]; n = len(c["x"])
            u = rng.random()
            delta = 0 if u < 0.15 else int(rng.integers(-3, 4)) if u < 0.65 else int(rng.integers(-36, 37))
            kb = int(np.clip(k + delta, 0, n - 1))
            k2 = min(k + 1, n - 1)
            tg.append(c["x"][k]); bs.append(c["x"][kb]); tg2.append(c["x"][k2]); mk.append(low_mask(c["shape"][kb], geo)); th.append(c["xm"][k])
            gain = 10 ** (rng.uniform(-6, 4) / 20); noise = 10 ** rng.uniform(-4.5, -3)
            for kk, dst in ((k, au), (k2, au2)):
                centre = int(round(float(c["t"][kk]) * 16000)); seg = np.zeros(WIN, np.float32)
                lo = centre - WIN // 2; s0, s1 = max(0, lo), min(len(c["pcm"]), lo + WIN)
                if s1 > s0:
                    seg[s0 - lo:s1 - lo] = c["pcm"][s0:s1]
                dst.append(seg * gain + rng.normal(0, noise, WIN).astype(np.float32))
            s = c["shape"][k]; sh.append(((s[:40] - mouth_c) / w_still).reshape(-1))
            m = np.zeros((res, res), np.uint8); cv2.fillPoly(m, [np.round(s[:20]).astype(np.int32)], 1)
            mw.append(cv2.dilate(m, np.ones((9, 9), np.uint8)))
            mh = np.zeros(c["xm"].shape[1:3], np.uint8)
            cv2.fillPoly(mh, [np.round(s[:20] * 2 - np.array(mbox[:2])).astype(np.int32)], 1)
            hw.append(cv2.dilate(mh, np.ones((13, 13), np.uint8)))
        t = lambda x: torch.from_numpy(np.stack(x)).to(dev, non_blocking=True)  # noqa: E731
        tgt = t(tg).permute(0, 3, 1, 2).float().div(255); base = t(bs).permute(0, 3, 1, 2).float().div(255)
        g = (1 + 0.06 * (torch.rand(len(tg), 1, 1, 1, device=dev) - 0.5)); o = 0.04 * (torch.rand(len(tg), 1, 1, 1, device=dev) - 0.5)
        tgt2 = t(tg2).permute(0, 3, 1, 2).float().div(255)
        tgt = (tgt * g + o).clamp(0, 1); base = (base * g + o).clamp(0, 1); tgt2 = (tgt2 * g + o).clamp(0, 1)
        thr = (t(th).permute(0, 3, 1, 2).float().div(255) * g + o).clamp(0, 1)
        return tgt, base, t(au)[:, None], t(sh).float(), t(mw).float()[:, None], tgt2, t(au2)[:, None], t(mk)[:, None], thr, t(hw).float()[:, None]

    log = (out / "train.jsonl").open("a"); t0 = time.time()
    for step in range(start, a.steps):
        lr = a.lr * min(1.0, (step + 1) / 1000) * (0.5 * (1 + math.cos(math.pi * step / a.steps)) * 0.9 + 0.1)
        for gopt in (opt, optd):
            for pg in gopt.param_groups:
                pg["lr"] = lr
        tgt, base, pcm, shp, mw, tgt2, pcm2, mlow, thr, hwm = batch()
        emb = A(torch.cat([pcm, pcm2])); av_both = emb[:, :, emb.shape[-1] // 2]; av, av2 = av_both.chunk(2)
        comp, raw, parts = G(base, mlow, av, return_parts=True); hard_r = parts["hard_r"]
        tgt_r = tgt[:, :, y0:y1, x0:x1]
        full = hard_r * raw + (1 - hard_r) * tgt_r
        wmap = hard_r * (1 + 4 * mw[:, :, y0:y1, x0:x1])
        l1 = (wmap * (raw - tgt_r).abs()).sum() / (wmap.sum() * 3)
        lp_loss = lp(full * 2 - 1, tgt_r * 2 - 1).mean()
        mix_l1 = (wmap * (parts["mixed"] - tgt_r).abs()).sum() / (wmap.sum() * 3)
        fl = parts["flow"]; tv = (fl[..., 1:, :] - fl[..., :-1, :]).abs().mean() + (fl[..., 1:] - fl[..., :-1]).abs().mean()
        aux_l = (aux(av) - shp).abs().mean()
        hr = parts["hr"]; whr = 1 + 4 * hwm
        l1_hr = (whr * (hr - thr).abs()).sum() / (whr.sum() * 3)
        lp_hr = lp(hr * 2 - 1, thr * 2 - 1).mean()
        _, raw2, _ = G(base, mlow, av2, return_parts=True)
        tgt2_r = tgt2[:, :, y0:y1, x0:x1]
        temporal = (hard_r * ((raw2 - raw) - (tgt2_r - tgt_r)).abs()).sum() / (hard_r.sum() * 3 * raw.shape[0])
        wsel = parts["w"]; ent = -(wsel * torch.log(wsel + 1e-6)).sum(1, keepdim=True)
        entropy = (ent * hard_r).sum() / hard_r.sum().clamp(min=1)
        loss = l1 + 0.5 * lp_loss + 0.5 * mix_l1 + 0.02 * tv + 0.3 * aux_l + 0.5 * temporal + (0.02 if step > 2000 else 0.0) * entropy + l1_hr + 0.5 * lp_hr
        gan = torch.zeros((), device=dev)
        if step >= a.gan_from:
            gan = -D(hr).mean(); loss = loss + 0.05 * gan
        opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(params, 1.0); opt.step()
        if step >= a.gan_from - 500:
            dl = F.relu(1 - D(thr)).mean() + F.relu(1 + D(hr.detach())).mean()
            optd.zero_grad(set_to_none=True); dl.backward(); optd.step()
        if step % 200 == 0:
            row = {"step": step, "l1": round(l1.item(), 4), "lpips": round(lp_loss.item(), 4), "l1_hr": round(l1_hr.item(), 4), "lpips_hr": round(lp_hr.item(), 4), "mix": round(mix_l1.item(), 4),
                   "aux": round(aux_l.item(), 4), "temporal": round(temporal.item(), 4), "entropy": round(entropy.item(), 3), "gan": round(gan.item(), 4), "lr": lr, "s": round(time.time() - t0)}
            print(json.dumps(row), flush=True); log.write(json.dumps(row) + "\n"); log.flush()
        if step % 2000 == 0 or step == a.steps - 1:
            sheet = torch.cat([hr[:4], thr[:4], parts["mixed_hr"][:4]], 2)
            img = (sheet.permute(0, 2, 3, 1).detach().cpu().numpy() * 255).astype(np.uint8)
            cv2.imwrite(str(out / f"sheet-{step:06d}.jpg"), cv2.cvtColor(np.concatenate(list(img), 1), cv2.COLOR_RGB2BGR))
            torch.save({"G": G.state_dict(), "A": A.state_dict(), "aux": aux.state_dict(), "D": D.state_dict(), "refs": torch.from_numpy(refs), "refs_hr": torch.from_numpy(refs_hr),
                        "mbox": mbox, "margin": margin, "crop_origin": np.asarray(meta["crop_origin"]).tolist(), "crop_scale": scale_c,
                        "ref_src": ref_src, "geometry": geo, "roi": tuple(map(int, roi)), "res": res,
                        "still_pts": meta["still_pts"].tolist(), "n_refs": len(refs), "step": step}, out / "ckpt.pt")


if __name__ == "__main__":
    main()
