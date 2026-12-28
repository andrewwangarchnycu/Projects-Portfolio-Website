"""
Portfolio cover backgrounds: thermal / wind-speed / green-coverage fields, randomly perturbed,
rendered at print resolution (default 300 dpi) for any A-size sheet or a custom size in mm.

Same idea as the home page field (js/home.js), but every source position, strength, size and the
wind direction are drawn from a seed, so each seed gives a different, reproducible image.
Tuned for low-interference backgrounds: soft fields, compressed contrast, a pull toward a paper
tone, optional quiet zone for a title, fine film grain.

Requires: Python 3.9+, numpy, Pillow   (pip install numpy pillow)

Examples
  python tools/cover.py --size A4                         # one A4 portrait, random field and seed
  python tools/cover.py --size A3 --landscape --mode wind --count 6
  python tools/cover.py --size A0 --mode thermal --seed 1234
  python tools/cover.py --size A4 --count 20 --preview    # fast 72 dpi previews to pick seeds
  python tools/cover.py --mm 200 250 --mode mix --quiet bottom
Each file name carries its mode and seed; re-run with --seed (without --preview) for the full file.
"""
import argparse
import os
import random
import time

import numpy as np
from PIL import Image, PngImagePlugin

SIZES_MM = {
    "A0": (841, 1189), "A1": (594, 841), "A2": (420, 594),
    "A3": (297, 420), "A4": (210, 297), "A5": (148, 210),
}

PAPER = np.array([235, 232, 225], np.float32) / 255  # same paper tone as the site

RAMPS = {
    "thermal": [(0, "#2c58a0"), (.28, "#82b6de"), (.5, "#ece9e1"), (.74, "#f4a860"), (1, "#d64634")],
    "wind":    [(0, "#2d5aa6"), (.25, "#4f9fd4"), (.45, "#7fd0cf"), (.62, "#bfe3a0"),
                (.78, "#f1df7d"), (.9, "#f3a35d"), (1, "#d8503c")],
    "green":   [(0, "#ece6d8"), (.3, "#d4e2b8"), (.55, "#8fcaa3"), (.78, "#37a08e"), (1, "#156a60")],
}
MODES = ("thermal", "wind", "green")


def ramp(name, t):
    """Map values t (0..1) to RGB floats through a colour ramp."""
    stops = RAMPS[name]
    xs = np.array([s for s, _ in stops], np.float32)
    cs = np.array([[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] for _, h in stops], np.float32)
    t = np.clip(t, 0, 1)
    return np.stack([np.interp(t, xs, cs[:, c]) for c in range(3)], axis=-1)


def gauss(X, Y, cx, cy, s):
    return np.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / (s * s))


def blobs(rng, n_lo, n_hi, w_rng, s_rng, ext_x, ext_y, neg_share=0.0):
    """Random sources: position (may sit a little off the sheet), weight, size."""
    out = []
    for _ in range(rng.randint(n_lo, n_hi)):
        w = rng.uniform(*w_rng)
        if rng.random() < neg_share:
            w = -w
        out.append((rng.uniform(-.1, ext_x + .1), rng.uniform(-.1, ext_y + .1), w, rng.uniform(*s_rng)))
    return out


# Coordinates: X, Y in units of the sheet's short side, so blobs stay round on any format.

def thermal(X, Y, rng, ext_x, ext_y):
    val = np.zeros_like(X)
    for cx, cy, w, s in blobs(rng, 4, 7, (.55, 1.0), (.22, .48), ext_x, ext_y, neg_share=.45):
        val += w * gauss(X, Y, cx, cy, s)
    return val, 0.5                                   # value, neutral point of the ramp


def wind(X, Y, rng, ext_x, ext_y):
    theta = rng.uniform(-.6, .6) + (np.pi if rng.random() < .5 else 0)   # mostly horizontal breeze
    u = np.full_like(X, np.cos(theta))
    v = np.full_like(X, np.sin(theta))
    for cx, cy, g, s in blobs(rng, 6, 10, (.07, .17), (.18, .36), ext_x, ext_y, neg_share=.5):
        s2 = s * s
        e = g * np.exp(-((X - cx) ** 2 + (Y - cy) ** 2) / s2) * 2 / s2
        u += -(Y - cy) * e                           # u =  d(psi)/dy
        v += (X - cx) * e                            # v = -d(psi)/dx   (divergence-free)
    speed = (np.hypot(u, v) - .35) / 1.3
    return speed - .5, None                           # neutral = image mean


