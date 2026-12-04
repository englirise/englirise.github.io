// Englirise: student "today" card, quick mistakes review, video speed buttons (course page only).
(function () {
  var app = document.getElementById("app");
  if (!app || typeof db === "undefined") return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function fmt(d) { try { return new Date(d).toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return ""; } }
  var building = false;

  function mistakesQuiz(box, rows) {
    var i = 0, right = 0;
    function next() {
      box.textContent = "";
      if (i >= rows.length) {
        box.appendChild(el("p", "best", "خلّصت المراجعة: " + right + " صح من " + rows.length + (right === rows.length ? " 👏" : " . كمّل وهتثبّت")));
        return;
      }
      var m = rows[i];
      box.appendChild(el("p", "qtext", (i + 1) + "/" + rows.length + " . " + m.question));
      var done = false;
      (Array.isArray(m.options) ? m.options : []).forEach(function (opt, idx) {
        var b = el("button", "ctab", String(opt));
        b.type = "button";
        b.style.cssText = "display:block;width:100%;text-align:start;margin:6px 0";
        b.addEventListener("click", function () {
          if (done) return;
          done = true;
          var ok = idx === m.correct_index;
          if (ok) { right++; if (m.id) db.from("mistake_notebook").update({ reviewed: true }).eq("id", m.id).then(function () {}, function () {}); }
          b.textContent = (ok ? "✔ " : "✖ ") + b.textContent;
          b.style.borderColor = ok ? "#2ecc71" : "#e74c3c";
          box.appendChild(el("p", "best", ok ? "صح! 👏" : "الإجابة الصح: " + (m.options[m.correct_index] === undefined ? "" : m.options[m.correct_index])));
          var n = el("button", "ctab", i + 1 >= rows.length ? "إنهاء" : "السؤال اللي بعده");
          n.type = "button";
          n.addEventListener("click", function () { i++; next(); });
          box.appendChild(n);
        });
        box.appendChild(b);
      });
    }
    next();
  }

  async function buildToday() {
    if (building || document.getElementById("ux-today")) return;
    if (typeof isAdmin !== "undefined" && isAdmin) return;
    var list = app.querySelector(".course-list");
    if (!list) return;
    building = true;
    try {
      var now = Date.now(), soon = now + 3 * 86400000;
      var res = await Promise.all([
        db.from("exam_results").select("score,total,created_at,exam_id").order("created_at", { ascending: false }).limit(50),
        db.from("exams").select("id,title,opens_at,closes_at").eq("published", true).limit(50),
        db.from("assignments").select("id,title,due_at").eq("published", true).not("due_at", "is", null).limit(50),
        db.from("lessons").select("id,title,position,course_id").eq("published", true).order("position").limit(200),
        db.from("lesson_progress").select("lesson_id"),
        db.from("mistake_notebook").select("id,question,options,correct_index").eq("reviewed", false).order("created_at", { ascending: false }).limit(8)
      ]);
      if (!app.contains(list) || document.getElementById("ux-today")) return;
      var results = (res[0].data || []), exams = (res[1].data || []), asg = (res[2].data || []);
      var lessons = (res[3].data || []), prog = new Set((res[4].data || []).map(function (x) { return x.lesson_id; }));
      var mistakes = (res[5].data || []).filter(function (m) { return Array.isArray(m.options) && m.correct_index !== null && m.correct_index !== undefined; });
      var lines = [];
      var nextL = lessons.filter(function (l) { return !prog.has(l.id); })[0];
      if (nextL) { var a = el("a", "", "📘 الدرس الجاي: " + nextL.title); a.href = "#l-" + nextL.id; a.style.color = "var(--accent)"; lines.push(a); }
      if (results.length) { var r = results[0]; var pct = r.total ? Math.round(r.score * 100 / r.total) : 0; lines.push(el("span", "", "📝 آخر نتيجة: " + r.score + " من " + r.total + " (" + pct + "%)")); }
      var doneEx = new Set(results.map(function (x) { return x.exam_id; }));
      exams.forEach(function (e) {
        if (doneEx.has(e.id) || !e.closes_at) return;
        var c = Date.parse(e.closes_at), o = e.opens_at ? Date.parse(e.opens_at) : 0;
        if (c > now && c < soon && o <= now) lines.push(el("span", "", "⏰ امتحان «" + e.title + "» بيقفل " + fmt(e.closes_at)));
      });
      asg.forEach(function (x) {
        var d = Date.parse(x.due_at);
        if (d > now - 86400000 && d < soon) lines.push(el("span", "", "📚 واجب «" + x.title + "» ميعاده " + fmt(x.due_at)));
      });
      if (!lines.length && !mistakes.length) return;
      var card = el("section", "resume-note");
      card.id = "ux-today";
      card.setAttribute("role", "status");
      card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
      card.appendChild(el("b", "", "النهاردة ✨"));
      lines.slice(0, 5).forEach(function (n) { var p = el("div"); p.appendChild(n); card.appendChild(p); });
      if (mistakes.length) {
        var qbox = el("div");
        var btn = el("button", "ctab", "راجع غلطاتك (" + mistakes.length + ") ✍️");
        btn.type = "button";
        btn.addEventListener("click", function () { btn.hidden = true; mistakesQuiz(qbox, mistakes); });
        card.appendChild(btn); card.appendChild(qbox);
      }
      var anchor = app.querySelector(".sub");
      if (anchor && anchor.parentNode === app) anchor.insertAdjacentElement("afterend", card); else app.insertBefore(card, list);
    } catch (e) {} finally { building = false; }
  }


  var practiceBuilding = false;
  async function buildPractice() {
    if (practiceBuilding || document.getElementById("ux-practice")) return;
    var list = app.querySelector(".course-list");
    if (!list) return;
    practiceBuilding = true;
    try {
      var ses = await db.auth.getSession();
      var uid = ses && ses.data && ses.data.session && ses.data.session.user.id;
      if (!uid) return;
      var pr = await db.from("profiles").select("grade").eq("id", uid).maybeSingle();
      var grade = pr && pr.data && pr.data.grade;
      if (!grade || !app.contains(list) || document.getElementById("ux-practice")) return;
      var card = el("section", "resume-note");
      card.id = "ux-practice";
      card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
      card.appendChild(el("b", "", "تدريب على الوحدة 🎯"));
      card.appendChild(el("span", "best", "أسئلة سريعة من دروس الوحدة. مش بتتحسب عليك ومفيش درجات."));
      var row = el("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
      var sel = el("select", "course-filter"); sel.setAttribute("aria-label", "اختار الوحدة");
      for (var u = 1; u <= 6; u++) { var o = el("option", "", "الوحدة " + u); o.value = String(u); sel.appendChild(o); }
      var go = el("button", "ctab", "ابدأ التدريب"); go.type = "button";
      row.appendChild(sel); row.appendChild(go); card.appendChild(row);
      var qbox = el("div"); card.appendChild(qbox);
      go.addEventListener("click", async function () {
        go.disabled = true; qbox.textContent = "";
        var r = await db.rpc("practice_unit_questions", { p_grade: grade, p_unit: Number(sel.value) });
        go.disabled = false;
        var rows = (r && !r.error && Array.isArray(r.data)) ? r.data.filter(function (m) { return Array.isArray(m.options); }) : [];
        if (r && r.error) { qbox.appendChild(el("p", "best", "التدريب مش متاح دلوقتي، جرّب بعد شوية.")); return; }
        if (!rows.length) { qbox.appendChild(el("p", "best", "لسه مفيش أسئلة تدريب للوحدة دي. قريبًا إن شاء الله ✨")); return; }
        rows.forEach(function (m) { m.id = null; });
        mistakesQuiz(qbox, rows);
      });
      var anchor = document.getElementById("ux-today") || app.querySelector(".sub");
      if (anchor && anchor.parentNode === app) anchor.insertAdjacentElement("afterend", card); else app.insertBefore(card, list);
    } catch (e) {} finally { practiceBuilding = false; }
  }

  var RATES = [0.75, 1, 1.25, 1.5, 2];
  function speedBar() {
    var f = app.querySelector("iframe.video");
    if (!f || f.dataset.ux2) return;
    f.dataset.ux2 = "1";
    var bar = el("div");
    bar.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0";
    bar.appendChild(el("span", "best", "السرعة:"));
    var saved = 1; try { saved = Number(localStorage.getItem("ytrate")) || 1; } catch (e) {}
    var btns = [];
    function mark(r) { btns.forEach(function (b) { var on = Number(b.dataset.r) === r; b.style.fontWeight = on ? "800" : "400"; b.style.borderColor = on ? "var(--accent)" : ""; }); }
    function apply(r) { try { if (window.__ytp && window.__ytp.setPlaybackRate) { window.__ytp.setPlaybackRate(r); return true; } } catch (e) {} return false; }
    RATES.forEach(function (r) {
      var b = el("button", "ctab", r + "x"); b.type = "button"; b.dataset.r = String(r);
      b.addEventListener("click", function () { if (apply(r)) { try { localStorage.setItem("ytrate", String(r)); } catch (e) {} mark(r); } else { tip.textContent = "استنى الفيديو يحمّل وجرّب تاني."; } });
      btns.push(b); bar.appendChild(b);
    });
    var tip = el("p", "best");
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$|3g/.test(c.effectiveType || ""))) tip.textContent = "النت ضعيف؟ دوس ⚙ جوه الفيديو واختار جودة 360p عشان يشتغل من غير تقطيع.";
    f.insertAdjacentElement("afterend", bar); bar.insertAdjacentElement("afterend", tip);
    mark(saved);
    var tries = 0, iv = setInterval(function () { if (apply(saved) || ++tries > 20) clearInterval(iv); }, 800);
  }

  new MutationObserver(function () { buildToday(); buildPractice(); speedBar(); }).observe(app, { childList: true, subtree: false });
  buildToday(); buildPractice(); speedBar();
})();
