/* 代码窗复制按钮。file:// 下 navigator.clipboard 可能不可用，保留 execCommand 降级。 */
(function () {
  var btn = document.getElementById("copyBtn");
  if (!btn) return;

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return fallbackCopy(text);
        }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  var resetTimer = null;

  btn.addEventListener("click", function () {
    var pane = document.querySelector(".code__pane.is-active");
    if (!pane) return;
    var text = pane.textContent.replace(/\s+$/, "");

    copy(text).then(function (ok) {
      btn.textContent = window.I18n.t(ok ? "dev.copied" : "dev.copy");
      btn.classList.toggle("is-copied", ok);
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        btn.textContent = window.I18n.t("dev.copy");
        btn.classList.remove("is-copied");
      }, 1600);
    });
  });
})();