def green(X, Y, rng, ext_x, ext_y):
    val = np.full_like(X, rng.uniform(.15, .3))
    for cx, cy, w, s in blobs(rng, 4, 7, (.4, .85), (.16, .34), ext_x, ext_y):
        val += w * gauss(X, Y, cx, cy, s)
    for cx, cy, w, s in blobs(rng, 0, 2, (.3, .5), (.15, .25), ext_x, ext_y):
        val -= w * gauss(X, Y, cx, cy, s)            # dense built-up cores
    return val - .5, None


FIELDS = {"thermal": thermal, "wind": wind, "green": green}


def field_rgb(mode, X, Y, rng, ext_x, ext_y, contrast):
    val, neutral = FIELDS[mode](X, Y, rng, ext_x, ext_y)
    if mode == "thermal":
        t = neutral + val * .5 * contrast
    else:
        m = float(val.mean())
        t = .5 + m + (val - m) * contrast             # compress around the image mean
    t = .5 + .46 * np.tanh((t - .5) / .46)            # soft limit: never slam into the ramp ends
    return ramp(mode, t)


def quiet_mask(zone, X, Y, ext_x, ext_y, depth):
    """1 where the quiet zone is (pulled to paper), 0 elsewhere, smooth edge."""
    if zone == "none":
        return None
    nx, ny = X / ext_x, Y / ext_y
    if zone == "center":
        d = np.hypot((nx - .5) * ext_x, (ny - .5) * ext_y) / min(ext_x, ext_y)
        k = 1 - d / depth
    else:
        d = {"top": ny, "bottom": 1 - ny, "left": nx, "right": 1 - nx}[zone]
        k = 1 - d / depth
    k = np.clip(k, 0, 1)
    return k * k * (3 - 2 * k)


