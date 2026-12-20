/* Background: outdoor-thermal field + urban graph with message passing.
   - Thermal field: drifting heat sources rendered as a soft UTCI-like colour field.
   - Graph: jittered urban-block nodes, k-nearest edges, pulses travelling along edges
     like messages in a graph neural network. Nodes take the colour of the field below them.
   Static single frame when the user prefers reduced motion. */
(function () {
  const canvas = document.createElement("canvas");
  canvas.className = "field-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");

  // low-res buffer for the thermal field (upscaled = natural blur)
  const fieldCanvas = document.createElement("canvas");
  const fctx = fieldCanvas.getContext("2d");
  const FW = 120, FH = 72;
  fieldCanvas.width = FW; fieldCanvas.height = FH;
  const img = fctx.createImageData(FW, FH);

  // UTCI-inspired ramp: cold stress → neutral → strong heat stress
  const RAMP = [
    [0.00, [59, 111, 182]],
    [0.30, [143, 193, 227]],
    [0.52, [239, 236, 228]],
    [0.75, [246, 178, 107]],
    [1.00, [224, 83, 61]]
  ];
  function ramp(t) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i];
        const k = (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
      }
    }
    return RAMP[RAMP.length - 1][1];
  }

  // heat sources (positive = hot, negative = cool), positions in 0..1
  const sources = [
    { x: .18, y: .25, w: .95, s: .22, ax: .05, ay: .04, f: .00011, p: 0 },
    { x: .78, y: .70, w: .85, s: .26, ax: .06, ay: .05, f: .00009, p: 2 },
    { x: .55, y: .18, w: -.75, s: .24, ax: .04, ay: .06, f: .00013, p: 4 },
    { x: .30, y: .80, w: -.65, s: .28, ax: .07, ay: .03, f: .00010, p: 1 },
    { x: .92, y: .25, w: .55, s: .18, ax: .03, ay: .05, f: .00012, p: 3 }
  ];
  function fieldAt(u, v, t) {
    let val = 0;
    for (const s of sources) {
      const sx = s.x + Math.sin(t * s.f + s.p) * s.ax;
      const sy = s.y + Math.cos(t * s.f * 1.3 + s.p) * s.ay;
      const dx = u - sx, dy = (v - sy) * 0.6;
      val += s.w * Math.exp(-(dx * dx + dy * dy) / (s.s * s.s));
    }
    return 0.5 + val * 0.5;
  }

  let W = 0, H = 0, DPR = 1, nodes = [], edges = [], pulses = [];
  const pointer = { x: -9999, y: -9999 };

  function build() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // jittered grid ≈ urban blocks
    const cell = Math.max(90, Math.sqrt((W * H) / 85));
    nodes = [];
    for (let y = cell / 2; y < H + cell / 2; y += cell) {
      for (let x = cell / 2; x < W + cell / 2; x += cell) {
        const ax = x + (Math.random() - .5) * cell * .8;
        const ay = y + (Math.random() - .5) * cell * .8;
        nodes.push({ ax, ay, x: ax, y: ay, ph: Math.random() * 6.28, r: 1.6 + Math.random() * 1.6 });
      }
    }
    // k-nearest edges (k = 3), deduplicated
    const set = new Set();
    edges = [];
    nodes.forEach((n, i) => {
      nodes.map((m, j) => [j, (m.ax - n.ax) ** 2 + (m.ay - n.ay) ** 2])
        .filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3)
        .forEach(([j]) => {
          const k = i < j ? i + "-" + j : j + "-" + i;
          if (!set.has(k)) { set.add(k); edges.push([Math.min(i, j), Math.max(i, j)]); }
        });
    });
    pulses = [];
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
    fctx.putImageData(img, 0, 0);
    ctx.globalAlpha = 0.30;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(fieldCanvas, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    drawField(t);

    for (const n of nodes) {
      n.x = n.ax + Math.sin(t * 0.00025 + n.ph) * 6;
      n.y = n.ay + Math.cos(t * 0.0002 + n.ph) * 6;
    }

    // edges
    ctx.lineWidth = 1;
    for (const [a, b] of edges) {
      const A = nodes[a], B = nodes[b];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      const near = Math.max(0, 1 - Math.hypot(mx - pointer.x, my - pointer.y) / 220);
      ctx.strokeStyle = `rgba(22, 28, 38, ${0.07 + near * 0.22})`;
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    }

    // message-passing pulses
    if (Math.random() < 0.18 && pulses.length < 40) {
      const e = edges[(Math.random() * edges.length) | 0];
      const dir = Math.random() < .5;
      pulses.push({ a: dir ? e[0] : e[1], b: dir ? e[1] : e[0], k: 0, sp: 0.006 + Math.random() * 0.008 });
    }
    pulses = pulses.filter(p => p.k <= 1);
    for (const p of pulses) {
      p.k += p.sp;
      const A = nodes[p.a], B = nodes[p.b];
      const x = A.x + (B.x - A.x) * p.k, y = A.y + (B.y - A.y) * p.k;
      const tail = Math.max(0, p.k - 0.25);
      const tx = A.x + (B.x - A.x) * tail, ty = A.y + (B.y - A.y) * tail;
      const c = ramp(fieldAt(x / W, y / H, t));
      const g = ctx.createLinearGradient(tx, ty, x, y);
      g.addColorStop(0, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0)`);
      g.addColorStop(1, `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0.9)`);
      ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    }

    // nodes coloured by local thermal value
    for (const n of nodes) {
      const v = fieldAt(n.x / W, n.y / H, t);
      const c = ramp(v);
      const near = Math.max(0, 1 - Math.hypot(n.x - pointer.x, n.y - pointer.y) / 180);
      const r = n.r + near * 2;
      ctx.beginPath(); ctx.arc(n.x, n.y, r + 1.4, 0, 6.283);
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.283);
      ctx.fillStyle = `rgb(${c[0] * .85 | 0},${c[1] * .85 | 0},${c[2] * .85 | 0})`; ctx.fill();
    }
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0, raf = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;      // ~30 fps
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
  window.addEventListener("pointermove", e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  reduce.addEventListener?.("change", start);
})();
