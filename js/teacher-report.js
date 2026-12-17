/* Englirise: تقرير المتابعة — an admin-only follow-up report inside the grade tools.
   Two questions it answers for the teacher:
     1. Who has not been active for a while?
     2. Which lessons / units are students getting stuck on (lesson quizzes + exams)?
   Read-only: it only reads existing tables, writes nothing, adds no tables.
   "Last activity" comes from lesson completions, exam submissions and study
   sessions, because the platform does not store login times. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;

  var SB = null;
  function sb() {
    if (SB && SB.from) return SB;
    if (window.__sb && window.__sb.from) { SB = window.__sb; return SB; }
    try { if (typeof db !== "undefined" && db && db.from) { SB = db; return SB; } } catch (e) {}
    return null;
  }
  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function days(ts) { return Math.floor((Date.now() - ts) / 86400000); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  // Same hidden-account list as the teacher dashboard in js/portal.js (TEST_ACCOUNT_IDS).
  // Keep the two lists in step when a new test account is added.
  var TEST_ACCOUNT_IDS = ["14f18e73-5898-4de4-ba18-f5fa3e8140e1"];
  function isTest(id) {
    try { if (typeof isTestAccount === "function") return !!isTestAccount(id); } catch (e) {}
    return TEST_ACCOUNT_IDS.indexOf(id) >= 0;
  }
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  /* every row, paged — the REST API caps a single response */
  async function all(table, cols) {
    var client = sb(), out = [], from = 0, step = 1000;
    for (;;) {
      var r = await client.from(table).select(cols).range(from, from + step - 1);
      if (r && r.error) return { data: out, error: r.error };
      var rows = (r && r.data) || [];
      out = out.concat(rows);
      if (rows.length < step) return { data: out, error: null };
      from += step;
      if (from > 20000) return { data: out, error: null };
    }
  }

  var card = null, body = null, note = null, btn = null, gradeSel = null, idleSel = null, loaded = false;

  function build() {
    if (card || document.getElementById("tr-card")) return;
    /* Mount as a loose card inside #app, the way the question-bank and short-task
       cards do: the page's own dockTools() then moves it into the class tools
       (أدواتي) pane with its own tab. #admin-panel sits inside #hub-host, which
       is hidden markup on course.html, so a card mounted there never showed. */
    var host = document.getElementById("app");
    if (!host || !host.firstChild) return;
    card = el("section", null, "margin:18px 0 0;padding:14px;border:1px solid var(--edge,var(--navy-700));border-radius:14px;background:var(--panel,#0f1b25)");
    card.id = "tr-card";
    card.setAttribute("data-ag-group", "students");
    var head = el("div", null, "display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between");
    var t = el("div", null, "");
    t.appendChild(el("b", "تقرير المتابعة", "font-size:1.05rem"));
    t.appendChild(el("p", "مين مش بيدخل، ومين متعثر في أنهي درس. «آخر نشاط» = إكمال درس أو تسليم امتحان أو وقت مذاكرة بيتسجل لوحده وانت فاتح الدرس.", "margin:4px 0 0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    head.appendChild(t);
    btn = el("button", "اعرض التقرير", "font:700 .9rem/1.2 system-ui,Tahoma,sans-serif;padding:10px 16px;border-radius:10px;border:1px solid var(--brand-500);background:#0B2230;color:var(--brand-500);cursor:pointer");
    btn.type = "button";
    head.appendChild(btn);
    card.appendChild(head);

    var bar = el("div", null, "display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0");
    gradeSel = el("select", null, "padding:8px 10px;border-radius:8px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.85rem");
    gradeSel.appendChild(new Option("كل الصفوف", ""));
    Object.keys(GRADES).forEach(function (g) { gradeSel.appendChild(new Option(GRADES[g], g)); });
    var q = new URLSearchParams(location.search).get("grade");
    if (q && GRADES[q]) gradeSel.value = q;
    idleSel = el("select", null, "padding:8px 10px;border-radius:8px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.85rem");
    [["3", "متغيّب 3 أيام أو أكتر"], ["7", "متغيّب 7 أيام أو أكتر"], ["14", "متغيّب 14 يوم أو أكتر"], ["30", "متغيّب 30 يوم أو أكتر"]].forEach(function (o) { idleSel.appendChild(new Option(o[1], o[0])); });
    idleSel.value = "7";
    bar.append(gradeSel, idleSel);
    card.appendChild(bar);

    note = el("p", null, "margin:10px 0 0;font-size:.8rem;color:var(--muted,#8fb2c4);line-height:1.6");
    note.textContent = "«آخر نشاط» بيتحسب من إنهاء الدروس وتسليم الامتحانات وجلسات المذاكرة، لأن المنصة مش بتسجّل وقت الدخول نفسه.";
    card.appendChild(note);

    body = el("div", null, "margin:12px 0 0");
    card.appendChild(body);

    btn.addEventListener("click", function () { load(); });
    gradeSel.addEventListener("change", function () { if (loaded) load(); });
    idleSel.addEventListener("change", function () { if (loaded) load(); });
    host.appendChild(card);
  }

  function table(headers, rows) {
    var wrap = el("div", null, "overflow:auto;margin:0 0 16px");
    var tb = el("table", null, "width:100%;border-collapse:collapse;font-size:.85rem");
    var tr = el("tr", null, "");
    headers.forEach(function (h) { var th = el("th", h, "text-align:start;padding:8px 6px;border-bottom:1px solid var(--edge,var(--navy-700));white-space:nowrap;color:var(--muted,#8fb2c4);font-weight:700"); tr.appendChild(th); });
    var thead = el("thead"); thead.appendChild(tr); tb.appendChild(thead);
    var tbody = el("tbody");
    rows.forEach(function (cells) {
      var r = el("tr");
      cells.forEach(function (c, i) {
        var td = el("td", String(c == null ? "" : c), "padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.06)" + (i === 0 ? ";font-weight:600" : ""));
        r.appendChild(td);
      });
      tbody.appendChild(r);
    });
    tb.appendChild(tbody);
    wrap.appendChild(tb);
    return wrap;
  }

  function head2(text, sub) {
    var h = el("div", null, "margin:16px 0 8px");
    h.appendChild(el("b", text, "font-size:.95rem"));
    if (sub) h.appendChild(el("p", sub, "margin:4px 0 0;font-size:.8rem;color:var(--muted,#8fb2c4)"));
    return h;
  }

  async function load() {
    var client = sb();
    if (!client || !body) return;
    btn.disabled = true;
    btn.textContent = "بيجهّز...";
    body.textContent = "";
    body.appendChild(el("p", "بنقرأ البيانات...", "margin:0;font-size:.9rem;color:var(--muted,#8fb2c4)"));
    try {
      var s = await client.auth.getSession();
      var uid = s.data.session.user.id;
      var grade = gradeSel.value;
      var idleDays = Number(idleSel.value) || 7;
      var [profiles, courses, lessons, progress, results, quiz, study, admins, dictation] = await Promise.all([
        all("profiles", "id,full_name,grade"),
        all("courses", "id,grade,title,published"),
        all("lessons", "id,course_id,title,unit,published"),
        all("lesson_progress", "user_id,lesson_id,completed_at"),
        all("exam_results", "user_id,exam_id,score,total,created_at"),
        all("lesson_quiz_results", "user_id,lesson_id,score,total,created_at"),
        all("study_sessions", "user_id,created_at"),
        all("admins", "user_id"),
        all("lesson_dictation_results", "user_id,lesson_id,correct,total,pct,created_at")
      ]);
      var adminIds = {};
      (admins.data || []).forEach(function (a) { adminIds[a.user_id] = 1; });
      var courseGrade = {}, courseTitle = {};
      (courses.data || []).forEach(function (c) {
        if (!c.published) return;
        courseGrade[c.id] = c.grade;
        courseTitle[c.id] = c.title;
      });
      var lessonInfo = {};
      (lessons.data || []).forEach(function (l) {
        if (!l.published) return;
        var g = courseGrade[l.course_id];
        if (!g) return;
        lessonInfo[l.id] = { title: l.title, unit: l.unit, grade: g, course: courseTitle[l.course_id] || "" };
      });
      var students = (profiles.data || []).filter(function (p) {
        return p.id !== uid && !adminIds[p.id] && !isTest(p.id) && p.grade && (!grade || p.grade === grade);
      });
      var byId = {};
      students.forEach(function (p) { byId[p.id] = p; });

      var lastBy = {}, doneBy = {}, examCount = {}, examPct = {};
      (progress.data || []).forEach(function (p) {
        if (!byId[p.user_id]) return;
        var ts = Date.parse(p.completed_at || "");
        if (!Number.isNaN(ts) && ts > (lastBy[p.user_id] || 0)) lastBy[p.user_id] = ts;
        if (lessonInfo[p.lesson_id]) doneBy[p.user_id] = (doneBy[p.user_id] || 0) + 1;
      });
      (results.data || []).forEach(function (r) {
        if (!byId[r.user_id]) return;
        var ts = Date.parse(r.created_at || "");
        if (!Number.isNaN(ts) && ts > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = ts;
        examCount[r.user_id] = (examCount[r.user_id] || 0) + 1;
        if (r.total > 0) { examPct[r.user_id] = examPct[r.user_id] || []; examPct[r.user_id].push(r.score / r.total * 100); }
      });
      (study.data || []).forEach(function (x) {
        if (!byId[x.user_id]) return;
        var ts = Date.parse(x.created_at || "");
        if (!Number.isNaN(ts) && ts > (lastBy[x.user_id] || 0)) lastBy[x.user_id] = ts;
      });

      /* 1) inactivity */
      var idle = students.map(function (p) {
        var last = lastBy[p.id] || 0;
        var avg = (examPct[p.id] || []);
        return {
          name: p.full_name || "طالب",
          grade: GRADES[p.grade] || p.grade,
          days: last ? days(last) : null,
          last: last ? new Date(last).toISOString().slice(0, 10) : "مفيش نشاط خالص",
          done: doneBy[p.id] || 0,
          exams: examCount[p.id] || 0,
          avg: avg.length ? Math.round(avg.reduce(function (a, b) { return a + b; }, 0) / avg.length) : null
        };
      }).sort(function (a, b) { return (b.days == null ? 9999 : b.days) - (a.days == null ? 9999 : a.days); });
      var idleRows = idle.filter(function (s) { return s.days == null || s.days >= idleDays; });

      /* 2) lessons students are stuck on */
      var perLesson = {};
      (quiz.data || []).forEach(function (q) {
        var info = lessonInfo[q.lesson_id];
        if (!info || (grade && info.grade !== grade)) return;
        if (!byId[q.user_id]) return;
        var k = q.lesson_id;
        var row = perLesson[k] = perLesson[k] || { id: k, info: info, n: 0, sum: 0, fail: 0 };
        var p = q.total > 0 ? q.score / q.total * 100 : 0;
        row.n++;
        row.sum += p;
        if (p < 60) row.fail++;
      });
      var stuck = Object.keys(perLesson).map(function (k) {
        var r = perLesson[k];
        return { title: r.info.title, unit: r.info.unit, course: r.info.course, n: r.n, avg: Math.round(r.sum / r.n), fail: r.fail, failPct: pct(r.fail, r.n) };
      }).sort(function (a, b) { return a.avg - b.avg; }).slice(0, 12);

      var quizzed = {};
      Object.keys(perLesson).forEach(function (k) { quizzed[k] = 1; });
      var untouched = Object.keys(lessonInfo).filter(function (id) {
        return !quizzed[id] && (!grade || lessonInfo[id].grade === grade);
      });

      body.textContent = "";
      body.appendChild(head2("مش داخلين من " + idleDays + " يوم", idleRows.length ? idleRows.length + " طالب من " + students.length : "مفيش حد غايب " + idleDays + " يوم - " + students.length + " طالب"));
      if (idleRows.length) {
        body.appendChild(table(["الطالب", "الصف", "غايب من", "آخر نشاط", "دروس خلّصها", "امتحانات", "متوسط %"],
          idleRows.map(function (s) { return [s.name, s.grade, s.days == null ? "لسه مبدأش" : s.days + " يوم", s.last, s.done, s.exams, s.avg == null ? "-" : s.avg]; })));
      }
      body.appendChild(head2("دروس الطلبة متعثرين فيها", "مرتبة من الأقل متوسط في كويز الدرس"));
      if (stuck.length) {
        body.appendChild(table(["الدرس", "الوحدة", "الكورس", "محاولات", "متوسط %", "أقل من 60%"],
          stuck.map(function (s) { return [s.title, s.unit ? "الوحدة " + s.unit : "-", s.course, s.n, s.avg, s.failPct + "%"]; })));
      } else {
        body.appendChild(el("p", "لسه محدش حل كويزات دروس، فمفيش بيانات تعثّر لحد دلوقتي.", "margin:0 0 8px;font-size:.85rem;color:var(--muted,#8fb2c4)"));
      }
      if (untouched.length) {
        body.appendChild(el("p", "فيه " + untouched.length + " درس لسه محدش حل كويزهم خالص.", "margin:0 0 16px;font-size:.82rem;color:var(--muted,#8fb2c4)"));
      }

      /* 3) word dictation: who scored under 60% on a lesson's unit words */
      var dictBy = {};
      ((dictation && dictation.data) || []).forEach(function (d) {
        var info = lessonInfo[d.lesson_id];
        if (!info || !byId[d.user_id] || (grade && info.grade !== grade)) return;
        if (Number(d.pct) >= 60) return;
        var k = d.user_id + "|" + d.lesson_id;
        var prev = dictBy[k];
        if (!prev || Number(d.pct) > Number(prev.pct)) {
          dictBy[k] = {
            name: byId[d.user_id].full_name || "طالب",
            lesson: info.title,
            unit: info.unit,
            correct: d.correct,
            total: d.total,
            pct: Number(d.pct),
            at: String(d.created_at || "").slice(0, 10)
          };
        }
      });
      var dictList = Object.keys(dictBy).map(function (k) { return dictBy[k]; })
        .sort(function (a, b) { return a.pct - b.pct; });
      body.appendChild(head2("إملاء الكلمات: أقل من 60%", "أفضل محاولة لكل طالب في إملاء كلمات كل درس، والمتعثرين تحت 60%"));
      if (dictList.length) {
        body.appendChild(table(["الطالب", "الدرس", "الوحدة", "النتيجة", "%", "آخر محاولة"],
          dictList.slice(0, 30).map(function (d) {
            return [d.name, d.lesson, d.unit ? "الوحدة " + d.unit : "-", d.correct + " / " + d.total, d.pct + "%", d.at];
          })));
      } else {
        body.appendChild(el("p", "مفيش حد تحت 60% في إملاء الكلمات لحد دلوقتي.", "margin:0 0 16px;font-size:.85rem;color:var(--muted,#8fb2c4)"));
      }
      loaded = true;
      btn.textContent = "حدّث التقرير";
    } catch (e) {
      body.textContent = "";
      body.appendChild(el("p", "تعذر تجهيز التقرير: " + (e && e.message ? e.message : ""), "margin:0;font-size:.9rem;color:#ff9a9a"));
      btn.textContent = "جرّب تاني";
    } finally {
      btn.disabled = false;
    }
  }

  async function init() {
    var client = sb();
    if (!client) return;
    var s = await client.auth.getSession();
    if (!s || !s.data || !s.data.session) return;
    var adm = await client.from("admins").select("user_id").eq("user_id", s.data.session.user.id).maybeSingle();
    if (!adm || !adm.data) return;
    build();
  }

  /* Was an 800ms timer for up to 60 rounds: it only waits for the app to draw. */
  var stopTimer = null;
  var tryInit = function () {
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return;
    init().then(function () { if (card && stopTimer) { stopTimer(); stopTimer = null; } }).catch(function () {});
  };
  if (window.engOnChange) stopTimer = window.engOnChange(tryInit); else tryInit();
})();
