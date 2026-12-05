/* Navigation: sticky header state, scroll progress, active-section indicator,
   mobile drawer with focus containment, and language-aware labels. */
(function () {
  var header = document.getElementById("siteHeader");
  if (!header) return;

  var drawer = document.getElementById("drawer");
  var scrim = document.getElementById("drawerScrim");
  var toggle = document.getElementById("navToggle");
  var nav = document.getElementById("siteNav");
  var indicator = document.getElementById("navIndicator");
  var progress = document.getElementById("scrollProgress");
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".site-nav__link"));
  var drawerLinks = Array.prototype.slice.call(
    document.querySelectorAll(".drawer__link")
  );
  var sections = [];
  var lastFocus = null;
  var currentHref = "";

  function tr(key) {
    return window.I18n ? window.I18n.t(key) : "";
  }

  /* ---------- Header + progress ---------- */

  function initScrollState() {
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      header.classList.toggle("is-stuck", y > 8);

      if (progress) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progress.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      }

      updateActiveByScroll();
    }

    function request() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
  }

  /* ---------- Active indicator ---------- */

  function moveIndicator() {
    if (!indicator || !nav) return;
    var active = nav.querySelector(".site-nav__link.is-active");
    if (!active || !active.offsetWidth || window.getComputedStyle(nav).display === "none") {
      indicator.classList.remove("is-ready");
      return;
    }

    indicator.style.width = active.offsetWidth + "px";
    indicator.style.transform = "translateX(" + active.offsetLeft + "px)";
    indicator.classList.add("is-ready");
  }

  function setActive(link) {
    if (!link || currentHref === link.getAttribute("href")) return;
    currentHref = link.getAttribute("href");

    navLinks.forEach(function (item) {
      item.classList.toggle("is-active", item === link);
    });
    drawerLinks.forEach(function (item) {
      item.classList.toggle("is-active", item.getAttribute("href") === currentHref);
    });
    moveIndicator();
  }

  /* ---------- Drawer ---------- */

  function focusables() {
    if (!drawer) return [];
    return Array.prototype.filter.call(
      drawer.querySelectorAll("a[href], button:not([disabled])"),
      function (node) {
        return node.offsetWidth > 0 || node.offsetHeight > 0;
      }
    );
  }

  function setDrawer(open) {
    if (!drawer || !toggle) return;

    drawer.classList.toggle("is-open", open);
    toggle.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? tr("a11y.close") : tr("a11y.menu"));
    drawer.setAttribute("aria-hidden", open ? "false" : "true");

    if ("inert" in drawer) drawer.inert = !open;

    if (open) {
      lastFocus = document.activeElement;
      document.documentElement.classList.add("is-locked");
      if (scrim) {
        scrim.hidden = false;
        window.requestAnimationFrame(function () {
          scrim.classList.add("is-open");
        });
      }
      window.setTimeout(function () {
        var list = focusables();
        if (list.length) list[0].focus();
      }, 120);
    } else {
      if (!document.documentElement.classList.contains("is-auth-open")) {
        document.documentElement.classList.remove("is-locked");
      }
      if (scrim) {
        scrim.classList.remove("is-open");
        window.setTimeout(function () {
          if (!drawer.classList.contains("is-open")) scrim.hidden = true;
        }, 320);
      }
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
  }

  function initDrawer() {
    if (!drawer || !toggle) return;

    drawer.setAttribute("aria-hidden", "true");
    if ("inert" in drawer) drawer.inert = true;

    toggle.addEventListener("click", function () {
      setDrawer(!drawer.classList.contains("is-open"));
    });

    drawer.addEventListener("click", function (event) {
      if (event.target.closest("a")) setDrawer(false);
    });

    if (scrim) {
      scrim.addEventListener("click", function () {
        setDrawer(false);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (!drawer.classList.contains("is-open")) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setDrawer(false);
        return;
      }

      if (event.key !== "Tab") return;
      var list = focusables();
      if (!list.length) return;
      var first = list[0];
      var last = list[list.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1080 && drawer.classList.contains("is-open")) {
        setDrawer(false);
      }
      moveIndicator();
    });
  }

  /* ---------- Scroll spy ---------- */

  function updateActiveByScroll() {
    if (!sections.length) return;

    var mark = window.innerHeight * 0.34;
    var current = sections[0];

    sections.forEach(function (item) {
      if (item.node.getBoundingClientRect().top <= mark) current = item;
    });

    /* At the very bottom the last anchor should win even if its top is above
       the mark but the section is shorter than the remaining viewport. */
    var atBottom =
      (window.scrollY || 0) + window.innerHeight >=
      document.documentElement.scrollHeight - 8;
    if (atBottom) current = sections[sections.length - 1];

    setActive(current.link);
  }

  function initSpy() {
    navLinks.forEach(function (link) {
      var id = link.getAttribute("href").slice(1);
      var node = document.getElementById(id);
      if (node) sections.push({ link: link, node: node });
    });

    if (!sections.length) return;
    updateActiveByScroll();
  }

  /* ---------- Language + initial paint ---------- */

  function initLanguage() {
    document.addEventListener("langchange", function () {
      if (!drawer || !toggle) return;
      toggle.setAttribute(
        "aria-label",
        tr(drawer.classList.contains("is-open") ? "a11y.close" : "a11y.menu")
      );
      window.setTimeout(moveIndicator, 60);
    });
  }

  initScrollState();
  initDrawer();
  initSpy();
  initLanguage();

  window.requestAnimationFrame(moveIndicator);
  window.addEventListener("load", function () {
    moveIndicator();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      moveIndicator();
    });
  }

  window.Nav = {
    moveIndicator: moveIndicator,
    closeDrawer: function () {
      setDrawer(false);
    }
  };
})();
