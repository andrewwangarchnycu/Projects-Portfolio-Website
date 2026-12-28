/* Colour ramps, gridded live fields (Open-Meteo) and wind particles. */
(function () {
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const RAMPS = {};
  for (const k in CFG.ramps) RAMPS[k] = CFG.ramps[k].map(([t, h]) => [t, hex(h)]);

  function ramp(name, t, alpha = 255) {
    const s = RAMPS[name];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    for (let i = 1; i < s.length; i++) {
      if (t <= s[i][0]) {
        const [t0, c0] = s[i - 1], [t1, c1] = s[i], k = (t - t0) / (t1 - t0 || 1);
        return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k, alpha];
      }
    }
    return [...s[s.length - 1][1], alpha];
  }
  const css = (name) => "linear-gradient(90deg," + CFG.ramps[name].map(([t, h]) => `${h} ${t * 100}%`).join(",") + ")";

  /* ---------- live grid ---------- */
  const [W, S, E, N] = CFG.bbox, { nx, ny } = CFG.grid;
  const lons = [], lats = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    lons.push(+(W + (E - W) * i / (nx - 1)).toFixed(4));
    lats.push(+(S + (N - S) * j / (ny - 1)).toFixed(4));
  }

  async function fetchJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status + " " + url);
    return r.json();
  }

  /** One request per API for the whole grid. Returns flat arrays, row-major from south-west. */
  async function loadGrid() {
    const q = `latitude=${lats.join(",")}&longitude=${lons.join(",")}&timezone=Asia%2FTaipei`;
    const [wx, aq] = await Promise.all([
      fetchJSON(`${CFG.live.weather}?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`),
      fetchJSON(`${CFG.live.air}?${q}&current=pm2_5,european_aqi`).catch(() => null)
    ]);
    const g = { temp: [], feel: [], rh: [], u: [], v: [], speed: [], pm25: [], time: wx[0].current.time };
    wx.forEach(p => {
      const c = p.current, rad = c.wind_direction_10m * Math.PI / 180;
      g.temp.push(c.temperature_2m); g.feel.push(c.apparent_temperature); g.rh.push(c.relative_humidity_2m);
      g.speed.push(c.wind_speed_10m);
      g.u.push(-c.wind_speed_10m * Math.sin(rad));     // direction is where the wind comes FROM
      g.v.push(-c.wind_speed_10m * Math.cos(rad));
    });
    if (aq) aq.forEach(p => g.pm25.push(p.current.pm2_5));
    return g;
  }

  /** Bilinear sample of a grid array at lon/lat. */
  function sample(arr, lon, lat) {
    const fx = (lon - W) / (E - W) * (nx - 1), fy = (lat - S) / (N - S) * (ny - 1);
    if (fx < 0 || fy < 0 || fx > nx - 1 || fy > ny - 1) return null;
    const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(ny - 2, Math.floor(fy));
    const a = fx - i, b = fy - j, at = (x, y) => arr[y * nx + x];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  }

  const range = arr => { let lo = Infinity, hi = -Infinity; for (const v of arr) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };

  /** Smooth raster of a grid field, coloured by a ramp, for a deck BitmapLayer. */
  function raster(arr, rampName, alpha = 170, size = [230, 270]) {
    const [lo, hi] = range(arr), span = Math.max(hi - lo, 0.5);
    const c = document.createElement("canvas");
    c.width = size[0]; c.height = size[1];
    const ctx = c.getContext("2d"), img = ctx.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      const lat = N - (N - S) * y / (c.height - 1);
      for (let x = 0; x < c.width; x++) {
        const lon = W + (E - W) * x / (c.width - 1);
        const v = sample(arr, lon, lat);
        // soft edge so the field fades out instead of ending in a hard rectangle
        const ex = Math.min(x, c.width - 1 - x) / (c.width * .22), ey = Math.min(y, c.height - 1 - y) / (c.height * .22);
        const edge = Math.min(1, ex, ey);
        const col = ramp(rampName, (v - lo) / span, alpha * edge * edge * (3 - 2 * edge));
        const o = (y * c.width + x) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = col[3];
      }
    }
    ctx.putImageData(img, 0, 0);
    return { image: c, bounds: [W, S, E, N], lo, hi: lo + span };
  }

  /* ---------- wind particles ---------- */
  function particles(n = 1400) {
    const ps = [];
    const spawn = p => { p.lon = W + Math.random() * (E - W); p.lat = S + Math.random() * (N - S); p.age = Math.random() * 120 | 0; return p; };
    for (let i = 0; i < n; i++) ps.push(spawn({}));
    const latScale = 1 / 111320, lonScale = 1 / (111320 * Math.cos(25.05 * Math.PI / 180));
    return {
      list: ps,
      /** Advance by dt seconds with a time warp so motion is visible at city scale. */
      step(grid, dt) {
        const warp = 260;                                  // 1 s on screen ≈ 4 min of real wind
        for (const p of ps) {
          const u = sample(grid.u, p.lon, p.lat), v = sample(grid.v, p.lon, p.lat);
          if (u === null || ++p.age > 140) { spawn(p); p.age = 0; p.plon = p.lon; p.plat = p.lat; continue; }
          p.lon += u * dt * warp * lonScale;
          p.lat += v * dt * warp * latScale;
          p.speed = Math.hypot(u, v);
          // tail: a fixed-length streak behind the particle, along the flow
          const k = 0.0045 / Math.max(p.speed, 0.3);
          p.plon = p.lon - u * k * lonScale / latScale; p.plat = p.lat - v * k;
        }
      }
    };
  }

  window.FIELD = { ramp, css, loadGrid, sample, raster, particles, range };
})();
