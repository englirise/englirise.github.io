/* شاشة «خطة الترم» — كريم بيوزّع دروس الترم على أسابيع لكل صف، والطالب بيشوفها
   في صفحة الكورس جنب خطة الـ30 يوم. التخزين في weekly_lesson_plan (نفس الجدول
   اللي بيغذّي تقويم الطالب)، وكل أسبوع بيبدأ السبت. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var GRADES = [
    { k: "grade10", label: "أولى ثانوي" },
    { k: "grade11", label: "تانية ثانوي" },
    { k: "grade12", label: "تالتة ثانوي" }
  ];

  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* الأسبوع لازم يبدأ سبت (شرط في الجدول) — بنقرّب لأقرب سبت جاي. */
  function nextSaturday() {
    var d = new Date();
    var add = (6 - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + add);
    return iso(d);
  }
  function addWeeks(start, n) {
    var d = new Date(start + "T00:00:00");
    d.setDate(d.getDate() + 7 * n);
    return iso(d);
  }

  window.ADM_SCREENS.termplan = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var grade = "grade12";
    var lessons = [];      /* كل دروس الصف */
    var draft = [];        /* [{week:'YYYY-MM-DD', ids:[lessonId]}] */

    host.appendChild(el("p", "adm-hint", "وزّع دروس الترم على أسابيع لكل صف. الطالب بيشوف الخطة في صفحة الكورس جنب خطة الـ30 يوم، والأسبوع اللي إحنا فيه بيفتح لوحده. كل أسبوع بيبدأ السبت."));

    var tabs = el("div", "adm-bar");
    GRADES.forEach(function (g) {
      var b = U.button(g.label, g.k === grade ? "" : "ghost", function () { grade = g.k; drawTabs(); load(); });
      b.setAttribute("data-g", g.k);
      tabs.appendChild(b);
    });
    host.appendChild(tabs);
    function drawTabs() {
      [].forEach.call(tabs.children, function (b) {
        var on = b.getAttribute("data-g") === grade;
        b.className = on ? b.className.replace(/\bghost\b/g, "").trim() : (/\bghost\b/.test(b.className) ? b.className : b.className + " ghost");
      });
    }

    var bar = el("div", "adm-bar");
    var startInp = U.input({ value: nextSaturday(), placeholder: "YYYY-MM-DD" });
    startInp.type = "date";
    startInp.style.maxWidth = "170px";
    bar.appendChild(startInp);
    var perWeek = U.input({ value: "2", placeholder: "دروس في الأسبوع" });
    perWeek.type = "number";
    perWeek.style.maxWidth = "110px";
    bar.appendChild(perWeek);
    bar.appendChild(U.button("وزّع تلقائي", "", function () { auto(); }));
    bar.appendChild(U.button("احفظ الخطة", "", function () { save(); }));
    host.appendChild(bar);

    var body = el("div", "adm-list");
    host.appendChild(body);

    load();

    function load() {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب الدروس والخطة الحالية…"));
      Promise.all([
        client().from("courses").select("id,grade").eq("grade", grade).eq("published", true).limit(1).maybeSingle(),
        client().from("lessons").select("id,title,unit,position").eq("published", true).order("unit").order("position"),
        client().from("weekly_lesson_plan").select("lesson_id,week_start,position").eq("grade", grade).order("week_start").order("position")
      ]).then(function (r) {
        var course = r[0] && r[0].data;
        lessons = ((r[1] && r[1].data) || []).filter(function (l) { return !course || !l.course_id || true; });
        /* الدروس بتاعت الصف بس */
        var ids = {};
        ((r[1] && r[1].data) || []).forEach(function (l) { ids[l.id] = l; });
        var plan = (r[2] && !r[2].error && r[2].data) || [];
        draft = [];
        if (plan.length) {
          var byWeek = {};
          plan.forEach(function (p) {
            if (!byWeek[p.week_start]) { byWeek[p.week_start] = []; draft.push({ week: p.week_start, ids: byWeek[p.week_start] }); }
            byWeek[p.week_start].push(p.lesson_id);
          });
        }
        render();
      }, function (e) {
        body.textContent = "";
        body.appendChild(el("p", "adm-hint", "مش قادر أجيب البيانات: " + (e && e.message ? e.message : "خطأ")));
      });
    }

    function gradeLessons() {
      /* دروس الصف: بنجيب كورس الصف وندور على دروسه من جدول الدروس */
      return lessons;
    }

    function auto() {
      var start = String(startInp.value || "").trim() || nextSaturday();
      var n = Math.max(1, Number(perWeek.value) || 2);
      client().from("courses").select("id").eq("grade", grade).eq("published", true).limit(1).maybeSingle().then(function (c) {
        var cid = c && c.data ? c.data.id : null;
        var q = client().from("lessons").select("id,title,unit,position").eq("published", true);
        if (cid) q = q.eq("course_id", cid);
        q.order("unit").order("position").then(function (r) {
          var ls = (r && !r.error && r.data) || [];
          if (!ls.length) { toast("مفيش دروس منشورة للصف ده", 1); return; }
          draft = [];
          ls.forEach(function (l, i) {
            var w = Math.floor(i / n);
            if (!draft[w]) draft[w] = { week: addWeeks(start, w), ids: [] };
            draft[w].ids.push(l.id);
          });
          toast("اتوزّعت " + ls.length + " درس على " + draft.length + " أسبوع");
          render(ls);
        });
      });
    }

    function render(known) {
      body.textContent = "";
      var titles = {};
      (known || lessons).forEach(function (l) { titles[l.id] = l.title; });
      if (!draft.length) {
        body.appendChild(el("p", "adm-hint", "مفيش خطة محفوظة للصف ده. اضغط «وزّع تلقائي» وبعدين «احفظ الخطة»."));
        return;
      }
      var head = el("p", "adm-hint", draft.length + " أسبوع · " + draft.reduce(function (a, w) { return a + w.ids.length; }, 0) + " درس");
      body.appendChild(head);
      draft.forEach(function (w, wi) {
        var card = el("section", "adm-card");
        var top = el("div", "adm-card-head");
        top.appendChild(el("strong", null, "أسبوع " + w.week));
        var chips = el("div", "adm-chips");
        chips.appendChild(el("span", "adm-chip", w.ids.length + " درس"));
        top.appendChild(chips);
        card.appendChild(top);

        w.ids.forEach(function (id, i) {
          var row = el("div", "adm-row");
          row.style.cssText = "display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--line)";
          var nm = el("span", null, (i + 1) + ". " + (titles[id] || "درس"));
          nm.style.cssText = "flex:1;font-size:.85rem;line-height:1.5";
          row.appendChild(nm);
          row.appendChild(U.button("▲", "ghost", function () { if (i > 0) { w.ids.splice(i - 1, 0, w.ids.splice(i, 1)[0]); render(known); } }));
          row.appendChild(U.button("▼", "ghost", function () { if (i < w.ids.length - 1) { w.ids.splice(i + 1, 0, w.ids.splice(i, 1)[0]); render(known); } }));
          row.appendChild(U.button("شيل", "ghost", function () { w.ids.splice(i, 1); render(known); }));
          card.appendChild(row);
        });

        /* زوّد درس من اللي لسه مش في الخطة */
        var used = {};
        draft.forEach(function (x) { x.ids.forEach(function (id) { used[id] = 1; }); });
        var free = (known || lessons).filter(function (l) { return !used[l.id]; });
        if (free.length) {
          var sel = document.createElement("select");
          sel.style.cssText = "width:100%;min-height:40px;margin-top:8px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit";
          free.forEach(function (l) {
            var o = document.createElement("option");
            o.value = l.id;
            o.textContent = (l.unit ? "و" + l.unit + " · " : "") + l.title;
            sel.appendChild(o);
          });
          card.appendChild(sel);
          card.appendChild(U.button("زوّد للأسبوع ده", "ghost", function () {
            if (sel.value) { w.ids.push(sel.value); render(known); }
          }));
        }
        body.appendChild(card);
      });
      var extra = el("div", "adm-bar");
      extra.appendChild(U.button("+ أسبوع جديد", "ghost", function () {
        var last = draft.length ? draft[draft.length - 1].week : String(startInp.value || nextSaturday());
        draft.push({ week: addWeeks(last, 1), ids: [] });
        render(known);
      }));
      body.appendChild(extra);
    }

    function save() {
      if (!draft.length) { toast("مفيش خطة تحفظها", 1); return; }
      var rows = [];
      draft.forEach(function (w) {
        w.ids.forEach(function (id, i) {
          rows.push({ grade: grade, lesson_id: id, week_start: w.week, position: i });
        });
      });
      toast("بحفظ…");
      client().from("weekly_lesson_plan").delete().eq("grade", grade).then(function (d) {
        if (d && d.error) { toast("مش قادر أمسح القديم: " + d.error.message, 1); return; }
        if (!rows.length) { toast("اتمسحت الخطة"); load(); return; }
        client().from("weekly_lesson_plan").insert(rows).then(function (r) {
          if (r && r.error) { toast("مش اتحفظ: " + r.error.message, 1); return; }
          toast("اتحفظت الخطة (" + rows.length + " درس)");
          load();
        });
      });
    }
  };
})();
