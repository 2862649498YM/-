/* 标签页：解决方案（竖向）与代码示例（横向）共用同一套逻辑。
   键盘左右键可切换，符合 tablist 的常见预期。 */
(function () {
  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function wire(tabs, panels, nameOf, panelNameOf) {
    if (!tabs.length || !panels.length) return;

    function select(name) {
      tabs.forEach(function (tab) {
        var on = nameOf(tab) === name;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.setAttribute("tabindex", on ? "0" : "-1");
      });
      panels.forEach(function (panel) {
        panel.classList.toggle("is-active", panelNameOf(panel) === name);
      });
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        select(nameOf(tab));
      });

      tab.addEventListener("keydown", function (event) {
        var dir = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : 0;
        if (!dir && event.key !== "ArrowLeft" && event.key !== "ArrowUp") return;
        if (!dir) dir = -1;
        event.preventDefault();
        var next = tabs[(i + dir + tabs.length) % tabs.length];
        next.focus();
        select(nameOf(next));
      });
    });

    var initial = tabs.filter(function (tab) {
      return tab.classList.contains("is-active");
    })[0];
    select(nameOf(initial || tabs[0]));
  }

  function initSolutions() {
    wire(
      toArray(document.querySelectorAll(".sol-tab")),
      toArray(document.querySelectorAll(".sol-panel")),
      function (node) {
        return node.getAttribute("data-tab");
      },
      function (node) {
        return node.getAttribute("data-panel");
      }
    );
  }

  function initCode() {
    wire(
      toArray(document.querySelectorAll(".code__tab")),
      toArray(document.querySelectorAll(".code__pane")),
      function (node) {
        return node.getAttribute("data-code");
      },
      function (node) {
        return node.getAttribute("data-code-panel");
      }
    );
  }

  window.Tabs = {
    init: function () {
      initSolutions();
      initCode();
    }
  };
})();
