/* 语言服务：切 <html lang>/data-lang、替换带 data-i18n 的节点、同步切换按钮。
   缺键时回退英文，不静默留空。 */
(function () {
  var STORE_KEY = "tc.lang";
  var DEFAULT_LANG = "en";
  var dicts = { en: window.I18N_EN, zh: window.I18N_ZH };
  var lang = DEFAULT_LANG;

  function readStored() {
    try {
      return localStorage.getItem(STORE_KEY);
    } catch (e) {
      return null;
    }
  }

  function persist(value) {
    try {
      localStorage.setItem(STORE_KEY, value);
    } catch (e) {
      /* 隐私模式下写不进去，不影响本次会话 */
    }
  }

  function syncSwitches() {
    var buttons = document.querySelectorAll("[data-lang-target]");
    Array.prototype.forEach.call(buttons, function (btn) {
      var active = btn.getAttribute("data-lang-target") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function apply(next) {
    var code = dicts[next] ? next : DEFAULT_LANG;
    var dict = dicts[code];
    var fallback = dicts[DEFAULT_LANG];
    lang = code;

    document.documentElement.lang = code === "zh" ? "zh-CN" : "en";
    document.documentElement.setAttribute("data-lang", code);

    /* 字典是本地静态字符串，不含外部输入，故可用 innerHTML 承载 <br>/<em> */
    var nodes = document.querySelectorAll("[data-i18n]");
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute("data-i18n");
      var value = dict[key] != null ? dict[key] : fallback[key];
      if (value == null) return;
      node.innerHTML = value;
    });

    if (dict["meta.title"]) document.title = dict["meta.title"];
    var desc = document.querySelector('meta[name="description"]');
    if (desc && dict["meta.desc"]) desc.setAttribute("content", dict["meta.desc"]);

    syncSwitches();
    persist(code);

    /* 通知依赖语言的服务（如 aria 文案） */
    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang: code } }));
  }

  function init() {
    apply(readStored() || DEFAULT_LANG);

    Array.prototype.forEach.call(document.querySelectorAll("[data-lang-target]"), function (btn) {
      btn.addEventListener("click", function () {
        apply(btn.getAttribute("data-lang-target"));
      });
    });
  }

  window.I18n = {
    init: init,
    apply: apply,
    getLang: function () {
      return lang;
    },
    t: function (key) {
      var dict = dicts[lang] || dicts[DEFAULT_LANG];
      return dict[key] != null ? dict[key] : dicts[DEFAULT_LANG][key];
    }
  };
})();
