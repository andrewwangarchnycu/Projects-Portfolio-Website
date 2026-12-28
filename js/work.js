/* Work page: editorial project index */
(function () {
  const grid = document.getElementById("project-grid");
  const countEl = document.getElementById("work-count");
  document.getElementById("year").textContent = new Date().getFullYear();

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");

  const ordered = [...PROJECTS].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.year).localeCompare(String(a.year)));

  const href = p => `project.html?id=${encodeURIComponent(p.id)}`;
  const catOf = p => CATEGORIES[p.category]?.label ?? p.category;
  const badge = p => p.sample ? `<span class="sample-badge">Sample</span>` : "";

  // real figures from the project's gallery (SVG placeholders don't count)
  const figures = p => ((p.demos || []).find(d => d.type === "gallery")?.images || []).filter(im => !/\.svg$/i.test(im.src));

  // cover at rest; with two or more figures, a strip the cursor scrubs through (see initScrub)
  function media(p) {
    const f = figures(p);
    if (f.length < 2) return `<img src="${esc(p.cover)}" alt="" loading="lazy">`;
    return `<div class="scrub" data-n="${f.length}">
        <div class="scrub-track"><img src="${esc(p.cover)}" alt="" loading="lazy">${f.map(im =>
          `<img class="fig" src="${esc(im.src)}" alt="${esc(im.alt || "")}" loading="lazy" data-caption="${esc(im.caption || "")}">`).join("")}</div>
        <div class="scrub-ticks" aria-hidden="true">${f.map(() => "<i></i>").join("")}</div>
        <p class="scrub-cap" aria-hidden="true"><span class="scrub-no"></span><span class="scrub-text"></span></p>
      </div>`;
  }

  // first featured project: wide banner with vertical label (editorial cover)
  function feature(p, i) {
    return `
      <a class="feature tone" href="${href(p)}">
        <div class="feature-media">
          ${media(p)}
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
        <div class="card-media">${media(p)}</div>
        <p class="label"><span>${pad(i + 1)} — ${esc(catOf(p))}</span><span>${esc(p.year)}${badge(p)}</span></p>
        <h3>${esc(p.title)}</h3>
        <p class="sum">${esc(p.summary)}</p>
      </a>`;
  }

  function renderGrid() {
    const list = ordered;
    if (!list.length) { grid.innerHTML = `<p class="empty">No projects yet.</p>`; }
    else {
      const head = list[0].featured ? feature(list[0], 0) : "";
      const rest = (head ? list.slice(1) : list).map((p, i) => card(p, i + (head ? 1 : 0))).join("");
      grid.innerHTML = head + (rest ? `<div class="ed-grid">${rest}</div>` : "");
    }
    countEl.textContent = `${pad(list.length)} Projects`;
  }

  /* Figures follow the cursor: its position across the image picks the figure, and the strip
     slides to it. Leaving shows the cover again. Touch screens swipe the strip instead (CSS). */
  function initScrub(el) {
    const track = el.querySelector(".scrub-track"), ticks = [...el.querySelectorAll(".scrub-ticks i")];
    const no = el.querySelector(".scrub-no"), text = el.querySelector(".scrub-text");
    const figs = [...el.querySelectorAll(".fig")], n = figs.length;
    let at = 0;
    const show = k => {
      if (k === at) return;
      at = k;
      track.style.transform = `translateX(${-k * 100}%)`;
      el.classList.toggle("on", k > 0);
      ticks.forEach((t, i) => t.classList.toggle("now", i === k - 1));
      if (k) { no.textContent = `${pad(k)} / ${pad(n)}`; text.textContent = figs[k - 1].dataset.caption; }
    };
    el.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      show(1 + Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * n))));
    });
    el.addEventListener("pointerleave", () => show(0));
  }

  renderGrid();
  if (matchMedia("(hover: hover)").matches) document.querySelectorAll(".scrub").forEach(initScrub);
})();
