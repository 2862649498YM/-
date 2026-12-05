/* 生态跑马灯：厂商智能体产品横向循环展示。

   厂商图标来自 Simple Icons（CC0 1.0，https://simpleicons.org/），本地下载后统一改成中性灰。
   商标权仍归各厂商所有，这里只做兼容性表述下的指名使用，不代表授权或背书。
   未被 Simple Icons 收录的厂商已从数据中移除，不自行绘制近似商标。

   三条硬约束：
   1) 内容只用 textContent 写入。厂商名来自本文件，不走 innerHTML，
      以后换成后台接口也不会变成注入口。
   2) 两段完全相同的列表首尾相接，靠 translateX(-50%) 循环，
      中间不加 gap（间距由 item 的 padding 给），接缝才不会跳。
   3) 动画只跑 transform，不动布局；系统开了「减少动效」就直接静态换行，
      并隐藏暂停按钮——不能暂停的滚动内容本身就不该出现。 */
(function () {
  var DATA = [
    { name: "OpenAI", product: "Operator", logo: "assets/vendors/openai.svg" },
    { name: "Anthropic", product: "Claude Code", logo: "assets/vendors/anthropic.svg" },
    { name: "Google", product: "Gemini Enterprise", logo: "assets/vendors/google.svg" },
    { name: "Microsoft", product: "Copilot Studio", logo: "assets/vendors/microsoft.svg" },
    { name: "AWS", product: "Bedrock AgentCore", logo: "assets/vendors/aws.svg" },
    { name: "Salesforce", product: "Agentforce", logo: "assets/vendors/salesforce.svg" },
    { name: "IBM", product: "watsonx Orchestrate", logo: "assets/vendors/ibm.svg" },
    { name: "UiPath", product: "Agentic Automation", logo: "assets/vendors/uipath.svg" },
    { name: "Mistral AI", product: "Le Chat Agents", logo: "assets/vendors/mistral.svg" },
    { name: "SAP", product: "Joule", logo: "assets/vendors/sap.svg" },
    { name: "阿里云", product: "百炼 · AgentScope", logo: "assets/vendors/alibaba.svg" },
    { name: "字节跳动", product: "扣子 Coze", logo: "assets/vendors/bytedance.svg" },
    { name: "月之暗面", product: "Kimi 智能体", logo: "assets/vendors/moonshot.svg" },
    { name: "DeepSeek", product: "DeepSeek Agent", logo: "assets/vendors/deepseek.svg" },
    { name: "百度", product: "千帆 AppBuilder", logo: "assets/vendors/baidu.svg" },
    { name: "腾讯", product: "元器", logo: "assets/vendors/tencent.svg" },
    { name: "MiniMax", product: "海螺 Agent", logo: "assets/vendors/minimax.svg" },
    { name: "华为", product: "盘古智能体", logo: "assets/vendors/huawei.svg" },
  ];

  var root = document.querySelector(".vendors");
  if (!root) return;

  var lists = root.querySelectorAll(".vendors__list");
  var track = root.querySelector(".vendors__track");
  var viewport = root.querySelector(".vendors__viewport");
  var pauseBtn = root.querySelector(".vendors__pause");
  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function buildItem(item) {
    var li = document.createElement("li");
    li.className = "vendor";

    /* 图标全部来自本地 SVG；未收录真实图标的厂商已从数据中移除 */
    var logo = document.createElement("img");
    logo.className = "vendor__logo";
    logo.src = item.logo;
    logo.alt = "";
    logo.width = 26;
    logo.height = 26;
    logo.decoding = "async";
    li.appendChild(logo);

    var text = document.createElement("span");
    text.className = "vendor__text";

    var name = document.createElement("span");
    name.className = "vendor__name";
    name.textContent = item.name;

    var product = document.createElement("span");
    product.className = "vendor__product";
    product.textContent = item.product;

    text.appendChild(name);
    text.appendChild(product);
    li.appendChild(text);
    return li;
  }

  /* 两段列表内容必须完全一致，否则 -50% 的位置会对不上 */
  function render() {
    Array.prototype.forEach.call(lists, function (list) {
      var frag = document.createDocumentFragment();
      DATA.forEach(function (item) {
        frag.appendChild(buildItem(item));
      });
      list.textContent = "";
      list.appendChild(frag);
    });
  }

  /* 速度按条目数换算，保持恒定的每秒位移，条目增减不用手调时长 */
  function setDuration() {
    if (!track) return;
    var seconds = Math.max(48, Math.round(DATA.length * 2.8));
    track.style.setProperty("--vendors-dur", seconds + "s");
  }

  function setPaused(paused) {
    root.classList.toggle("is-paused", paused);
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
    pauseBtn.textContent = window.I18n
      ? window.I18n.t(paused ? "vendors.play" : "vendors.pause")
      : paused
        ? "Play"
        : "Pause";
  }

  function initPause() {
    if (!pauseBtn) return;
    if (reduceMotion) {
      pauseBtn.hidden = true;
      return;
    }
    pauseBtn.addEventListener("click", function () {
      setPaused(!root.classList.contains("is-paused"));
    });
    setPaused(false);
  }

  /* 轨道整体是装饰，可读的标签挂在视口上，随语言切换 */
  function setAria() {
    if (!viewport) return;
    viewport.setAttribute(
      "aria-label",
      window.I18n ? window.I18n.t("vendors.aria") : "Agent products from partner vendors"
    );
  }

  if (reduceMotion) root.classList.add("is-static");

  render();
  setDuration();
  initPause();
  setAria();

  document.addEventListener("langchange", function () {
    setAria();
    /* 暂停状态要保留，只换按钮文案 */
    setPaused(root.classList.contains("is-paused"));
  });
})();
