/* شاشة «الواجبات» — تحرير جدول assignments وتسليمات الطلبة.
   المساعد بيشوف صفوفه المفعّلة بس، والصلاحية على السيرفر (can_area('homework', grade)). */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];

  function client() { return window.__sb; }

  function shownGrades() {
    var A = window.ADM_ACCESS;
    if (!A || A.role() !== "assistant") return GRADES;
    var mine = A.grades() || [];
    var list = GRADES.filter(function (g) { return mine.indexOf(g[0]) >= 0; });
    return list.length ? list : GRADES;
  }

  function whenText(ts) {
    if (!ts) return "من غير ميعاد";
    try {
      return new Date(ts).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  window.ADM_SCREENS.homework = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var state = { grade: (shownGrades()[0] || ["grade10"])[0], rows: [], counts: {} };

    host.appendChild(el("p", "adm-hint", "دي الواجبات اللي بتظهر للطالب في صفحته. تقدر تضيف واجب، تعدّله، تخفيه، وتشوف مين سلّم."));

    var tabs = el("div", "adm-tabs");
    var list = el("div", "adm-list");
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ واجب جديد", "", function () { sheet(null); }));

    shownGrades().forEach(function (g) {
      var b = U.button(g[1], "ghost", function () { state.grade = g[0]; paintTabs(); load(); });
      b.dataset.grade = g[0];
      tabs.appendChild(b);
    });

    host.appendChild(tabs);
    host.appendChild(bar);
    host.appendChild(list);

    function paintTabs() {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.className = "adm-btn " + (b.dataset.grade === state.grade ? "go" : "ghost");
      });
    }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الواجبات…"));
      client().from("assignments")
        .select("id,grade,title,description,due_at,published,position,model_answer,solution_video_url,publish_at,created_at,max_score")
        .eq("grade", state.grade).order("position").then(function (r) {
          list.textContent = "";
          if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الواجبات: " + r.error.message)); return; }
          state.rows = r.data || [];
          if (!state.rows.length) {
            list.appendChild(el("p", "adm-hint", "مفيش واجبات للصف ده لسه — اضغط «+ واجب جديد»."));
            return;
          }
          state.rows.forEach(function (a) { list.appendChild(card(a)); });
          countSubs();
        });
    }

    /* عدد التسليمات لكل واجب — طلب واحد لكل الواجبات */
    function countSubs() {
      var ids = state.rows.map(function (a) { return a.id; });
      if (!ids.length) return;
      var byId = {};
      state.rows.forEach(function (a) { byId[a.id] = a; });
      /* «مين سلّم ومين لأ»: تسليمات + عدد طلبة الصف = عداد الناقص */
      Promise.all([
        client().from("assignment_submissions").select("assignment_id,user_id").in("assignment_id", ids),
        state.gradeCounts ? Promise.resolve({ data: null }) : client().from("profiles").select("grade")
      ]).then(function (res) {
        var subs = (res[0] && res[0].data) || [];
        if (!state.gradeCounts && res[1] && res[1].data) {
          var g = {};
          res[1].data.forEach(function (p) { if (p.grade) g[p.grade] = (g[p.grade] || 0) + 1; });
          state.gradeCounts = g;
        }
        var seen = {}, counts = {};
        subs.forEach(function (s) {
          seen[s.assignment_id] = seen[s.assignment_id] || {};
          if (!seen[s.assignment_id][s.user_id]) { seen[s.assignment_id][s.user_id] = 1; counts[s.assignment_id] = (counts[s.assignment_id] || 0) + 1; }
        });
        state.counts = counts;
        Array.prototype.forEach.call(list.querySelectorAll("[data-subs]"), function (n) {
          var k = n.getAttribute("data-subs");
          var a = byId[k] || {};
          var total = state.gradeCounts && a.grade ? state.gradeCounts[a.grade] : null;
          var done = counts[k] || 0;
          n.textContent = total != null ? (done + " سلّم · ناقص " + Math.max(0, total - done)) : (done + " سلّم");
          if (total != null && done < total) n.className = "adm-chip off";
        });
      });
    }

    function card(a) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, a.title || "واجب من غير عنوان"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (a.published ? "ok" : "off"), a.published ? "ظاهر" : "مخفي"));
      chips.appendChild(el("span", "adm-chip", whenText(a.due_at)));
      if (a.max_score != null) chips.appendChild(el("span", "adm-chip", "من " + a.max_score));
      var subChip = el("span", "adm-chip", "…");
      subChip.setAttribute("data-subs", a.id);
      chips.appendChild(subChip);
      head.appendChild(chips);
      box.appendChild(head);
      if (a.description) {
        var d = a.description.replace(/\s+/g, " ").trim();
        box.appendChild(el("p", "adm-sub", d.length > 170 ? d.slice(0, 170) + "…" : d));
      }

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("التسليمات", "ghost", function () { subs(box, a); }));
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(a); }));
      acts.appendChild(U.button(a.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("assignments").update({ published: !a.published }).eq("id", a.id).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          a.published = !a.published;
          toast(a.published ? "الواجب بقى ظاهر" : "الواجب اتخفي");
          load();
        });
      }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف «" + (a.title || "الواجب") + "»؟",
          body: "هيتشال هو وتسليماته نهائي. لو عايز تخفيه مؤقتًا استخدم «إخفاء».",
          onYes: function () {
            client().from("assignments").delete().eq("id", a.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("الواجب اتمسح");
              load();
            });
          }
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function subs(box, a) {
      var old = box.querySelector(".hw-subs");
      if (old) { old.remove(); return; }
      var wrap = el("div", "adm-list hw-subs");
      wrap.appendChild(el("p", "adm-hint", "بنجيب التسليمات…"));
      box.appendChild(wrap);
      client().from("assignment_submissions")
        .select("id,user_id,answer_text,storage_path,score,feedback,submitted_at,graded_at")
        .eq("assignment_id", a.id).order("submitted_at", { ascending: false }).then(function (r) {
          wrap.textContent = "";
          if (r.error) { wrap.appendChild(el("p", "adm-hint bad", "مش قادر أجيب التسليمات: " + r.error.message)); return; }
          var rows = r.data || [];
          if (!rows.length) { wrap.appendChild(el("p", "adm-hint", "مفيش حد سلّم الواجب ده لسه.")); return; }
          var ids = rows.map(function (s) { return s.user_id; });
          client().from("profiles").select("id,full_name,grade").in("id", ids).then(function (pr) {
            var names = {};
            ((pr && pr.data) || []).forEach(function (p) { names[p.id] = p; });
            rows.forEach(function (s) {
              var p = names[s.user_id] || {};
              var row = el("div", "adm-actions");
              row.appendChild(el("span", "adm-sub", (p.full_name || "طالب") + " — سلّم " + whenText(s.submitted_at) +
                (s.score != null ? " · درجة " + s.score : "") + (s.graded_at ? " · اتصحح" : " · لسه")));
              if (s.answer_text) row.appendChild(el("span", "adm-sub", s.answer_text.slice(0, 120)));
              wrap.appendChild(row);
            });
          });
        });
    }

    function sheet(a) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, a ? "تحرير الواجب" : "واجب جديد"));

      var title = U.input({ value: a ? a.title || "" : "", placeholder: "عنوان الواجب" });
      var desc = document.createElement("textarea");
      desc.className = "adm-search"; desc.rows = 3;
      desc.placeholder = "المطلوب من الطالب";
      desc.value = a ? a.description || "" : "";
      var due = document.createElement("input");
      due.type = "datetime-local"; due.className = "adm-search";
      if (a && a.due_at) {
        var d = new Date(a.due_at);
        var pad = function (n) { return (n < 10 ? "0" : "") + n; };
        due.value = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
      }
      var pos = U.input({ type: "number", value: a && a.position != null ? String(a.position) : "100", placeholder: "الترتيب" });
      var maxScore = U.input({ type: "number", value: a && a.max_score != null ? String(a.max_score) : "20", placeholder: "الدرجة من كام" });
      var model = document.createElement("textarea");
      model.className = "adm-search"; model.rows = 2;
      model.placeholder = "الإجابة النموذجية (اختياري)";
      model.value = a ? a.model_answer || "" : "";
      var vid = U.input({ value: a ? a.solution_video_url || "" : "", placeholder: "لينك فيديو الحل (اختياري)" });
      vid.dir = "ltr";
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = a ? !!a.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهر للطلبة"));

      sheetEl.appendChild(U.field("العنوان", title));
      sheetEl.appendChild(U.field("المطلوب", desc));
      sheetEl.appendChild(U.field("آخر ميعاد", due));
      sheetEl.appendChild(U.field("الدرجة من", maxScore));
      sheetEl.appendChild(U.field("الترتيب", pos));
      sheetEl.appendChild(U.field("الإجابة النموذجية", model));
      sheetEl.appendChild(U.field("فيديو الحل", vid));
      sheetEl.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button(a ? "احفظ التعديلات" : "أضف الواجب", "go", save));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (ev) { if (ev.target === back) back.remove(); });
      document.body.appendChild(back);

      function save() {
        var t = title.value.trim();
        if (!t) { toast("اكتب عنوان الواجب", 1); return; }
        var row = {
          grade: state.grade,
          title: t,
          description: desc.value.trim() || null,
          due_at: due.value ? new Date(due.value).toISOString() : null,
          position: pos.value ? Number(pos.value) : 100,
          max_score: maxScore.value ? Number(maxScore.value) : null,
          model_answer: model.value.trim() || null,
          solution_video_url: vid.value.trim() || null,
          published: pub.checked
        };
        var q = a ? client().from("assignments").update(row).eq("id", a.id)
                  : client().from("assignments").insert(row);
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast(a ? "الواجب اتحدّث" : "الواجب اتضاف");
          load();
        });
      }
    }

    paintTabs();
    load();
  };
})();
