/* أرقام الهيرو بتعدّ من صفر للرقم الحقيقي أول ما تبان على الشاشة.
   الأرقام نفسها مكتوبة في الـHTML (data-count) — الملف ده للحركة بس، فلو
   الجافاسكريبت مامشتش الأرقام بتفضل ظاهرة صح. */
(function () {
  if (window.__engHeroCount) return;
  window.__engHeroCount = true;
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  function run(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    var target = Number(el.getAttribute("data-count")) || 0;
    if (reduce || !window.requestAnimationFrame) { el.textContent = String(target); return; }
    var start = 0, dur = 1100, t0 = 0;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(start + (target - start) * eased));
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    requestAnimationFrame(step);
  }

  function start() {
    var nodes = document.querySelectorAll("header.hero [data-count]");
    if (!nodes.length) return;
    if (!("IntersectionObserver" in window)) { Array.prototype.forEach.call(nodes, run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.4 });
    Array.prototype.forEach.call(nodes, function (n) { io.observe(n); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
