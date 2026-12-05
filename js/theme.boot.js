/* First-paint boot: theme, progressive-enhancement flag, splash gate.
   Must run synchronously in <head>, before any paint. Inline code is avoided so
   the CSP can keep script-src 'self' without 'unsafe-inline'. */
(function () {
  var root = document.documentElement;

  /* Reveal animations only hide content when JS is actually running. */
  root.classList.add("js");

  try {
    var theme = localStorage.getItem("tc.theme");
    if (theme === "light" || theme === "dark") root.setAttribute("data-theme", theme);
  } catch (e) {
    /* Private mode: keep the default theme from the HTML element. */
  }

  /* The splash is a first-visit moment, not a toll booth on every navigation. */
  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {
    reduce = false;
  }

  var seen = false;
  try {
    seen = sessionStorage.getItem("tc.splash.seen") === "1";
  } catch (e) {
    seen = false;
  }

  if (seen || reduce || location.hash) root.classList.add("splash-skip");
})();
