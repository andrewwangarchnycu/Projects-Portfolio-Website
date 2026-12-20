/* Home background — three urban environmental fields that slowly morph into one another:
   1. Thermal  : drifting heat / cool sources on a UTCI-like ramp (cold → neutral → heat stress).
   2. Wind     : CFD-style wind-speed field. A steady breeze plus drifting vortices
                 (divergence-free, from a stream function), coloured by speed.
   3. Greenery : green-coverage field, sand → light green → teal.
   Each field holds for a few seconds, then cross-fades into the next.
   Pointer / touch adds to whichever field is showing: heat, a swirl in the wind, or greenery.
   It eases after the cursor, builds while moving and fades when idle; a press adds a short burst.
   Fields are computed small and upscaled (soft focus); film grain is a CSS overlay.
   Reduced motion: a single static thermal frame, no pointer effect. */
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

  /* ---------- colour ramps ---------- */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const RAMPS = {
    thermal: [[0, "#2c58a0"], [.28, "#82b6de"], [.5, "#ece9e1"], [.74, "#f4a860"], [1, "#d64634"]],
    wind:    [[0, "#2d5aa6"], [.25, "#4f9fd4"], [.45, "#7fd0cf"], [.62, "#bfe3a0"], [.78, "#f1df7d"], [.9, "#f3a35d"], [1, "#d8503c"]],
    green:   [[0, "#ece6d8"], [.3, "#d4e2b8"], [.55, "#8fcaa3"], [.78, "#37a08e"], [1, "#156a60"]]
  };
  for (const k in RAMPS) RAMPS[k] = RAMPS[k].map(([t, h]) => [t, hex(h)]);
  function ramp(stops, t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
        const k = (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
      }
    }
    return stops[stops.length - 1][1];
  }

  /* ---------- sizes ---------- */
  const FW = 96, FH = 64;
  const small = document.createElement("canvas");
  small.width = FW; small.height = FH;
  const sctx = small.getContext("2d");
  const img = sctx.createImageData(FW, FH);
  const buf = document.createElement("canvas");     // upscaled field at half resolution
  const bctx = buf.getContext("2d");
  let W = 1, H = 1, DPR = 1, A = 1;                 // A = H / W

  /* ---------- pointer / touch ---------- */
  const pt = { x: .5, y: .5, tx: .5, ty: .5, a: 0, target: 0, last: -1e9 };
  function onPoint(e, boost) {
    const r = canvas.getBoundingClientRect();           // canvas scrolls with the page, not fixed
    pt.tx = (e.clientX - r.left) / W; pt.ty = (e.clientY - r.top) / H;
    if (pt.a < 0.01) { pt.x = pt.tx; pt.y = pt.ty; }
    pt.target = boost ? 1.35 : Math.max(pt.target, 1);
    pt.last = performance.now();
  }
  function stepPointer(now) {
    if (now - pt.last > 1800) pt.target = 0;          // fade when idle
    else if (pt.target > 1) pt.target -= 0.02;        // burst settles back
    pt.x += (pt.tx - pt.x) * 0.07;
    pt.y += (pt.ty - pt.y) * 0.07;
    pt.a += (pt.target - pt.a) * (pt.target > pt.a ? 0.08 : 0.025);
  }
  // pointer bump in screen-normalised coordinates (u, v in 0..1), circular on screen
  function bump(u, v, s) {
    if (pt.a < 0.002) return 0;
    const dx = u - pt.x, dy = (v - pt.y) * A;
    return pt.a * Math.exp(-(dx * dx + dy * dy) / (s * s));
  }

  /* ---------- 1. thermal ---------- */
  const heat = [
    { x: .22, y: .28, w: 1.00, s: .26, ax: .10, ay: .08, f: .00020, p: 0 },
    { x: .78, y: .66, w: .90, s: .30, ax: .09, ay: .09, f: .00016, p: 2 },
    { x: .56, y: .16, w: -.85, s: .28, ax: .08, ay: .10, f: .00023, p: 4 },
    { x: .30, y: .82, w: -.75, s: .32, ax: .11, ay: .06, f: .00018, p: 1 },
    { x: .94, y: .22, w: .60, s: .22, ax: .06, ay: .09, f: .00021, p: 3 }
  ];
  function thermal(u, v, t) {
    let val = 0;
    for (const s of heat) {
      const sx = s.x + Math.sin(t * s.f + s.p) * s.ax;
      const sy = s.y + Math.cos(t * s.f * 1.3 + s.p) * s.ay;
      const dx = u - sx, dy = (v - sy) * 0.7;
      val += s.w * Math.exp(-(dx * dx + dy * dy) / (s.s * s.s));
    }
    val += 0.95 * bump(u, v, 0.15);
    return 0.5 + val * 0.5;
  }

  /* ---------- 2. wind (stream function ψ = U·y + Σ Γ·exp(-r²/s²)) ---------- */
  // coordinates: X = u, Y = v·A (both scaled by screen width, so the flow is isotropic)
  const U = 1;
  const vortices = [
    { x: .25, y: .35, g: .085, s: .16, ax: .08, ay: .06, f: .00017, p: 0 },
    { x: .55, y: .70, g: -.095, s: .18, ax: .07, ay: .07, f: .00014, p: 2 },
    { x: .80, y: .30, g: .075, s: .14, ax: .06, ay: .08, f: .00019, p: 4 },
    { x: .45, y: .15, g: -.06, s: .12, ax: .09, ay: .05, f: .00021, p: 1 },
    { x: .12, y: .80, g: -.07, s: .15, ax: .05, ay: .06, f: .00016, p: 3 }
  ];
  const vel = [0, 0];
  function wind(X, Y, t) {
    let u = U, v = 0;
    const add = (cx, cy, g, s) => {
      const dx = X - cx, dy = Y - cy, s2 = s * s;
      const e = g * Math.exp(-(dx * dx + dy * dy) / s2) * 2 / s2;
      u += -dy * e;        // ∂ψ/∂y
      v += dx * e;         // -∂ψ/∂x
    };
    for (const o of vortices) {
      add(o.x + Math.sin(t * o.f + o.p) * o.ax, (o.y + Math.cos(t * o.f * 1.2 + o.p) * o.ay) * A, o.g, o.s);
    }
    if (pt.a > 0.002) add(pt.x, pt.y * A, 0.11 * pt.a, 0.09);   // pointer stirs a swirl
    vel[0] = u; vel[1] = v;
    return vel;
  }
  const windT = (X, Y, t) => { const [u, v] = wind(X, Y, t); return (Math.hypot(u, v) - 0.35) / 1.3; };

  /* ---------- 3. greenery ---------- */
  const parks = [
    { x: .18, y: .30, w: .75, s: .20, ax: .05, ay: .05, f: .00012, p: 0 },
    { x: .62, y: .22, w: .55, s: .16, ax: .06, ay: .04, f: .00015, p: 2 },
    { x: .82, y: .72, w: .80, s: .24, ax: .05, ay: .06, f: .00011, p: 4 },
    { x: .40, y: .78, w: .50, s: .18, ax: .07, ay: .04, f: .00013, p: 1 },
    { x: .48, y: .48, w: -.45, s: .22, ax: .04, ay: .05, f: .00014, p: 3 }   // dense built-up core
  ];
  function greenery(u, v, t) {
    let val = 0.22;
    for (const s of parks) {
      const sx = s.x + Math.sin(t * s.f + s.p) * s.ax;
      const sy = s.y + Math.cos(t * s.f * 1.3 + s.p) * s.ay;
      const dx = u - sx, dy = (v - sy) * 0.7;
      val += s.w * Math.exp(-(dx * dx + dy * dy) / (s.s * s.s));
    }
    val += 0.6 * bump(u, v, 0.13);
    return val;
  }

  /* ---------- mode cycle ---------- */
  const HOLD = 9000, FADE = 3000, STEP = HOLD + FADE, N = 3;
  const smooth = x => x * x * (3 - 2 * x);
  const weights = [1, 0, 0];
  function setWeights(t) {
    const k = Math.floor(t / STEP) % N, local = t % STEP;
    weights.fill(0);
    if (local < HOLD) { weights[k] = 1; return; }
    const m = smooth((local - HOLD) / FADE);
    weights[k] = 1 - m; weights[(k + 1) % N] = m;
  }

  /* ---------- render ---------- */
  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();           // CSS sizes it to the large viewport (edge to edge)
    W = Math.max(1, r.width); H = Math.max(1, r.height); A = H / W;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buf.width = Math.max(1, Math.round(W / 2)); buf.height = Math.max(1, Math.round(H / 2));
  }

  /* Phones: the top of the field fades into one neutral paper tone, and Safari's status bar is
     given that same colour, so the two meet without a seam. (Safari paints the status bar a
     single flat colour and never draws page content under it at the top of the page.) */
  const phone = window.matchMedia("(max-width: 600px)");
  const PAPER = [235, 232, 225], PAPER_HEX = "#ebe8e1";
  const TOP_FADE = 0.16;                                  // share of the field height

  function drawField(t) {
    const d = img.data;
    const [wt, ww, wg] = weights;
    const fade = phone.matches;
    for (let j = 0; j < FH; j++) {
      const v = j / (FH - 1);
      let k = fade && v < TOP_FADE ? 1 - v / TOP_FADE : 0;  // 1 at the top edge → 0
      k = k * k * (3 - 2 * k);
      for (let i = 0; i < FW; i++) {
        const u = i / (FW - 1);
        let r = 0, g = 0, b = 0;
        if (wt > 0.001) { const c = ramp(RAMPS.thermal, thermal(u, v, t)); r += c[0] * wt; g += c[1] * wt; b += c[2] * wt; }
        if (ww > 0.001) { const c = ramp(RAMPS.wind, windT(u, v * A, t)); r += c[0] * ww; g += c[1] * ww; b += c[2] * ww; }
        if (wg > 0.001) { const c = ramp(RAMPS.green, greenery(u, v, t)); r += c[0] * wg; g += c[1] * wg; b += c[2] * wg; }
        if (k > 0) { r += (PAPER[0] - r) * k; g += (PAPER[1] - g) * k; b += (PAPER[2] - b) * k; }
        const o = (j * FW + i) * 4;
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = "high";
    bctx.drawImage(small, 0, 0, buf.width, buf.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buf, 0, 0, W, H);
  }

  /* ---------- browser chrome colour ----------
     Mobile browsers paint the status bar / toolbar area from the page's colours, not the canvas.
     Feed them the field's current top and bottom edge colours. */
  const meta = document.querySelector('meta[name="theme-color"]');
  const edgeTop = document.querySelector(".edge-top"), edgeBottom = document.querySelector(".edge-bottom");
  const rootStyle = document.documentElement.style;
  function rowAverage(j0, j1) {
    const d = img.data; let r = 0, g = 0, b = 0, n = 0;
    for (let j = j0; j <= j1; j++) for (let i = 0; i < FW; i++) {
      const o = (j * FW + i) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; n++;
    }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  }
  const toHex = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
  let chromeTick = 0;
  function syncChrome(force) {
    if (!force && ++chromeTick % 6) return;              // ~5 times a second
    const top = phone.matches ? PAPER_HEX : toHex(rowAverage(0, 1));
    const bottom = toHex(rowAverage(FH - 2, FH - 1));
    meta.content = top;
    edgeTop.style.backgroundColor = top;
    edgeBottom.style.backgroundColor = bottom;
    rootStyle.backgroundColor = bottom;                  // overscroll / area under the toolbar
    document.body.style.backgroundColor = top;
  }

  function frame(t) {
    stepPointer(performance.now());
    setWeights(t);
    drawField(t);
    syncChrome(false);
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0, raf = 0, t0 = null;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 33) return;   // ~30 fps
    last = now;
    if (t0 === null) t0 = now;
    frame(now - t0);
  }
  function start() {
    cancelAnimationFrame(raf);
    if (reduce.matches) { weights.fill(0); weights[0] = 1; stepPointer(0); drawField(0); syncChrome(true); }
    else raf = requestAnimationFrame(loop);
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
