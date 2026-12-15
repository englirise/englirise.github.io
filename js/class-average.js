/* Englirise: "أنت مقابل صفك" — the student's average next to the class average.
   Read-only. All numbers come from the my_class_average() function, which returns
   aggregates only, never another student's row or name. Nothing is written or sent. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__caLoaded) return;
  window.__caLoaded = 1;

  var CARD = "ca-card";
  var cached = null, cachedAt = 0, lastErr = "";

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function pct(v) { return (v == null || isNaN(v)) ? "—" : Math.round(v) + "%"; }

  function shell() {
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("b", "", "أنت مقابل صفك 📊"));
    card.appendChild(el("div", "ca-body"));
    return card;
  }

  function paint(card, d) {
    var body = card.querySelector(".ca-body");
    if (!body) return;
    var kids = [];
    var note = el("p", "best", "المتوسط محسوب من متوسطات طلاب صفك اللي سلّموا امتحانات، من غير أسماء.");
    if (!d) { body.replaceChildren(el("p", "pane-empty", "مش عارفين نحسب المقارنة دلوقتي.")); return; }
    if (d.my_pct == null) {
      kids.push(el("p", "pane-empty", "لسه ما سلّمتش امتحان. أول ما تسلّم هتشوف متوسطك جانب متوسط صفك."));
      body.replaceChildren.apply(body, kids);
      return;
    }
    if (d.class_students < 2) {
      var solo = el("div", "gr-stat");
      solo.appendChild(el("b", "", pct(d.my_pct)));
      solo.appendChild(el("span", "", "متوسطك"));
      var soloRow = el("div", "gr-stats");
      soloRow.appendChild(solo);
      kids.push(soloRow);
      kids.push(el("p", "best", "لسه مفيش طلاب تانيين في صفك سلّموا امتحانات، فمفيش متوسط نقارن بيه."));
      body.replaceChildren.apply(body, kids);
      return;
    }
    var diff = Math.round(d.my_pct - d.class_pct);
    var stats = el("div", "gr-stats");
    var a = el("div", "gr-stat"); a.appendChild(el("b", "", pct(d.my_pct))); a.appendChild(el("span", "", "متوسطك"));
    var b = el("div", "gr-stat"); b.appendChild(el("b", "", pct(d.class_pct))); b.appendChild(el("span", "", "متوسط صفك"));
    var c = el("div", "gr-stat"); c.appendChild(el("b", "", String(d.class_students))); c.appendChild(el("span", "", "طالب في المقارنة"));
    stats.appendChild(a); stats.appendChild(b); stats.appendChild(c);
    kids.push(stats);
    var line = diff > 0 ? "أنت أعلى من متوسط صفك بـ " + diff + " نقطة 👏"
             : diff < 0 ? "أنت أقل من متوسط صفك بـ " + Math.abs(diff) + " نقطة، وفيه وقت تعوّضها."
             : "أنت بالظبط على متوسط صفك.";
    kids.push(el("p", "gr-rank", line));
    kids.push(note);
    body.replaceChildren.apply(body, kids);
  }

  function load(card) {
    if (cached && Date.now() - cachedAt < 60000) { paint(card, cached); return; }
    if (card.__busy) return;
    card.__busy = 1;
    var c = sb();
    if (!c) { card.__busy = 0; return; }
    c.rpc("my_class_average").then(function (r) {
      card.__busy = 0;
      if (r.error) {
        var m = String(r.error.message || "");
        if (m && m !== lastErr && window.console) console.warn("class-average:", m);
        lastErr = m;
        paint(card, null);
        return;
      }
      var row = Array.isArray(r.data) ? r.data[0] : r.data;
      cached = row ? {
        my_pct: row.my_pct == null ? null : Number(row.my_pct),
        my_exams: Number(row.my_exams || 0),
        class_pct: row.class_pct == null ? null : Number(row.class_pct),
        class_students: Number(row.class_students || 0)
      } : null;
      /* The comparison function can come back with an empty average while the student's
         own exam_results holds a graded attempt. Read his own rows then, so this card
         stops telling him he has not submitted an exam. */
      if (!cached || cached.my_pct == null) {
        c.from("exam_results").select("score, total").then(function (er) {
          var rows = (!er.error && er.data) ? er.data : [];
          if (rows.length) {
            var pcts = rows.filter(function (x) { return Number(x.total) > 0; })
              .map(function (x) { return Math.round(1000 * Number(x.score) / Number(x.total)) / 10; });
            if (pcts.length) {
              cached = cached || { my_exams: 0, class_pct: null, class_students: 0 };
              cached.my_pct = Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length);
              cached.my_exams = cached.my_exams || rows.length;
            }
          }
          cachedAt = Date.now();
          paint(card, cached);
        }, function () { cachedAt = Date.now(); paint(card, cached); });
        return;
      }
      cachedAt = Date.now();
      paint(card, cached);
    }, function () { card.__busy = 0; paint(card, null); });
  }

  function tick() {
    var pane = document.getElementById("pane-grades");
    if (!pane || pane.hidden) return;
    var dyn = pane.querySelector(".pane-dyn");
    if (!dyn) return;
    var card = document.getElementById(CARD);
    /* Already placed: painting again would rewrite the same DOM, which is what
       the observer below would then react to. Leave it alone. */
    if (card && card.parentNode === dyn) return;
    if (!card) card = shell();
    if (dyn.lastElementChild !== card) dyn.appendChild(card);
    load(card);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick);
  else tick();
  /* Was setInterval(tick, 1500): a timer running for ever to notice a tab change.
     A tab change is a click, so listen for that, plus the moments the pane can
     appear (page load, coming back to the tab, a hash change). */
  (function () {
    var t = null;
    function later() {
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; tick(); }, 300);
    }
    document.addEventListener("click", later, true);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) later(); });
    window.addEventListener("hashchange", later);
    window.addEventListener("load", later);
  })();
})();
