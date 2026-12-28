/* Live Taipei Metro trains, estimated from platform arrival boards.

   TDX publishes live train coordinates only for Kaohsiung light rail. For Taipei Metro it publishes
   LiveBoard: for every platform, the next train's destination and minutes to arrival. A train that
   reaches station S in e minutes is e minutes of running time before S, so we walk back along the
   line using the scheduled run and stop times (S2STravelTime) to place it.

   The same train appears on several boards (next train at S, and also at the stations after S).
   All of them give the same "seconds to its destination", so boards with the same line and
   destination whose seconds-to-destination differ by less than MERGE are one train.

   Data comes through our Cloudflare Worker (worker/), which keeps the TDX key off the page. */
window.METROLIVE = (function () {
  const MERGE = 90;          // s: boards closer than this along the line are the same train (minutes are rounded, so two
                             //    boards of one train can differ by up to ~60 s; trains on one route run at least 2 min apart)
  const DEFAULT_RUN = 110;   // s: used if a segment is missing from the travel table

  const norm = n => {
    const s = String(n || "").replace(/臺/g, "台").replace(/站/g, "").trim().replace(/^[A-Z]+/, "");
    return s === "新店區公所" ? "新店市公所" : s;
  };

  function create(stations, base) {
    const posByName = new Map(stations.map(s => [norm(s.name), s.pos]));
    const pos = new Map();      // station id -> [lon, lat]
    const name = new Map();     // station id -> name
    const adj = new Map();      // station id -> Set of neighbour ids on the same line
    const seg = new Map();      // "a>b" -> { run: s from a to b, stop: s dwelling at a before leaving }
    const distCache = new Map();
    const state = { boards: [], fetchedAt: 0, updated: "", ok: false, error: null, travelOk: false };

    const place = (id, nm) => {
      if (!name.has(id) && nm) name.set(id, nm);
      if (!pos.has(id) && posByName.has(norm(nm))) pos.set(id, posByName.get(norm(nm)));
    };
    const link = (a, b, run, stop) => {
      for (const [x, y] of [[a, b], [b, a]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); }
      seg.set(a + ">" + b, { run, stop });
    };
    /* timing from a to b; falls back to the opposite direction, then a default */
    const time = (a, b) => seg.get(a + ">" + b) || seg.get(b + ">" + a) || { run: DEFAULT_RUN, stop: 25 };

    async function loadTravel() {
      const r = await fetch(base + "/metro/travel");
      if (!r.ok) throw new Error("travel " + r.status);
      const d = await r.json();
      for (const [, a, an, b, bn, run, stop] of d.segments) {
        place(a, an); place(b, bn);
        link(a, b, run || DEFAULT_RUN, stop || 25);
      }
      state.travelOk = true;
    }

    /* Stations missing from the travel table (new extensions, branch shuttles) are joined to their
       neighbour by station code: "R22A" to "R22", "R01" to "R02". Run time from the straight distance. */
    function patch(id) {
      if (adj.has(id) || !pos.has(id)) return;
      const m = /^([A-Z]+)(\d+)(A?)$/.exec(id);
      if (!m) return;
      const pad = n => m[1] + String(n).padStart(m[2].length, "0");
      const cands = m[3] ? [m[1] + m[2]] : [pad(+m[2] + 1), pad(+m[2] - 1)];
      const nb = cands.find(c => adj.has(c) && pos.has(c));
      if (!nb) return;
      const a = pos.get(id), b = pos.get(nb);
      const km = Math.hypot((a[0] - b[0]) * 101.1, (a[1] - b[1]) * 111.2);
      const run = Math.round(20 + km * 1000 / 11);   // ~40 km/h plus starting and braking
      link(id, nb, run, 25); link(nb, id, run, 25);
      distCache.clear();
    }

    /* seconds from every station to destination D, along the line (graph is a tree per line) */
    function distTo(D) {
      if (distCache.has(D)) return distCache.get(D);
      const dist = new Map([[D, 0]]), q = [D];
      while (q.length) {
        const c = q.shift();
        for (const n of adj.get(c) || []) if (!dist.has(n)) {
          const t = time(n, c);
          dist.set(n, dist.get(c) + t.run + t.stop);
          q.push(n);
        }
      }
      distCache.set(D, dist);
      return dist;
    }
    /* the station a train came from before reaching `cur`, on its way to D */
    function back(cur, D) {
      const dist = distTo(D), dc = dist.get(cur);
      let best = null;
      for (const n of adj.get(cur) || []) { const dn = dist.get(n); if (dn != null && dn > dc && (best == null || dn < dist.get(best))) best = n; }
      return best;
    }

    async function pull() {
      try {
        if (!state.travelOk) await loadTravel();
        const r = await fetch(base + "/metro/live");
        if (!r.ok) throw new Error("live " + r.status);
        const d = await r.json();
        d.boards.forEach(b => { place(b[1], b[2]); place(b[3], b[4]); });
        d.boards.forEach(b => { patch(b[1]); patch(b[3]); });
        state.boards = d.boards; state.updated = d.updated; state.fetchedAt = Date.now();
        state.ok = true; state.error = null;
      } catch (e) { state.ok = false; state.error = e.message; }
      return state;
    }

    /* train positions at time `now` (ms): seconds to arrival shrink between pulls */
    function trains(now = Date.now()) {
      if (!state.ok) return [];
      const elapsed = (now - state.fetchedAt) / 1000;
      const cand = [];
      for (const [line, S, , D, dName, e, status] of state.boards) {
        if (status || e == null || S === D || !pos.has(S)) continue;
        const dist = distTo(D);
        if (!dist.has(S)) continue;
        // minutes are whole numbers: "2" means 2:00–2:59, so aim for the middle ("0" = arriving)
        const secs = Math.max(0, e * 60 + (e > 0 ? 30 : 15) - elapsed);
        cand.push({ line, S, D, dName, e, secs, toD: secs + dist.get(S) });
      }
      // merge duplicates: one train is the "next train" on several boards
      const groups = new Map();
      for (const c of cand) { const k = c.line + c.D; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
      const out = [];
      for (const g of groups.values()) {
        g.sort((a, b) => a.toD - b.toD || a.e - b.e);
        let last = -1e9;
        for (const c of g) { if (c.toD - last < MERGE) continue; last = c.toD; out.push(locate(c)); }
      }
      return out.filter(Boolean);
    }

    /* walk back from the approach station by `secs` of running + stopping time */
    function locate(c) {
      let cur = c.S, secs = c.secs, prev = back(cur, c.D);
      while (prev && pos.has(prev)) {
        const ab = time(prev, cur);   // the train runs prev -> cur
        if (secs <= ab.run) {
          const k = secs / ab.run, a = pos.get(cur), b = pos.get(prev);
          const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
          const tk = Math.min(1, k + .4), tail = [a[0] + (b[0] - a[0]) * tk, a[1] + (b[1] - a[1]) * tk];
          return { ...c, pos: p, tail, next: name.get(cur), from: name.get(prev), dwell: false, toNext: secs };
        }
        secs -= ab.run;
        if (secs <= ab.stop) return { ...c, pos: pos.get(prev), tail: pos.get(prev), next: name.get(cur), from: name.get(prev), dwell: true, toNext: secs + ab.run };
        secs -= ab.stop;
        cur = prev; prev = back(cur, c.D);
      }
      const p = pos.get(cur);
      return p ? { ...c, pos: p, tail: p, next: name.get(cur), from: null, dwell: true, toNext: secs } : null;
    }

    return { pull, trains, state };
  }

  return { create, norm };
})();
