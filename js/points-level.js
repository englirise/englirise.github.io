/* Englirise: بونص مهمة الصف يدخل في المستوى (كارت «نقاطك ومستواك»).
   الكارت الأصلي في extras2.js بيحسب النقاط من غير بونص المهمة، فالكارت ده
   بيصحّح الرقم والمستوى على نفس معادلة الكارت بالظبط + البونص. */
(function () {
  "use strict";
  if (window.__plLoaded) return;
  window.__plLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }

  function cardTitle() {
    var all = document.querySelectorAll("b, strong, h1, h2, h3, h4, p, div, span");
    for (var i = 0; i < all.length; i++) {
      var t = (all[i].textContent || "").trim();
      if (t.indexOf("نقاطك ومستواك") === 0 && t.length < 40) return all[i];
    }
    return null;
  }

  function lineEl() {
    var ps = document.querySelectorAll("p");
    for (var i = 0; i < ps.length; i++) {
      var t = ps[i].textContent || "";
      if (t.indexOf("نقطة خبرة") >= 0 && t.indexOf("المستوى") >= 0) return ps[i];
    }
    return null;
  }

  function run() {
    var client = sb();
    if (!client) return;
    var line = lineEl();
    if (!line || line.getAttribute("data-pl")) return;
    Promise.all([
      client.from("lesson_progress").select("lesson_id"),
      client.from("exam_results").select("score,total"),
      client.from("study_sessions").select("minutes"),
      client.rpc("my_bonus")
    ]).then(function (a) {
      var L = (a[0].data || []).length, E = a[1].data || [], S = a[2].data || [];
      var bonus = (a[3] && a[3].data) || 0;
      var xp = L * 10 + E.length * 20
        + E.reduce(function (s, e) { return s + (e.total ? Math.round(e.score * 30 / e.total) : 0); }, 0)
        + S.reduce(function (s, x) { return s + Math.floor(x.minutes / 5); }, 0)
        + bonus;
      var lv = Math.floor(Math.sqrt(xp / 50)) + 1, nxt = 50 * lv * lv;
      var el = lineEl();
      if (!el) return;
      el.setAttribute("data-pl", "1");
      el.textContent = "المستوى " + lv + " — " + xp + " نقطة خبرة (المستوى التالي عند " + nxt + ")";
      // progress bar sits in the same card
      var box = el.parentNode;
      if (box) {
        var bars = box.querySelectorAll("div");
        for (var i = 0; i < bars.length; i++) {
          var fill = bars[i].querySelector("div");
          if (fill && /%/.test(fill.style.width || "")) {
            var prev = 50 * (lv - 1) * (lv - 1);
            fill.style.width = Math.min(100, Math.round((xp - prev) * 100 / (nxt - prev))) + "%";
            break;
          }
        }
        var ps = box.querySelectorAll("p");
        for (var j = 0; j < ps.length; j++) {
          var t = ps[j].textContent || "";
          if (t.indexOf("10 نقاط خبرة للدرس") >= 0 && t.indexOf("بونص مهمة الصف") < 0) {
            /* نوضّح إن وقت المذاكرة بيتسجل لوحده، عشان الطالب ما يتفاجئش منين جت النقط. */
            ps[j].textContent = t
              .replace("ونقطة لكل 5 دقائق مذاكرة،", "ونقطة لكل 5 دقائق مذاكرة بتتسجل لوحدها وانت فاتح الدرس (مفيش حاجة تدوس عليها)،")
              .replace("ونقطة لكل 5 دقائق مذاكرة.", "ونقطة لكل 5 دقائق مذاكرة بتتسجل لوحدها وانت فاتح الدرس (مفيش حاجة تدوس عليها).");
            break;
          }
        }
      }
    }, function () {});
  }

  /* Was a 1.5s timer for up to 80 rounds; run() returns at once when the card
     already exists, so a DOM change is enough. */
  if (window.engOnChange) window.engOnChange(run); else run();
})();
