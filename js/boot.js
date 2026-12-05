/* Single initialisation entry point. Order matters:
   i18n → theme → motion → fallbacks → interactive services.
   nav / trace / copy / vendors / protect / auth initialise themselves at load. */
(function () {
  /* Clickjacking fallback: meta CSP cannot express frame-ancestors, and GitHub
     Pages cannot send headers. This is a speed bump, not a real control. */
  if (window.top !== window.self) {
    try {
      window.top.location = window.self.location.href;
    } catch (e) {
      /* Cross-origin top is unreadable; stay quiet. */
    }
    return;
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (window.I18n) window.I18n.init();
    if (window.Theme) window.Theme.init();

    var motionActive = !!(window.Motion && window.Motion.init());

    if (window.Reveal) window.Reveal.init(motionActive);
    if (window.Parallax) window.Parallax.init();
    if (window.Tabs) window.Tabs.init();
    if (window.UI) window.UI.init();
  });
})();
