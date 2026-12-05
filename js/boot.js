/* 统一初始化入口。集中在一个文件，避免每个服务各自挂 DOMContentLoaded 造成顺序依赖。
   依赖顺序：字典 → i18n → 主题 → 内容服务 → 账号。 */
(function () {
  /* 反嵌入兜底：meta CSP 不支持 frame-ancestors，GitHub Pages 又发不了响应头，
     只能靠脚本挡一层。可被绕过，不当作真正的点击劫持防护。 */
  if (window.top !== window.self) {
    try {
      window.top.location = window.self.location.href;
    } catch (e) {
      /* 跨域时拿不到 top.location，静默放弃 */
    }
    return;
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (window.I18n) window.I18n.init();
    if (window.Theme) window.Theme.init();
    if (window.Reveal) window.Reveal.init();
    if (window.Tabs) window.Tabs.init();
    /* nav / trace / copy / auth 自带初始化，在脚本加载时已执行 */
  });
})();
