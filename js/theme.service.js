/* 主题服务：深色为默认，选择写入 localStorage。
   首帧保护在 index.html 的 head 内联脚本里做，这里只处理交互与 meta。 */
(function () {
  var STORE_KEY = "tc.theme";
  var root = document.documentElement;
  var LABELS = {
    en: { toLight: "Switch to light theme", toDark: "Switch to dark theme" },
    zh: { toLight: "切换到浅色主题", toDark: "切换到深色主题" }
  };

  function current() {
    return root.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function paint(theme) {
    root.setAttribute("data-theme", theme);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f7f7f5" : "#060708");

    var btn = document.getElementById("themeBtn");
    if (!btn) return;
    var lang = (window.I18n && window.I18n.getLang()) || "en";
    var labels = LABELS[lang] || LABELS.en;
    btn.setAttribute("aria-label", theme === "dark" ? labels.toLight : labels.toDark);
    btn.setAttribute("title", theme === "dark" ? labels.toLight : labels.toDark);
  }

  function set(theme) {
    paint(theme);
    try {
      localStorage.setItem(STORE_KEY, theme);
    } catch (e) {
      /* 忽略写入失败 */
    }
  }

  function init() {
    paint(current());

    var btn = document.getElementById("themeBtn");
    if (btn) {
      btn.addEventListener("click", function () {
        set(current() === "dark" ? "light" : "dark");
      });
    }

    // 语言变了，按钮上的动作描述也要换成对应语言
    document.addEventListener("langchange", function () {
      paint(current());
    });
  }

  window.Theme = { init: init, set: set, current: current };
})();
