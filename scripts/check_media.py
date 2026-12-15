"""Check the self-contained assets linked by scripts/index.ts."""
from pathlib import Path
import xml.etree.ElementTree as ET

from PIL import Image, ImageChops


def check_svg(path):
    root = ET.parse(path).getroot()
    if root.tag != "{http://www.w3.org/2000/svg}svg":
        raise ValueError(f"{path}: not an SVG")
    allowed = {"svg", "rect", "path", "g", "circle", "text", "ellipse", "polyline", "polygon"}
    for node in root.iter():
        if node.tag.rsplit("}", 1)[-1] not in allowed:
            raise ValueError(f"{path}: unexpected {node.tag}")
        for key, value in node.attrib.items():
            if key.lower().startswith("on") or any(s in value for s in ("url(", "href", "NaN", "Infinity")):
                raise ValueError(f"{path}: invalid {key}")
    if len(list(root.iter())) < 4:
        raise ValueError(f"{path}: empty drawing")
    return int(root.get("width")), int(root.get("height"))


def check_raster(path):
    with Image.open(path) as image:
        if image.format != {".jpg": "JPEG", ".gif": "GIF"}[path.suffix]:
            raise ValueError(f"{path}: wrong format")
        if image.getexif() or "comment" in image.info:
            raise ValueError(f"{path}: unexpected metadata")
        first = image.convert("RGB")
        low, high = first.convert("L").getextrema()
        if low == high:
            raise ValueError(f"{path}: flat image")
        if image.format == "GIF":
            changed = False
            for index in range(image.n_frames):
                image.seek(index)
                frame = image.convert("RGB")
                if image.info.get("duration", 0) <= 0:
                    raise ValueError(f"{path}: missing frame duration")
                changed |= ImageChops.difference(first, frame).getbbox() is not None
            if not changed:
                raise ValueError(f"{path}: no animation")
        return image.size


def check():
    files = [p for p in Path("assets").rglob("*") if p.is_file() and p.name != "README.md"]
    for path in files:
        width, height = check_svg(path) if path.suffix == ".svg" else check_raster(path)
        if min(width, height) < 100:
            raise ValueError(f"{path}: too small ({width}x{height})")
    print(f"{len(files)} gallery files checked")


if __name__ == "__main__":
    check()
