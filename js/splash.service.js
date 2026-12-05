/* Splash: a short brand frame shown once per session.
   theme.boot.js already marks repeat visits and reduced-motion users, so this
   service only needs to handle the first-visit timeline and the skip controls. */
(function () {
  var el = document.getElementById("splash");
  if (!el) return;

  var root = document.documentElement;
  if (root.classList.contains("splash-skip")) {
    if (el.parentNode) el.parentNode.removeChild(el);
    return;
  }

  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var removed = false;
  var timer = null;

  function markSeen() {
    try {
      sessionStorage.setItem("tc.splash.seen", "1");
    } catch (e) {
      /* Session storage can be unavailable; showing again is harmless. */
    }
  }

  function dismiss() {
    if (removed) return;
    removed = true;
    window.clearTimeout(timer);
    el.classList.add("is-done");
    document.dispatchEvent(new CustomEvent("splash:done"));
    var delay = reduce ? 0 : 640;
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, delay);
  }

  markSeen();
  timer = window.setTimeout(dismiss, reduce ? 0 : 1400);

  el.addEventListener("click", dismiss);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" || event.key === "Enter" || event.key === " ") dismiss();
  });
})();
