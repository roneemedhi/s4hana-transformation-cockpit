// Pre-paint theme bootstrap. External file (not inline) so it runs under
// the live CSP: script-src 'self' with no 'unsafe-inline'.
// Saved choice wins; otherwise the operating system preference applies.
(function () {
  var theme = null;
  try {
    var raw = window.localStorage.getItem("s4cockpit:v1");
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && (saved.theme === "dark" || saved.theme === "light")) theme = saved.theme;
    }
  } catch (e) { /* storage unavailable: fall through to system preference */ }
  if (!theme) {
    theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
})();
