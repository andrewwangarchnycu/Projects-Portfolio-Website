/* Taichung YouBike 2.0 — 3D hexagon map
   Grid constants must match scripts/build_taichung_hex.py */
(function () {
  const LIVE_URL = "https://newdatacenter.taichung.gov.tw/api/v1/no-auth/resource.download?rid=bf0fee92-9980-418c-a095-2eacf2eb49f6";
  const SNAPSHOT_URL = "../../data/youbike-taichung-snapshot.json";
  const GRID_URL = "../../data/taichung-hex-grid.json";
  const BOUNDARY_URL = "../../data/taichung-boundary.geojson";

  proj4.defs("EPSG:3826", "+proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs");
  const toTM2 = proj4("EPSG:4326", "EPSG:3826");

  /* ---------- Encodings ---------- */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const METRICS = {
    bikes: {
      title: "Available bikes per cell",
      breaks: [0, 3, 6, 11, 21],
      labels: ["0–2", "3–5", "6–10", "11–20", "21+"],
      colors: ["#84b9f3", "#519ced", "#2370cd", "#1757ac", "#0e3d7e"],   // sequential blue
      ends: ["fewer", "more"],
      note: "Column height and colour both show the number of bikes ready to rent in each 250 m cell.",
      value: d => d.bikes,
      elevation: d => d.bikes * 45
    },
    ratio: {
      title: "Bikes ÷ docks per cell",
      breaks: [0, 0.2, 0.4, 0.6, 0.8],
      labels: ["<20%", "20–40", "40–60", "60–80", "≥80%"],
      colors: ["#b3261e", "#ef9a8f", "#d0d0d0", "#84b9f3", "#1757ac"],   // diverging red ↔ grey ↔ blue
      ends: ["empty — hard to rent", "full — hard to return"],
      note: "Share of docks holding a bike. Low (red) means riders may not find a bike; high (blue) means returning one may be difficult.",
      value: d => d.ratio,
      elevation: d => d.ratio * 2500
    }
  };
  let metric = "bikes";
  const colorOf = (m, v) => hex(m.colors[m.breaks.filter(b => v >= b).length - 1]);

  /* ---------- Hex geometry (flat-top) ---------- */
  let G; // grid meta
  const SQ3 = Math.sqrt(3);
  function hexCorners(q, r, scale = 1) {
    const R = 2 * G.apothem_m / SQ3;
    const cx = G.origin[0] + 1.5 * R * q;
    const cy = G.origin[1] + SQ3 * R * (r + q / 2);
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 3 * i;
      pts.push(toTM2.inverse([cx + R * scale * Math.cos(a), cy + R * scale * Math.sin(a)]));
    }
    pts.push(pts[0]);
    return pts;
  }
  function pointToCell(lng, lat) {
    const R = 2 * G.apothem_m / SQ3;
    const [x, y] = toTM2.forward([lng, lat]);
    const dx = x - G.origin[0], dy = y - G.origin[1];
    const qf = (2 / 3 * dx) / R, rf = (-1 / 3 * dx + SQ3 / 3 * dy) / R, sf = -qf - rf;
    let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf);
    const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
    return [q, r];
  }

  /* ---------- Map ---------- */
  const key = (window.SITE_CONFIG || {}).cartoKey || "";
  const map = new maplibregl.Map({
    container: "map",
    style: `https://basemaps.cartocdn.com/gl/positron-gl-style/style.json${key ? "?key=" + encodeURIComponent(key) : ""}`,
    center: [120.66, 24.12],
    zoom: 11.2,
    pitch: 52,
    bearing: -18,
    maxPitch: 75,
    attributionControl: { compact: true }
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");

  const overlay = new deck.MapboxOverlay({ interleaved: false, layers: [], getTooltip });
  map.addControl(overlay);

  let baseGrid = [], cells = [], boundary = null;

  function layers() {
    const m = METRICS[metric];
    return [
      new deck.PolygonLayer({
        id: "grid",
        data: baseGrid,
        getPolygon: d => d.polygon,
        filled: false, stroked: true,
        getLineColor: [25, 25, 25, 28], lineWidthMinPixels: 0.5
      }),
      boundary && new deck.GeoJsonLayer({
        id: "boundary",
        data: boundary,
        filled: false, stroked: true,
        getLineColor: [25, 25, 25, 160], lineWidthMinPixels: 1.5
      }),
      new deck.PolygonLayer({
        id: "cells",
        data: cells,
        getPolygon: d => d.polygon,
        extruded: true, wireframe: false, pickable: true, autoHighlight: true,
        highlightColor: [255, 196, 0, 230],
        getElevation: m.elevation,
        getFillColor: d => colorOf(m, m.value(d)),
        material: { ambient: 0.55, diffuse: 0.6, shininess: 20, specularColor: [40, 40, 40] },
        transitions: { getElevation: 600, getFillColor: 400 },
        updateTriggers: { getElevation: metric, getFillColor: metric }
      })
    ].filter(Boolean);
  }
  const redraw = () => overlay.setProps({ layers: layers() });

  function getTooltip({ object }) {
    if (!object) return null;
    const d = object;
    const names = d.stations.slice(0, 4).map(s => s.replace(/^YouBike2\.0_/, "")).join("<br>");
    const more = d.stations.length > 4 ? `<br>+ ${d.stations.length - 4} more` : "";
    return {
      html: `<div class="tt"><b>${d.area}</b>
        <div class="row"><span>Available bikes</span><span>${d.bikes}</span></div>
        <div class="row"><span>Docks</span><span>${d.docks}</span></div>
        <div class="row"><span>Bikes ÷ docks</span><span>${Math.round(d.ratio * 100)}%</span></div>
        <div class="row"><span>Stations</span><span>${d.stations.length}</span></div>
        <div class="muted" style="margin-top:4px">${names}${more}</div></div>`,
      style: { background: "#191919", color: "#fff", borderRadius: "6px", padding: "8px 10px", maxWidth: "260px" }
    };
  }

  /* ---------- Legend ---------- */
  function renderLegend() {
    const m = METRICS[metric];
    document.getElementById("legend-title").textContent = m.title;
    document.getElementById("legend").innerHTML =
      m.colors.map(c => `<i style="background:${c}"></i>`).join("") +
      m.labels.map(l => `<span>${l}</span>`).join("");
    document.getElementById("legend-ends").innerHTML = `<span>${m.ends[0]}</span><span>${m.ends[1]}</span>`;
    document.getElementById("legend-note").textContent = m.note;
  }
  document.querySelectorAll(".seg button").forEach(b => b.addEventListener("click", () => {
    metric = b.dataset.metric;
    document.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", x === b));
    renderLegend(); redraw();
  }));
  const panel = document.getElementById("panel"), collapse = document.getElementById("collapse");
  collapse.addEventListener("click", () => {
    const c = panel.classList.toggle("collapsed");
    collapse.textContent = c ? "Show" : "Hide"; collapse.setAttribute("aria-expanded", !c);
  });

  /* ---------- Data ---------- */
  async function fetchJSON(url, ms = 12000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctl.signal, cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      const txt = (await res.text()).replace(/^﻿/, "");
      return JSON.parse(txt);
    } finally { clearTimeout(t); }
  }

  const fmtTime = s => s && s.length >= 12 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}` : "";

  function aggregate(stations) {
    const byCell = new Map();
    let latest = "", bikes = 0, docks = 0, active = 0;
    for (const s of stations) {
      if (String(s.act) !== "1") continue;
      const lat = +s.lat, lng = +s.lng, tot = +s.tot, sbi = +s.sbi;
      if (!isFinite(lat) || !isFinite(lng) || !tot) continue;
      const [q, r] = pointToCell(lng, lat);
      const k = q + "," + r;
      let c = byCell.get(k);
      if (!c) { c = { q, r, bikes: 0, docks: 0, stations: [], areas: {} }; byCell.set(k, c); }
      c.bikes += sbi; c.docks += tot; c.stations.push(s.sna || s.sno);
      c.areas[s.sarea] = (c.areas[s.sarea] || 0) + 1;
      bikes += sbi; docks += tot; active++;
      if (s.mday > latest) latest = s.mday;
    }
    cells = [...byCell.values()].map(c => ({
      ...c,
      ratio: c.docks ? Math.min(1, c.bikes / c.docks) : 0,
      area: Object.entries(c.areas).sort((a, b) => b[1] - a[1])[0][0],
      polygon: hexCorners(c.q, c.r, 0.9)            // 10% inset = visible gap between columns
    }));
    const n = v => v.toLocaleString("en-US");
    document.getElementById("s-bikes").textContent = n(bikes);
    document.getElementById("s-docks").textContent = n(docks);
    document.getElementById("s-stations").textContent = n(active);
    document.getElementById("s-cells").textContent = n(cells.length);
    return latest;
  }

  async function loadStations() {
    const dot = document.getElementById("dot"), status = document.getElementById("status");
    status.textContent = "Loading live data…";
    let data, live = true;
    try { data = await fetchJSON(LIVE_URL); }
    catch (e) { live = false; data = await fetchJSON(SNAPSHOT_URL); }
    const latest = aggregate(data);
    dot.className = "dot " + (live ? "live" : "snap");
    status.textContent = (live ? "Live · updated " : "Snapshot (live API unavailable) · ") + fmtTime(latest);
    redraw();
  }

  async function init() {
    const [grid, bnd] = await Promise.all([fetchJSON(GRID_URL), fetchJSON(BOUNDARY_URL)]);
    G = grid; boundary = bnd;
    baseGrid = G.cells.map(([q, r]) => ({ polygon: hexCorners(q, r) }));
    redraw();
    await loadStations();
  }

  document.getElementById("refresh").addEventListener("click", () => loadStations().catch(err => {
    document.getElementById("status").textContent = "Could not load data: " + err.message;
  }));

  renderLegend();
  map.on("load", () => init().catch(err => {
    document.getElementById("status").textContent = "Could not load data: " + err.message;
  }));
})();
