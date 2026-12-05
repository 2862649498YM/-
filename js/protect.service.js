/* Image protection only. Text selection, copying and normal link context
   menus are left to the browser: blocking them punished readers without
   stopping anyone who wanted the content. Use ?guard=off to opt out locally. */
(function () {
  "use strict";

  var STORE_OFF = "tc.guard.off";

  function readStore(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      /* Storage failure only affects persistence. */
    }
  }

  function resolveOff() {
    var hit = (location.search.match(/[?&]guard=(on|off)/i) || [])[1];
    if (hit) {
      var off = hit.toLowerCase() === "off";
      writeStore(STORE_OFF, off ? "1" : "0");
      return off;
    }
    return readStore(STORE_OFF) === "1";
  }

  function onContextMenu(event) {
    if (event.target.closest && event.target.closest("img")) {
      event.preventDefault();
    }
  }

  function onDragStart(event) {
    if (event.target.closest && event.target.closest("img")) {
      event.preventDefault();
    }
  }

  if (resolveOff()) {
    document.documentElement.classList.add("guard-off");
    return;
  }

  document.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener("dragstart", onDragStart, true);
})();
