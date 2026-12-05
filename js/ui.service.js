/* Interaction layer — react-bits-inspired primitives implemented in vanilla:
   spotlight surfaces, subtle card tilt, magnetic primary buttons.
   Pointer-only and motion-safe; keyboard and touch users get the static state. */
(function () {
  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function spotlight() {
    var nodes = document.querySelectorAll("[data-spotlight]");
    if (!nodes.length) return;

    Array.prototype.forEach.call(nodes, function (node) {
      var raf = 0;
      var px = 0;
      var py = 0;

      function paint() {
        raf = 0;
        node.style.setProperty("--spot-x", px + "px");
        node.style.setProperty("--spot-y", py + "px");
      }

      node.addEventListener(
        "pointermove",
        function (event) {
          var rect = node.getBoundingClientRect();
          px = event.clientX - rect.left;
          py = event.clientY - rect.top;
          if (!raf) raf = window.requestAnimationFrame(paint);
        },
        { passive: true }
      );
    });
  }

  function tilt() {
    if (!finePointer || reduce) return;
    var nodes = document.querySelectorAll("[data-tilt]");
    if (!nodes.length) return;

    var gsap = window.gsap;
    Array.prototype.forEach.call(nodes, function (node) {
      var max = 3.2;
      var quickX;
      var quickY;

      if (gsap && gsap.quickTo) {
        quickX = gsap.quickTo(node, "rotationY", { duration: 0.5, ease: "power3.out" });
        quickY = gsap.quickTo(node, "rotationX", { duration: 0.5, ease: "power3.out" });
      }

      function move(event) {
        var rect = node.getBoundingClientRect();
        var nx = (event.clientX - rect.left) / rect.width - 0.5;
        var ny = (event.clientY - rect.top) / rect.height - 0.5;
        if (quickX && quickY) {
          quickX(nx * max * 2);
          quickY(ny * max * -2);
        } else {
          node.style.transform =
            "perspective(1100px) rotateY(" + (nx * max * 2).toFixed(2) + "deg) rotateX(" +
            (ny * max * -2).toFixed(2) + "deg)";
        }
      }

      function reset() {
        if (quickX && quickY) {
          quickX(0);
          quickY(0);
        } else {
          node.style.transform = "";
        }
      }

      node.addEventListener("pointermove", move, { passive: true });
      node.addEventListener("pointerleave", reset, { passive: true });
      node.addEventListener("blur", reset);
    });
  }

  function magnetic() {
    if (!finePointer || reduce) return;
    var nodes = document.querySelectorAll("[data-magnetic]");
    if (!nodes.length) return;

    var gsap = window.gsap;
    Array.prototype.forEach.call(nodes, function (node) {
      var max = 5;
      var quickX;
      var quickY;

      if (gsap && gsap.quickTo) {
        quickX = gsap.quickTo(node, "x", { duration: 0.4, ease: "power3.out" });
        quickY = gsap.quickTo(node, "y", { duration: 0.4, ease: "power3.out" });
      }

      node.addEventListener(
        "pointermove",
        function (event) {
          var rect = node.getBoundingClientRect();
          var nx = (event.clientX - rect.left) / rect.width - 0.5;
          var ny = (event.clientY - rect.top) / rect.height - 0.5;
          if (quickX && quickY) {
            quickX(nx * max * 2);
            quickY(ny * max * 2);
          } else {
            node.style.transform =
              "translate(" + (nx * max * 2).toFixed(1) + "px," + (ny * max * 2).toFixed(1) + "px)";
          }
        },
        { passive: true }
      );

      node.addEventListener(
        "pointerleave",
        function () {
          if (quickX && quickY) {
            quickX(0);
            quickY(0);
          } else {
            node.style.transform = "";
          }
        },
        { passive: true }
      );
    });
  }

  window.UI = {
    init: function () {
      spotlight();
      tilt();
      magnetic();
    }
  };
})();
