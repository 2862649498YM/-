/* Parallax fallback. When GSAP + ScrollTrigger are active, motion.service.js
   owns these images and this service stays out of the way to avoid two transforms
   fighting over the same element. */
(function () {
  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function init() {
    if (reduce) return;
    if (document.documentElement.classList.contains("gsap-ready")) return;

    var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-parallax]"));
    if (!nodes.length) return;

    var ticking = false;

    function update() {
      var vh = window.innerHeight || 1;
      nodes.forEach(function (node) {
        var host = node.parentElement;
        if (!host) return;
        var box = host.getBoundingClientRect();
        if (box.bottom < 0 || box.top > vh) return;

        var offset = (box.top + box.height / 2 - vh / 2) / vh;
        var speed = parseFloat(node.getAttribute("data-parallax")) || 0.08;
        var scale = node.getAttribute("data-scale") || "1.14";
        var y = Math.max(-1, Math.min(1, offset)) * speed * 300;
        node.style.transform =
          "translate3d(0," + y.toFixed(1) + "px,0) scale(" + scale + ")";
      });
      ticking = false;
    }

    function onMove() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onMove, { passive: true });
    window.addEventListener("resize", onMove);
    update();
  }

  window.Parallax = { init: init };
})();
