/* Home background
   1. Thermal field: drifting heat / cool sources mapped to a UTCI-like ramp
      (cold stress → neutral → strong heat stress), rendered small and upscaled = soft focus.
   2. Fluted glass: across the left part of the screen the field is redrawn in vertical
      strips, each strip showing a compressed view of a wider area, plus a light/shade edge.
   3. Film grain: a static noise tile laid over everything (CSS overlay).
   Reduced motion: a single static frame. */
(function () {
  const canvas = document.querySelector(".home-field");
  const ctx = canvas.getContext("2d");

  /* ---------- grain tile ---------- */
  (function grain() {
    const g = document.createElement("canvas");
    g.width = g.height = 180;
    const gx = g.getContext("2d");
    const id = gx.createImageData(180, 180);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = Math.random() * 255 | 0;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    gx.putImageData(id, 0, 0);
    document.querySelector(".home-grain").style.backgroundImage = `url(${g.toDataURL()})`;
  })();

  /* ---------- thermal field ---------- */
  const FW = 96, FH = 64;
  const small = document.createElement("canvas");
  small.width = FW; small.height = FH;
  const sctx = small.getContext("2d");
  const img = sctx.createImageData(FW, FH);

  const RAMP = [
    [0.00, [44, 88, 160]],
    [0.28, [130, 182, 222]],
    [0.50, [236, 233, 225]],
    [0.74, [244, 168, 96]],
    [1.00, [214, 70, 52]]
  ];
  function ramp(t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    for (let i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i];
        const k = (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
      }
    }
    return RAMP[RAMP.length - 1][1];
  }

  // w > 0 hot, w < 0 cool. f = drift speed (≈1.8× the previous theme).
  const sources = [
    { x: .22, y: .28, w: 1.00, s: .26, ax: .10, ay: .08, f: .00020, p: 0 },
    { x: .78, y: .66, w: .90, s: .30, ax: .09, ay: .09, f: .00016, p: 2 },
    { x: .56, y: .16, w: -.85, s: .28, ax: .08, ay: .10, f: .00023, p: 4 },
    { x: .30, y: .82, w: -.75, s: .32, ax: .11, ay: .06, f: .00018, p: 1 },
    { x: .94, y: .22, w: .60, s: .22, ax: .06, ay: .09, f: .00021, p: 3 }
  ];
  function fieldAt(u, v, t) {
    let val = 0;
    for (const s of sources) {
      const sx = s.x + Math.sin(t * s.f + s.p) * s.ax;
      const sy = s.y + Math.cos(t * s.f * 1.3 + s.p) * s.ay;
      const dx = u - sx, dy = (v - sy) * 0.7;
      val += s.w * Math.exp(-(dx * dx + dy * dy) / (s.s * s.s));
    }
    return 0.5 + val * 0.5;
  }

  /* ---------- sizes ---------- */
  const buf = document.createElement("canvas");     // upscaled field at half resolution
  const bctx = buf.getContext("2d");
  let W = 0, H = 0, DPR = 1, flutes = [];

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buf.width = Math.max(1, Math.round(W / 2)); buf.height = Math.max(1, Math.round(H / 2));

    // flutes: narrow on the left, widening to the right, ending around 60 % of the width
    flutes = [];
    const end = W * (W < 700 ? 0.72 : 0.6);
    let x = 0, i = 0;
    while (x < end) {
      const w = Math.max(10, (W < 700 ? 12 : 16) + i * 0.9);
      flutes.push({ x, w: Math.min(w, end - x) });
      x += w; i++;
    }
  }

  function drawField(t) {
    const d = img.data;
    for (let j = 0; j < FH; j++) {
      for (let i = 0; i < FW; i++) {
        const c = ramp(fieldAt(i / (FW - 1), j / (FH - 1), t));
        const o = (j * FW + i) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = "high";
    bctx.drawImage(small, 0, 0, buf.width, buf.height);
  }

  function frame(t) {
    drawField(t);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buf, 0, 0, W, H);

    // fluted glass strips
    const sx = buf.width / W, sy = buf.height / H;
    for (const f of flutes) {
      const cx = f.x + f.w / 2;
      const span = f.w * 2.6;                         // each strip shows a wider area, compressed
      const srcX = Math.max(0, (cx - span / 2) * sx);
      ctx.drawImage(buf, srcX, 0, span * sx, buf.height, f.x, -H * 0.02, f.w, H * 1.04);

      const g = ctx.createLinearGradient(f.x, 0, f.x + f.w, 0);
      g.addColorStop(0, "rgba(255,255,255,0.20)");
      g.addColorStop(0.18, "rgba(255,255,255,0.04)");
      g.addColorStop(0.7, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.10)");
      ctx.fillStyle = g;
      ctx.fillRect(f.x, 0, f.w, H);
    }
    // soften the edge where the fluted band ends
    if (flutes.length) {
      const last = flutes[flutes.length - 1], ex = last.x + last.w;
      const g = ctx.createLinearGradient(ex - 40, 0, ex + 60, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.4, "rgba(255,255,255,0.10)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(ex - 40, 0, 100, H);
    }
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0, raf = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;   // ~30 fps
    last = t;
    frame(t);
  }
  function start() {
    cancelAnimationFrame(raf);
    if (reduce.matches) frame(0); else raf = requestAnimationFrame(loop);
  }

  build(); start();
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { build(); start(); }, 150); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  reduce.addEventListener?.("change", start);
})();
