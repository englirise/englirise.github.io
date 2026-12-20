/* شاشة توثيق النتائج — شاشة داخلية للوحة: تجميع نتائج الطلبة في جدول مرتب
   بالأعلى درجة، وتصدير CSV. مفيش أي مشاركة أو نشر خارجي. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  var SOURCES = {
    dictation: { table: "lesson_dictation_results", label: "تسميع الدرس", item: "lesson", score: "correct", total: "total", pct: "pct" },
    quiz: { table: "lesson_quiz_results", label: "كويز الدرس", item: "lesson", score: "score", total: "total" },
    exam: { table: "exam_results", label: "امتحان", item: "exam", score: "score", total: "total" }
  };

  function first(name) { return String(name || "").trim().split(/\s+/)[0] || "طالب"; }
  function pctOf(r, cfg) { return cfg.pct ? Number(r[cfg.pct] || 0) : (Number(r.total || 0) ? Math.round((Number(r.score || 0) / Number(r.total)) * 100) : 0); }
  function isoDay(d) { return d.toISOString().slice(0, 10); }

  window.ADM_SCREENS.results = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);

    var state = { rows: [], names: {}, items: {}, courses: [], label: "", from: null, to: null };

    host.appendChild(U.el("p", "adm-hint", "شاشة داخلية للوحة بس: اختار النوع والكورس والفترة، والنتايج بتظهر مرتبة بالأعلى درجة. تقدر تصدّرها CSV لنفسك — مفيش أي مشاركة أو نشر من هنا."));

    /* ---------- الفلاتر ---------- */
    var form = U.el("div", "adm-card");
    var grid = U.el("div", "adm-form-grid");

    var srcSel = U.input({ tag: "select" });
    Object.keys(SOURCES).forEach(function (k) { var o = U.el("option", null, SOURCES[k].label); o.value = k; srcSel.appendChild(o); });

    var courseSel = U.input({ tag: "select" });
    var itemSel = U.input({ tag: "select" });

    var today = new Date();
    var nameSel = U.input({ tag: "select" });
    [["full", "الاسم كامل"], ["first", "الاسم الأول بس"]].forEach(function (o) {
      var opt = U.el("option", null, o[1]); opt.value = o[0]; nameSel.appendChild(opt);
    });

    var fromInput = U.input({ type: "date", value: isoDay(new Date(today.getTime() - 29 * 864e5)) });
    var toInput = U.input({ type: "date", value: isoDay(today) });

    grid.appendChild(U.field("النوع", srcSel));
    grid.appendChild(U.field("الكورس", courseSel));
    grid.appendChild(U.field("الامتحان / الدرس", itemSel));
    grid.appendChild(U.field("شكل الاسم", nameSel));
    grid.appendChild(U.field("من تاريخ", fromInput));
    grid.appendChild(U.field("إلى تاريخ", toInput));
    form.appendChild(grid);

    var formActs = U.el("div", "adm-actions");
    formActs.appendChild(U.button("اعرض النتائج", "go", load));
    formActs.appendChild(U.button("تحميل ملف إكسل", "ghost", exportCsv));
    form.appendChild(formActs);
    host.appendChild(form);

    var summary = U.el("div", "adm-chips");
    host.appendChild(summary);
    var tableWrap = U.el("div", "adm-tablewrap");
    host.appendChild(tableWrap);

    /* ---------- تحميل القوائم ---------- */
    Promise.all([
      c.from("courses").select("id,title,grade").order("grade"),
      c.from("lessons").select("id,course_id,title").order("position"),
      c.from("exams").select("id,title")
    ]).then(function (rs) {
      state.courses = (rs[0] && rs[0].data) || [];
      var lessons = (rs[1] && rs[1].data) || [];
      var exams = (rs[2] && rs[2].data) || [];
      state.lessonList = lessons;
      state.examList = exams;

      courseSel.appendChild(U.el("option", null, "كل الكورسات")).value = "";
      state.courses.forEach(function (x) {
        var o = U.el("option", null, U.grade(x.grade) + " — " + x.title);
        o.value = x.id;
        courseSel.appendChild(o);
      });
      fillItems();
      load();
    });

    function fillItems() {
      var cfg = SOURCES[srcSel.value];
      var list = cfg.item === "exam" ? state.examList : state.lessonList.filter(function (l) {
        return !courseSel.value || l.course_id === courseSel.value;
      });
      itemSel.innerHTML = "";
      itemSel.appendChild(U.el("option", null, "الكل")).value = "";
      list.forEach(function (x) {
        var o = U.el("option", null, x.title || "—");
        o.value = x.id;
        itemSel.appendChild(o);
      });
      itemSel.disabled = !list.length;
    }

    function disp(r) { return nameSel.value === "first" ? r.name : r.full; }
    nameSel.addEventListener("change", function () { if (state.rows.length) render(); });

    srcSel.addEventListener("change", fillItems);
    courseSel.addEventListener("change", fillItems);

    /* ---------- التحميل ---------- */
    function load() {
      var cfg = SOURCES[srcSel.value];
      var cols = ["user_id", cfg.score, cfg.total, "created_at"].concat(cfg.item === "exam" ? ["exam_id", "answers"] : ["lesson_id"]);
      if (cfg.pct) cols.push(cfg.pct);
      var q = c.from(cfg.table).select(cols.join(",")).order("created_at", { ascending: false }).limit(500);
      if (fromInput.value) q = q.gte("created_at", new Date(fromInput.value + "T00:00:00").toISOString());
      if (toInput.value) q = q.lte("created_at", new Date(toInput.value + "T23:59:59").toISOString());
      if (itemSel.value) q = q.eq(cfg.item === "exam" ? "exam_id" : "lesson_id", itemSel.value);

      tableWrap.innerHTML = "";
      tableWrap.appendChild(U.el("p", "adm-hint", "بنجيب النتايج…"));
      q.then(function (r) {
        if (r.error) { tableWrap.innerHTML = ""; tableWrap.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب النتايج: " + r.error.message)); return; }
        var raw = r.data || [];
        var ids = [];
        raw.forEach(function (x) { if (ids.indexOf(x.user_id) < 0) ids.push(x.user_id); });
        var nameQuery = ids.length ? c.from("profiles").select("id,full_name").in("id", ids) : Promise.resolve({ data: [] });
        return nameQuery.then(function (p) {
          state.names = {};
          ((p && p.data) || []).forEach(function (x) { state.names[x.id] = x.full_name || "طالب"; });
          var items = {};
          state.lessonList.forEach(function (l) { items[l.id] = l.title; });
          state.examList.forEach(function (e) { items[e.id] = e.title; });
          state.rows = raw.map(function (x) {
            return {
              user_id: x.user_id,
              name: first(state.names[x.user_id]),
              full: state.names[x.user_id] || "طالب",
              score: Number(x[cfg.score] || 0),
              total: Number(x[cfg.total] || 0),
              pct: pctOf(x, cfg),
              date: x.created_at,
              answered: x.answers && typeof x.answers === "object" ? Object.keys(x.answers).length : Number(x[cfg.total] || 0),
              answers: x.answers || null,
              item: items[x[cfg.item === "exam" ? "exam_id" : "lesson_id"]] || ""
            };
          }).sort(function (a, b) { return b.score - a.score || b.pct - a.pct; });
          state.label = (itemSel.value ? (items[itemSel.value] || "") : (courseSel.value ? (courseSel.selectedOptions[0] || {}).textContent : "كل الكورسات")) || cfg.label;
          render();
        });
      }).catch(function (e) { tableWrap.innerHTML = ""; tableWrap.appendChild(U.el("p", "adm-hint bad", e.message || String(e))); });
    }

    /* ---------- الجدول ---------- */
    function render() {
      summary.innerHTML = "";
      tableWrap.innerHTML = "";
      var rows = state.rows;
      if (!rows.length) { tableWrap.appendChild(U.el("p", "adm-hint", "مفيش نتايج في الفترة دي.")); return; }
      var avg = Math.round(rows.reduce(function (s, r) { return s + r.pct; }, 0) / rows.length);
      var best = rows.reduce(function (a, b) { return b.pct > a.pct ? b : a; }, rows[0]);
      summary.appendChild(U.chip(rows.length + " نتيجة", "ok"));
      summary.appendChild(U.chip("متوسط " + avg + "٪"));
      summary.appendChild(U.chip("الأعلى " + disp(best) + " " + best.pct + "٪"));

      var tbl = U.el("table", "adm-tbl");
      var thead = U.el("thead");
      var hr = U.el("tr");
      ["الطالب", "عدد الأسئلة", "الدرجة", "النتيجة", "المحلولة", "الصحيحة", "الإجابات"].forEach(function (h) { hr.appendChild(U.el("th", null, h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);
      var tb = U.el("tbody");
      rows.forEach(function (r, i) {
        var tr = U.el("tr");
        tr.appendChild(U.el("td", "adm-td-name", disp(r)));
        tr.appendChild(U.el("td", null, String(r.total)));
        tr.appendChild(U.el("td", null, r.score + " من " + r.total));
        tr.appendChild(U.el("td", null, r.pct + "٪"));
        tr.appendChild(U.el("td", null, String(r.answered)));
        tr.appendChild(U.el("td", null, String(r.score)));
        var tdA = U.el("td");
        tdA.appendChild(U.button("عرض الإجابات", "ghost adm-mini", function () { showAnswers(r); }));
        tr.appendChild(tdA);
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      tableWrap.appendChild(tbl);
    }

    function included() { return state.rows; }

    function answerLine(label, value, extra) {
      var p = U.el("p", "adm-answer-line" + extra);
      p.appendChild(U.el("span", "adm-answer-lbl", label));
      var v = U.el("span", "adm-answer-val", String(value));
      v.setAttribute("dir", "auto");
      p.appendChild(v);
      return p;
    }

    function showAnswers(r) {
      var back = U.el("div", "adm-sheet-back");
      var sheet = U.el("div", "adm-sheet");
      sheet.setAttribute("role", "dialog");
      sheet.appendChild(U.el("h3", null, "إجابات " + disp(r)));
      var body = U.el("div", "adm-answers");
      body.appendChild(U.el("p", "adm-hint", "بنجيب الإجابات…"));
      sheet.appendChild(body);
      var row = U.el("div", "adm-sheet-actions");
      row.appendChild(U.button("اقفل", "ghost", function () { back.remove(); }));
      sheet.appendChild(row);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);

      var answers = r.answers;
      var list = [];
      if (Array.isArray(answers)) answers.forEach(function (a) { if (a && a.question_id) list.push(a); });
      else if (answers && typeof answers === "object") {
        Object.keys(answers).forEach(function (k) { list.push({ question_id: k, position: k, selected_index: answers[k] }); });
      }

      if (!list.length) {
        body.innerHTML = "";
        body.appendChild(U.el("p", "adm-hint", "مفيش تفاصيل إجابات متسجلة للنتيجة دي — بنسجّل الدرجة والعدد بس."));
        return;
      }

      var ids = list.map(function (a) { return a.question_id; }).filter(function (x) { return typeof x === "string" && x.length > 10; });
      var qmap = {};
      /* نص السؤال وخياراته من exam_questions، والإجابة الصحيحة من exam_answers (مفتاح الإجابة). */
      var load = ids.length
        ? Promise.all([
            c.from("exam_questions").select("id,question,options").in("id", ids),
            c.from("exam_answers").select("question_id,correct_index").in("question_id", ids)
          ])
        : Promise.resolve([{ data: [] }, { data: [] }]);
      load.then(function (rs) {
        var key = {};
        ((rs[1] && rs[1].data) || []).forEach(function (k) { key[k.question_id] = Number(k.correct_index); });
        ((rs[0] && rs[0].data) || []).forEach(function (q) { q.correct_index = key[q.id] === undefined ? null : key[q.id]; qmap[q.id] = q; });
        body.innerHTML = "";
        list.forEach(function (a, i) {
          var q = qmap[a.question_id] || null;
          var opts = q && Array.isArray(q.options) ? q.options : null;
          var sel = Number(a.selected_index);
          var right = q && q.correct_index !== null && q.correct_index !== undefined ? Number(q.correct_index) : null;
          var ok = right !== null && sel === right;
          var line = U.el("div", "adm-answer-row" + (right === null ? "" : (ok ? " ok" : " bad")));
          var head = U.el("div", "adm-answer-head");
          var qtext = U.el("b", "adm-answer-q", (i + 1) + ". " + (q ? q.question : "سؤال " + a.question_id));
          qtext.setAttribute("dir", "auto");
          head.appendChild(qtext);
          head.appendChild(U.chip(right === null ? "—" : (ok ? "صح ✓" : "غلط ✗"), right === null ? "" : (ok ? "ok" : "off")));
          line.appendChild(head);
          var chosenText = opts && opts[sel] !== undefined ? (typeof opts[sel] === "string" ? opts[sel] : (opts[sel].text || JSON.stringify(opts[sel]))) : (sel === -1 ? "متحلّش" : String(a.selected_index));
          var rightText = opts && right !== null && opts[right] !== undefined ? (typeof opts[right] === "string" ? opts[right] : (opts[right].text || JSON.stringify(opts[right]))) : null;
          line.appendChild(answerLine("إجابته:", chosenText, ""));
          if (rightText && !ok) line.appendChild(answerLine("الصح:", rightText, " ok"));
          body.appendChild(line);
        });
      }, function () {
        body.innerHTML = "";
        body.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب تفاصيل الأسئلة."));
      });
    }

    /* ---------- CSV ---------- */
    function exportCsv() {
      var rows = included();
      if (!rows.length) return say("مفيش نتايج تتصدّر", 1);
      var lines = [["الطالب", "عدد الأسئلة", "الدرجة", "النتيجة %", "الأسئلة المحلولة", "الصحيحة", "التاريخ", "الدرس/الامتحان"].join(",")];
      rows.forEach(function (r, i) {
        lines.push(['"' + disp(r) + '"', r.total, '"' + r.score + " من " + r.total + '"', r.pct + "%", r.answered, r.score, new Date(r.date).toLocaleDateString("ar-EG-u-nu-latn"), '"' + (r.item || "") + '"'].join(","));
      });
      var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      save(blob, "englirise-results-" + isoDay(new Date()) + ".csv");
      say("ملف إكسل نزل ✓ — بيفتح في Excel");
    }

    function save(blob, name) {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }

  };
})();