def add_grain(arr, strength, size, rng_np, rows=512):
    """Overlay-blend monochrome noise, in strips to keep memory low on A0."""
    if strength <= 0:
        return
    h, w, _ = arr.shape
    for y0 in range(0, h, rows):
        y1 = min(h, y0 + rows)
        b = arr[y0:y1].astype(np.float32) / 255
        nh, nw = -(-(y1 - y0) // size), -(-w // size)
        n = rng_np.random((nh, nw), dtype=np.float32)
        n = np.repeat(np.repeat(n, size, 0), size, 1)[: y1 - y0, :w, None]
        over = np.where(b < .5, 2 * b * n, 1 - 2 * (1 - b) * (1 - n))
        b += (over - b) * strength
        arr[y0:y1] = np.clip(b * 255 + .5, 0, 255).astype(np.uint8)


def render(args, mode, seed, w_px, h_px, path):
    rng = random.Random(seed)
    rng_np = np.random.default_rng(seed)

    # Compute the field on a small grid (soft focus), then upscale smoothly.
    long_side = 1600
    scale = long_side / max(w_px, h_px)
    gw, gh = max(2, round(w_px * scale)), max(2, round(h_px * scale))
    short = min(gw, gh)
    ext_x, ext_y = gw / short, gh / short
    X, Y = np.meshgrid(np.linspace(0, ext_x, gw, dtype=np.float32),
                       np.linspace(0, ext_y, gh, dtype=np.float32))

    if mode == "mix":
        a, b = rng.sample(MODES, 2)
        m = rng.uniform(.3, .7)
        rgb = (1 - m) * field_rgb(a, X, Y, rng, ext_x, ext_y, args.contrast) \
            + m * field_rgb(b, X, Y, rng, ext_x, ext_y, args.contrast)
        label = f"mix-{a}-{b}"
    else:
        rgb = field_rgb(mode, X, Y, rng, ext_x, ext_y, args.contrast)
        label = mode

    rgb = rgb + (PAPER - rgb) * args.paper                    # overall calm-down
    q = quiet_mask(args.quiet, X, Y, ext_x, ext_y, args.quiet_depth)
    if q is not None:
        rgb = rgb + (PAPER - rgb) * q[..., None]

    small = Image.fromarray(np.clip(rgb * 255 + .5, 0, 255).astype(np.uint8), "RGB")
    small = small.resize((max(2, gw // 2), max(2, gh // 2)), Image.LANCZOS)   # extra softness
    img = small.resize((w_px, h_px), Image.BICUBIC)

    arr = np.array(img)
    del img
    grain_px = max(1, round(args.grain_size * args.dpi / 300))
    add_grain(arr, args.grain, grain_px, rng_np)

    info = PngImagePlugin.PngInfo()
    info.add_text("Software", "Portfolio cover field")
    info.add_text("Comment", f"mode={label} seed={seed} contrast={args.contrast} paper={args.paper} "
                             f"grain={args.grain} quiet={args.quiet}")
    Image.fromarray(arr, "RGB").save(path, dpi=(args.dpi, args.dpi), pnginfo=info, compress_level=4)
    return label


def main():
    p = argparse.ArgumentParser(description="Perturbed thermal / wind / green-coverage cover backgrounds.")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--size", default="A4", type=str.upper, choices=SIZES_MM, help="sheet size (default A4)")
    g.add_argument("--mm", nargs=2, type=float, metavar=("W", "H"), help="custom size in millimetres")
    p.add_argument("--landscape", action="store_true", help="landscape instead of portrait")
    p.add_argument("--dpi", type=int, default=300, help="resolution (default 300)")
    p.add_argument("--preview", action="store_true", help="quick 72 dpi render to browse seeds")
    p.add_argument("--mode", default="random", choices=("random", "thermal", "wind", "green", "mix"),
                   help="field type; random picks one per image; mix blends two (default random)")
    p.add_argument("--count", type=int, default=1, help="number of images (default 1)")
    p.add_argument("--seed", type=int, help="start seed; images use seed, seed+1, ... (default random)")
    p.add_argument("--contrast", type=float, default=.75, help="field contrast 0..1.5 (default .75)")
    p.add_argument("--paper", type=float, default=.25, help="pull toward paper tone 0..1 (default .25)")
    p.add_argument("--grain", type=float, default=.12, help="grain strength 0..1 (default .12, 0 = off)")
    p.add_argument("--grain-size", type=float, default=2, help="grain dot size in px at 300 dpi (default 2)")
    p.add_argument("--quiet", default="none", choices=("none", "top", "bottom", "left", "right", "center"),
                   help="fade one zone to paper for a title (default none)")
    p.add_argument("--quiet-depth", type=float, default=.4, help="quiet zone depth, share of sheet (default .4)")
    p.add_argument("--out", default="covers", help="output folder (default ./covers)")
    args = p.parse_args()

    if args.preview:
        args.dpi = 72
    w_mm, h_mm = args.mm if args.mm else SIZES_MM[args.size]
    if args.landscape != (w_mm > h_mm):
        w_mm, h_mm = h_mm, w_mm
    w_px, h_px = round(w_mm / 25.4 * args.dpi), round(h_mm / 25.4 * args.dpi)
    name = f"{w_mm:g}x{h_mm:g}mm" if args.mm else f"{args.size}{'-L' if args.landscape else ''}"

    os.makedirs(args.out, exist_ok=True)
    seed0 = args.seed if args.seed is not None else random.randrange(100000)
    print(f"{name}  {w_px} x {h_px} px @ {args.dpi} dpi  ->  {os.path.abspath(args.out)}")
    for i in range(args.count):
        seed = seed0 + i
        mode = random.Random(seed ^ 0x5EED).choice(MODES) if args.mode == "random" else args.mode
        tmp = os.path.join(args.out, f".tmp_{seed}.png")
        t0 = time.time()
        label = render(args, mode, seed, w_px, h_px, tmp)
        final = os.path.join(args.out, f"cover_{name}_{label}_seed{seed}{'_preview' if args.preview else ''}.png")
        os.replace(tmp, final)
        print(f"  {os.path.basename(final)}  ({time.time() - t0:.1f}s)")


if __name__ == "__main__":
    main()
