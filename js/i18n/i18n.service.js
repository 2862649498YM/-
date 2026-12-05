/* Language service: switches <html lang>/data-lang, replaces [data-i18n] nodes
   and [data-i18n-aria] labels. Missing keys fall back to English, never blank. */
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
      /* Private mode: the current session still works. */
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

  /* The dictionary may contain <br>, <em> and <b>. Escape everything first,
     then restore only those three tags. Keeps innerHTML from becoming a sink
     if the copy ever moves to an API or a translation platform. */
  var ESCAPE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var SAFE_TAG = /&lt;(\/?)(br|em|b)\s*\/?&gt;/g;

  function richText(value) {
    return String(value == null ? "" : value)
      .replace(/[&<>"']/g, function (ch) {
        return ESCAPE[ch];
      })
      .replace(SAFE_TAG, function (match, close, tag) {
        return "<" + close + tag + ">";
      });
  }

  function apply(next, shouldPersist) {
    var code = dicts[next] ? next : DEFAULT_LANG;
    var dict = dicts[code];
    var fallback = dicts[DEFAULT_LANG];
    lang = code;

    document.documentElement.lang = code === "zh" ? "zh-CN" : "en";
    document.documentElement.setAttribute("data-lang", code);

    var nodes = document.querySelectorAll("[data-i18n]");
    Array.prototype.forEach.call(nodes, function (node) {
      var key = node.getAttribute("data-i18n");
      var value = dict[key] != null ? dict[key] : fallback[key];
      if (value == null) return;
      node.innerHTML = richText(value);
    });

    var ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    Array.prototype.forEach.call(ariaNodes, function (node) {
      var key = node.getAttribute("data-i18n-aria");
      var value = dict[key] != null ? dict[key] : fallback[key];
      if (value != null) node.setAttribute("aria-label", value);
    });

    if (dict["meta.title"]) document.title = dict["meta.title"];
    var desc = document.querySelector('meta[name="description"]');
    if (desc && dict["meta.desc"]) desc.setAttribute("content", dict["meta.desc"]);

    syncSwitches();
    if (shouldPersist !== false) persist(code);

    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang: code } }));
  }

  function init() {
    /* Do not write the default language on first paint: after a privacy
       cleanup the only localStorage key should be the cleanup marker. */
    apply(readStored() || DEFAULT_LANG, false);

    Array.prototype.forEach.call(
      document.querySelectorAll("[data-lang-target]"),
      function (btn) {
        btn.addEventListener("click", function () {
          apply(btn.getAttribute("data-lang-target"), true);
        });
      }
    );
  }

  window.I18n = {
    init: init,
    apply: apply,
    richText: richText,
    getLang: function () {
      return lang;
    },
    t: function (key) {
      var dict = dicts[lang] || dicts[DEFAULT_LANG];
      return dict[key] != null ? dict[key] : dicts[DEFAULT_LANG][key];
    }
  };
})();
