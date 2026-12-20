/* شاشة «فحص المحتوى» — نفس الجرد اللي بيتعمل بالإيد، بس بزرار.
   بتقرا بس (مفيش أي كتابة أو حذف) وبتقول لك: دروس منشورة ناقصة كويز أو ملزمة،
   امتحانات من غير أسئلة، أسئلة من غير مفتاح إجابة، ووحدات فيها كلمات أقل من 5
   (يعني التسميع مش هيشتغل فيها). */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  window.ADM_SCREENS.health = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    var client = function () { return window.__sb; };
    host.innerHTML = "";

    host.appendChild(el("p", "adm-hint", "فحص سريع لمحتوى المنصة: حاجات ناقصة بتخلي الطالب يدخل حاجة فاضية. الشاشة دي بتقرا بس — مش بتغيّر أي حاجة."));

    var top = el("section", "adm-card");
    top.appendChild(el("h3", null, "نتيجة الفحص"));
    var status = el("p", "adm-sub", "بنفحص…");
    top.appendChild(status);
    var btnRow = el("div", "adm-row");
    var runBtn = U.button ? U.button("افحص تاني", "go", run) : el("button", "adm-btn", "افحص تاني");
    btnRow.appendChild(runBtn);
    top.appendChild(btnRow);
    host.appendChild(top);

    var out = el("div");
    host.appendChild(out);

    function card(title, note) {
      var c = el("section", "adm-card");
      c.appendChild(el("h3", null, title));
      if (note) c.appendChild(el("p", "adm-sub", note));
      var list = el("div", "adm-list");
      c.appendChild(list);
      out.appendChild(c);
      return list;
    }
    function line(list, text, bad) {
      var p = el("p", "adm-note", text);
      if (bad) p.style.color = "#B4651E";
      list.appendChild(p);
    }
    function ok(list, text) { line(list, "✓ " + text); }

    function run() {
      out.innerHTML = "";
      status.textContent = "بنفحص…";
      runBtn.disabled = true;
      var c = client();
      if (!c) { status.textContent = "مفيش اتصال."; runBtn.disabled = false; return; }

      Promise.all([
        c.from("lessons").select("id,title,unit,course_id,published"),
        c.from("lesson_quiz_questions").select("id,lesson_id"),
        c.from("lesson_quiz_answers").select("question_id"),
        c.from("lesson_files").select("lesson_id"),
        c.from("exams").select("id,title,published"),
        c.from("exam_questions").select("id,exam_id"),
        c.from("vocab_words").select("grade,unit")
      ]).then(function (r) {
        var lessons = (r[0] && r[0].data) || [];
        var quizQ = (r[1] && r[1].data) || [];
        var quizA = (r[2] && r[2].data) || [];
        var files = (r[3] && r[3].data) || [];
        var exams = (r[4] && r[4].data) || [];
        var exQ = (r[5] && r[5].data) || [];
        var words = (r[6] && r[6].data) || [];

        var qByLesson = {}, fByLesson = {}, aByQuestion = {};
        quizQ.forEach(function (q) { qByLesson[q.lesson_id] = (qByLesson[q.lesson_id] || 0) + 1; });
        quizA.forEach(function (a) { aByQuestion[a.question_id] = 1; });
        files.forEach(function (f) { fByLesson[f.lesson_id] = (fByLesson[f.lesson_id] || 0) + 1; });
        var qByExam = {};
        exQ.forEach(function (q) { qByExam[q.exam_id] = (qByExam[q.exam_id] || 0) + 1; });

        var published = lessons.filter(function (l) { return l.published; });

        /* 1) دروس منشورة ناقصة كويز */
        var noQuiz = published.filter(function (l) { return !qByLesson[l.id]; });
        var l1 = card("دروس منشورة من غير كويز", noQuiz.length ? noQuiz.length + " درس — الطالب بيدخل درس مفيهوش تمرين." : "");
        if (!noQuiz.length) ok(l1, "كل الدروس المنشورة فيها أسئلة.");
        noQuiz.forEach(function (l) { line(l1, "• وحدة " + (l.unit || "—") + " — " + l.title, true); });

        /* 2) دروس منشورة من غير ملزمة */
        var noFile = published.filter(function (l) { return !fByLesson[l.id]; });
        var l2 = card("دروس منشورة من غير ملزمة", noFile.length ? noFile.length + " درس." : "");
        if (!noFile.length) ok(l2, "كل الدروس المنشورة فيها ملف.");
        noFile.forEach(function (l) { line(l2, "• وحدة " + (l.unit || "—") + " — " + l.title, true); });

        /* 3) أسئلة كويز من غير مفتاح إجابة */
        var noKey = quizQ.filter(function (q) { return !aByQuestion[q.id]; });
        var l3 = card("أسئلة كويز من غير مفتاح إجابة", noKey.length ? noKey.length + " سؤال — التصحيح بيبقى غلط." : "");
        if (!noKey.length) ok(l3, "كل أسئلة الكويزات ليها مفتاح.");
        else line(l3, "• " + noKey.length + " سؤال في " + Object.keys(noKey.reduce(function (m, q) { m[q.lesson_id] = 1; return m; }, {})).length + " درس", true);

        /* 4) امتحانات منشورة من غير أسئلة */
        var emptyExams = exams.filter(function (e) { return e.published && !qByExam[e.id]; });
        var l4 = card("امتحانات منشورة من غير أسئلة", emptyExams.length ? emptyExams.length + " امتحان." : "");
        if (!emptyExams.length) ok(l4, "كل الامتحانات المنشورة فيها أسئلة.");
        emptyExams.forEach(function (e) { line(l4, "• " + e.title, true); });

        /* 5) وحدات كلماتها أقل من 5 (التسميع مش هيشتغل) */
        var byUnit = {};
        words.forEach(function (w) { var k = w.grade + "|" + w.unit; byUnit[k] = (byUnit[k] || 0) + 1; });
        var NAMES = { grade10: "أولى", grade11: "تانية", grade12: "تالتة" };
        var thin = [];
        ["grade10", "grade11", "grade12"].forEach(function (g) {
          for (var u = 1; u <= 6; u++) {
            var n = byUnit[g + "|" + u] || 0;
            if (n < 5) thin.push("• " + (NAMES[g] || g) + " — وحدة " + u + ": " + n + " كلمة");
          }
        });
        var l5 = card("وحدات كلماتها أقل من 5", thin.length ? "التسميع مش هيظهر في الوحدات دي." : "");
        if (!thin.length) ok(l5, "كل الوحدات فيها كلمات كفاية للتسميع.");
        thin.forEach(function (t) { line(l5, t, true); });

        status.textContent = "الفحص خلص: " + new Date().toLocaleString("ar-EG-u-nu-latn");
        runBtn.disabled = false;
      }, function () {
        status.textContent = "مش قادر أقرا البيانات دلوقتي. جرّب تاني.";
        runBtn.disabled = false;
      });
    }

    run();
  };
})();
