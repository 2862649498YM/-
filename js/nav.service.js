/* 导航：滚动后的分隔线、移动端抽屉、当前区块高亮。 */
(function () {
  var header = document.getElementById("siteHeader");
  if (!header) return;

  var drawer = document.getElementById("drawer");
  var toggle = document.getElementById("navToggle");
  var links = document.querySelectorAll('.site-nav a[href^="#"]');
  var sections = [];

  function setDrawer(open) {
    if (!drawer || !toggle) return;
    drawer.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute(
      "aria-label",
      open ? window.I18n.t("a11y.close") : window.I18n.t("a11y.menu")
    );
    toggle.classList.toggle("is-open", open);
  }

  function initStuck() {
    var onScroll = function () {
      header.classList.toggle("is-stuck", window.scrollY > 6);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function initDrawer() {
    if (!drawer || !toggle) return;

    toggle.addEventListener("click", function () {
      setDrawer(!drawer.classList.contains("is-open"));
    });

    drawer.addEventListener("click", function (event) {
      if (event.target.closest("a")) setDrawer(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && drawer.classList.contains("is-open")) {
        setDrawer(false);
        toggle.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 1080) setDrawer(false);
    });
  }

  /* 用区块中线判定当前项，避免滚动到头时高亮跳错 */
  function initSpy() {
    Array.prototype.forEach.call(links, function (link) {
      var id = link.getAttribute("href").slice(1);
      var node = document.getElementById(id);
      if (node) sections.push({ link: link, node: node });
    });
    if (!sections.length || !("IntersectionObserver" in window)) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          Array.prototype.forEach.call(sections, function (item) {
            item.link.classList.toggle("is-active", item.node === entry.target);
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach(function (item) {
      observer.observe(item.node);
    });
  }

  initStuck();
  initDrawer();
  initSpy();
})();
