// Light / dark / auto theme. Loaded in <head> so the right colours show before the page paints.
(function () {
  "use strict";
  var KEY = "estam-theme";
  var ORDER = ["auto", "light", "dark"];
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function get() {
    try { var v = localStorage.getItem(KEY); return ORDER.indexOf(v) >= 0 ? v : "auto"; } catch (e) { return "auto"; }
  }
  function isDark(mode) { return mode === "dark" || (mode === "auto" && !!(media && media.matches)); }

  function apply(mode) {
    if (mode === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark(mode) ? "#0f1218" : "#1d3a8a");
    var btn = document.getElementById("themeBtn");
    if (btn) {
      var label = { auto: "Auto", light: "Light", dark: "Dark" }[mode];
      btn.querySelector(".tl").textContent = label;
      btn.setAttribute("aria-label", "Theme: " + label + ". Click to change.");
      btn.title = mode === "auto" ? "Theme follows your device. Click for light." : mode === "light" ? "Light theme. Click for dark." : "Dark theme. Click to follow your device.";
      ["auto", "light", "dark"].forEach(function (m) { var i = btn.querySelector(".ti-" + m); if (i) i.classList.toggle("off", m !== mode); });
    }
  }

  apply(get());

  document.addEventListener("DOMContentLoaded", function () {
    apply(get());
    var btn = document.getElementById("themeBtn");
    if (btn) btn.addEventListener("click", function () {
      var next = ORDER[(ORDER.indexOf(get()) + 1) % ORDER.length];
      try { localStorage.setItem(KEY, next); } catch (e) { /* not saved, still applies */ }
      apply(next);
    });
  });
  if (media && media.addEventListener) media.addEventListener("change", function () { apply(get()); });
})();
