"""Per-character talker: audio -> lower face, by warping and mixing real reference mouths of that character.

Two exported graphs, both plain CPU-friendly ops (Conv, GridSample, Softmax; no attention, no norms):
  AudioEncoder  pcm16k (1,1,L)            -> emb (1,C,T) at 100 Hz (DFT and mel filterbank are fixed convs)
  Talker        base crop (1,3,R,R) 0..1, mask (1,1,R/4,R/4) 0..1, audio vector (1,C) -> RGBA crop (1,4,R,R)
                (RGB composited over the base, A = paste-back alpha for the full frame)
Inside Talker the lower face of the base is masked out; a small trunk at R/4 predicts, for each of N fixed reference
crops (real frames of this character with varied mouth shapes, teeth and tongue), a flow field and a selection logit.
The warped references are mixed per pixel by softmax weights (selection, not synthesis: texture stays real), then a
light refinement adds a residual for seams and lighting, and the result is composited over the base with a soft mask.
Full-resolution work is limited to the mask's bounding box. Reference features are constants after bake().
"""
import math

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

SR, HOP, NFFT, NMEL = 16000, 160, 400, 80


def mel_filterbank(n_mels=NMEL, n_fft=NFFT, sr=SR, fmin=40.0, fmax=7600.0):
    hz2mel = lambda f: 2595.0 * np.log10(1.0 + f / 700.0)  # noqa: E731
    mel2hz = lambda m: 700.0 * (10 ** (m / 2595.0) - 1.0)  # noqa: E731
    pts = mel2hz(np.linspace(hz2mel(fmin), hz2mel(fmax), n_mels + 2))
    freqs = np.linspace(0, sr / 2, n_fft // 2 + 1)
    fb = np.zeros((n_mels, len(freqs)), np.float32)
    for i in range(n_mels):
        lo, c, hi = pts[i], pts[i + 1], pts[i + 2]
        fb[i] = np.clip(np.minimum((freqs - lo) / (c - lo), (hi - freqs) / (hi - c)), 0, None)
        fb[i] *= 2.0 / (hi - lo)
    return fb


def act(x):
    return F.leaky_relu(x, 0.1)


class AudioEncoder(nn.Module):
    """Receptive field +-31 frames (+-0.31 s) at 100 Hz; output index j is centred at j / 100 s."""

    def __init__(self, c=128):
        super().__init__()
        n = torch.arange(NFFT, dtype=torch.float64)
        k = torch.arange(NFFT // 2 + 1, dtype=torch.float64)[:, None]
        win = 0.5 - 0.5 * torch.cos(2 * math.pi * n / NFFT)
        ang = 2 * math.pi * k * n / NFFT
        dft = torch.cat([torch.cos(ang) * win, -torch.sin(ang) * win]).float()[:, None, :]
        self.register_buffer("dft", dft)
        self.register_buffer("fb", torch.from_numpy(mel_filterbank())[:, :, None])  # as a 1x1 conv
        self.inp = nn.Conv1d(NMEL, c, 3, padding=1)
        self.blocks = nn.ModuleList([nn.Conv1d(c, c, 3, padding=d, dilation=d) for d in (1, 2, 4, 8, 16)])
        self.mix = nn.ModuleList([nn.Conv1d(c, c, 1) for _ in range(5)])
        self.out = nn.Conv1d(c, c, 1)

    def forward(self, pcm):  # (B,1,L) float32 in [-1, 1]
        spec = F.conv1d(F.pad(pcm, (NFFT // 2, NFFT // 2)), self.dft, stride=HOP)
        half = NFFT // 2 + 1
        power = spec[:, :half] ** 2 + spec[:, half:] ** 2
        mel = F.conv1d(power, self.fb)
        x = (torch.log(mel + 1e-6) + 7.0) / 4.0
        x = act(self.inp(x))
        for conv, mix in zip(self.blocks, self.mix):
            x = x + mix(act(conv(x)))
        return self.out(act(x))


class DW(nn.Module):
    """Depthwise-separable residual block."""

    def __init__(self, c):
        super().__init__()
        self.dw = nn.Conv2d(c, c, 3, padding=1, groups=c)
        self.pw = nn.Conv2d(c, c, 1)

    def forward(self, x):
        return x + self.pw(act(self.dw(x)))


class Film(nn.Module):
    def __init__(self, ac, c):
        super().__init__()
        self.lin = nn.Linear(ac, 2 * c)

    def forward(self, x, a):
        g, b = self.lin(a)[:, :, None, None].chunk(2, 1)
        return x * (1 + g) + b


def roi_of(hard, r, align=8):
    ys, xs = np.nonzero(hard > 0)
    y0, x0 = (ys.min() // align) * align, (xs.min() // align) * align
    y1, x1 = min(r, -(-(ys.max() + 1) // align) * align), min(r, -(-(xs.max() + 1) // align) * align)
    return int(y0), int(y1), int(x0), int(x1)


class Talker(nn.Module):
    def __init__(self, refs, roi, refs_hr, mbox, margin, ac=128, rc=64, flow_range=0.15):
        """refs (N,3,R,R) and refs_hr (N,3,Hm+2m,Wm+2m) float 0..1 (the same reference frames; refs_hr is the 2x mouth box
        with margin m); roi (y0,y1,x0,x1) multiples of 8 containing every mask; mbox (x0,y0,x1,y1) in 2x crop pixels,
        multiples of 8, inside 2*roi."""
        super().__init__()
        n, _, r, _ = refs.shape
        self.n, self.r, self.flow_range = n, r, flow_range
        self.roi = tuple(int(v) for v in roi)
        y0, y1, x0, x1 = self.roi
        self.mbox = tuple(int(v) for v in mbox); self.margin = int(margin)
        bx0, by0, bx1, by1 = self.mbox
        assert bx0 >= 2 * x0 and bx1 <= 2 * x1 and by0 >= 2 * y0 and by1 <= 2 * y1 and all(v % 8 == 0 for v in self.mbox)
        self.register_buffer("refs", refs.clone())
        self.register_buffer("refs_hr", refs_hr.clone())
        hm, wm = by1 - by0, bx1 - bx0; hr_, wr_ = refs_hr.shape[2], refs_hr.shape[3]
        vy = (torch.arange(by0, by1, dtype=torch.float32) + 0.5) / (2 * r) * 2 - 1
        vx = (torch.arange(bx0, bx1, dtype=torch.float32) + 0.5) / (2 * r) * 2 - 1
        gy, gx = torch.meshgrid(vy, vx, indexing="ij")
        # canonical normalised -> normalised in the refs_hr image (align_corners=False); folded into grid and flow
        scale = torch.tensor([2 * r / wr_, 2 * r / hr_]); shift = torch.tensor([(2 * r - 2 * (bx0 - margin)) / wr_ - 1, (2 * r - 2 * (by0 - margin)) / hr_ - 1])
        self.register_buffer("grid_hr", (torch.stack([gx, gy], -1) * scale + shift)[None])
        self.register_buffer("hr_scale", scale.view(1, 2, 1, 1))
        yy, xx = torch.meshgrid(torch.arange(hm, dtype=torch.float32), torch.arange(wm, dtype=torch.float32), indexing="ij")
        edge = torch.minimum(torch.minimum(xx + 0.5, wm - 0.5 - xx), torch.minimum(yy + 0.5, hm - 0.5 - yy))
        self.register_buffer("hr_feather", (edge / 16.0).clamp(0, 1)[None, None])
        box = torch.zeros(1, 1, r, r); box[:, :, y0:y1, x0:x1] = 1
        self.register_buffer("box", box)
        ys = (torch.arange(y0, y1, dtype=torch.float32) + 0.5) / r * 2 - 1
        xs = (torch.arange(x0, x1, dtype=torch.float32) + 0.5) / r * 2 - 1
        gy, gx = torch.meshgrid(ys, xs, indexing="ij")
        self.register_buffer("grid", torch.stack([gx, gy], -1)[None])  # (1,H,W,2) x,y
        self.ref_enc = nn.Sequential(nn.Conv2d(3, 32, 4, 2, 1), nn.LeakyReLU(0.1), nn.Conv2d(32, rc, 4, 2, 1), nn.LeakyReLU(0.1),
                                     nn.Conv2d(rc, rc, 3, padding=1), nn.LeakyReLU(0.1), nn.Conv2d(rc, rc, 3, padding=1))
        self.t_in = nn.Conv2d(4, 32, 3, padding=1)
        self.t1 = DW(32)
        self.t_d2 = nn.Conv2d(32, 64, 3, 2, 1); self.t2 = DW(64)
        self.t_d3 = nn.Conv2d(64, 128, 3, 2, 1); self.t3a = DW(128); self.t3b = DW(128)
        self.t_d4 = nn.Conv2d(128, 128, 3, 2, 1); self.t4a = DW(128); self.t4b = DW(128)
        self.f3, self.f4, self.fu3, self.fu2 = Film(ac, 128), Film(ac, 128), Film(ac, 128), Film(ac, 64)
        self.u3 = nn.Conv2d(256, 128, 1); self.u3b = DW(128)
        self.u2 = nn.Conv2d(192, 64, 1); self.u2b = DW(64)
        self.u1 = nn.Conv2d(96, rc, 1); self.u1b = DW(rc)
        self.f1 = Film(ac, rc)
        self.h1 = nn.Conv2d(rc, 32, 1)
        self.h2 = nn.Conv2d(32, 3, 1)
        nn.init.zeros_(self.h2.weight); nn.init.zeros_(self.h2.bias)
        self.dproj = nn.Conv2d(rc, 8, 1)
        self.r_in = nn.Conv2d(7 + 8, 24, 3, padding=1); self.r1 = DW(24); self.r2 = DW(24)
        self.r_d = nn.Conv2d(24, 48, 3, 2, 1); self.r3 = DW(48); self.r4 = DW(48)
        self.r_u = nn.Conv2d(72, 24, 1); self.r5 = DW(24)
        self.r_out = nn.Conv2d(24, 3, 3, padding=1)
        self.p1 = nn.Conv2d(9, 8, 3, padding=1); self.p2 = nn.Conv2d(8, 3, 3, padding=1)
        nn.init.zeros_(self.r_out.weight); nn.init.zeros_(self.r_out.bias)
        nn.init.zeros_(self.p2.weight); nn.init.zeros_(self.p2.bias)
        self.ref_feat = None

    def ref_features(self):
        return self.ref_feat if self.ref_feat is not None else self.ref_enc(self.refs * 2 - 1)

    def bake(self):
        with torch.no_grad():
            self.ref_feat = nn.Parameter(self.ref_enc(self.refs * 2 - 1), requires_grad=False)

    def forward(self, base, mask_low, a, return_parts=False):
        b = base.shape[0]; r = self.r; q = r // 4
        y0, y1, x0, x1 = self.roi; H, W = y1 - y0, x1 - x0
        mask = F.interpolate(mask_low, size=(r, r), mode="bilinear", align_corners=False) * self.box
        hard = (mask > 0.02).float()
        masked = base * (1 - hard) + 0.5 * hard
        m4 = (mask_low > 0.005).float()
        x = torch.cat([F.interpolate(masked, size=(q, q), mode="area") * 2 - 1, m4], 1)
        e1 = self.t1(act(self.t_in(x)))
        e2 = self.t2(act(self.t_d2(e1)))
        e3 = self.t3b(self.f3(self.t3a(act(self.t_d3(e2))), a))
        e4 = self.t4b(self.f4(self.t4a(act(self.t_d4(e3))), a))
        d3 = self.u3b(self.fu3(act(self.u3(torch.cat([F.interpolate(e4, scale_factor=2.0, mode="nearest"), e3], 1))), a))
        d2 = self.u2b(self.fu2(act(self.u2(torch.cat([F.interpolate(d3, scale_factor=2.0, mode="nearest"), e2], 1))), a))
        d1 = self.u1b(self.f1(act(self.u1(torch.cat([F.interpolate(d2, scale_factor=2.0, mode="nearest"), e1], 1))), a))
        d1r = d1[:, :, y0 // 4:y1 // 4, x0 // 4:x1 // 4]
        rf = self.ref_features()[:, :, y0 // 4:y1 // 4, x0 // 4:x1 // 4]
        h = act(self.h1((d1r[:, None] + rf[None]).flatten(0, 1)))
        h = self.h2(h).view(b, self.n, 3, H // 4, W // 4)
        flow = torch.tanh(h[:, :, :2]) * self.flow_range
        logit = h[:, :, 2]
        flow_up = F.interpolate(flow.flatten(0, 1), size=(H, W), mode="bilinear", align_corners=False)
        g = self.grid + flow_up.permute(0, 2, 3, 1)
        refs = self.refs[None].expand(b, -1, -1, -1, -1).flatten(0, 1)
        warped = F.grid_sample(refs, g, mode="bilinear", padding_mode="border", align_corners=False).view(b, self.n, 3, H, W)
        w = torch.softmax(F.interpolate(logit, size=(H, W), mode="bilinear", align_corners=False), 1)
        mixed = (warped * w[:, :, None]).sum(1)
        base_r = base[:, :, y0:y1, x0:x1]; masked_r = masked[:, :, y0:y1, x0:x1]; hard_r = hard[:, :, y0:y1, x0:x1]
        h2, w2 = H // 2, W // 2
        z = torch.cat([F.interpolate(mixed, size=(h2, w2), mode="area") * 2 - 1,
                       F.interpolate(masked_r, size=(h2, w2), mode="area") * 2 - 1,
                       F.interpolate(hard_r, size=(h2, w2), mode="area"),
                       F.interpolate(self.dproj(d1r), size=(h2, w2), mode="bilinear", align_corners=False)], 1)
        z1 = self.r2(self.r1(act(self.r_in(z))))
        z2 = self.r4(self.r3(act(self.r_d(z1))))
        z3 = self.r5(act(self.r_u(torch.cat([F.interpolate(z2, scale_factor=2.0, mode="nearest"), z1], 1))))
        res = F.interpolate(self.r_out(z3), size=(H, W), mode="bilinear", align_corners=False)
        coarse = mixed + res
        fine = self.p2(act(self.p1(torch.cat([coarse * 2 - 1, masked_r * 2 - 1, (mixed - coarse) * 4], 1))))
        out = (coarse + fine).clamp(0, 1)
        m_r = mask[:, :, y0:y1, x0:x1]
        patch = m_r * out + (1 - m_r) * base_r
        comp = base * (1 - hard) + F.pad(patch * hard_r, (x0, r - x1, y0, r - y1))
        # 2x mouth: the same flows and selection, applied to the 2x reference crops; the low-res correction upsampled
        bx0, by0, bx1, by1 = self.mbox; hm, wm = by1 - by0, bx1 - bx0
        fy0, fy1, fx0, fx1 = by0 // 8 - y0 // 4, by1 // 8 - y0 // 4, bx0 // 8 - x0 // 4, bx1 // 8 - x0 // 4
        fb = F.interpolate(flow[:, :, :, fy0:fy1, fx0:fx1].flatten(0, 1) * self.hr_scale, size=(hm, wm), mode="bilinear", align_corners=False)
        lb = F.interpolate(logit[:, :, fy0:fy1, fx0:fx1], size=(hm, wm), mode="bilinear", align_corners=False)
        g_hr = self.grid_hr + fb.permute(0, 2, 3, 1)
        refs_hr = self.refs_hr[None].expand(b, -1, -1, -1, -1).flatten(0, 1)
        warped_hr = F.grid_sample(refs_hr, g_hr, mode="bilinear", padding_mode="border", align_corners=False).view(b, self.n, 3, hm, wm)
        mixed_hr = (warped_hr * torch.softmax(lb, 1)[:, :, None]).sum(1)
        sy0, sy1, sx0, sx1 = by0 // 2 - y0, by1 // 2 - y0, bx0 // 2 - x0, bx1 // 2 - x0
        corr = F.interpolate((out - mixed)[:, :, sy0:sy1, sx0:sx1], size=(hm, wm), mode="bilinear", align_corners=False)
        hr = (mixed_hr + corr).clamp(0, 1)
        m_hr = F.interpolate(m_r[:, :, sy0:sy1, sx0:sx1], size=(hm, wm), mode="bilinear", align_corners=False)
        if return_parts:
            return comp, out, {"flow": flow, "w": w, "mixed": mixed, "roi": self.roi, "hard_r": hard_r, "hr": hr, "mixed_hr": mixed_hr}
        return torch.cat([comp, (mask * 1.5).clamp(0, 1) * hard], 1), torch.cat([hr, self.hr_feather * m_hr.clamp(0, 1)], 1)


class Discriminator(nn.Module):
    def __init__(self):
        super().__init__()
        sn = nn.utils.spectral_norm
        self.net = nn.Sequential(sn(nn.Conv2d(3, 64, 4, 2, 1)), nn.LeakyReLU(0.2), sn(nn.Conv2d(64, 128, 4, 2, 1)), nn.LeakyReLU(0.2),
                                 sn(nn.Conv2d(128, 256, 4, 2, 1)), nn.LeakyReLU(0.2), sn(nn.Conv2d(256, 256, 3, 1, 1)), nn.LeakyReLU(0.2),
                                 sn(nn.Conv2d(256, 1, 3, 1, 1)))

    def forward(self, x):
        return self.net(x * 2 - 1)
