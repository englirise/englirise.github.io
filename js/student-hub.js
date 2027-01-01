/* Englirise — أقسام الطالب في ملف الطالب.
   --------------------------------------------------------------------------
   الأقسام دي كانت جوه صفحة الكورس في تابّات (خطتي · إنجازاتي · الكلمات والنصوص ·
   مجموعاتي · تدريب وإضافات · درجاتي). كريم قرر إنها تبقى في ملف الطالب كأقسام
   حقيقية، فبنتها هنا من نفس الجداول اللي portal.js بيقرأ منها — قراءة بس،
   مفيش كتابة ومفيش جداول جديدة.

   بيتحمّل في profile.html، ويحط الأقسام في #hub-host.
   لو مفيش جلسة طالب، مابيعرضش حاجة. */
(function () {
  "use strict";
  if (window.__engStudentHub) return;
  window.__engStudentHub = true;

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function card(title, sub) {
    var c = el("section", "pf-card hub-sec");
    var h = el("h2", "pf-h", title);
    c.appendChild(h);
    if (sub) c.appendChild(el("p", "pf-note", sub));
    return c;
  }
  function tiles(list) {
    /* كريم بيكره الأرقام الفاضية: أي عدّاد قيمته صفر أو «—» بيتشال،
       ولو العدّادات كلها أصفار الشريط كله مبيظهرش (بينفع null). */
    var shown = list.filter(function (t) {
      var v = t[0];
      if (v === null || v === undefined || v === "") return false;
      if (v === "—") return false;
      if (typeof v === "number" && v === 0) return false;
      if (typeof v === "string" && /^0+%?$/.test(v.trim())) return false;
      return true;
    });
    if (!shown.length) return null;
    var w = el("div", "hub-tiles");
    shown.forEach(function (t) {
      var d = el("div", "hub-tile");
      d.appendChild(el("b", null, String(t[0])));
      d.appendChild(el("span", null, t[1]));
      w.appendChild(d);
    });
    return w;
  }
  function note(text) { return el("p", "pf-note", text); }
  function localDateKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function weekStartOf(d) {
    var x = new Date(d.getTime());
    var day = x.getDay(); /* 0 = الأحد */
    x.setDate(x.getDate() - day);
    x.setHours(0, 0, 0, 0);
    return localDateKey(x);
  }

  var GRADES = { grade9: "تالتة إعدادي", grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات", business: "بزنس" };

  function start() {
    var host = document.getElementById("hub-host");
    if (!host) return;
    var client = sb();
    if (!client || !client.auth) return;
    client.auth.getSession().then(function (s) {
      var uid = s && s.data && s.data.session && s.data.session.user && s.data.session.user.id;
      if (!uid) { host.textContent = ""; return; }
      client.from("profiles").select("grade,full_name").eq("id", uid).maybeSingle().then(function (p) {
        var grade = (p && p.data && p.data.grade) || "";
        render(client, uid, grade);
      }, function () { render(client, uid, ""); });
    }, function () {});
  }

  function render(client, uid, grade) {
    var host = document.getElementById("hub-host");
    if (!host) return;
    host.textContent = "";

    /* ---------- 1) درجاتي ---------- */
    var gradesCard = card("درجاتي", "نتايج الامتحانات وتدريبات الدروس اللي سلّمتها.");
    var gradesBody = el("div", "hub-body");
    gradesCard.appendChild(gradesBody);
    host.appendChild(gradesCard);
    Promise.all([
      client.from("exam_results").select("score,total,created_at").order("created_at", { ascending: false }).limit(200),
      client.from("lesson_quiz_results").select("score,total,created_at").order("created_at", { ascending: false }).limit(200)
    ]).then(function (r) {
      var ex = (!r[0].error && r[0].data) || [];
      var qz = (!r[1].error && r[1].data) || [];
      if (!ex.length && !qz.length) { gradesBody.appendChild(note("مفيش امتحانات أو تدريبات مسلّمة.")); return; }
      function avg(rows) {
        var t = rows.filter(function (x) { return x.total > 0; });
        if (!t.length) return 0;
        return Math.round(t.reduce(function (a, x) { return a + (x.score / x.total * 100); }, 0) / t.length);
      }
      function best(rows) {
        return Math.round(rows.reduce(function (m, x) { return x.total ? Math.max(m, x.score / x.total * 100) : m; }, 0));
      }
      var gradeTiles = tiles([
        [ex.length, "امتحان"],
        [ex.length ? avg(ex) + "%" : "—", "متوسط الامتحانات"],
        [ex.length ? best(ex) + "%" : "—", "أفضل نتيجة"],
        [qz.length, "تدريب"]
      ]);
      if (gradeTiles) gradesBody.appendChild(gradeTiles);
      var last = ex[0] || qz[0];
      if (last && last.created_at) {
        gradesBody.appendChild(note("آخر تسليم: " + new Date(last.created_at).toLocaleDateString("ar-EG-u-nu-latn") + " — " + last.score + " / " + last.total));
      }
    }, function () { gradesBody.appendChild(note("تعذر تحميل الدرجات دلوقتي.")); });

    /* ---------- 2) إنجازاتي ---------- */
    var achCard = card("إنجازاتي", "سلسلة المذاكرة والشارات اللي وصلتلها.");
    var achBody = el("div", "hub-body");
    achCard.appendChild(achBody);
    host.appendChild(achCard);
    Promise.all([
      client.from("lesson_progress").select("completed_at"),
      client.from("exam_results").select("score,total,created_at"),
      client.from("lesson_quiz_results").select("score,total"),
      client.from("study_sessions").select("created_at")
    ]).then(function (r) {
      var prog = (!r[0].error && r[0].data) || [];
      var ex = (!r[1].error && r[1].data) || [];
      var qz = (!r[2].error && r[2].data) || [];
      var st = (!r[3].error && r[3].data) || [];
      var days = {};
      prog.forEach(function (x) { if (x.completed_at) days[localDateKey(new Date(x.completed_at))] = 1; });
      ex.forEach(function (x) { if (x.created_at) days[localDateKey(new Date(x.created_at))] = 1; });
      st.forEach(function (x) { if (x.created_at) days[localDateKey(new Date(x.created_at))] = 1; });
      var day = new Date(); day.setHours(12, 0, 0, 0);
      if (!days[localDateKey(day)]) day.setDate(day.getDate() - 1);
      var streak = 0;
      while (days[localDateKey(day)]) { streak++; day.setDate(day.getDate() - 1); }
      var bestEx = ex.reduce(function (m, x) { return x.total ? Math.max(m, x.score / x.total * 100) : m; }, 0);
      var bestQz = qz.reduce(function (m, x) { return x.total ? Math.max(m, x.score / x.total * 100) : m; }, 0);
      var achTiles = tiles([[streak, "يوم متتالي"], [prog.length, "درس خلّصته"], [ex.length, "امتحان"], [qz.length, "تدريب"]]);
      if (achTiles) achBody.appendChild(achTiles);
      var badges = [
        ["أول درس", prog.length >= 1], ["5 دروس", prog.length >= 5], ["25 درس", prog.length >= 25],
        ["أول امتحان", ex.length >= 1], ["امتحان 90%+", bestEx >= 90],
        ["أول تدريب", qz.length >= 1], ["تدريب كامل", bestQz >= 100],
        ["3 أيام متتالية", streak >= 3], ["7 أيام متتالية", streak >= 7]
      ];
      var wrap = el("div", "hub-badges");
      badges.forEach(function (b) {
        var c = el("span", "hub-badge" + (b[1] ? " on" : ""), b[0]);
        wrap.appendChild(c);
      });
      achBody.appendChild(wrap);
      achBody.appendChild(note(streak ? "برافو! كمّل النهاردة عشان السلسلة تكمل." : "خلّص درس أو سلّم امتحان النهاردة عشان تبدأ سلسلتك."));
    }, function () { achBody.appendChild(note("تعذر تحميل الإنجازات دلوقتي.")); });

    /* ---------- 3) خطتي ---------- */
    var planCard = card("خطتي", "خطة الأسبوع اللي المدرس منزّلها لصفك.");
    var planBody = el("div", "hub-body");
    planCard.appendChild(planBody);
    host.appendChild(planCard);
    (function () {
      if (!grade) { planBody.appendChild(note("صفك مش محدد، فمفيش خطة تخصك.")); return; }
      Promise.all([
        client.from("weekly_lesson_plan").select("id,lesson_id,week_start,position").eq("grade", grade).order("week_start").order("position"),
        client.from("lessons").select("id,title").limit(2000),
        client.from("lesson_progress").select("lesson_id")
      ]).then(function (r) {
        var plan = (!r[0].error && r[0].data) || [];
        var lessons = (!r[1].error && r[1].data) || [];
        var done = {};
        ((!r[2].error && r[2].data) || []).forEach(function (x) { done[x.lesson_id] = 1; });
        if (!plan.length) { planBody.appendChild(note("مفيش خطة منشورة لصفك حاليًا. هتظهر هنا أول ما المدرس يضيفها.")); return; }
        var names = {};
        lessons.forEach(function (l) { names[l.id] = l.title; });
        var thisWeek = weekStartOf(new Date());
        var due = plan.filter(function (x) { return String(x.week_start) <= thisWeek; });
        var open = due.filter(function (x) { return !done[x.lesson_id]; });
        var planTiles = tiles([
          [due.length, "درس في الخطة"],
          [due.length - open.length, "خلصته"],
          [open.length, "فاضل"],
          [due.length ? Math.round((due.length - open.length) / due.length * 100) + "%" : "—", "الإنجاز"]
        ]);
        if (planTiles) planBody.appendChild(planTiles);
        var list = el("div", "hub-rows");
        plan.filter(function (x) { return String(x.week_start) === thisWeek; }).forEach(function (x) {
          var row = el("div", "hub-row");
          row.appendChild(el("span", "hub-row-t", names[x.lesson_id] || "درس"));
          row.appendChild(el("span", "hub-chip " + (done[x.lesson_id] ? "ok" : "todo"), done[x.lesson_id] ? "خلصته" : "مستني"));
          list.appendChild(row);
        });
        if (!list.children.length) list.appendChild(note("مفيش دروس محددة لأسبوعنا ده."));
        planBody.appendChild(list);
      }, function () { planBody.appendChild(note("تعذر تحميل الخطة دلوقتي.")); });
    })();

    /* ---------- 4) الكلمات والنصوص ---------- */
    var wordsCard = card("الكلمات والنصوص", "كلمات صفّك، وأخطاؤك اللي بترجع تراجعها.");
    var wordsBody = el("div", "hub-body");
    wordsCard.appendChild(wordsBody);
    host.appendChild(wordsCard);
    (function () {
      var wordsReq = grade
        ? client.from("vocab_words").select("word,meaning").eq("grade", grade).limit(12)
        : Promise.resolve({ data: [], error: null });
      Promise.all([wordsReq, (function () {
        try { return client.rpc("my_mistakes"); } catch (e) { return Promise.resolve({ data: null, error: e }); }
      })()]).then(function (r) {
        var words = (!r[0].error && r[0].data) || [];
        var mis = (r[1] && !r[1].error && r[1].data) || null;
        if (Array.isArray(words) && words.length) {
          var list = el("div", "hub-rows");
          words.forEach(function (w) {
            var row = el("div", "hub-row");
            row.appendChild(el("span", "hub-row-t en", w.word));
            row.appendChild(el("span", "hub-row-s", w.meaning || ""));
            list.appendChild(row);
          });
          wordsBody.appendChild(list);
        }
        var count = Array.isArray(mis) ? mis.length : (mis && mis.length) || 0;
        /* my_mistakes بترجّع بنك الأخطاء الشائعة لصف الطالب (مش أخطاءه الشخصية)،
           فالكلام بيوصف البنك مش عدّاد الطالب. */
        wordsBody.appendChild(note(count ? ("بنك الأخطاء لصفك فيه " + count + " خطأ شائع، تقدر تراجعهم من صفحة الدرس.") : "بنك الأخطاء لصفك فاضي."));
      }, function () { wordsBody.appendChild(note("تعذر تحميل الكلمات دلوقتي.")); });
    })();

    /* ---------- 5) مجموعاتي ---------- */
    var groupsCard = card("مجموعاتي", "مجموعات الدراسة المتاحة لكورساتك.");
    var groupsBody = el("div", "hub-body");
    groupsCard.appendChild(groupsBody);
    host.appendChild(groupsCard);
    client.from("course_groups").select("id,course_id,group_name,schedule_text,capacity").order("created_at", { ascending: false }).limit(50).then(function (r) {
      var groups = (!r.error && r.data) || [];
      if (!groups.length) { groupsBody.appendChild(note("مفيش مجموعات منشورة دلوقتي.")); return; }
      client.from("courses").select("id,title").then(function (c) {
        var names = {};
        ((!c.error && c.data) || []).forEach(function (x) { names[x.id] = x.title; });
        var list = el("div", "hub-rows");
        groups.forEach(function (g) {
          var row = el("div", "hub-row");
          row.appendChild(el("span", "hub-row-t", (names[g.course_id] || "كورس") + " — " + g.group_name));
          row.appendChild(el("span", "hub-row-s", g.schedule_text || ""));
          list.appendChild(row);
        });
        groupsBody.appendChild(list);
      });
    }, function () { groupsBody.appendChild(note("تعذر تحميل المجموعات دلوقتي.")); });

    /* ---------- 6) تدريب وإضافات ---------- */
    var moreCard = card("تدريب وإضافات", "حاجات تساعدك تذاكر لوحدك.");
    var moreBody = el("div", "hub-links");
    [
      ["مسارك الكامل", "path.html"],
      ["كتب القراءة", "read.html"],
      ["تدريب الشادوينج", "shadow.html"],
      ["امتحن مستواك", "diagnostic.html"],
      ["الباقات والاشتراك", "https://wa.me/201558582141"]
    ].forEach(function (x) {
      var a = el("a", "hub-link", x[0]);
      a.href = x[1];
      moreBody.appendChild(a);
    });
    moreCard.appendChild(moreBody);
    host.appendChild(moreCard);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  try {
    if (window.engOnChange) window.engOnChange(start);
  } catch (e) {}
})();
