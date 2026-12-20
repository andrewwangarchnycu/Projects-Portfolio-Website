/* Page transitions (cross-document View Transitions; browsers without support just change page).
   Inner pages tag the transition by where it came from, so CSS can pick the animation:
     data-vt="home"  : from the home page — name and title hand over, colour drains to white
     data-vt="inner" : between inner pages — soft-focus dissolve
   Must load in <head> so the pagereveal listener exists before the first frame. */
(function () {
  function fromHome() {
    let u = window.navigation?.activation?.from?.url || document.referrer;
    if (!u) return false;
    try { u = new URL(u); } catch { return false; }
    return u.origin === location.origin && /\/(index\.html)?$/.test(u.pathname);
  }
  window.addEventListener("pagereveal", e => {
    if (!e.viewTransition) return;
    const root = document.documentElement;
    root.dataset.vt = fromHome() ? "home" : "inner";
    e.viewTransition.finished.finally(() => delete root.dataset.vt);
  });
})();
