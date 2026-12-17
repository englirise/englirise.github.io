/* Englirise: خريطة المنهج — a per-unit progress map for the student's course page.
   Read-only: it reads lessons and lesson_progress and draws six unit rows with a bar each.
   Nothing is written and nothing is sent to anyone. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__cmLoaded) return;
  window.__cmLoaded = 1;

  var CARD = "cm-card";
  var Q = null, Qcid = null;   /* الطلب بيتعمل مرة واحدة في الصفحة: إعادة الرسم بتستخدم نفس الإجابة */
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function box(css) { var n = document.createElement("div"); n.style.cssText = css; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function courseId() {
    var m = /#c-([0-9a-fA-F-]{20,})/.exec(location.hash || "");
    return m ? m[1] : "";
  }

  function build(host, course) {
    var old = document.getElementById(CARD);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:10px;margin:0 0 16px";
    card.appendChild(el("b", "", "خريطة المنهج 🗺️"));
    card.appendChild(el("p", "best", "شوف كل وحدة وصلت لفين، واضغط على الوحدة تشوف دروسها."));
    var total = el("p", "best", "");
    var list = el("div");
    list.style.cssText = "display:grid;gap:8px";
    card.appendChild(total);
    card.appendChild(list);
    host.insertBefore(card, host.firstChild);
    return { card: card, total: total, list: list, course: course };
  }

  function draw(ui, lessons, done) {
    var byUnit = {};
    lessons.forEach(function (l) {
      var u = l.unit || 0;
      (byUnit[u] = byUnit[u] || []).push(l);
    });
    var units = Object.keys(byUnit).map(Number).sort(function (a, b) { return a - b; });
    var totalLessons = lessons.length;
    var totalDone = lessons.filter(function (l) { return done[l.id]; }).length;
    ui.total.textContent = "خلصت " + totalDone + " من " + totalLessons + " درس في الكورس ده.";
    ui.list.textContent = "";
    if (!units.length) { ui.list.appendChild(el("p", "best", "لسه مفيش دروس متاحة في الكورس.")); return; }

    units.forEach(function (u) {
      var ls = byUnit[u].slice().sort(function (a, b) { return (a.position || 0) - (b.position || 0) || String(a.title).localeCompare(String(b.title), "ar"); });
      var n = ls.length;
      var d = ls.filter(function (l) { return done[l.id]; }).length;
      var pct = n ? Math.round(d / n * 100) : 0;
      var row = box("padding:10px;border:1px solid var(--edge,var(--navy-700));border-radius:10px;cursor:pointer");
      var head = box("display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:.9rem");
      head.appendChild(el("b", "", u ? "الوحدة " + u : "دروس أخرى"));
      var state = pct === 100 ? "مكتملة ✓" : (d ? "شغال" : "لسه");
      head.appendChild(el("span", "", d + "/" + n + " · " + state));
      row.appendChild(head);
      var barOuter = box("margin-top:6px;height:8px;border-radius:99px;background:var(--bg,#08131b);overflow:hidden");
      var barIn = box("height:100%;width:" + pct + "%;background:" + (pct === 100 ? "#2ecc71" : "var(--brand-500)"));
      barOuter.appendChild(barIn);
      row.appendChild(barOuter);
      var detail = box("display:none;margin-top:8px;gap:6px;font-size:.85rem");
      ls.forEach(function (l) {
        var line = box("display:flex;gap:6px;align-items:baseline");
        line.appendChild(el("span", "", done[l.id] ? "✓" : "•"));
        var a = el("a", "", l.title || "درس");
        a.href = "#l-" + l.id;
        a.style.cssText = "color:inherit;text-decoration:underline;text-underline-offset:3px";
        line.appendChild(a);
        detail.appendChild(line);
      });
      row.appendChild(detail);
      row.addEventListener("click", function (e) {
        if (e.target && e.target.tagName === "A") return;
        detail.style.display = detail.style.display === "grid" ? "none" : "grid";
      });
      ui.list.appendChild(row);
    });
  }

  function load() {
    var client = sb();
    var cid = courseId();
    var practice = document.getElementById("ux-practice");
    var host = (practice && practice.parentNode) || document.getElementById("app");
    if (!client || !cid || !host) return;
    if (document.getElementById(CARD)) return;
    var ui = build(host, cid);
    // No session lookup: row-level security already limits lesson_progress to this student's rows.
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      client.from("lessons").select("id,title,unit,position").eq("course_id", cid).limit(500),
      client.from("lesson_progress").select("lesson_id").limit(2000)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var lessons = (a[0] && a[0].data) || [];
      var done = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { done[r.lesson_id] = 1; });
      draw(ui, lessons, done);
    }, function () {
      ui.total.textContent = "الخريطة مش متاحة دلوقتي، جرّب تحديث الصفحة.";
    });
  }

  var tries = 0;
  (function wait() {
    if (document.getElementById("ux-practice") || document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () {
      if (!document.getElementById(CARD)) wait();
    }, 400);
  })();
  try {
    new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_curriculum_map); window.__mtd_curriculum_map = setTimeout(function () { if (!document.getElementById(CARD)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
