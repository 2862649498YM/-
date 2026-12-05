/* 首帧前定主题，避免深色页面闪一下浅色。
   必须同步执行（不能 defer），且必须在 <head> 里加载，早于任何绘制。
   之所以单独成文件：内联脚本会逼 CSP 放开 'unsafe-inline'，等于没有 CSP。 */
(function () {
  try {
    var t = localStorage.getItem("tc.theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  } catch (e) {
    /* 隐私模式下读不到，用 HTML 上的默认主题 */
  }
})();
