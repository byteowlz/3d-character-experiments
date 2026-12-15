"""Export a trained talker to two CPU ONNX graphs plus a JSON sidecar for the renderers.

    python export.py CKPT.pt OUT_DIR            (or --random for a timing-only graph)

OUT_DIR/talker.onnx  inputs base (1,3,R,R) float 0..1, mask (1,1,R/4,R/4), audio (1,128)
                     -> rgba (1,4,R,R) lower face over the base, mouth (1,4,Hm,Wm) the 2x mouth box (alpha feathered)
OUT_DIR/audio.onnx   input pcm (1,1,L) float 16 kHz                    -> emb (1,128,T), T = L/160 + 1, 100 Hz
OUT_DIR/talker.json  crop geometry (origin, scale, still landmarks, mask geometry), roi, embedding rate (100 Hz)
"""
import argparse
import json
from pathlib import Path

import numpy as np
import torch

from model import AudioEncoder, Talker


class Wrap(torch.nn.Module):
    def __init__(self, g):
        super().__init__(); self.g = g

    def forward(self, base, mask, audio):
        return self.g(base, mask, audio)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ckpt", nargs="?"); ap.add_argument("out")
    ap.add_argument("--random", action="store_true")
    a = ap.parse_args()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    if a.random:
        n = int(__import__("os").environ.get("NREF", 12))
        G, A = Talker(torch.rand(n, 3, 256, 256), (40, 216, 32, 224), torch.rand(n, 3, 280, 384), (104, 96, 408, 296), 40), AudioEncoder(); meta = {}
    else:
        ck = torch.load(a.ckpt, map_location="cpu", weights_only=True)
        refs = ck["refs"].permute(0, 3, 1, 2).float().div(255)
        refs_hr = ck["refs_hr"].permute(0, 3, 1, 2).float().div(255)
        G = Talker(refs, ck["roi"], refs_hr, ck["mbox"], ck["margin"]); A = AudioEncoder()
        G.load_state_dict({k: v for k, v in ck["G"].items() if k != "ref_feat"}, strict=False); A.load_state_dict(ck["A"])
        meta = {"res": int(ck["res"]), "still_pts": np.asarray(ck["still_pts"]).tolist(), "ref_src": ck["ref_src"], "step": int(ck["step"]),
                "geometry": ck["geometry"], "emb_rate": 100, "mbox": list(ck["mbox"]), "margin": int(ck["margin"])}
    G.eval(); A.eval(); G.bake()
    meta["roi"] = list(G.roi)
    del G.ref_enc  # constants only
    with torch.no_grad():
        torch.onnx.export(Wrap(G), (torch.rand(1, 3, G.r, G.r), torch.rand(1, 1, G.r // 4, G.r // 4), torch.randn(1, 128)), out / "talker.onnx",
                          input_names=["base", "mask", "audio"], output_names=["rgba", "mouth"], opset_version=17, dynamo=False)
        torch.onnx.export(A, (torch.randn(1, 1, 16000),), out / "audio.onnx", input_names=["pcm"], output_names=["emb"],
                          opset_version=17, dynamic_axes={"pcm": {2: "L"}, "emb": {2: "T"}}, dynamo=False)
    (out / "talker.json").write_text(json.dumps(meta))
    print(json.dumps({"out": str(out), "talker_mb": round((out / "talker.onnx").stat().st_size / 1e6, 2),
                      "audio_mb": round((out / "audio.onnx").stat().st_size / 1e6, 2)}))


if __name__ == "__main__":
    main()
