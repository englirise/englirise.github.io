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
    formActs.appendChild(U.button("تصدير CSV", "ghost", exportCsv));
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
      var cols = ["user_id", cfg.score, cfg.total, "created_at"].concat(cfg.item === "exam" ? ["exam_id"] : ["lesson_id"]);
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
      ["#", "الطالب", "الدرجة", "النسبة", "صح", "أسئلة", "التاريخ"].forEach(function (h) { hr.appendChild(U.el("th", null, h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);
      var tb = U.el("tbody");
      rows.forEach(function (r, i) {
        var tr = U.el("tr");
        tr.appendChild(U.el("td", null, String(i + 1)));
        tr.appendChild(U.el("td", "adm-td-name", disp(r)));
        tr.appendChild(U.el("td", null, r.score + "/" + r.total));
        tr.appendChild(U.el("td", null, r.pct + "٪"));
        tr.appendChild(U.el("td", null, String(r.score)));
        tr.appendChild(U.el("td", null, String(r.total)));
        tr.appendChild(U.el("td", null, U.shortDate(r.date)));
        tb.appendChild(tr);
      });
      tbl.appendChild(tb);
      tableWrap.appendChild(tbl);
    }

    function included() { return state.rows; }

    /* ---------- CSV ---------- */
    function exportCsv() {
      var rows = included();
      if (!rows.length) return say("مفيش نتايج تتصدّر", 1);
      var lines = [["#", "الطالب", "الدرجة", "النسبة", "صح", "أسئلة", "التاريخ", "الدرس/الامتحان"].join(",")];
      rows.forEach(function (r, i) {
        lines.push([i + 1, '"' + disp(r) + '"', r.score + "/" + r.total, r.pct + "%", r.score, r.total, new Date(r.date).toLocaleDateString("ar-EG"), '"' + (r.item || "") + '"'].join(","));
      });
      var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      save(blob, "englirise-results-" + isoDay(new Date()) + ".csv");
      say("ملف CSV نزل ✓");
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
