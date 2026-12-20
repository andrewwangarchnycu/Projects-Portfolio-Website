/* Home background
   1. Thermal field: drifting heat / cool sources mapped to a UTCI-like ramp
      (cold stress → neutral → strong heat stress), rendered small and upscaled = soft focus.
   2. Pointer / touch: the cursor or finger carries its own heat source that eases after it,
      warms up while moving and cools down when idle. A press adds a short burst.
   3. Film grain: a static noise tile laid over everything (CSS overlay).
   Reduced motion: a single static frame, no pointer heat. */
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
    if (heat.a > 0.002) {
      const dx = u - heat.x, dy = (v - heat.y) * (H / W);   // circular in screen space
      val += 0.95 * heat.a * Math.exp(-(dx * dx + dy * dy) / (0.15 * 0.15));
    }
    return 0.5 + val * 0.5;
  }

  /* ---------- pointer / touch heat ---------- */
  const heat = { x: .5, y: .5, tx: .5, ty: .5, a: 0, target: 0, last: -1e9 };
  function onPoint(e, boost) {
    if (!W || !H) return;
    heat.tx = e.clientX / W; heat.ty = e.clientY / H;
    if (heat.a < 0.01) { heat.x = heat.tx; heat.y = heat.ty; }
    heat.target = boost ? 1.35 : Math.max(heat.target, 1);
    heat.last = performance.now();
  }
  function stepHeat(now) {
    if (now - heat.last > 1800) heat.target = 0;              // cool down when idle
    else if (heat.target > 1) heat.target -= 0.02;            // burst settles back
    heat.x += (heat.tx - heat.x) * 0.07;
    heat.y += (heat.ty - heat.y) * 0.07;
    heat.a += (heat.target - heat.a) * (heat.target > heat.a ? 0.08 : 0.025);
  }

  /* ---------- sizes ---------- */
  const buf = document.createElement("canvas");     // upscaled field at half resolution
  const bctx = buf.getContext("2d");
  let W = 0, H = 0, DPR = 1;

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();           // CSS sizes it to the large viewport (edge to edge)
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buf.width = Math.max(1, Math.round(W / 2)); buf.height = Math.max(1, Math.round(H / 2));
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
    stepHeat(performance.now());
    drawField(t);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buf, 0, 0, W, H);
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
  if (!reduce.matches) {
    window.addEventListener("pointermove", e => onPoint(e, false), { passive: true });
    window.addEventListener("pointerdown", e => onPoint(e, true), { passive: true });
    // touch drags may not emit pointermove once the browser claims the gesture
    window.addEventListener("touchmove", e => e.touches[0] && onPoint(e.touches[0], false), { passive: true });
  }
})();
