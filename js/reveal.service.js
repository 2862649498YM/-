/* 滚动进场与数字滚动。都只触发一次，减少长页面的持续计算。 */
(function () {
  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 进场 ---------- */
  function initReveal() {
    var nodes = document.querySelectorAll(".reveal");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window) || reduceMotion) {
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

    /* 兜底：观察器若因为零高度或虚拟视口等原因漏发回调，
       1.2 秒后把已在视口内的节点直接显示，避免内容永久透明。 */
    setTimeout(function () {
      Array.prototype.forEach.call(nodes, function (node) {
        if (node.classList.contains("is-in")) return;
        var rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) node.classList.add("is-in");
      });
    }, 1200);
  }

  /* ---------- 数字滚动 ---------- */
  function animateOne(node) {
    var target = Number(node.getAttribute("data-count"));
    if (isNaN(target)) return;
    var prefix = node.getAttribute("data-prefix") || "";
    var suffix = node.getAttribute("data-suffix") || "";

    if (reduceMotion || target === 0) {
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
    init: function () {
      initReveal();
      initCounters();
    }
  };
})();
