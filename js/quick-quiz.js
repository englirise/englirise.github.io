/* Englirise: 5-minute warm-up quiz card for the course page.
   Additive only. Pulls questions from practice_unit_questions (same source as the unit practice card),
   mixes the units, times 5 minutes, records nothing in the database. */
(function () {
  if (window.__qqLoaded) return;
  window.__qqLoaded = 1;
  var CARD = "qq-card";
  var SECONDS = 300;
  var COUNT = 5;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mmss(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }

  function build(grade, host) {
    if (!host) return;
    // A card from an earlier render (or from the page-load fallback) can be stale once the lessons pane
    // re-renders; drop it so the card always lands in the current host.
    var stale = document.getElementById(CARD);
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    var card = el("div", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "كويز ٥ دقايق ⏱️"));
    card.appendChild(el("span", "best", "خمس أسئلة سريعة قبل الحصة. مش بتتحسب عليك ومفيش درجات."));
    var go = el("button", "btn", "يلا نبدأ");
    go.type = "button";
    card.appendChild(go);
    var box = el("div");
    card.appendChild(box);
    host.insertBefore(card, host.firstChild);

    go.addEventListener("click", async function () {
      go.disabled = true;
      box.textContent = "";
      box.appendChild(el("p", "best", "بنجهّز الأسئلة..."));
      var client = (window.__sb && window.__sb.rpc) ? window.__sb : (typeof db !== "undefined" && db && db.rpc ? db : null);
      if (!client) { box.textContent = ""; box.appendChild(el("p", "best", "الكويز مش متاح دلوقتي، جرّب تحديث الصفحة.")); go.disabled = false; return; }
      var all = [];
      var units = [1, 2, 3, 4, 5, 6];
      var err = false;
      try {
        for (var i = 0; i < units.length; i++) {
          var r = await client.rpc("practice_unit_questions", { p_grade: grade, p_unit: units[i] });
          if (r && r.error) { err = true; break; }
          if (r && Array.isArray(r.data)) {
            r.data.forEach(function (m) { if (m && m.id && Array.isArray(m.options) && m.options.length) all.push(m); });
          }
        }
      } catch (e) {
        // A dropped connection or rejected request should not leave the start button disabled.
        err = true;
      }
      if (err) { box.textContent = ""; box.appendChild(el("p", "best", "الكويز مش متاح دلوقتي، جرّب بعد شوية.")); go.disabled = false; return; }
      if (!all.length) { box.textContent = ""; box.appendChild(el("p", "best", "لسه مفيش أسئلة كفاية للكويز. قريبًا إن شاء الله ✨")); go.disabled = false; return; }
      run(shuffle(all).slice(0, COUNT));
    });

    function run(rows) {
      box.textContent = "";
      var i = 0, left = SECONDS, finished = false;
      var answers = {};
      var clock = el("p", "best", "الوقت: " + mmss(left));
      box.appendChild(clock);
      var stage = el("div");
      box.appendChild(stage);
      var iv = setInterval(function () {
        left--;
        clock.textContent = "الوقت: " + mmss(left > 0 ? left : 0);
        if (left <= 0 && !finished) { clearInterval(iv); done(true); }
      }, 1000);
      async function done(timedOut) {
        if (finished) return;
        finished = true;
        clearInterval(iv);
        stage.textContent = "";
        stage.appendChild(el("p", "best", "بنصحح إجاباتك..."));
        var checked;
        try {
          var payload = {};
          rows.forEach(function (m) { if (answers[m.id] !== undefined) payload[m.id] = answers[m.id]; });
          var result = await client.rpc("eg_quiz_check", { p_questions: rows.map(function (m) { return m.id; }), p_answers: payload });
          if (result && result.error) throw result.error;
          checked = result && result.data;
        } catch (e) {
          stage.textContent = "";
          stage.appendChild(el("p", "best", "حصلت مشكلة في التصحيح. جرّب تبدأ الكويز من جديد."));
          go.disabled = false;
          return;
        }
        if (!Array.isArray(checked) || checked.length !== rows.length) {
          stage.textContent = "";
          stage.appendChild(el("p", "best", "التصحيح مش متاح دلوقتي. جرّب تبدأ الكويز من جديد."));
          go.disabled = false;
          return;
        }
        var byId = {};
        checked.forEach(function (r) { byId[r.question_id] = r; });
        var right = 0;
        rows.forEach(function (m) { var r = byId[m.id]; if (r && r.chosen != null && r.chosen === r.correct_index) right++; });
        stage.textContent = "";
        stage.appendChild(el("p", "best", (timedOut ? "خلص الوقت: " : "خلصت: ") + right + " صح من " + rows.length + (right === rows.length ? " 👏" : " . كمّل تدريبك")));
        var again = el("button", "btn", "كويز تاني");
        again.type = "button";
        again.addEventListener("click", function () {
          again.disabled = true;
          go.disabled = false;
          box.textContent = "";
          card.removeChild(box);
          card.appendChild(box);
          go.click();
        });
        stage.appendChild(again);
      }
      function ask() {
        if (finished) return;
        stage.textContent = "";
        if (i >= rows.length) { clearInterval(iv); done(false); return; }
        var m = rows[i];
        stage.appendChild(el("p", "qtext", (i + 1) + "/" + rows.length + " . " + m.question));
        var answered = false;
        (m.options || []).forEach(function (opt, idx) {
          var b = el("button", "ctab", String(opt));
          b.type = "button";
          b.style.cssText = "display:block;width:100%;text-align:start;margin:6px 0";
          b.addEventListener("click", function () {
            if (answered || finished) return;
            answered = true;
            answers[m.id] = idx;
            b.textContent = "✓ " + b.textContent;
            setTimeout(function () { i++; ask(); }, 350);
          });
          stage.appendChild(b);
        });
      }
      ask();
    }
  }

  function place() {
    if (document.getElementById(CARD)) return;
    var p = document.getElementById("ux-practice");
    var g = new URLSearchParams(location.search).get("grade");
    if (p && p.parentNode && g && /^grade\d+$/.test(g)) build(g, p.parentNode);
  }

  // course.html calls window.EngPractice(grade); wrapping it gives the same grade as the practice card.
  (function hook() {
    if (typeof window.EngPractice !== "function" || window.EngPractice.__qq) return;
    var orig = window.EngPractice;
    var wrapped = function () {
      var card = orig.apply(this, arguments);
      setTimeout(place, 0);
      return card;
    };
    wrapped.__qq = true;
    window.EngPractice = wrapped;
  })();

  // The lessons pane re-renders as the student moves around. Use the shared
  // throttled watcher when available instead of another whole-body observer.
  if (window.engOnChange) {
    window.engOnChange(place, { debounce: 250 });
  } else {
    var placeTimer = null;
    try {
      new MutationObserver(function () {
        if (placeTimer) return;
        placeTimer = setTimeout(function () { placeTimer = null; place(); }, 250);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  place();
  setTimeout(place, 600);
})();
