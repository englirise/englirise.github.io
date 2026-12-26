/* شاشة «الامتحانات» — لكل صف: قايمة الامتحانات، إضافة وتعديل وحذف، وربط الامتحان
   بالوحدة/الشهر. نفس جدول exams اللي المنصة بتقرا منه، فمفيش منطق جديد:
   الإضافة بتعمل نفس الصف اللي شاشة «أدوات متقدمة» بتعمله، والتصحيح والأسئلة
   بيفضلوا في محرر الأسئلة زي ما هو. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"]];
  /* المساعد بيشوف صفوفه المفعّلة بس — الأدمن بيشوف الكل. */
  function shownGrades() {
    var A = window.ADM_ACCESS;
    if (!A || A.role() !== "assistant") return GRADES;
    var mine = A.grades() || [];
    var list = GRADES.filter(function (g) { return mine.indexOf(g[0]) >= 0; });
    return list.length ? list : GRADES;
  }
  function client() { return window.__sb; }
  function short(ts) {
    if (!ts) return "";
    try { return new Date(ts).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); } catch (e) { return ""; }
  }

  window.ADM_SCREENS.exams = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var state = { grade: (shownGrades()[0] || ["grade12"])[0], exams: [], counts: {} };
    var toast = U.toastHost(host);
    var tabs = el("div", "adm-tabs");
    var bar = el("div", "adm-bar");
    var list = el("div", "adm-list");

    host.appendChild(el("p", "adm-hint", "كل امتحان هنا بيظهر للطلبة في تبويب الامتحانات. «الأسئلة» بتفتح محرر الأسئلة الموجود في أدوات متقدمة — الأسئلة نفسها مابتتلمسش من هنا."));
    /* حاوية تصحيح الأسئلة المقالية (exam-marking.js) — الجزء اللي بيدخل منه
       المدرس درجة كل طالب في كل سؤال مقالي. */
    var markHost = el("div");
    markHost.id = "pane-exams";
    host.appendChild(markHost);
    if (window.__examMarkingBoot) setTimeout(function () { try { window.__examMarkingBoot(); } catch (e) {} }, 0);
    host.appendChild(tabs);
    bar.appendChild(U.button("+ امتحان جديد", "", function () { sheet(null); }));
    host.appendChild(bar);
    host.appendChild(list);

    shownGrades().forEach(function (g) {
      var b = el("button", "adm-tab", g[1]);
      b.type = "button";
      b.dataset.grade = g[0];
      b.addEventListener("click", function () { state.grade = g[0]; paintTabs(); load(); });
      tabs.appendChild(b);
    });

    function paintTabs() {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.setAttribute("aria-pressed", b.dataset.grade === state.grade ? "true" : "false");
      });
    }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الامتحانات…"));
      var c = client();
      c.from("exams").select("id,grade,title,description,published,position,opens_at,closes_at,duration_minutes,bank_unit,plan_month,seo_title,seo_description").eq("grade", state.grade).order("position", { ascending: false }).then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الامتحانات: " + r.error.message)); return; }
        state.exams = r.data || [];
        var ids = state.exams.map(function (e) { return e.id; });
        if (!ids.length) { draw(); return; }
        c.from("exam_questions").select("exam_id").in("exam_id", ids).then(function (qr) {
          state.counts = {};
          ((qr && qr.data) || []).forEach(function (q) { state.counts[q.exam_id] = (state.counts[q.exam_id] || 0) + 1; });
          draw();
        });
      });
    }

    function draw() {
      list.textContent = "";
      if (!state.exams.length) { list.appendChild(el("p", "adm-hint", "مفيش امتحانات للصف ده.")); return; }
      state.exams.forEach(function (e) { list.appendChild(card(e)); });
    }

    function card(e) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, e.title || "امتحان"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (e.published ? "ok" : "off"), e.published ? "ظاهر" : "مخفي"));
      if (e.bank_unit) chips.appendChild(el("span", "adm-chip", "وحدة " + e.bank_unit));
      if (e.plan_month) chips.appendChild(el("span", "adm-chip", "شهر " + e.plan_month));
      chips.appendChild(el("span", "adm-chip", (state.counts[e.id] || 0) + " سؤال"));
      if (e.duration_minutes) chips.appendChild(el("span", "adm-chip", e.duration_minutes + " دقيقة"));
      if (e.closes_at) chips.appendChild(el("span", "adm-chip", "يقفل " + short(e.closes_at)));
      head.appendChild(chips);
      box.appendChild(head);
      if (e.description) box.appendChild(el("p", "adm-sub", e.description));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(e); }));
      acts.appendChild(U.button("الأسئلة", "ghost", function () {
        var nav = document.querySelector('.adm-navbtn[data-screen="tools"]');
        if (!nav) return;
        window.__admExamPreselect = e.id;
        nav.click();
        toast("فتحت محرر الأسئلة على «" + (e.title || "الامتحان") + "»");
      }));
      acts.appendChild(U.button(e.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("exams").update({ published: !e.published }).eq("id", e.id).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          e.published = !e.published;
          toast(e.published ? "الامتحان بقى ظاهر" : "الامتحان اتخفي");
          draw();
        });
      }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف «" + (e.title || "الامتحان") + "»؟",
          body: "هيمشي معاه أسئلته وإجابات الطلبة عليه. لو عايز تخفيه بس استخدم «إخفاء».",
          onYes: function () {
            client().from("exams").delete().eq("id", e.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("الامتحان اتمسح");
              load();
            });
          }
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function sheet(e) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, e ? "تحرير الامتحان" : "امتحان جديد"));
      sheetEl.appendChild(el("p", "adm-sub", "الأسئلة بتتضاف من محرر الأسئلة في «أدوات متقدمة» بعد الحفظ هنا."));

      var title = U.input({ value: e ? e.title || "" : "", placeholder: "اسم الامتحان" });
      var desc = U.input({ value: e ? e.description || "" : "", placeholder: "وصف قصير (اختياري)" });
      var seoT = U.input({ value: e ? (e.seo_title || "") : "", placeholder: "عنوان الامتحان في جوجل (اختياري)" });
      var seoD = U.input({ value: e ? (e.seo_description || "") : "", placeholder: "وصف الامتحان في جوجل (اختياري)" });
      var unit = document.createElement("select");
      unit.className = "adm-search";
      var o0 = document.createElement("option"); o0.value = ""; o0.textContent = "من غير وحدة";
      unit.appendChild(o0);
      for (var i = 1; i <= 6; i++) { var o = document.createElement("option"); o.value = String(i); o.textContent = "الوحدة " + i; unit.appendChild(o); }
      unit.value = e && e.bank_unit ? String(e.bank_unit) : "";
      var dur = U.input({ type: "number", value: e && e.duration_minutes ? String(e.duration_minutes) : "", placeholder: "المدة بالدقايق (اختياري)" });
      var closes = U.input({ type: "date", value: e && e.closes_at ? String(e.closes_at).slice(0, 10) : "" });
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = e ? !!e.published : false;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهر للطلبة"));

      sheetEl.appendChild(U.field("الاسم", title));
      sheetEl.appendChild(U.field("الوصف", desc));
      sheetEl.appendChild(U.field("عنوان جوجل (لو فاضي بنستخدم اسم الامتحان)", seoT));
      sheetEl.appendChild(U.field("وصف جوجل (لو فاضي بنستخدم الوصف)", seoD));
      sheetEl.appendChild(U.field("الوحدة", unit));
      sheetEl.appendChild(U.field("المدة (دقايق)", dur));
      sheetEl.appendChild(U.field("يقفل في", closes));
      sheetEl.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button(e ? "احفظ التعديلات" : "أضف الامتحان", "go", function () { save(); }));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (ev) { if (ev.target === back) back.remove(); });
      document.body.appendChild(back);

      function save() {
        var t = title.value.trim();
        if (!t) { toast("اكتب اسم الامتحان", 1); return; }
        var row = {
          grade: state.grade,
          title: t,
          description: desc.value.trim() || null,
          seo_title: seoT.value.trim() || null,
          seo_description: seoD.value.trim() || null,
          bank_unit: unit.value ? Number(unit.value) : null,
          duration_minutes: dur.value ? Number(dur.value) : null,
          closes_at: closes.value ? new Date(closes.value + "T23:59:00").toISOString() : null,
          published: pub.checked
        };
        var q = e
          ? client().from("exams").update(row).eq("id", e.id)
          : client().from("exams").insert(Object.assign({ position: Math.floor(Date.now() / 1000) }, row));
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast(e ? "الامتحان اتحدّث" : "الامتحان اتضاف");
          load();
        });
      }
    }

    paintTabs();
    load();
  };
})();
