/* Grayscale → colour on touch screens.
   Images inside .tone are grayscale; with a mouse they turn colour on hover (CSS).
   On touch screens the first tap turns an item colour, a second tap opens its link. */
(function () {
  const touch = window.matchMedia("(hover: none)");
  const clear = except => document.querySelectorAll(".tone.is-color").forEach(el => { if (el !== except) el.classList.remove("is-color"); });

  document.addEventListener("click", e => {
    if (!touch.matches) return;
    const el = e.target.closest(".tone");
    if (!el) { clear(); return; }
    if (!el.classList.contains("is-color")) {
      clear(el);
      el.classList.add("is-color");
      if (e.target.closest("a")) e.preventDefault();
    }
  }, true);
})();
