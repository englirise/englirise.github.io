/* شاشة «الزيارات والتحويلات» في اللوحة (كريم، ١ يناير ٢٠٢٧).
   بتقرا من analytics_summary() — دالة سيرفر بتتأكد إن اللي بيسأل أدمن،
   والجدول نفسه مفيش عليه أي صلاحية قراءة للطلبة أو الزوار. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  function client() { return window.__sb; }

  var LABELS = {
    page_view: "زيارة صفحة",
    signup_start: "بدء تسجيل",
    signup_complete: "إتمام تسجيل",
    first_course_open: "أول دخول كورس",
    first_lesson_open: "أول درس مفتوح"
  };

  function pct(a, b) {
    if (!b) return "—";
    return Math.round((a / b) * 100) + "٪";
  }

  window.ADM_SCREENS.analytics = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";
    /* الفراغ الكبير اللي كان بين الوصف والكارت: الشبكة بتوزّع المساحة الزيادة
       على الصفوف، فبنخلي الصفوف تبدأ من فوق. */
    host.style.alignContent = "start";

    host.appendChild(el("p", "adm-hint",
      "أرقام من غير كوكيز ومن غير أي طرف تالت. معرّف الزائر رقم عشوائي في متصفحه، ومفيش أي بيانات شخصية متسجلة. الأرقام بتتحدث كل ما تفتح الشاشة."));

    var bar = el("div", "adm-actions");
    var range = el("select");
    range.style.cssText = "padding:10px 14px;border-radius:12px;border:1px solid var(--adm-edge);background:var(--adm-panel);color:inherit;font:inherit;min-height:46px";
    [["7", "آخر ٧ أيام"], ["30", "آخر ٣٠ يوم"], ["90", "آخر ٩٠ يوم"]].forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0]; op.textContent = o[1];
      range.appendChild(op);
    });
    bar.appendChild(range);
    bar.appendChild(U.button("حدّث", "ghost", function () { load(); }));
    host.appendChild(bar);

    var out = el("div");
    host.appendChild(out);

    range.addEventListener("change", load);
    load();

    function card(title, value, hint) {
      var c = el("section", "adm-card");
      c.appendChild(el("strong", null, title));
      var v = el("p");
      v.style.cssText = "font-size:1.6rem;font-weight:900;margin:6px 0 0";
      v.textContent = value;
      c.appendChild(v);
      if (hint) c.appendChild(el("p", "adm-hint", hint));
      return c;
    }

    function listCard(title, rows, fmt) {
      var c = el("section", "adm-card");
      c.appendChild(el("strong", null, title));
      if (!rows || !rows.length) { c.appendChild(el("p", "adm-hint", "مفيش بيانات في الفترة دي.")); return c; }
      var box = el("div");
      box.style.cssText = "margin-top:8px;display:flex;flex-direction:column;gap:6px";
      rows.forEach(function (r) {
        var line = el("div");
        line.style.cssText = "display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line,#E3EBF1);padding-bottom:4px";
        var a = el("span", null, fmt ? fmt(r) : String(r[Object.keys(r)[0]]));
        var b = el("span", null, String(r.views != null ? r.views : (r.visitors != null ? r.visitors : "")));
        b.style.fontWeight = "800";
        line.appendChild(a); line.appendChild(b);
        box.appendChild(line);
      });
      c.appendChild(box);
      return c;
    }

    function load() {
      out.textContent = "";
      out.appendChild(el("p", "adm-hint", "بنجيب الأرقام…"));
      client().rpc("analytics_summary", { p_days: Number(range.value) || 7 }).then(function (r) {
        out.textContent = "";
        if (r.error) {
          out.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الأرقام: " + r.error.message));
          return;
        }
        var d = r.data || {};
        var grid = el("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px";
        grid.appendChild(card("زوار النهاردة", String((d.today && d.today.visitors) || 0), "مشاهدات: " + String((d.today && d.today.views) || 0)));
        grid.appendChild(card("زوار الأسبوع", String((d.week && d.week.visitors) || 0), "مشاهدات: " + String((d.week && d.week.views) || 0)));
        out.appendChild(grid);

        /* القمع: من الزيارة لحد أول درس — عشان تعرف الناس بتقف فين. */
        var f = d.funnel || {};
        var fcard = el("section", "adm-card");
        fcard.appendChild(el("strong", null, "القمع: من الزيارة لأول درس"));
        var steps = [
          ["visits", "زوار دخلوا الموقع"],
          ["signup_start", "بدأوا تسجيل"],
          ["signup_complete", "خلّصوا التسجيل"],
          ["first_course", "فتحوا الكورس"],
          ["first_lesson", "فتحوا أول درس"]
        ];
        var wrap = el("div");
        wrap.style.cssText = "margin-top:10px;display:flex;flex-direction:column;gap:8px";
        var base = Number(f.visits) || 0;
        steps.forEach(function (s) {
          var n = Number(f[s[0]]) || 0;
          var row = el("div");
          row.appendChild(el("span", "adm-hint", s[1]));
          var track = el("div");
          track.style.cssText = "height:10px;border-radius:999px;background:rgba(18,200,220,.15);margin:4px 0;overflow:hidden";
          var fill = el("div");
          fill.style.cssText = "height:100%;background:#0A7C8C;width:" + (base ? Math.max(2, Math.round((n / base) * 100)) : 0) + "%";
          track.appendChild(fill);
          row.appendChild(track);
          var lab = el("span");
          lab.style.fontWeight = "800";
          lab.textContent = String(n) + " · " + pct(n, base) + " من الزوار";
          row.appendChild(lab);
          wrap.appendChild(row);
        });
        fcard.appendChild(wrap);
        out.appendChild(fcard);

        var two = el("div");
        two.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px";
        two.appendChild(listCard("أكتر الصفحات", d.top_pages, function (r) { return r.path; }));
        two.appendChild(listCard("الزيارات جاية منين", d.sources, function (r) {
          var map = { direct: "داخل مباشر", google: "جوجل", facebook: "فيسبوك", instagram: "انستجرام", tiktok: "تيك توك", whatsapp: "واتساب", telegram: "تيليجرام", youtube: "يوتيوب", internal: "تنقل جوه الموقع", other: "حاجات تانية" };
          return map[r.source] || r.source;
        }));
        out.appendChild(two);

        var dcard = listCard("الأجهزة", d.devices, function (r) {
          var map = { mobile: "موبايل", tablet: "تابلت", desktop: "كمبيوتر", unknown: "مش معروف" };
          return map[r.device] || r.device;
        });
        out.appendChild(dcard);

        var days = d.daily || [];
        if (days.length) {
          var dc = el("section", "adm-card");
          dc.appendChild(el("strong", null, "كل يوم"));
          var chart = el("div");
          chart.style.cssText = "display:flex;align-items:flex-end;gap:6px;height:120px;margin-top:10px";
          var max = 1;
          days.forEach(function (x) { if (Number(x.visitors) > max) max = Number(x.visitors); });
          days.forEach(function (x) {
            var col = el("div");
            col.style.cssText = "flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px";
            var b = el("div");
            b.style.cssText = "width:100%;background:#0A7C8C;border-radius:6px 6px 0 0;height:" + Math.max(2, Math.round((Number(x.visitors) / max) * 96)) + "px";
            b.title = String(x.visitors) + " زائر";
            col.appendChild(b);
            var t = el("span", "adm-hint", String(new Date(x.day).getDate()));
            col.appendChild(t);
            chart.appendChild(col);
          });
          dc.appendChild(chart);
          dc.appendChild(el("p", "adm-hint", "العمود = عدد الزوار في اليوم."));
          out.appendChild(dc);
        }
      });
    }
  };
})();
