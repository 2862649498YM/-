/* 首屏示例运行卡片：按顺序点亮步骤并推进进度条，循环播放。
   进入视口才开始，离开页面不空转。 */
(function () {
  var steps = document.querySelectorAll(".trace__step");
  var bar = document.getElementById("traceBar");
  if (!steps.length || !bar) return;

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STEP_MS = 950;
  var HOLD_MS = 2000;
  var index = 0;
  var timer = null;
  var started = false;

  function paint() {
    Array.prototype.forEach.call(steps, function (step, i) {
      step.classList.toggle("is-done", i < index);
      step.classList.toggle("is-active", i === index);
    });
    bar.style.width = Math.round((Math.min(index, steps.length) / steps.length) * 100) + "%";
  }

  function tick() {
    index += 1;
    paint();
    if (index > steps.length) {
      timer = setTimeout(function () {
        index = 0;
        paint();
        timer = setTimeout(tick, STEP_MS);
      }, HOLD_MS);
      return;
    }
    timer = setTimeout(tick, STEP_MS);
  }

  function start() {
    if (started) return;
    started = true;
    if (reduceMotion) {
      index = steps.length;
      paint();
      return;
    }
    timer = setTimeout(tick, 600);
  }

  paint();

  if (!("IntersectionObserver" in window)) {
    start();
    return;
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          start();
          observer.disconnect();
        }
      });
    },
    { threshold: 0.25 }
  );

  observer.observe(steps[0].closest(".trace") || steps[0]);

  window.addEventListener("pagehide", function () {
    if (timer) clearTimeout(timer);
  });
})();
