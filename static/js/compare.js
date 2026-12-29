(function () {
  "use strict";
  var REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setPos(root, value) {
    var v = Math.max(0, Math.min(100, Number(value)));
    root.style.setProperty("--pos", v + "%");
    /* the depth scale beside the photo lights up as more of the result shows */
    if (root.parentElement) root.parentElement.style.setProperty("--back", (100 - v) / 100);
    var range = root.querySelector(".compare-range");
    if (range) range.value = String(Math.round(v));
  }

  function bind(root) {
    var range = root.querySelector(".compare-range");
    var dragging = false, sweep = 0;

    function stop() { cancelAnimationFrame(sweep); }
    function fromPointer(ev) {
      var rect = root.getBoundingClientRect();
      setPos(root, ((ev.clientX - rect.left) / rect.width) * 100);
    }
    function intro() {
      stop();
      if (REDUCED) { setPos(root, 50); return; }
      var t0 = performance.now();
      (function step(t) {
        var p = Math.min(1, Math.max(0, (t - t0) / 1500));
        setPos(root, 100 - 62 * (1 - Math.pow(1 - p, 3)));
        if (p < 1) sweep = requestAnimationFrame(step);
      })(t0);
    }

    range.addEventListener("input", function () { stop(); setPos(root, range.value); });
    root.addEventListener("pointerdown", function (ev) {
      stop(); dragging = true; root.classList.add("is-dragging"); fromPointer(ev);
    });
    window.addEventListener("pointermove", function (ev) { if (dragging) fromPointer(ev); });
    ["pointerup", "pointercancel"].forEach(function (name) {
      window.addEventListener(name, function () { dragging = false; root.classList.remove("is-dragging"); });
    });
    root.addEventListener("compare:intro", intro);
    if (root.hasAttribute("data-intro")) intro(); else setPos(root, 50);
  }

  document.querySelectorAll("[data-compare]").forEach(bind);
})();
