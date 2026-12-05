/* Motion layer — GSAP timelines, ScrollTrigger reveals, counters and parallax.
   Every effect is additive: if GSAP fails to load, Reveal (CSS/IO fallback) and
   the default document flow still work. Reduced-motion users never enter here. */
(function () {
  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var active = false;
  var titleWords = [];

  function gsapReady() {
    return !!(window.gsap && window.ScrollTrigger);
  }

  /* ---------- Split the hero headline into animatable words / characters ---------- */

  function makeWord(text) {
    var outer = document.createElement("span");
    outer.className = "split-word";
    var inner = document.createElement("span");
    inner.className = "split-word__inner";
    inner.textContent = text;
    outer.appendChild(inner);
    return outer;
  }

  function splitInto(node, target) {
    Array.prototype.forEach.call(node.childNodes, function (child) {
      if (child.nodeType === 3) {
        var isZh = document.documentElement.getAttribute("data-lang") === "zh";
        var parts = isZh
          ? Array.from(child.nodeValue)
          : child.nodeValue.split(/(\s+)/);
        parts.forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            target.appendChild(document.createTextNode(part));
          } else {
            target.appendChild(makeWord(part));
          }
        });
        return;
      }

      if (child.nodeType !== 1) return;

      if (child.tagName === "BR") {
        target.appendChild(document.createElement("br"));
        return;
      }

      var clone = child.cloneNode(false);
      splitInto(child, clone);
      target.appendChild(clone);
    });
  }

  function prepareTitle(el) {
    if (!el) return [];
    var holder = document.createElement("div");
    splitInto(el, holder);
    el.textContent = "";
    while (holder.firstChild) el.appendChild(holder.firstChild);
    titleWords = Array.prototype.slice.call(el.querySelectorAll(".split-word__inner"));
    return titleWords;
  }

  /* ---------- Entrance ---------- */

  function playHero() {
    var gsap = window.gsap;
    var title = document.querySelector("[data-split]");
    var words = titleWords;

    var tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    tl.fromTo(
      ".hero .eyebrow",
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.75 },
      0.05
    );

    if (title) {
      tl.set(title, { opacity: 1, y: 0 }, 0.08);
    }

    if (words.length) {
      tl.fromTo(
        words,
        { yPercent: 118 },
        { yPercent: 0, duration: 1.05, stagger: 0.045, ease: "expo.out" },
        0.14
      );
    }

    tl.fromTo(
      ".hero__lead",
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.85 },
      0.52
    )
      .fromTo(
        ".hero__actions",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.85 },
        0.62
      )
      .fromTo(
        ".hero__meta",
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.8 },
        0.72
      )
      .fromTo(
        ".hero__visual",
        { opacity: 0, y: 30, rotateX: 5 },
        { opacity: 1, y: 0, rotateX: 0, duration: 1.05 },
        0.38
      );
  }

  function afterSplash(fn) {
    var splash = document.getElementById("splash");
    if (
      !splash ||
      document.documentElement.classList.contains("splash-skip") ||
      splash.classList.contains("is-done")
    ) {
      fn();
      return;
    }

    var done = false;
    function run() {
      if (done) return;
      done = true;
      fn();
    }

    document.addEventListener("splash:done", run, { once: true });
    /* Start the hero while the splash is fading, so the two moments overlap
       instead of making the visitor wait for both in sequence. */
    window.setTimeout(run, 800);
  }

  /* ---------- Scroll reveals ---------- */

  function initReveals() {
    var gsap = window.gsap;
    var nodes = gsap.utils.toArray(".reveal").filter(function (node) {
      return !node.closest(".hero");
    });
    if (!nodes.length) return;

    gsap.set(nodes, { opacity: 0, y: 26 });

    function reveal(node) {
      if (node.dataset.revealed === "1") return;
      node.dataset.revealed = "1";
      gsap.to(node, {
        opacity: 1,
        y: 0,
        duration: 0.95,
        ease: "power3.out",
        overwrite: true,
        delay: (parseFloat(node.getAttribute("data-d")) || 0) * 0.05
      });
    }

    /* IntersectionObserver instead of ScrollTrigger.batch: it also fires on
       instant jumps (anchors, Home/End, scrollbar drags), where batch triggers
       can be skipped entirely. */
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(reveal);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          reveal(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 }
    );

    nodes.forEach(function (node) {
      observer.observe(node);
    });

    /* A scroll-position check runs in parallel with the observer. It makes
       reveals deterministic on instant jumps (anchor links, Home/End, dragging
       the scrollbar), where observer callbacks can be coalesced or delayed. */
    var ticking = false;
    function checkVisible() {
      ticking = false;
      var limit = window.innerHeight * 0.92;
      nodes.forEach(function (node) {
        if (node.dataset.revealed === "1") return;
        var rect = node.getBoundingClientRect();
        if (rect.top < limit && rect.bottom > 0) reveal(node);
      });
    }

    function requestCheck() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(checkVisible);
    }

    window.addEventListener("scroll", requestCheck, { passive: true });
    window.addEventListener("resize", requestCheck);
    requestCheck();

    /* If an observer callback is ever dropped (hidden ancestor, virtual
       viewport), do not leave visible copy at opacity 0. */
    window.setTimeout(function () {
      nodes.forEach(function (node) {
        if (node.dataset.revealed === "1") return;
        var rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) reveal(node);
      });
    }, 1800);
  }

  /* ---------- Counters ---------- */

  function initCounters() {
    var gsap = window.gsap;
    var nodes = gsap.utils.toArray("[data-count]");
    if (!nodes.length) return;

    function count(node) {
      if (node.dataset.counted === "1") return;
      node.dataset.counted = "1";
      var target = Number(node.getAttribute("data-count"));
      if (isNaN(target)) return;
      var prefix = node.getAttribute("data-prefix") || "";
      var suffix = node.getAttribute("data-suffix") || "";

      if (target === 0) {
        node.textContent = prefix + target + suffix;
        return;
      }

      var state = { value: 0 };
      gsap.to(state, {
        value: target,
        duration: 1.35,
        ease: "power2.out",
        onUpdate: function () {
          node.textContent = prefix + Math.round(state.value) + suffix;
        },
        onComplete: function () {
          node.textContent = prefix + target + suffix;
        }
      });
    }

    if (!("IntersectionObserver" in window)) {
      nodes.forEach(count);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          count(entry.target);
        });
      },
      { threshold: 0.35 }
    );

    nodes.forEach(function (node) {
      observer.observe(node);
    });

    var counting = false;
    function checkCounters() {
      counting = false;
      var limit = window.innerHeight * 0.92;
      nodes.forEach(function (node) {
        if (node.dataset.counted === "1") return;
        var rect = node.getBoundingClientRect();
        if (rect.top < limit && rect.bottom > 0) count(node);
      });
    }

    function requestCount() {
      if (counting) return;
      counting = true;
      window.requestAnimationFrame(checkCounters);
    }

    window.addEventListener("scroll", requestCount, { passive: true });
    window.addEventListener("resize", requestCount);
    requestCount();
  }

  /* ---------- Parallax ---------- */

  function initParallax() {
    var gsap = window.gsap;

    function createParallax() {
      gsap.utils.toArray("[data-parallax]").forEach(function (image) {
        var host = image.parentElement;
        if (!host) return;
        var speed = parseFloat(image.getAttribute("data-parallax")) || 0.08;
        var scale = parseFloat(image.getAttribute("data-scale")) || 1.14;
        var move = Math.max(1.5, speed * 40);

        gsap.fromTo(
          image,
          { yPercent: -move, scale: scale, force3D: true },
          {
            yPercent: move,
            scale: scale,
            ease: "none",
            scrollTrigger: {
              trigger: host,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6
            }
          }
        );
      });
    }

    /* Parallax is desktop-pointer-only. Phones and tablets keep the photo at
       scale(1) inside an object-fit: cover box, so its rendered box can never
       exceed the container. matchMedia also cleans up on rotation. */
    if (gsap.matchMedia) {
      var mm = gsap.matchMedia();
      mm.add("(min-width: 721px) and (hover: hover) and (pointer: fine)", createParallax);
      return;
    }

    if (
      window.innerWidth > 720 &&
      window.matchMedia &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      createParallax();
    }
  }

  /* ---------- Language switch ---------- */

  function onLangChange() {
    var title = document.querySelector("[data-split]");
    if (!title) return;
    window.gsap.set(title, { opacity: 1, y: 0 });
    prepareTitle(title);
    window.gsap.set(title.querySelectorAll(".split-word__inner"), { yPercent: 0 });
    window.ScrollTrigger.refresh();
  }

  function refresh() {
    if (active && window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  function init() {
    if (reduce || !gsapReady()) return false;

    var gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);
    document.documentElement.classList.add("gsap-ready");
    active = true;

    var title = document.querySelector("[data-split]");
    prepareTitle(title);

    initReveals();
    initCounters();
    initParallax();

    afterSplash(playHero);

    document.addEventListener("langchange", onLangChange);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(refresh).catch(function () {});
    }
    window.addEventListener("load", refresh);

    window.addEventListener("pagehide", function () {
      window.ScrollTrigger.getAll().forEach(function (trigger) {
        trigger.kill();
      });
    });

    return true;
  }

  window.Motion = {
    init: init,
    isActive: function () {
      return active;
    },
    refresh: refresh
  };
})();
