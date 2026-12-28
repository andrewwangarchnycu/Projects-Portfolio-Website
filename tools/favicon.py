"""Site icon: "CAW" spelled with real handwritten letters from EMNIST Letters.

EMNIST Letters (Cohen et al., 2017) is the letters extension of MNIST: 28 x 28 greyscale scans of
handwritten characters. This script takes three samples from its test split, crops the empty columns,
sets them side by side on black and writes:

    assets/img/favicon.svg         one square per pixel, original grey levels
    assets/img/apple-touch-icon.png  180 x 180 for phone home screens

Usage:  python tools/favicon.py            (downloads the 8 MB test split once, into tools/.cache)
        python tools/favicon.py --sheet    also writes contact sheets to pick other samples
"""
import argparse
import io
import os
import urllib.request

import numpy as np
import pyarrow.parquet as pq
from PIL import Image

URL = "https://huggingface.co/datasets/tanganke/emnist_letters/resolve/main/emnist-letters/test-00000-of-00001.parquet"
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache", "emnist_letters_test.parquet")
OUT = os.path.join(HERE, "..", "assets", "img")

# test-split row numbers of the chosen samples; labels: A=0, C=2, W=22
PICK = {"C": 1699, "A": 15, "W": 17647}
LABEL = {"A": 0, "C": 2, "W": 22}
FLOOR = 24          # grey level below this is background
BG = "#000"


def load():
    if not os.path.exists(CACHE):
        os.makedirs(os.path.dirname(CACHE), exist_ok=True)
        print("download EMNIST Letters test split")
        req = urllib.request.Request(URL, headers={"User-Agent": "portfolio-favicon/1.0"})
        with urllib.request.urlopen(req, timeout=300) as r, open(CACHE, "wb") as f:
            f.write(r.read())
    return pq.read_table(CACHE).to_pydict()


def glyph(t, i):
    # EMNIST images are stored transposed
    return np.asarray(Image.open(io.BytesIO(t["image"][i]["bytes"])).convert("L").transpose(Image.TRANSPOSE))


def compose(glyphs, gap=1):
    rows = np.where(np.max(np.stack(glyphs), axis=(0, 2)) > FLOOR)[0]
    r0, r1 = rows.min(), rows.max() + 1
    parts = []
    for g in glyphs:
        cols = np.where(g.max(axis=0) > FLOOR)[0]
        parts.append(g[r0:r1, cols.min():cols.max() + 1])
    h = r1 - r0
    w = sum(p.shape[1] for p in parts) + gap * (len(parts) - 1)
    side = max(w, h) + 4                                  # 2 px black margin all round
    canvas = np.zeros((side, side), np.uint8)
    x, y = (side - w) // 2, (side - h) // 2
    for p in parts:
        canvas[y:y + h, x:x + p.shape[1]] = np.maximum(canvas[y:y + h, x:x + p.shape[1]], p)
        x += p.shape[1] + gap
    return canvas


def svg(img):
    n = img.shape[0]
    rects = []
    for y in range(n):
        x = 0
        while x < n:
            v = int(img[y, x])
            if v <= FLOOR:
                x += 1
                continue
            q = min(255, (v + 8) // 16 * 16)              # quantise so equal neighbours merge into one run
            run = 1
            while x + run < n and img[y, x + run] > FLOOR and min(255, (int(img[y, x + run]) + 8) // 16 * 16) == q:
                run += 1
            rects.append(f'<rect x="{x}" y="{y}" width="{run}" height="1" fill="#{q:02x}{q:02x}{q:02x}"/>')
            x += run
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
            f'<title>CAW, handwritten letters from EMNIST</title><rect width="{n}" height="{n}" fill="{BG}"/>'
            + "".join(rects) + "</svg>\n")


def sheets(t, out):
    from PIL import ImageDraw
    for ch, lab in LABEL.items():
        idx = [i for i, l in enumerate(t["label"]) if l == lab][:120]
        sheet = Image.new("L", (24 * 90, 5 * 114), 40)
        d = ImageDraw.Draw(sheet)
        for k, i in enumerate(idx):
            x, y = (k % 24) * 90, (k // 24) * 114
            sheet.paste(Image.fromarray(glyph(t, i)).resize((84, 84), Image.NEAREST), (x + 3, y + 3))
            d.text((x + 4, y + 90), str(i), fill=200)
        sheet.save(os.path.join(out, f"emnist_sheet_{ch}.png"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", action="store_true", help="write contact sheets of A, C and W samples to tools/.cache")
    args = ap.parse_args()
    t = load()
    for ch, i in PICK.items():
        assert t["label"][i] == LABEL[ch], f"row {i} is not {ch}"
    if args.sheet:
        sheets(t, os.path.dirname(CACHE))
    img = compose([glyph(t, PICK[c]) for c in "CAW"])
    with open(os.path.join(OUT, "favicon.svg"), "w", encoding="utf-8") as f:
        f.write(svg(img))
    k = 180 // img.shape[0]                               # whole-pixel scale, centred on black
    touch = Image.new("L", (180, 180), 0)
    touch.paste(Image.fromarray(img).resize((img.shape[0] * k,) * 2, Image.NEAREST), ((180 - img.shape[0] * k) // 2,) * 2)
    touch.save(os.path.join(OUT, "apple-touch-icon.png"))
    print(f"favicon.svg  {img.shape[0]} x {img.shape[0]} px grid, {os.path.getsize(os.path.join(OUT, 'favicon.svg')) / 1024:.1f} KB")


if __name__ == "__main__":
    main()
