/* Taipei Urban Field — map, layers, live data and panel. */
(async function () {
  const { ramp, css, loadGrid, raster, particles, range } = FIELD;
  const $ = s => document.querySelector(s);
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ================================================================ map */
  const map = new maplibregl.Map({
    container: "map", style: CFG.basemap, ...CFG.view,
    maxPitch: 75, antialias: true, attributionControl: false
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
  const overlay = new deck.MapboxOverlay({ interleaved: false, layers: [], getTooltip: tooltip });
  map.addControl(overlay);
  await new Promise(r => map.once("load", r));
  document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");   // start as the (i) icon

  /* ================================================================ data */
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const [villages, mrt, shelters, flood, liq, parks, rivers, pumps, mrtLines, meta, crowd] = await Promise.all(
    ["villages", "mrt", "shelters", "flood", "liquefaction", "parks", "rivers", "pumps", "mrt_lines"]
      .map(n => getJSON(`data/${n}.geojson`)).concat(getJSON("data/meta.json"), getJSON("data/mrt_crowd.json")));

  const live = { bikes: null, bikesAt: null, grid: null, gridAt: null, sensors: null, sensorsAt: null, sensorHost: null };
  const SENSOR_KEY = { heat: "temp", air: "pm25", rh: "rh" };   // env field -> micro-sensor reading
  const swarm = particles();
  const trainsLive = CFG.live.metro ? METROLIVE.create(crowd.stations, CFG.live.metro) : null;
  const LINE_COLOR = Object.fromEntries(mrtLines.features.map(f => [f.properties.line, f.properties.color]));

  /* polygon area in km² (equirectangular, fine at city scale) */
  function areaKm2(geom) {
    const k = 111.32, c = Math.cos(25.05 * Math.PI / 180);
    const ring = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a) / 2 * k * k * c; };
    const polys = geom.type === "MultiPolygon" ? geom.coordinates : [geom.coordinates];
    return polys.reduce((s, p) => s + ring(p[0]) - p.slice(1).reduce((h, r) => h + ring(r), 0), 0);
  }

  /* ================================================================ themes */
  const POP_METRICS = {
    density: { label: "Density", unit: "/km²", get: p => p.density, max: 60000, ramp: "thermal", fmt: v => fmt(v) },
    aged:    { label: "Aged 65+", unit: "%", get: p => p.aged * 100, max: 32, min: 12, ramp: "heat", fmt: v => fmt(v, 1) },
    kids:    { label: "Under 15", unit: "%", get: p => p.kids * 100, max: 18, min: 6, ramp: "green", fmt: v => fmt(v, 1) }
  };
  const ENV_FIELDS = {
    heat: { label: "Heat", key: "feel", ramp: "thermal", unit: "°C", name: "Apparent temperature" },
    wind: { label: "Wind", key: "speed", ramp: "wind", unit: "m/s", name: "Wind speed, 10 m" },
    air:  { label: "PM2.5", key: "pm25", ramp: "heat", unit: "µg/m³", name: "Fine particulate matter" },
    rh:   { label: "Humidity", key: "rh", ramp: "water", unit: "%", name: "Relative humidity, 2 m" }
  };
  const METRO_DAYS = {
    weekday: { label: "Weekday" },
    weekend: { label: "Weekend" }
  };
  const tpeHour = () => +new Date().toLocaleString("en-GB", { timeZone: "Asia/Taipei", hour: "2-digit", hour12: false }) % 24;
  const RISK_VIEWS = {
    flood: { label: "Flood", name: "Ponding depth, 130 mm/h storm" },
    liq:   { label: "Liquefaction", name: "Soil liquefaction potential" },
    shelter: { label: "Shelters", name: "Evacuation shelter capacity" }
  };

  const state = { theme: "mobility", pop: "density", env: "heat", risk: "flood", metro: "weekday", hour: tpeHour(), play: false, t: 0, enter: 0 };

  const THEMES = {
    mobility: {
      no: "01", title: "Mobility", lede: "YouBike 2.0 dock stations, live. Column height = bikes available, colour = how full the dock is. White rings = MRT stations.",
      camera: { zoom: 12.1, pitch: 58, bearing: -24, center: [121.54, 25.045] },
      modes: null
    },
    environment: {
      no: "02", title: "Environment", lede: "Live fields over the basin: heat, wind, PM2.5 and humidity from a weather model, with EPA micro-sensor readings as dots when that feed is up. Streaks follow the current wind. Teal = parks.",
      camera: { zoom: 11.1, pitch: 40, bearing: -10, center: [121.55, 25.08] },
      modes: ENV_FIELDS, key: "env"
    },
    population: {
      no: "03", title: "Population", lede: "456 villages (里). Height = residents per km², colour = the selected indicator. Household registration data.",
      camera: { zoom: 11.6, pitch: 60, bearing: 20, center: [121.53, 25.05] },
      modes: POP_METRICS, key: "pop"
    },
    risk: {
      no: "04", title: "Urban risk", lede: "Where water collects in an extreme storm, where the ground may liquefy in an earthquake, and where people can shelter.",
      camera: { zoom: 11.5, pitch: 45, bearing: -30, center: [121.53, 25.06] },
      modes: RISK_VIEWS, key: "risk"
    },
    metro: {
      no: "05", title: "Metro", lede: `Riders by hour on an average day in ${crowd.month}. Column = people entering and leaving each station that hour; arcs = the busiest trips, from origin (teal) to destination (orange).${CFG.live.metro ? " Bright dots = trains running now, placed from live platform arrival boards." : ""}`,
      camera: { zoom: 11.4, pitch: 55, bearing: 12, center: [121.53, 25.04] },
      modes: METRO_DAYS, key: "metro"
    }
  };

  /* ================================================================ layers */
  const L = deck;
  const base = () => [
    new L.GeoJsonLayer({ id: "rivers", data: rivers, filled: true, stroked: false, getFillColor: [40, 90, 140, 70] })
  ];
  const mrtLayer = (on) => new L.ScatterplotLayer({
    id: "mrt", data: mrt.features, pickable: on, visible: on,
    getPosition: f => f.geometry.coordinates, getRadius: 70, radiusMinPixels: 3,
    stroked: true, filled: true, getFillColor: [10, 12, 16, 230], getLineColor: [240, 238, 230, 230], lineWidthMinPixels: 1.4
  });

  function mobilityLayers() {
    const data = live.bikes || [];
    return [
      new L.ColumnLayer({
        id: "bikes", data, pickable: true, diskResolution: 6, radius: 42, extruded: true,
        getPosition: d => [d.longitude, d.latitude],
        getElevation: d => d.available_rent_bikes,
        elevationScale: 28 * state.enter,
        getFillColor: d => ramp("wind", 1 - d.available_rent_bikes / Math.max(1, d.Quantity), 235),
        material: { ambient: .55, diffuse: .6, shininess: 24 },
        transitions: { elevationScale: { duration: 1200, easing: t => 1 - Math.pow(1 - t, 3) } },
        updateTriggers: { getFillColor: live.bikesAt, getElevation: live.bikesAt }
      }),
      mrtLayer(true)
    ];
  }

  function environmentLayers() {
    const out = [
      new L.GeoJsonLayer({
        id: "parks", data: parks, pickable: true, filled: true, stroked: true,
        getFillColor: [55, 160, 142, 120], getLineColor: [143, 202, 163, 160], lineWidthMinPixels: .6
      })
    ];
    if (!live.grid) return out;
    const f = ENV_FIELDS[state.env];
    const arr = live.grid[f.key];
    if (arr && arr.length) {
      const r = live.raster || (live.raster = raster(arr, f.ramp, 120));
      out.unshift(new L.BitmapLayer({ id: "field-" + state.env + live.gridAt, image: r.image, bounds: r.bounds, opacity: .85 }));
    }
    const sk = SENSOR_KEY[state.env];
    if (live.sensors && sk) {
      const vals = live.sensors.map(x => x[sk]).filter(v => v != null), [lo, hi] = range(vals), span = Math.max(hi - lo, .5);
      out.push(new L.ScatterplotLayer({
        id: "sensors-" + sk, data: live.sensors.filter(x => x[sk] != null), pickable: true, stroked: true,
        getPosition: x => x.pos, getRadius: 60, radiusMinPixels: 3.5, radiusMaxPixels: 9,
        getFillColor: x => ramp(f.ramp, (x[sk] - lo) / span, 255), getLineColor: [7, 8, 10, 230], lineWidthMinPixels: 1
      }));
    }
    out.push(new L.LineLayer({
      id: "wind", data: swarm.list, widthMinPixels: 1.2, widthUnits: "pixels", getWidth: 1.2,
      getSourcePosition: p => [p.plon, p.plat], getTargetPosition: p => [p.lon, p.lat],
      getColor: p => { const a = Math.min(1, p.age / 20, (140 - p.age) / 30); return [240, 238, 230, 200 * Math.max(0, a)]; },
      updateTriggers: { getSourcePosition: state.t, getTargetPosition: state.t, getColor: state.t }
    }));
    return out;
  }

  function populationLayers() {
    const m = POP_METRICS[state.pop], lo = m.min || 0;
    return [new L.GeoJsonLayer({
      id: "villages", data: villages, pickable: true, filled: true, stroked: true, extruded: true, wireframe: true,
      getElevation: f => f.properties.density,
      elevationScale: .045 * state.enter,
      getFillColor: f => ramp(m.ramp, (m.get(f.properties) - lo) / (m.max - lo), 225),
      getLineColor: [12, 14, 18, 200], lineWidthMinPixels: .4,
      material: { ambient: .5, diffuse: .65, shininess: 16 },
      transitions: { elevationScale: { duration: 1400, easing: t => 1 - Math.pow(1 - t, 3) }, getFillColor: 600 },
      updateTriggers: { getFillColor: state.pop }
    })];
  }

  function riskLayers() {
    const v = state.risk, out = [];
    out.push(new L.GeoJsonLayer({
      id: "flood", data: flood, pickable: v === "flood", filled: true, stroked: v === "flood", getLineColor: [191, 231, 242, 160], lineWidthMinPixels: .6,
      getFillColor: f => ramp("water", .45 + f.properties.level * .11, v === "flood" ? 190 + f.properties.level * 13 : 50),
      updateTriggers: { getFillColor: v }
    }));
    out.push(new L.GeoJsonLayer({
      id: "liq", data: liq, pickable: v === "liq", filled: true, stroked: v === "liq",
      getFillColor: f => ramp("heat", f.properties.class / 3, v === "liq" ? 70 + f.properties.class * 35 : 25),
      getLineColor: f => ramp("heat", f.properties.class / 3, 200), lineWidthMinPixels: .5,
      updateTriggers: { getFillColor: v }
    }));
    out.push(new L.ScatterplotLayer({
      id: "pumps", data: pumps.features, pickable: true,
      getPosition: f => f.geometry.coordinates, getRadius: 45, radiusMinPixels: 2.5,
      getFillColor: [127, 208, 207, v === "flood" ? 255 : 90]
    }));
    out.push(new L.ScatterplotLayer({
      id: "shelters", data: shelters.features, pickable: true, stroked: true,
      getPosition: f => f.geometry.coordinates,
      getRadius: f => Math.sqrt(Math.min(f.properties.capacity, 2500)) * (v === "shelter" ? 7 : 3), radiusMinPixels: 2,
      getFillColor: [241, 223, 125, v === "shelter" ? 150 : 40], getLineColor: [246, 231, 200, v === "shelter" ? 230 : 90], lineWidthMinPixels: 1,
      transitions: { getRadius: 600 }, updateTriggers: { getRadius: v, getFillColor: v }
    }));
    return out;
  }

  /* ---- metro: lines, hourly station volume, busiest trips ---- */
  const metroVol = (i, h = state.hour) => { const d = crowd[state.metro]; return d.in[i][h] + d.out[i][h]; };
  function metroLayers() {
    const d = crowd[state.metro], h = state.hour, S = crowd.stations;
    const flows = d.flows[h], fmax = Math.max(1, ...flows.map(f => f[2]));
    return [
      new L.PathLayer({ id: "mrt-glow", data: mrtLines.features, getPath: f => f.geometry.coordinates,
        getColor: f => [...f.properties.color, 60], widthUnits: "pixels", getWidth: 9, capRounded: true, jointRounded: true }),
      new L.PathLayer({ id: "mrt-lines", data: mrtLines.features, pickable: true, getPath: f => f.geometry.coordinates,
        getColor: f => [...f.properties.color, 255], widthUnits: "pixels", getWidth: 2.2, capRounded: true, jointRounded: true }),
      new L.ColumnLayer({
        id: "metro-stations", data: S.map((s, i) => ({ ...s, i })), pickable: true, diskResolution: 12, radius: 120, extruded: true,
        getPosition: s => s.pos, getElevation: s => Math.sqrt(metroVol(s.i)),   // sqrt: Taipei Main would dwarf the rest
        elevationScale: 13 * state.enter,
        getFillColor: s => ramp("thermal", .3 + .7 * Math.min(1, Math.sqrt(metroVol(s.i) / 30000)), 235),
        material: { ambient: .55, diffuse: .6, shininess: 30 },
        transitions: { elevationScale: { duration: 1200, easing: t => 1 - Math.pow(1 - t, 3) }, getElevation: 700, getFillColor: 700 },
        updateTriggers: { getElevation: [h, state.metro], getFillColor: [h, state.metro] }
      }),
      new L.ArcLayer({
        id: "metro-flows", data: flows, pickable: true, greatCircle: false,
        getSourcePosition: f => S[f[0]].pos, getTargetPosition: f => S[f[1]].pos,
        getSourceColor: [127, 208, 207, 210], getTargetColor: [244, 168, 96, 230],
        getWidth: f => 1 + 6 * f[2] / fmax, getHeight: .55, widthUnits: "pixels",
        transitions: { getWidth: 600 }
      }),
      ...trainLayers()
    ];
  }
  /* live trains: glow + short tail + bright core, in the line colour */
  function trainLayers() {
    if (!trainsLive || !trainsLive.state.ok) return [];
    const tr = live.trains = trainsLive.trains(), col = t => LINE_COLOR[t.line.replace(/A$/, "")] || [236, 233, 225];
    const top = { depthCompare: "always" };   // draw over columns and arcs
    const pos = t => [...t.pos, 30], u = { getPosition: state.t, getSourcePosition: state.t, getTargetPosition: state.t };
    return [
      new L.LineLayer({ id: "train-tails", data: tr, parameters: top, getSourcePosition: pos, getTargetPosition: t => [...t.tail, 30],
        getColor: t => [...col(t), 190], getWidth: 4, widthUnits: "pixels", updateTriggers: u }),
      new L.ScatterplotLayer({ id: "train-glow", data: tr, parameters: top, getPosition: pos, getRadius: 15, radiusUnits: "pixels",
        getFillColor: t => [...col(t), 85], updateTriggers: u }),
      new L.ScatterplotLayer({ id: "trains", data: tr, parameters: top, pickable: true, getPosition: pos, getRadius: 5, radiusUnits: "pixels",
        getFillColor: [255, 250, 240, 255], stroked: true, getLineColor: t => [...col(t), 255], lineWidthUnits: "pixels", getLineWidth: 2.5,
        updateTriggers: u })
    ];
  }

  const LAYERS = { mobility: mobilityLayers, environment: environmentLayers, population: populationLayers, risk: riskLayers, metro: metroLayers };
  const render = () => overlay.setProps({ layers: [...base(), ...LAYERS[state.theme]()] });

  /* ================================================================ tooltip */
  function tooltip({ object, layer }) {
    if (!object || !layer) return null;
    const p = object.properties || object, id = layer.id;
    let h = "";
    if (id === "bikes") h = `<b>${p.sna.replace("YouBike2.0_", "")}</b><span>${p.snaen.replace("YouBike2.0_", "")}</span>
      <i>Bikes</i><em>${p.available_rent_bikes}</em><i>Open docks</i><em>${p.available_return_bikes}</em><i>Updated</i><em>${p.mday.slice(11, 16)}</em>`;
    else if (id === "mrt") h = `<b>${p.name}</b><span>MRT station</span>`;
    else if (id === "villages") h = `<b>${p.district} ${p.village}</b><span>Village</span>
      <i>Residents</i><em>${fmt(p.pop)}</em><i>Density</i><em>${fmt(p.density)} /km²</em><i>Aged 65+</i><em>${fmt(p.aged * 100, 1)}%</em><i>Under 15</i><em>${fmt(p.kids * 100, 1)}%</em>`;
    else if (id === "parks") h = `<b>${p.name && p.name !== "無" ? p.name : "Park"}</b><span>Park</span><i>Area</i><em>${fmt(p.area)} m²</em>`;
    else if (id === "flood") h = `<b>Ponding ${p.depth.replace("_", " – ").replace("Above", "&gt;")}</b><span>130 mm/h simulation</span>`;
    else if (id === "liq") h = `<b>${["", "Low", "Medium", "High"][p.class]} potential</b><span>Soil liquefaction</span>`;
    else if (id === "shelters") h = `<b>${p.name}</b><span>${p.district} · ${p.indoor ? "indoor" : "outdoor"}</span><i>Capacity</i><em>${fmt(p.capacity)}</em>`;
    else if (id === "pumps") h = `<b>${p.name}</b><span>Pumping station</span>`;
    else if (id === "metro-stations") { const d = crowd[state.metro]; h = `<b>${p.name}</b><span>${String(state.hour).padStart(2, "0")}:00–${String(state.hour + 1).padStart(2, "0")}:00 · ${state.metro}</span>
      <i>Entering</i><em>${fmt(d.in[p.i][state.hour])}</em><i>Leaving</i><em>${fmt(d.out[p.i][state.hour])}</em><i>All day, in</i><em>${fmt(d.in[p.i].reduce((a, b) => a + b, 0))}</em>`; }
    else if (id === "metro-flows") { const S = crowd.stations; h = `<b>${S[object[0]].name} → ${S[object[1]].name}</b><span>Trips this hour, average day</span><i>Riders</i><em>${fmt(object[2])}</em>`; }
    else if (id.startsWith("sensors-")) h = `<b>${p.name || "Micro sensor"}</b><span>EPA micro sensor · ${(p.time || "").slice(11, 16)}</span>
      ${p.pm25 != null ? `<i>PM2.5</i><em>${fmt(p.pm25, 1)} µg/m³</em>` : ""}${p.temp != null ? `<i>Temperature</i><em>${fmt(p.temp, 1)} °C</em>` : ""}${p.rh != null ? `<i>Humidity</i><em>${fmt(p.rh)} %</em>` : ""}`;
    else if (id === "trains") h = `<b>To ${object.dName}</b><span>${object.line} line · live estimate</span>
      ${object.from ? `<i>${object.dwell ? "Stopped at" : "Running from"}</i><em>${object.from}</em>
      <i>Next stop</i><em>${object.next}, ${object.toNext < 45 ? "arriving" : "~" + Math.round(object.toNext / 60) + " min"}</em>`
      : `<i>Waiting at</i><em>${object.next}</em><i>Departs in</i><em>${object.toNext < 45 ? "under 1 min" : "~" + Math.round(object.toNext / 60) + " min"}</em>`}`;
    else if (id === "mrt-lines") h = `<b>${p.name} line</b><span>Taipei Metro</span>`;
    else return null;
    return { html: `<div class="tt">${h}</div>`, className: "tt-wrap", style: { background: "none", padding: 0 } };
  }

  /* ================================================================ panel */
  function kpis() {
    const t = state.theme;
    if (t === "mobility") {
      const b = live.bikes || [];
      const bikes = b.reduce((s, d) => s + d.available_rent_bikes, 0), docks = b.reduce((s, d) => s + d.Quantity, 0);
      const empty = b.filter(d => d.available_rent_bikes === 0).length, full = b.filter(d => d.available_return_bikes === 0).length;
      return [
        ["Bikes available", bikes, ""], ["Stations", b.length, ""],
        ["Empty stations", b.length ? empty / b.length * 100 : 0, "%", 1], ["Full stations", b.length ? full / b.length * 100 : 0, "%", 1]
      ];
    }
    if (t === "environment") {
      const g = live.grid;
      if (!g) return [["Loading", 0, ""]];
      const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
      const sv = k => (live.sensors || []).map(x => x[k]).filter(v => v != null);
      const tc = sv("temp"), rh = sv("rh"), pm = sv("pm25");
      return [
        ["Air temperature", tc.length ? mean(tc) : mean(g.temp), "°C", 1], ["Humidity", rh.length ? mean(rh) : mean(g.rh), "%"],
        ["Wind, mean", mean(g.speed), "m/s", 1], ["PM2.5, mean", pm.length ? mean(pm) : g.pm25.length ? mean(g.pm25) : 0, "µg/m³", 1]
      ];
    }
    if (t === "population") {
      const ps = villages.features.map(f => f.properties);
      const pop = ps.reduce((s, p) => s + p.pop, 0), area = ps.reduce((s, p) => s + p.area, 0);
      const aged = ps.reduce((s, p) => s + p.aged * p.pop, 0) / pop, kids = ps.reduce((s, p) => s + p.kids * p.pop, 0) / pop;
      return [["Residents", pop, ""], ["Mean density", pop / area, "/km²"], ["Aged 65+", aged * 100, "%", 1], ["Under 15", kids * 100, "%", 1]];
    }
    if (t === "metro") {
      const d = crowd[state.metro], h = state.hour, S = crowd.stations;
      const hourIn = d.in.reduce((s, a) => s + a[h], 0);
      const dayIn = d.in.reduce((s, a) => s + a.reduce((x, y) => x + y, 0), 0);
      let bi = 0; S.forEach((_, i) => { if (metroVol(i) > metroVol(bi)) bi = i; });
      const now = trainsLive && trainsLive.state.ok ? [["Trains running now", (live.trains || trainsLive.trains()).length, ""]] : [["Entries per day", dayIn, ""]];
      return [["Entries this hour", hourIn, ""], ...now,
              ["Busiest: " + S[bi].name + ", in + out", metroVol(bi), ""], ["Busiest trip, riders", d.flows[h][0] ? d.flows[h][0][2] : 0, ""]];
    }
    const deep = flood.features.filter(f => f.properties.level >= 3).reduce((s, f) => s + areaKm2(f.geometry), 0);
    const wet = flood.features.reduce((s, f) => s + areaKm2(f.geometry), 0);
    const high = liq.features.filter(f => f.properties.class === 3).reduce((s, f) => s + areaKm2(f.geometry), 0);
    const cap = shelters.features.reduce((s, f) => s + f.properties.capacity, 0);
    return [["Ponding area", wet, "km²", 1], ["Over 0.5 m deep", deep, "km²", 2], ["High liquefaction", high, "km²", 1], ["Shelter places", cap, ""]];
  }

  function legend() {
    const t = state.theme;
    if (t === "mobility") return { name: "Dock fill", ramp: "wind", lo: "full", hi: "empty", reverse: false };
    if (t === "environment") {
      const f = ENV_FIELDS[state.env], r = live.raster;
      return { name: f.name, ramp: f.ramp, lo: r ? fmt(r.lo, 1) + " " + f.unit : "", hi: r ? fmt(r.hi, 1) + " " + f.unit : "" };
    }
    if (t === "population") { const m = POP_METRICS[state.pop]; return { name: m.label, ramp: m.ramp, lo: m.fmt(m.min || 0) + " " + m.unit, hi: m.fmt(m.max) + "+ " + m.unit }; }
    if (t === "metro") return { name: "Station volume this hour", ramp: "thermal", lo: "quiet", hi: "30,000+ in + out" };
    if (state.risk === "flood") return { name: "Ponding depth", ramp: "water", lo: "0.15 m", hi: "> 2 m" };
    if (state.risk === "liq") return { name: "Liquefaction potential", ramp: "heat", lo: "low", hi: "high" };
    return { name: "Shelter capacity", ramp: "heat", lo: "", hi: "circle area ∝ places" };
  }

  /* distribution: small bar chart of the active variable */
  function histogram() {
    let vals = [], lo = 0, hi = 1, unit = "";
    const t = state.theme;
    if (t === "mobility" && live.bikes) { vals = live.bikes.map(d => 1 - d.available_rent_bikes / Math.max(1, d.Quantity)); unit = "dock fill: full → empty"; }
    else if (t === "population") { const m = POP_METRICS[state.pop]; lo = m.min || 0; hi = m.max; vals = villages.features.map(f => m.get(f.properties)); unit = m.label + " by village"; }
    else if (t === "environment" && live.grid) { const f = ENV_FIELDS[state.env]; vals = live.grid[f.key]; [lo, hi] = range(vals); hi = Math.max(hi, lo + .5); unit = f.label + " across the grid"; }
    let bins = new Array(24).fill(0);
    if (t === "metro") {
      const d = crowd[state.metro];
      bins = bins.map((_, hh) => d.in.reduce((s, a) => s + a[hh], 0));
      const max = Math.max(...bins);
      $("#hist").innerHTML = bins.map((b, hh) => `<span data-h="${hh}" class="${hh === state.hour ? "now" : ""}" style="height:${Math.max(2, b / max * 100)}%;background:${hh === state.hour ? "#f4a860" : "rgba(236,233,225,.35)"}"></span>`).join("");
      $("#hist").querySelectorAll("span").forEach(el => el.onclick = () => { state.hour = +el.dataset.h; state.play = false; panel(); render(); });
      $("#hist-label").textContent = `entries by hour · ${String(state.hour).padStart(2, "0")}:00 selected · tap a bar`;
      return;
    }
    if (t === "risk" && state.risk === "flood") { bins = [1, 2, 3, 4, 5].map(l => flood.features.filter(f => f.properties.level === l).reduce((s, f) => s + areaKm2(f.geometry), 0)); unit = "area by depth: 0.15 m → over 2 m"; }
    else if (t === "risk" && state.risk === "liq") { bins = [1, 2, 3].map(c => liq.features.filter(f => f.properties.class === c).reduce((s, f) => s + areaKm2(f.geometry), 0)); unit = "area by potential: low → high"; }
    else if (t === "risk") { vals = shelters.features.map(f => Math.min(1, f.properties.capacity / 2000)); unit = "shelters by size: 0 → 2,000+ places"; }
    if (vals.length) vals.forEach(v => { const k = Math.max(0, Math.min(23, Math.floor((v - lo) / (hi - lo) * 24))); bins[k]++; });
    const nb = bins.length;
    const max = Math.max(1, ...bins), lg = legend();
    $("#hist").innerHTML = bins.map((b, i) => {
      const c = ramp(lg.ramp, nb < 24 ? .3 + .7 * i / Math.max(1, nb - 1) : (i + .5) / 24);
      return `<span style="height:${Math.max(2, b / max * 100)}%;background:rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})"></span>`;
    }).join("");
    $("#hist-label").textContent = unit;
  }

  function countUp(el, to, d) {
    const from = +el.dataset.v || 0, t0 = performance.now(), dur = 900;
    el.dataset.v = to;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e, d);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function panel() {
    const th = THEMES[state.theme];
    $("#theme-no").textContent = th.no;
    $("#theme-title").textContent = th.title;
    $("#theme-lede").textContent = th.lede;

    const modes = $("#modes");
    modes.innerHTML = "";
    if (th.modes) for (const [k, m] of Object.entries(th.modes)) {
      const b = document.createElement("button");
      b.textContent = m.label; b.className = "mode" + (state[th.key] === k ? " on" : "");
      b.onclick = () => { state[th.key] = k; live.raster = null; render(); panel(); };   // render first: the legend reads the new raster
      modes.appendChild(b);
    }

    const clock = $("#hourctl");
    clock.hidden = state.theme !== "metro";
    if (state.theme === "metro") {
      $("#hour").value = state.hour;
      $("#hour-out").textContent = String(state.hour).padStart(2, "0") + ":00";
      $("#play").textContent = state.play ? "Pause" : "Play day";
    }

    const box = $("#kpis"), list = kpis();
    if (box.children.length !== list.length) box.innerHTML = list.map(() => `<div class="kpi"><b>0</b><small></small><span></span></div>`).join("");
    list.forEach(([label, v, unit, d = 0], i) => {
      const el = box.children[i];
      el.querySelector("span").textContent = label;
      el.querySelector("small").textContent = unit;
      countUp(el.querySelector("b"), v, d);
    });

    const lg = legend();
    $("#legend-name").textContent = lg.name;
    $("#legend-bar").style.background = css(lg.ramp);
    $("#legend-lo").textContent = lg.lo; $("#legend-hi").textContent = lg.hi;
    histogram();
    document.querySelectorAll("#themes button").forEach(b => b.classList.toggle("on", b.dataset.theme === state.theme));
    $("#stamp").textContent = stamp();
  }

  function stamp() {
    if (state.theme === "mobility") return live.bikesAt ? "YouBike · " + live.bikesAt : "YouBike · loading";
    if (state.theme === "environment") {
      const m = live.gridAt ? "Open-Meteo model · " + live.gridAt.replace("T", " ") : "Open-Meteo · loading";
      const s = live.sensors ? ` · ${live.sensors.length} EPA micro sensors · ${live.sensorHost}` : live.sensorsAt === "offline" ? " · EPA micro-sensor feed offline" : "";
      return m + s;
    }
    if (state.theme === "population") return "Household registration · " + meta.population_month;
    if (state.theme === "metro") {
      const s = trainsLive ? (trainsLive.state.ok ? ` · live trains, TDX ${(trainsLive.state.updated || "").slice(11, 19)}` : " · live trains offline") : "";
      return `Taipei Metro hourly OD · ${crowd.month} · ${crowd[state.metro].days} days averaged${s}`;
    }
    return "Taipei City Government open data";
  }

  /* phones see less map above the bottom sheet: pull the camera back and aim higher */
  const phone = matchMedia("(max-width: 760px)");
  function cam(t) {
    const c = { ...THEMES[t].camera };
    if (phone.matches) { c.zoom -= 1.1; c.padding = { top: 40, bottom: innerHeight * .46, left: 0, right: 0 }; }
    else c.padding = { top: 0, bottom: 0, left: 0, right: Math.min(380, innerWidth * .34) };
    return c;
  }

  function setTheme(t) {
    state.theme = t;
    live.raster = null;
    map.flyTo({ ...cam(t), duration: 2200, essential: true });
    grow();
    panel();
  }
  /* new layers start flat, then rise (deck animates elevationScale between renders) */
  function grow() {
    state.enter = 0; render();
    setTimeout(() => { state.enter = 1; render(); }, 60);
  }

  document.querySelectorAll("#themes button").forEach(b => b.onclick = () => setTheme(b.dataset.theme));
  addEventListener("keydown", e => {
    const t = ["mobility", "environment", "population", "risk", "metro"][+e.key - 1];
    if (t && !e.metaKey && !e.ctrlKey) setTheme(t);
  });

  $("#hour").oninput = e => { state.hour = +e.target.value; state.play = false; panel(); render(); };
  $("#play").onclick = () => { state.play = !state.play; panel(); };
  setInterval(() => { if (state.play && state.theme === "metro") { state.hour = (state.hour + 1) % 24; panel(); render(); } }, 1700);

  /* ================================================================ live data */
  async function pullBikes() {
    try {
      const d = await getJSON(CFG.live.youbike);
      live.bikes = d.filter(s => s.act === "1" && s.latitude && s.longitude);
      live.bikesAt = (d[0] && d[0].srcUpdateTime || "").slice(11, 16);
      if (state.theme === "mobility") { panel(); render(); }
      $("#live").classList.remove("off");
    } catch (e) { console.warn(e); $("#live").classList.add("off"); }
  }
  async function pullGrid() {
    try {
      live.grid = await loadGrid();
      live.gridAt = live.grid.time;
      live.raster = null;
      if (state.theme === "environment") { panel(); render(); }
    } catch (e) { console.warn(e); }
  }
  async function pullSensors() {
    try {
      const r = await SENSORS.load();
      live.sensors = r.sensors; live.sensorHost = r.host; live.sensorsAt = new Date().toISOString();
    } catch (e) { console.info("micro sensors unavailable:", e.message); live.sensors = null; live.sensorsAt = "offline"; }
    if (state.theme === "environment") { panel(); render(); }
  }
  async function pullTrains() {
    if (!trainsLive) return;
    await trainsLive.pull();
    if (!trainsLive.state.ok) console.info("live trains unavailable:", trainsLive.state.error);
    if (state.theme === "metro") { panel(); render(); }
  }
  pullBikes(); pullGrid(); pullSensors(); pullTrains();
  if (trainsLive) setInterval(pullTrains, CFG.live.metroEvery);
  setInterval(pullSensors, 5 * 60_000);
  setInterval(pullBikes, CFG.live.youbikeEvery);
  setInterval(pullGrid, CFG.live.weatherEvery);

  /* ================================================================ HUD */
  map.on("mousemove", e => { $("#coord").textContent = `${e.lngLat.lat.toFixed(4)}°N  ${e.lngLat.lng.toFixed(4)}°E`; });
  const hud = () => { $("#cam").textContent = `Z ${map.getZoom().toFixed(1)}  P ${map.getPitch().toFixed(0)}°  B ${map.getBearing().toFixed(0)}°`; };
  map.on("move", hud); hud();
  setInterval(() => {
    $("#clock").textContent = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Taipei", hour12: false }) + " TPE";
  }, 1000);

  /* idle orbit: after 10 s without interaction, slowly turn the camera */
  let lastTouch = performance.now();
  ["mousedown", "wheel", "touchstart", "keydown"].forEach(ev => addEventListener(ev, () => lastTouch = performance.now(), { passive: true }));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* animation loop: wind streaks + idle orbit */
  let prev = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - prev) / 1000);
    if (dt < 1 / 40) return;
    prev = now;
    if (state.theme === "environment" && live.grid && !reduce) {
      swarm.step(live.grid, dt);
      state.t = now;
      render();
    }
    if (state.theme === "metro" && trainsLive && trainsLive.state.ok) { state.t = now; render(); }   // trains move between pulls
    if (!reduce && now - lastTouch > 10000 && !map.isMoving()) map.setBearing(map.getBearing() + dt * 1.6);
  }
  requestAnimationFrame(loop);

  panel(); grow();
  document.body.classList.add("ready");
  map.flyTo({ ...cam("mobility"), duration: 3200, essential: true });   // intro
})().catch(err => {
  console.error(err);
  const el = document.querySelector("#error");
  if (el) { el.hidden = false; el.textContent = "Could not load: " + err.message; }
});
