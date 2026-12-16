/* Englirise: محاكاة الامتحان — a practice exam that never touches his grades.
   Additive only. It reads questions through practice_unit_questions (the same
   source the unit practice card uses), times the run like an exam, marks it on
   the device, and writes nothing: no attempt, no result, no answers row.
   The student sees why he got each one wrong, then can run it again. */
(function () {
  "use strict";
  if (window.__peLoaded) return;
  window.__peLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "pe-card";
  var DEFAULT_COUNT = 15;
  var MINUTES_PER_QUESTION = 1.35;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mmss(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }
  function client() {
    if (window.__sb && window.__sb.rpc) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.rpc) return db; } catch (e) {}
    return null;
  }

  function build(grade, host) {
    if (!host || document.getElementById(CARD)) return;
    var card = el("div", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "محاكاة الامتحان 🕯️"));
    card.appendChild(el("span", "best", "اختار الوحدة وعدد الأسئلة. وقت مناسب لكل ورقة، وتصحيح فوري على جهازك من غير ما تدخل في درجاتك الرسمية."));

    var row = el("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
    var sel = el("select", "course-filter");
    sel.setAttribute("aria-label", "اختار الوحدة");
    var all = el("option", "", "كل الوحدات");
    all.value = "all";
    sel.appendChild(all);
    for (var u = 1; u <= 6; u++) { var o = el("option", "", "الوحدة " + u); o.value = String(u); sel.appendChild(o); }
    var countSel = el("select", "course-filter");
    countSel.setAttribute("aria-label", "عدد الأسئلة");
    [5, 10, 15].forEach(function (n) { var op = el("option", "", n + " أسئلة"); op.value = String(n); if (n === DEFAULT_COUNT) op.selected = true; countSel.appendChild(op); });
    var go = el("button", "btn", "ابدأ المحاكاة");
    go.type = "button";
    row.appendChild(sel); row.appendChild(countSel); row.appendChild(go);
    card.appendChild(row);

    var box = el("div");
    card.appendChild(box);
    host.insertBefore(card, host.firstChild);
    var activeUid = null, runVersion = 0, running = false, authWatch = null, activeTimer = null;

    function readUid(c) {
      if (!c || !c.auth || !c.auth.getSession) return Promise.resolve(null);
      return c.auth.getSession().then(function (r) {
        return r && r.data && r.data.session && r.data.session.user
          ? r.data.session.user.id : null;
      }).catch(function () { return null; });
    }
    function invalidateRun(message) {
      runVersion++;
      running = false;
      activeUid = null;
      if (authWatch) { clearInterval(authWatch); authWatch = null; }
      if (activeTimer) { clearInterval(activeTimer); activeTimer = null; }
      box.textContent = "";
      row.style.display = "";
      go.disabled = false;
      if (message) box.appendChild(el("p", "best", message));
    }

    go.addEventListener("click", async function () {
      var version = ++runVersion;
      go.disabled = true;
      box.textContent = "";
      box.appendChild(el("p", "best", "بنجهّز الورقة..."));
      var c = client();
      if (!c) { box.textContent = ""; box.appendChild(el("p", "best", "المحاكاة مش متاحة دلوقتي، جرّب تحديث الصفحة.")); go.disabled = false; return; }
      var uid = await readUid(c);
      if (!uid || version !== runVersion) {
        if (version === runVersion) invalidateRun("سجّل دخولك الأول عشان تبدأ المحاكاة.");
        return;
      }
      activeUid = uid;
      var units = sel.value === "all" ? [1, 2, 3, 4, 5, 6] : [Number(sel.value)];
      var pool = [];
      for (var i = 0; i < units.length; i++) {
        if (version !== runVersion || await readUid(c) !== uid) { if (version === runVersion) invalidateRun("الحساب اتغيّر؛ ابدأ المحاكاة من جديد."); return; }
        var r = await c.rpc("practice_unit_questions", { p_grade: grade, p_unit: units[i] });
        if (version !== runVersion || await readUid(c) !== uid) { if (version === runVersion) invalidateRun("الحساب اتغيّر؛ ابدأ المحاكاة من جديد."); return; }
        if (r && r.error) { box.textContent = ""; box.appendChild(el("p", "best", "مش قادرين نجيب الأسئلة دلوقتي. جرّب بعد شوية.")); go.disabled = false; activeUid = null; return; }
        if (r && Array.isArray(r.data)) {
          r.data.forEach(function (q) {
            if (q && q.id && Array.isArray(q.options) && q.options.length) pool.push(q);
          });
        }
      }
      if (version !== runVersion || await readUid(c) !== uid) { if (version === runVersion) invalidateRun("الحساب اتغيّر؛ ابدأ المحاكاة من جديد."); return; }
      if (pool.length < 5) {
        box.textContent = "";
        box.appendChild(el("p", "best", "لسه مفيش أسئلة كفاية للمحاكاة في الاختيار ده."));
        go.disabled = false;
        activeUid = null;
        return;
      }
      var requestedCount = Number(countSel.value) || DEFAULT_COUNT;
      var selectedRows = shuffle(pool).slice(0, Math.min(requestedCount, pool.length));
      run(selectedRows, c, uid, version);
    });

    function run(rows, c, uid, version) {
      running = true;
      if (authWatch) clearInterval(authWatch);
      authWatch = setInterval(function () {
        readUid(c).then(function (current) {
          if (running && (current !== uid || version !== runVersion)) invalidateRun("تم إيقاف المحاكاة لأن الحساب اتغيّر أو تم تسجيل الخروج.");
        });
      }, 900);
      box.textContent = "";
      row.style.display = "none";
      var answers = new Array(rows.length).fill(null);
      var idx = 0, left = Math.ceil(rows.length * MINUTES_PER_QUESTION) * 60, done = false;
      var clock = el("p", "best", "");
      var stage = el("div");
      box.appendChild(clock); box.appendChild(stage);

      var timer = setInterval(function () {
        if (done) return;
        left--;
        clock.textContent = "الوقت الباقي: " + mmss(Math.max(0, left));
        if (left <= 0) { clearInterval(timer); finish(); }
      }, 1000);
      activeTimer = timer;
      clock.textContent = "الوقت الباقي: " + mmss(left);

      function ask() {
        stage.textContent = "";
        var q = rows[idx];
        stage.appendChild(el("p", "best", "سؤال " + (idx + 1) + " من " + rows.length));
        var qt = el("p", "", q.question);
        qt.dir = "auto";
        qt.style.cssText = "font-weight:600;margin:6px 0 10px";
        stage.appendChild(qt);
        q.options.forEach(function (opt, oi) {
          var picked = answers[idx] === oi;
          var b = el("button", picked ? "btn" : "btn-outline", String.fromCharCode(65 + oi) + ". " + opt);
          b.type = "button";
          b.style.cssText = "display:block;width:100%;text-align:start;margin:6px 0;line-height:1.6;padding:12px 14px;border-radius:12px";
          b.addEventListener("click", function () { answers[idx] = oi; ask(); });
          stage.appendChild(b);
        });
        var nav = el("div");
        nav.style.cssText = "display:flex;gap:8px;justify-content:space-between;margin-top:10px";
        var back = el("button", "btn-outline", "السابق");
        back.type = "button";
        back.disabled = idx === 0;
        back.addEventListener("click", function () { if (idx > 0) { idx--; ask(); } });
        var next = el("button", "btn", idx === rows.length - 1 ? "سلّم الورقة" : "التالي");
        next.type = "button";
        next.addEventListener("click", function () {
          if (idx === rows.length - 1) finish();
          else { idx++; ask(); }
        });
        nav.appendChild(back); nav.appendChild(next);
        stage.appendChild(nav);
        var answered = answers.filter(function (a) { return a !== null; }).length;
        stage.appendChild(el("p", "best", "جاوبت " + answered + " من " + rows.length));
      }

      async function finish() {
        if (done) return;
        if (version !== runVersion || await readUid(c) !== uid) {
          done = true;
          clearInterval(timer);
          invalidateRun("تم إيقاف المحاكاة لأن الحساب اتغيّر أو تم تسجيل الخروج.");
          return;
        }
        done = true;
        running = false;
        if (authWatch) { clearInterval(authWatch); authWatch = null; }
        clearInterval(timer);
        activeTimer = null;
        var payload = {};
        rows.forEach(function (q, i) { if (answers[i] !== null) payload[q.id] = answers[i]; });
        var checked;
        try {
          var result = await c.rpc("eg_quiz_check", { p_questions: rows.map(function (q) { return q.id; }), p_answers: payload });
          if (version !== runVersion || await readUid(c) !== uid) {
            invalidateRun("تم إيقاف المحاكاة لأن الحساب اتغيّر أو تم تسجيل الخروج.");
            return;
          }
          if (result && result.error) throw result.error;
          checked = result && result.data;
        } catch (e) {
          stage.textContent = "";
          stage.appendChild(el("p", "best", "حصلت مشكلة في التصحيح. إجاباتك لم تُسجّل؛ تقدر تحاول تاني من غير ما تحدّث الصفحة."));
          var retryAfterError = el("button", "btn", "حاول التصحيح تاني");
          retryAfterError.type = "button";
          retryAfterError.addEventListener("click", function () {
            go.disabled = false;
            row.style.display = "";
            box.textContent = "";
          });
          stage.appendChild(retryAfterError);
          return;
        }
        if (!Array.isArray(checked) || checked.length !== rows.length) {
          stage.textContent = "";
          stage.appendChild(el("p", "best", "التصحيح مش متاح دلوقتي؛ تقدر تعيد المحاولة من هنا."));
          var retryMalformed = el("button", "btn", "حاول تاني");
          retryMalformed.type = "button";
          retryMalformed.addEventListener("click", function () {
            go.disabled = false;
            row.style.display = "";
            box.textContent = "";
          });
          stage.appendChild(retryMalformed);
          return;
        }
        var byId = {};
        checked.forEach(function (r) { byId[r.question_id] = r; });
        var right = 0;
        rows.forEach(function (q) { var r = byId[q.id]; if (r && r.chosen != null && r.chosen === r.correct_index) right++; });
        var pct = Math.round(right * 100 / rows.length);
        stage.textContent = "";
        clock.textContent = "";
        var head = el("p", "", "نتيجتك في المحاكاة: " + right + " من " + rows.length + " (" + pct + "%)");
        head.style.cssText = "font-weight:700;margin:6px 0";
        stage.appendChild(head);
        stage.appendChild(el("p", "best", "المحاكاة مش بتتحسب في درجاتك ومش بتتسجل عند المدرس. لو عايز الدرجة الرسمية، ادخل الامتحان من تاب الامتحانات."));
        rows.forEach(function (q, i) {
          var resultRow = byId[q.id];
          var ok = !!(resultRow && resultRow.chosen != null && resultRow.chosen === resultRow.correct_index);
          var line = el("p", "", (ok ? "✅ " : "❌ ") + (i + 1) + ". " + q.question);
          line.dir = "auto";
          line.style.cssText = "margin:8px 0 2px;font-size:14px";
          stage.appendChild(line);
          if (!ok) {
            var correct = resultRow && resultRow.correct_index != null ? q.options[resultRow.correct_index] : "غير متاح";
            var fix = el("p", "best", "الصح: " + correct +
              (answers[i] == null ? " — سيبتها فاضية" : " — إجابتك: " + q.options[answers[i]]));
            fix.dir = "auto";
            stage.appendChild(fix);
          }
        });
        var again = el("button", "btn", "محاكاة تانية");
        again.type = "button";
        again.addEventListener("click", function () {
          go.disabled = false;
          row.style.display = "";
          box.textContent = "";
        });
        stage.appendChild(again);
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

  (function hook() {
    if (typeof window.EngPractice !== "function" || window.EngPractice.__pe) return;
    var orig = window.EngPractice;
    var wrapped = function () {
      var card = orig.apply(this, arguments);
      setTimeout(place, 0);
      return card;
    };
    wrapped.__pe = true;
    window.EngPractice = wrapped;
  })();

  try { new MutationObserver(function () { place(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  place();
  setTimeout(place, 700);
  if (window.engOnChange) window.engOnChange(place); else place();
})();
