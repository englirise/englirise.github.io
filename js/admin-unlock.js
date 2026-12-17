/* شاشة فتح وقفل — فتح درس/كورس/شهر لطالب، وعرض الفتوحات وإلغاؤها. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  window.ADM_SCREENS.unlock = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    var me = null;
    try { c.auth.getUser().then(function (r) { me = r && r.data && r.data.user ? r.data.user.id : null; }); } catch (e) {}

    var chosen = null, courses = [], lessons = [];

    host.appendChild(U.el("p", "adm-hint", "اختار الطالب، وبعدها افتح له درس معيّن أو الكورس كله أو شهر. كل فتح بيسيب أثر بالوقت، وتقدر تلغيه من تحت."));

    var search = U.input({ type: "search", placeholder: "دوّر باسم الطالب أو إيميله" });
    host.appendChild(search);
    var results = U.el("div", "adm-chips");
    host.appendChild(results);
    var work = U.el("div", "adm-list");
    host.appendChild(work);

    var t = null;
    search.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(find, 220);
    });

    function find() {
      var q = (search.value || "").trim();
      results.innerHTML = "";
      if (q.length < 2) return;
      c.from("profiles").select("id,full_name,grade,approved,contact_email").or("full_name.ilike.%" + q + "%,contact_email.ilike.%" + q + "%").limit(8).then(function (r) {
        results.innerHTML = "";
        var rows = (r && r.data) || [];
        if (!rows.length) { results.appendChild(U.el("p", "adm-hint", "مفيش طالب بالاسم ده.")); return; }
        rows.forEach(function (p) {
          var b = U.button(p.full_name + " · " + U.grade(p.grade) + (p.approved ? "" : " · مش متفعل"), "ghost", function () {
            chosen = p;
            results.innerHTML = "";
            say("اختارت " + p.full_name);
            drawWork();
          });
          b.style.minHeight = "40px";
          results.appendChild(b);
        });
      });
    }

    Promise.all([
      c.from("courses").select("id,title,grade").order("grade"),
      c.from("lessons").select("id,course_id,title,unit").order("position")
    ]).then(function (rs) {
      courses = (rs[0] && rs[0].data) || [];
      lessons = (rs[1] && rs[1].data) || [];
    });

    function courseLabel(id) {
      var x = courses.filter(function (k) { return k.id === id; })[0];
      return x ? U.grade(x.grade) + " — " + x.title : id;
    }

    function drawWork() {
      work.innerHTML = "";
      if (!chosen) return;
      var who = U.el("p", "adm-hint", "الطالب: " + (chosen.full_name || chosen.id) + (chosen.contact_email ? " — " + chosen.contact_email : ""));
      work.appendChild(who);

      /* درس واحد */
      var card1 = U.el("div", "adm-card");
      card1.appendChild(U.el("strong", null, "فتح درس واحد"));
      var g1 = U.el("div", "adm-form-grid");
      var lessonSel = U.input({ tag: "select" });
      lessonSel.appendChild(U.el("option", null, "اختار الدرس")).value = "";
      lessons.forEach(function (l) {
        var o = U.el("option", null, l.title + (l.unit ? " (وحدة " + l.unit + ")" : ""));
        o.value = l.id;
        lessonSel.appendChild(o);
      });
      var why = U.input({ placeholder: "سبب الفتح (مثال: دفع كاش / طلب ولي الأمر)" });
      g1.appendChild(U.field("الدرس", lessonSel));
      g1.appendChild(U.field("السبب (اختياري)", why));
      card1.appendChild(g1);
      var a1 = U.el("div", "adm-actions");
      a1.appendChild(U.button("افتح الدرس", "go", function () {
        if (!lessonSel.value) return say("اختار الدرس الأول", 1);
        c.from("lesson_unlocks").insert({ lesson_id: lessonSel.value, user_id: chosen.id, granted_by: me, note: (why.value || "").trim() || null }).then(function (r) {
          if (r.error) return say("مقدرتش أفتح: " + r.error.message, 1);
          why.value = "";
          say("الدرس اتفتح ✓");
          listGrants();
        });
      }));
      card1.appendChild(a1);
      work.appendChild(card1);

      /* الكورس كله + شهر */
      var card2 = U.el("div", "adm-card");
      card2.appendChild(U.el("strong", null, "فتح كورس أو شهر"));
      var g2 = U.el("div", "adm-form-grid");
      var courseSel = U.input({ tag: "select" });
      courses.forEach(function (x) { var o = U.el("option", null, U.grade(x.grade) + " — " + x.title); o.value = x.id; courseSel.appendChild(o); });
      var monthSel = U.input({ tag: "select" });
      [1, 2, 3].forEach(function (n) { var o = U.el("option", null, "الشهر " + n); o.value = n; monthSel.appendChild(o); });
      var days = U.input({ type: "number", min: "1", max: "365", value: "30" });
      g2.appendChild(U.field("الكورس", courseSel));
      g2.appendChild(U.field("الشهر", monthSel));
      g2.appendChild(U.field("عدد الأيام", days));
      card2.appendChild(g2);
      var a2 = U.el("div", "adm-actions");
      a2.appendChild(U.button("افتح الكورس كله", "ghost", function () {
        if (!courseSel.value) return say("اختار الكورس", 1);
        c.from("course_access").insert({ user_id: chosen.id, course_id: courseSel.value }).then(function (r) {
          if (r.error && !/duplicate|unique/i.test(r.error.message || "")) return say("مقدرتش أفتح: " + r.error.message, 1);
          say("الكورس اتفتح ✓");
          listGrants();
        });
      }));
      a2.appendChild(U.button("افتح الشهر", "go", function () {
        if (!courseSel.value) return say("اختار الكورس", 1);
        var d = Math.max(1, Math.min(365, Number(days.value) || 30));
        var m = Number(monthSel.value);
        var exp = new Date(Date.now() + d * 864e5).toISOString();
        c.from("student_month_access").insert({
          user_id: chosen.id, course_id: courseSel.value, month_no: m,
          starts_at: new Date().toISOString(), expires_at: exp, granted_by: me
        }).then(function (r) {
          if (r.error) {
            if (!/duplicate|unique/i.test(r.error.message || "")) return say("مقدرتش أفتح: " + r.error.message, 1);
            return c.from("student_month_access")
              .update({ expires_at: exp, updated_at: new Date().toISOString() })
              .eq("user_id", chosen.id).eq("course_id", courseSel.value).eq("month_no", m)
              .then(function (x) {
                if (x.error) return say("مقدرتش أفتح: " + x.error.message, 1);
                say("الشهر " + m + " اتفتح " + d + " يوم ✓");
                listGrants();
              });
          }
          say("الشهر " + m + " اتفتح " + d + " يوم ✓");
          listGrants();
        });
      }));
      card2.appendChild(a2);
      work.appendChild(card2);

      var grants = U.el("div", "adm-list");
      work.appendChild(U.el("p", "adm-hint", "الفتوحات الحالية للطالب:"));
      work.appendChild(grants);

      function cancel(kind, label, run) {
        U.confirm({
          title: "إلغاء «" + label + "»؟",
          body: "الطالب هيفقد الوصول ده على طول.",
          yesLabel: "الغي الفتح",
          onYes: function () {
            run().then(function (x) {
              if (x && x.error) return say("مقدرتش ألغي: " + x.error.message, 1);
              say("الفتح اتلغى");
              listGrants();
            });
          }
        });
      }

      function listGrants() {
        grants.innerHTML = "";
        grants.appendChild(U.el("p", "adm-hint", "بنجيب الفتوحات…"));
        Promise.all([
          c.from("lesson_unlocks").select("id,lesson_id,note,granted_at").eq("user_id", chosen.id).order("granted_at", { ascending: false }),
          c.from("course_access").select("course_id,granted_at").eq("user_id", chosen.id),
          c.from("student_month_access").select("course_id,month_no,expires_at").eq("user_id", chosen.id).order("month_no")
        ]).then(function (rs) {
          grants.innerHTML = "";
          var bad = rs.filter(function (r) { return r && r.error; })[0];
          if (bad) { grants.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الفتوحات: " + bad.error.message)); return; }
          var rows = rs[0].data || [], cs = rs[1].data || [], ms = rs[2].data || [];
          if (!rows.length && !cs.length && !ms.length) { grants.appendChild(U.el("p", "adm-hint", "مفيش فتوحات خاصة.")); return; }
          cs.forEach(function (x) {
            var card = U.el("article", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, "الكورس كله: " + courseLabel(x.course_id)));
            var chips = U.el("div", "adm-chips");
            chips.appendChild(U.chip(U.shortDate(x.granted_at)));
            head.appendChild(chips);
            card.appendChild(head);
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button("إلغاء الفتح", "danger", function () {
              cancel("course", courseLabel(x.course_id), function () { return c.from("course_access").delete().eq("user_id", chosen.id).eq("course_id", x.course_id); });
            }));
            card.appendChild(acts);
            grants.appendChild(card);
          });
          ms.forEach(function (x) {
            var card = U.el("article", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, "الشهر " + x.month_no + " — " + courseLabel(x.course_id)));
            var chips = U.el("div", "adm-chips");
            chips.appendChild(U.chip("لحد " + U.shortDate(x.expires_at)));
            head.appendChild(chips);
            card.appendChild(head);
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button("إلغاء الفتح", "danger", function () {
              cancel("month", "الشهر " + x.month_no, function () {
                return c.from("student_month_access").delete().eq("user_id", chosen.id).eq("course_id", x.course_id).eq("month_no", x.month_no);
              });
            }));
            card.appendChild(acts);
            grants.appendChild(card);
          });
          rows.forEach(function (x) {
            var lesson = lessons.filter(function (l) { return l.id === x.lesson_id; })[0];
            var card = U.el("article", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, lesson ? lesson.title : "درس"));
            var chips = U.el("div", "adm-chips");
            chips.appendChild(U.chip(U.shortDate(x.granted_at)));
            if (x.note) chips.appendChild(U.chip(x.note));
            head.appendChild(chips);
            card.appendChild(head);
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button("إلغاء الفتح", "danger", function () {
              cancel("lesson", lesson ? lesson.title : "الدرس", function () { return c.from("lesson_unlocks").delete().eq("id", x.id); });
            }));
            card.appendChild(acts);
            grants.appendChild(card);
          });
        });
      }
      listGrants();
    }
  };
})();
