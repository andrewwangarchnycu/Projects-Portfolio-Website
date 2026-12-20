/* Home page: category filters + project grid */
(function () {
  const grid = document.getElementById("project-grid");
  const filtersEl = document.getElementById("filters");
  const countEl = document.getElementById("work-count");
  document.getElementById("year").textContent = new Date().getFullYear();

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

  const ordered = [...PROJECTS].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.year).localeCompare(String(a.year)));

  const keys = ["all", ...Object.keys(CATEGORIES)];
  const params = new URLSearchParams(location.search);
  let active = keys.includes(params.get("c")) ? params.get("c") : "all";

  function renderFilters() {
    filtersEl.innerHTML = keys.map(k => {
      const label = k === "all" ? "All" : CATEGORIES[k].label;
      const n = k === "all" ? PROJECTS.length : PROJECTS.filter(p => p.category === k).length;
      return `<button type="button" class="filter-btn" data-key="${k}" aria-pressed="${k === active}">${esc(label)} <span class="muted">(${n})</span></button>`;
    }).join("");
  }

  function card(p, i, wide) {
    const cat = CATEGORIES[p.category]?.label ?? p.category;
    const badge = p.sample ? `<span class="sample-badge">Sample</span>` : "";
    return `
      <a class="card${wide ? " wide" : ""}" href="project.html?id=${encodeURIComponent(p.id)}">
        <div class="card-media"><img src="${esc(p.cover)}" alt="" loading="lazy"></div>
        <div class="card-body">
          <div class="card-meta mono"><span class="idx">${String(i + 1).padStart(2, "0")}</span><span>${esc(cat)}</span><span>${esc(p.year)}</span>${badge}</div>
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.summary)}</p>
        </div>
      </a>`;
  }

  function renderGrid() {
    const list = active === "all" ? ordered : ordered.filter(p => p.category === active);
    grid.innerHTML = list.length ? list.map((p, i) => card(p, i, i === 0 && p.featured)).join("") : `<p class="empty">No projects in this category yet.</p>`;
    countEl.textContent = `${String(list.length).padStart(2, "0")} / ${String(PROJECTS.length).padStart(2, "0")} projects`;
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
