/* Project detail page: renders one project from PROJECTS by ?id= */
(function () {
  document.getElementById("year").textContent = new Date().getFullYear();

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const root = document.getElementById("project");
  const id = new URLSearchParams(location.search).get("id");

  const ordered = [...PROJECTS].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.year).localeCompare(String(a.year)));
  const idx = ordered.findIndex(p => p.id === id);
  const p = ordered[idx];

  if (!p) {
    root.innerHTML = `<div class="project-head"><h1>Project not found</h1><p><a href="work.html">Back to all work</a></p></div>`;
    return;
  }

  if (p.theme === "dark") document.body.classList.add("theme-dark");
  document.title = `${p.title} — ${document.title.split("—").pop().trim()}`;

  /* ---------- Header + text ---------- */
  // publications replace role; instructors are listed, and a team of "Individual" is left out
  const link = (url, text) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : text;
  const pubs = p.publications || [], teachers = p.instructors || [];
  // order: Year, Instructor, Publications, Tools; widths are weighted in css/editorial.css (data-k)
  const meta = [
    ["Year", esc(p.year), "year"],
    [teachers.length > 1 ? "Instructors" : "Instructor",
     teachers.map(x => `<span class="pub">${link(x.url, esc(x.name))}<small>${esc(x.title)}</small></span>`).join(""), "people"],
    ["Team", p.team && p.team !== "Individual" ? esc(p.team) : "", "people"],
    pubs.length
      ? [pubs.length > 1 ? "Publications" : "Publication",
         pubs.map(x => `<span class="pub">${link(x.url, esc(x.title))}<small>${esc(x.venue)}</small></span>`).join(""), "pubs"]
      : ["Role", esc(p.role), "role"],
    ["Tools", esc((p.tools || []).join(", ")), "tools"]
  ].filter(([, v]) => v).map(([k, v, w]) => `<div data-k="${w}"><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  // a section with `at` belongs inside the interactive results; it waits hidden and moves there
  // once they load (initResults), or shows here if they fail
  const sections = (p.sections || []).map(s => s.at
    ? `<div class="ctx" data-at="${esc(s.at)}"${s.before ? ` data-before="${esc(s.before)}"` : ""} hidden><h2>${esc(s.heading)}</h2>${s.body}</div>`
    : `<h2>${esc(s.heading)}</h2>${s.body}`).join("");

  // main image large and centred, title and summary on its lower edge (below it on phones)
  root.innerHTML = `
    <header class="project-hero">
      <div class="ph-media tone"><img src="${esc(p.cover)}" alt="${esc(p.coverAlt || p.title + " cover image")}"></div>
      <div class="ph-text">
        <h1>${esc(p.title)}${p.sample ? ` <span class="sample-badge">Sample content</span>` : ""}</h1>
        ${p.subtitle ? `<p class="subtitle">${esc(p.subtitle)}</p>` : ""}
        <p class="summary">${esc(p.summary)}</p>
      </div>
    </header>
    <dl class="meta">${meta}</dl>
    <div class="prose">${sections}</div>
    <div id="demos"></div>
    ${(p.links || []).length ? `
      <section class="block"><h2>Links</h2>
        <ul class="link-list">${p.links.map(l => `<li><a class="btn" href="${esc(l.url)}" rel="noopener">${esc(l.label)} ↗</a></li>`).join("")}</ul>
      </section>` : ""}
  `;

  /* ---------- Demo blocks ---------- */
  const demosEl = document.getElementById("demos");
  const placeholder = (title, hint) =>
    `<div class="placeholder"><div><strong>${title}</strong>${hint}</div></div>`;

  const renderers = {
    stats(d) {
      // into: "key" — these figures replace the key figures of the interactive results
      return `<section class="block"${d.into ? ` data-into="${esc(d.into)}" hidden` : ""}><h2>${esc(d.title)}</h2>
        <div class="stats">${d.items.map(i => `<div class="stat"><div class="stat-value">${esc(i.value)}</div><div class="stat-label">${esc(i.label)}</div></div>`).join("")}</div>
        ${d.note ? `<p class="caption">${esc(d.note)}</p>` : ""}</section>`;
    },

    process(d) {
      return `<section class="block"><h2>${esc(d.title)}</h2>
        <ol class="process">${d.steps.map(s => `<li><strong>${esc(s.title)}</strong><span>${esc(s.text)}</span></li>`).join("")}</ol></section>`;
    },

    "hf-space"(d) {
      const body = d.src
        ? `<div class="embed-frame"><iframe src="${esc(d.src)}" title="${esc(d.title)}" loading="lazy" style="height:${Number(d.height) || 720}px"
             allow="accelerometer; clipboard-write; encrypted-media; gyroscope; web-share" referrerpolicy="no-referrer"></iframe></div>
           <p class="caption">${esc(d.caption || "")} <a href="${esc(d.src)}" target="_blank" rel="noopener">Open in a new tab ↗</a> — the Space may take a minute to wake up.</p>`
        : placeholder("Interactive model demo coming soon",
            `Deploy the model to Hugging Face Spaces, then set <code>src</code> in <code>js/projects.js</code>.`);
      return `<section class="block"><h2>${esc(d.title)}</h2>${body}</section>`;
    },

    video(d) {
      let body;
      if (!d.src) {
        body = placeholder("Video coming soon", `Add an MP4 under <code>assets/video/</code> or a YouTube link in <code>js/projects.js</code>.`);
      } else {
        const yt = d.src.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/);
        body = yt
          ? `<div class="embed-frame video"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(d.title)}" loading="lazy" allowfullscreen
               allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`
          : `<div class="embed-frame video"><video src="${esc(d.src)}" controls preload="metadata" playsinline></video></div>`;
      }
      return `<section class="block"><h2>${esc(d.title)}</h2>${body}${d.caption ? `<p class="caption">${esc(d.caption)}</p>` : ""}</section>`;
    },

    gallery(d) {
      return `<section class="block"><h2>${esc(d.title)}</h2><div class="gallery">
        ${d.images.map(im => `<figure class="tone"><img src="${esc(im.src)}" alt="${esc(im.alt || "")}" loading="lazy">${im.caption ? `<figcaption>${esc(im.caption)}</figcaption>` : ""}</figure>`).join("")}
      </div></section>`;
    },

    // interactive results page written straight into this page (no iframe); see initResults
    results(d, i) {
      return `<section class="block uhg-block">${d.title ? `<h2>${esc(d.title)}</h2>` : ""}
        <div class="uhg" id="results-${i}"><p id="load">Loading model results…</p></div>
        ${d.caption ? `<p class="caption">${esc(d.caption)} <a href="${esc(d.src)}" target="_blank" rel="noopener">Open on its own ↗</a></p>` : ""}</section>`;
    },

    embed(d) {
      return `<section class="block"><h2>${esc(d.title)}</h2>
        <div class="embed-frame"><iframe src="${esc(d.src)}" title="${esc(d.title)}" loading="lazy" style="height:${Number(d.height) || 680}px" allowfullscreen></iframe></div>
        <p class="caption">${esc(d.caption || "")} <a href="${esc(d.src)}" target="_blank" rel="noopener">Open full screen ↗</a></p></section>`;
    },

    map(d, i) {
      return `<section class="block"><h2>${esc(d.title)} <span class="sample-badge">Illustrative data</span></h2>
        <div class="map" id="map-${i}" data-dataset="${esc(d.dataset)}" role="region" aria-label="${esc(d.title)} interactive map"></div>
        ${d.caption ? `<p class="caption">${esc(d.caption)}</p>` : ""}</section>`;
    },

    chart(d, i) {
      return `<section class="block"><h2>${esc(d.title)}</h2><div id="chart-${i}" data-dataset="${esc(d.dataset)}"></div>
        ${d.caption ? `<p class="caption">${esc(d.caption)}</p>` : ""}</section>`;
    }
  };

  const demos = p.demos || [];
  demosEl.innerHTML = demos.map((d, i) => (renderers[d.type] ? renderers[d.type](d, i) : "")).join("");
  demos.forEach((d, i) => {
    if (d.type === "map") initMap(document.getElementById(`map-${i}`));
    if (d.type === "chart") initBarChart(document.getElementById(`chart-${i}`));
    if (d.type === "results") initResults(document.getElementById(`results-${i}`), d);
  });

  /* ---------- Pager ---------- */
  const prev = ordered[idx - 1], next = ordered[idx + 1];
  document.getElementById("pager").innerHTML =
    (prev ? `<a class="prev" href="project.html?id=${encodeURIComponent(prev.id)}"><small>← Previous</small><span>${esc(prev.title)}</span></a>` : "") +
    (next ? `<a class="next" href="project.html?id=${encodeURIComponent(next.id)}"><small>Next →</small><span>${esc(next.title)}</span></a>` : "");

  /* =========================================================
     Interactive results — the demo page's content, inlined.
     Reads the demo's index.html, moves its opener, chapters and notes into
     this page, then runs its scripts (data paths resolve next to app.js).
     Starts when the block comes within ~1.5 screens of the viewport.
     ========================================================= */
  function initResults(host, d) {
    if (!host) return;
    const opener = d.opener ? document.querySelector(".ph-media") : null;
    const base = new URL(d.src, location.href);
    const script = src => new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error(src));
      document.body.appendChild(s);
    });
    const start = async () => {
      try {
        const r = await fetch(new URL("index.html", base));
        if (!r.ok) throw new Error(r.status);
        const doc = new DOMParser().parseFromString(await r.text(), "text/html");
        const hero = doc.querySelector("header.hero"), main = doc.querySelector("main"), foot = doc.querySelector("footer");
        hero.removeAttribute("id");
        // the live map takes the cover's place; the static image stays until the map has drawn
        if (opener) {
          const cv = hero.querySelector("canvas#atlas");
          cv.setAttribute("aria-label", p.coverAlt || cv.getAttribute("aria-label"));
          opener.classList.add("ph-live");
          opener.append(cv);
          hero.classList.add("no-atlas");
          window.UHG_ATLAS_SHIFT = [-0.2, 0.02];
          const drawn = setInterval(() => {
            if (document.getElementById("load")) return;
            clearInterval(drawn);
            setTimeout(() => opener.classList.add("ph-drawn"), 400);
          }, 200);
        }
        hero.querySelector("h1").setAttribute("aria-level", "2");
        weave(hero, main);
        // appended after the loading line, so scroll anchoring cannot push the reader past the new content
        host.append(hero, ...main.children);
        if (foot) { const n = document.createElement("div"); n.className = "uhg-notes"; n.append(...foot.children); host.append(n); }
        if (!document.getElementById("tip")) { const t = document.createElement("div"); t.id = "tip"; t.setAttribute("role", "status"); t.hidden = true; document.body.appendChild(t); }
        window.UHG_FONT = getComputedStyle(document.body).getPropertyValue("--font").trim() || "Arial, sans-serif";
        if (!window.THREE) await script("https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js");
        await script(new URL("app.js", base).href);
      } catch (e) {
        console.error(e);
        document.querySelectorAll(".prose .ctx[hidden], .block[data-into][hidden]").forEach(el => { el.hidden = false; });
        const load = host.querySelector("#load");
        if (load) load.innerHTML = `The interactive results did not load. <a href="${esc(d.src)}">Open them on their own page</a>.`;
      }
    };
    // the project's own text and figures, woven into the chapters they explain
    function weave(hero, main) {
      const stats = document.querySelector(".block[data-into='key']");
      const key = hero.querySelector(".key");
      if (stats && key) {
        const items = stats.querySelectorAll(".stat");
        key.replaceChildren(key.firstElementChild, ...[...items].map(it => {
          const div = document.createElement("div");
          div.innerHTML = `<dt>${it.querySelector(".stat-label").innerHTML}</dt><dd>${it.querySelector(".stat-value").innerHTML}</dd>`;
          return div;
        }));
        const note = stats.querySelector(".caption");
        if (note) { note.className = "key-note"; key.after(note); }
        stats.remove();
      }
      const groups = new Map();
      document.querySelectorAll(".prose .ctx[data-at]").forEach(el => {
        const k = el.dataset.at + "|" + (el.dataset.before || "");
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(el);
      });
      groups.forEach(list => {
        const at = list[0].dataset.at, before = list[0].dataset.before;
        const row = document.createElement("div");
        row.className = "ctx-row";
        list.forEach(el => {
          const h = document.createElement("h3");
          h.textContent = el.querySelector("h2").textContent;
          el.querySelector("h2").replaceWith(h);
          el.hidden = false;
          row.append(el);
        });
        const sec = at === "hero" ? null : main.querySelector(at);
        if (!sec) return hero.append(row);
        const ref = before && sec.querySelector(before);
        if (ref) ref.before(row); else (sec.querySelector(".head") || sec.firstChild).after(row);
      });
    }

    if (opener || !("IntersectionObserver" in window)) return start();   // at the top of the page: load now
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "150% 0px" });
    io.observe(host);
  }

  /* =========================================================
     Map — Leaflet choropleth (sequential blue) + point layer
     ========================================================= */
  function initMap(el) {
    if (!el) return;
    if (typeof L === "undefined") {
      el.outerHTML = placeholder("Map could not load", "Check your internet connection (Leaflet loads from a CDN).");
      return;
    }
    const data = DEMO_DATA[el.dataset.dataset];
    if (!data) return;

    const breaks = [0, 4, 7, 10, 13];                       // lower bounds
    const colors = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"];
    const colorFor = v => colors[breaks.filter(b => v >= b).length - 1];

    const map = L.map(el, { scrollWheelZoom: false });
    const cartoKey = (window.SITE_CONFIG || {}).cartoKey;
    L.tileLayer(cartoKey
      ? `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`
      : "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' +
        (cartoKey ? ' &copy; <a href="https://carto.com/attributions">CARTO</a>' : ""),
      subdomains: "abcd", maxZoom: 19
    }).addTo(map);

    const baseStyle = f => ({ fillColor: colorFor(f.properties.green), fillOpacity: 0.85, color: "#ffffff", weight: 2 });
    const zones = L.geoJSON(data, {
      style: baseStyle,
      onEachFeature: (f, layer) => {
        const pr = f.properties;
        layer.bindTooltip(
          `<strong>${esc(pr.name)}</strong><br>${pr.green} m² green space / resident<br>${pr.population.toLocaleString()} residents`,
          { sticky: true });
        layer.on({
          mouseover: e => { e.target.setStyle({ weight: 3, color: "#191919" }); e.target.bringToFront(); },
          mouseout: e => zones.resetStyle(e.target)
        });
      }
    }).addTo(map);

    const parks = L.layerGroup(DEMO_DATA.parks.map(pk =>
      L.circleMarker([pk.lat, pk.lng], { radius: 7, color: "#ffffff", weight: 2, fillColor: "#f47230", fillOpacity: 1 })
        .bindTooltip(esc(pk.name))));
    parks.addTo(map);

    L.control.layers(null, { "Green space per resident": zones, "Parks": parks }, { collapsed: false }).addTo(map);

    const legend = L.control({ position: "bottomleft" });
    legend.onAdd = () => {
      const div = L.DomUtil.create("div", "map-legend");
      div.innerHTML = `<div class="ttl">m² green space / resident</div>` +
        colors.map((c, i) => `<div class="row"><i style="background:${c}"></i>${breaks[i]}${breaks[i + 1] ? "–" + breaks[i + 1] : "+"}</div>`).join("") +
        `<div class="row" style="margin-top:.3rem"><i style="background:#f47230;border-radius:50%;width:12px"></i>Park</div>`;
      return div;
    };
    legend.addTo(map);
    map.fitBounds(zones.getBounds(), { padding: [20, 20] });
  }

  /* =========================================================
     Chart — single-series horizontal bar chart (SVG)
     ========================================================= */
  function initBarChart(el) {
    if (!el) return;
    const ds = DEMO_DATA[el.dataset.dataset];
    if (!ds) return;
    const rows = [...ds.rows].sort((a, b) => b.value - a.value);

    const W = Math.max(320, (el.clientWidth || 640) - 46), rowH = 30, barH = 16, left = 72, right = 24, top = 22, bottom = 30;
    const H = top + rows.length * rowH + bottom;
    const max = Math.ceil(Math.max(...rows.map(r => r.value), ds.target || 0) / 5) * 5;
    const x = v => left + (v / max) * (W - left - right);
    const ticks = Array.from({ length: max / 5 + 1 }, (_, i) => i * 5);
    const r = 4;

    const barPath = (x0, y, x1) => {
      const w = Math.max(x1 - x0, r);
      return `M${x0},${y} H${x0 + w - r} Q${x0 + w},${y} ${x0 + w},${y + r} V${y + barH - r} Q${x0 + w},${y + barH} ${x0 + w - r},${y + barH} H${x0} Z`;
    };

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart: ${esc(ds.unit)} by zone, sorted high to low">
        ${ticks.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - bottom}" stroke="var(--grid)" stroke-width="1"/>
          <text x="${x(t)}" y="${H - bottom + 18}" text-anchor="middle">${t}</text>`).join("")}
        <line x1="${left}" x2="${left}" y1="${top - 6}" y2="${H - bottom}" stroke="var(--axis)" stroke-width="1"/>
        ${rows.map((d, i) => {
          const y = top + i * rowH + (rowH - barH) / 2;
          return `<g class="bar-group" tabindex="0" data-label="${esc(d.label)}" data-value="${d.value}" data-cx="${x(d.value)}" data-cy="${y}">
            <rect class="bar-hit" x="0" y="${top + i * rowH}" width="${W}" height="${rowH}"/>
            <path class="bar" d="${barPath(left, y, x(d.value))}"/>
            <text x="${left - 10}" y="${y + barH / 2 + 4}" text-anchor="end" style="fill:var(--text-primary)">${esc(d.label)}</text>
          </g>`;
        }).join("")}
        ${ds.target ? `<line class="ref-line" x1="${x(ds.target)}" x2="${x(ds.target)}" y1="${top - 10}" y2="${H - bottom}"/>
          <text class="ref-label" x="${x(ds.target) + 6}" y="${top - 10}">Target ${ds.target}</text>` : ""}
      </svg>`;

    const table = `<details><summary>Show data table</summary><table>
      <thead><tr><th>Zone</th><th class="num">${esc(ds.unit)}</th><th>Meets target</th></tr></thead>
      <tbody>${rows.map(d => `<tr><td>${esc(d.label)}</td><td class="num">${d.value.toFixed(1)}</td><td>${d.value >= ds.target ? "Yes" : "No"}</td></tr>`).join("")}</tbody>
    </table></details>`;

    const below = rows.filter(d => d.value < ds.target).length;
    el.innerHTML = `<div class="viz-root">
        <h3>Public green space per resident, by zone <span class="sample-badge">Illustrative data</span></h3>
        <p class="sub">${esc(ds.unit)} · ${below} of ${rows.length} zones fall below the ${ds.target} m² target (dashed line)</p>
        ${svg}
        <div class="viz-tooltip" role="status"></div>
        ${table}
      </div>`;

    const vizRoot = el.querySelector(".viz-root");
    const tip = el.querySelector(".viz-tooltip");
    const svgEl = el.querySelector("svg");

    const show = g => {
      const sx = svgEl.getBoundingClientRect().width / W;
      const svgBox = svgEl.getBoundingClientRect(), rootBox = vizRoot.getBoundingClientRect();
      const v = Number(g.dataset.value);
      tip.innerHTML = `<strong>${esc(g.dataset.label)}</strong><br>${v.toFixed(1)} ${esc(ds.unit)} · ${v >= ds.target ? "meets" : "below"} target`;
      tip.style.left = `${svgBox.left - rootBox.left + Number(g.dataset.cx) * sx}px`;
      tip.style.top = `${svgBox.top - rootBox.top + Number(g.dataset.cy) * sx}px`;
      tip.classList.add("show");
    };
    const hide = () => tip.classList.remove("show");
    el.querySelectorAll(".bar-group").forEach(g => {
      g.addEventListener("mouseenter", () => show(g));
      g.addEventListener("focus", () => show(g));
      g.addEventListener("mouseleave", hide);
      g.addEventListener("blur", hide);
    });
  }
})();
