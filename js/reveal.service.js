/* Fallback reveals and counters for browsers without GSAP (or with motion
   disabled). When motion.service.js is active it owns both and this file exits. */
(function () {
  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initReveal() {
    var nodes = document.querySelectorAll(".reveal");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window) || reduce) {
      Array.prototype.forEach.call(nodes, function (node) {
        node.classList.add("is-in");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.1 }
    );

    Array.prototype.forEach.call(nodes, function (node) {
      observer.observe(node);
    });

    /* Safety: if the observer misses callbacks (zero-height or virtual
       viewports), show anything already in view after a short delay. */
    window.setTimeout(function () {
      Array.prototype.forEach.call(nodes, function (node) {
        if (node.classList.contains("is-in")) return;
        var rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) node.classList.add("is-in");
      });
    }, 1400);
  }

  function animateOne(node) {
    var target = Number(node.getAttribute("data-count"));
    if (isNaN(target)) return;
    var prefix = node.getAttribute("data-prefix") || "";
    var suffix = node.getAttribute("data-suffix") || "";

    if (reduce || target === 0) {
      node.textContent = prefix + target + suffix;
      return;
    }

    var duration = 1100;
    var start = null;

    function frame(now) {
      if (start === null) start = now;
      var progress = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = prefix + Math.round(target * eased) + suffix;
      if (progress < 1) requestAnimationFrame(frame);
    }

    node.textContent = prefix + 0 + suffix;
    requestAnimationFrame(frame);
  }

  function initCounters() {
    var nodes = document.querySelectorAll("[data-count]");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(nodes, animateOne);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animateOne(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.4 }
    );

    Array.prototype.forEach.call(nodes, function (node) {
      observer.observe(node);
    });
  }

  window.Reveal = {
    init: function (handledByMotion) {
      if (handledByMotion) return;
      initReveal();
      initCounters();
    }
  };
})();
