/* شاشة «ملخص الأسبوع» — أرقام كل الصفوف في مكان واحد لكريم:
   طلبة نشطين، دروس مكتملة، امتحانات ومتوسطات، مين غاب 7 أيام، ودروس محدش عدّاها.
   الأرقام من دالة weekly_summary على السيرفر (أدمن بس). الميزة ليها مفتاح
   في تاب «المميزات» (weekly_summary_enabled). */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  window.ADM_SCREENS.weekly = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var days = 7;
    var body = el("div");
    var bar = el("div", "adm-actions");
    var b7 = U.button("آخر 7 أيام", "go", function () { days = 7; load(); });
    var b30 = U.button("آخر 30 يوم", "ghost", function () { days = 30; load(); });
    bar.appendChild(b7); bar.appendChild(b30);
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);
    host.appendChild(body);

    load();

    function load() {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب الأرقام…"));
      Promise.all([
        client().rpc("weekly_summary", { p_days: days }),
        client().from("app_settings").select("key,value").eq("key", "weekly_summary_enabled").maybeSingle()
      ]).then(function (rs) {
        var r = rs[0], flagRow = rs[1] && rs[1].data;
        if (r.error) { body.textContent = ""; body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الملخص: " + r.error.message)); return; }
        var d = r.data || {};
        body.textContent = "";

        var on = !flagRow || flagRow.value !== false;
        if (!on) {
          var offCard = el("section", "adm-card");
          offCard.appendChild(el("strong", null, "الملخص مقفول"));
          offCard.appendChild(el("p", "adm-hint", "الميزة مقفولة من تاب «المميزات». الأرقام بتتحسب عادي، بس مفيش أي إرسال تلقائي."));
          offCard.appendChild(U.button("شغّلها", "go", function () {
            client().from("app_settings").upsert({ key: "weekly_summary_enabled", value: true, updated_at: new Date().toISOString() }).then(function (x) {
              if (x.error) return toast("مش قادر: " + x.error.message, 1);
              toast("اتشغّلت"); load();
            });
          }));
          body.appendChild(offCard);
        }

        var nums = el("div", "adm-actions");
        [["طلبة نشطين", d.active_students, "من " + d.students_total + " طالب"],
         ["دروس مكتملة", d.lessons_done, "في آخر " + d.days + " يوم"],
         ["امتحانات اتحلت", d.exams_taken, "محاولة"],
         ["متوسط الدرجات", (d.exams_avg_pct != null ? d.exams_avg_pct : 0) + "%", "على الامتحانات اللي اتحلت"]].forEach(function (t) {
          var c = el("section", "adm-card");
          c.appendChild(el("p", "adm-hint", t[0]));
          var b = el("strong", null, String(t[1]));
          b.style.fontSize = "1.6rem";
          c.appendChild(b);
          c.appendChild(el("p", "adm-hint", t[2]));
          nums.appendChild(c);
        });
        body.appendChild(nums);

        body.appendChild(el("h3", "adm-sec", "بالصف"));
        (d.by_grade || []).forEach(function (g) {
          var row = el("div", "adm-row");
          row.appendChild(el("b", null, GRADES[g.grade] || g.grade));
          row.appendChild(U.chip(g.students + " طالب"));
          row.appendChild(U.chip("نشطين: " + (g.active || 0)));
          row.appendChild(U.chip("دروس: " + (g.lessons_done || 0)));
          row.appendChild(U.chip("امتحانات: " + (g.exams_taken || 0)));
          body.appendChild(row);
        });

        body.appendChild(el("h3", "adm-sec", "غايبين أكتر من " + d.days + " يوم"));
        var absent = d.absent || [];
        if (!absent.length) body.appendChild(el("p", "adm-hint", "مفيش حد غايب في الفترة دي."));
        absent.forEach(function (a) {
          var row = el("div", "adm-row");
          row.appendChild(el("b", null, a.full_name || "طالب"));
          row.appendChild(U.chip(GRADES[a.grade] || a.grade));
          row.appendChild(el("span", null, a.last_seen ? ("آخر نشاط: " + U.shortDate(a.last_seen)) : "لسه مفتحش حاجة"));
          body.appendChild(row);
        });

        body.appendChild(el("h3", "adm-sec", "دروس محدش عدّاها"));
        var un = d.untouched_lessons || [];
        if (!un.length) body.appendChild(el("p", "adm-hint", "كل الدروس اتفتحت."));
        un.forEach(function (l) {
          var row = el("div", "adm-row");
          row.appendChild(el("b", null, l.title));
          row.appendChild(U.chip(GRADES[l.grade] || l.grade));
          body.appendChild(row);
        });
      });
    }
  };
})();
