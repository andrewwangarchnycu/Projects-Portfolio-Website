/* Work page: category filters + editorial project index */
(function () {
  const grid = document.getElementById("project-grid");
  const filtersEl = document.getElementById("filters");
  const countEl = document.getElementById("work-count");
  document.getElementById("year").textContent = new Date().getFullYear();

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");

  const ordered = [...PROJECTS].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.year).localeCompare(String(a.year)));

  const keys = ["all", ...Object.keys(CATEGORIES)];
  const params = new URLSearchParams(location.search);
  let active = keys.includes(params.get("c")) ? params.get("c") : "all";

  function renderFilters() {
    filtersEl.innerHTML = keys.map(k => {
      const label = k === "all" ? "All" : CATEGORIES[k].label;
      return `<button type="button" class="filter-btn" data-key="${k}" aria-pressed="${k === active}">${esc(label)}</button>`;
    }).join("");
  }

  const href = p => `project.html?id=${encodeURIComponent(p.id)}`;
  const catOf = p => CATEGORIES[p.category]?.label ?? p.category;
  const badge = p => p.sample ? `<span class="sample-badge">Sample</span>` : "";

  // first featured project: wide banner with vertical label (editorial cover)
  function feature(p, i) {
    return `
      <a class="feature tone" href="${href(p)}">
        <div class="feature-media">
          <img src="${esc(p.cover)}" alt="" loading="lazy">
          <span class="vert">${esc(catOf(p))}</span>
        </div>
        <div class="feature-body">
          <h2>${esc(p.title)}</h2>
          <div>
            <p class="label">${pad(i + 1)} — ${esc(p.year)} ${badge(p)}</p>
            <p>${esc(p.summary)}</p>
            <span class="more">Explore <span aria-hidden="true">+</span></span>
          </div>
        </div>
      </a>`;
  }

  function card(p, i) {
    return `
      <a class="card tone" href="${href(p)}">
        <div class="card-media"><img src="${esc(p.cover)}" alt="" loading="lazy"></div>
        <p class="label"><span>${pad(i + 1)} — ${esc(catOf(p))}</span><span>${esc(p.year)}${badge(p)}</span></p>
        <h3>${esc(p.title)}</h3>
        <p class="sum">${esc(p.summary)}</p>
      </a>`;
  }

  function renderGrid() {
    const list = active === "all" ? ordered : ordered.filter(p => p.category === active);
    if (!list.length) { grid.innerHTML = `<p class="empty">No projects in this category yet.</p>`; }
    else {
      const head = list[0].featured ? feature(list[0], 0) : "";
      const rest = (head ? list.slice(1) : list).map((p, i) => card(p, i + (head ? 1 : 0))).join("");
      grid.innerHTML = head + (rest ? `<div class="ed-grid">${rest}</div>` : "");
    }
    countEl.textContent = `${pad(list.length)} / ${pad(PROJECTS.length)}`;
  }

  filtersEl.addEventListener("click", e => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    active = btn.dataset.key;
    const url = new URL(location.href);
    if (active === "all") url.searchParams.delete("c"); else url.searchParams.set("c", active);
    history.replaceState(null, "", url);
    renderFilters();
    renderGrid();
  });

  renderFilters();
  renderGrid();
})();
