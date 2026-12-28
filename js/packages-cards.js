/* Englirise: «كورسات مش مشترك فيها» فوق صفحة الباقات.
   بيقرا كورسات الصف المنشورة من القاعدة، ويحسب لكل كورس عدد الدروس والامتحانات،
   ولو الطالب عنده تقدم في الكورس يبقى «بتذاكرها» وزراره يفتح الكورس، ولو مفيش
   يبقى «اشترك الآن» بينزّل لقسم الأسعار اللي تحت (زي ما هو، من غير أي تغيير).
   مفيش أي كتابة على السيرفر، ولو أي قراءة فشلت القسم مش بيظهر خالص. */
(function () {
  "use strict";
  if (window.__engPackageCards) return;
  window.__engPackageCards = true;
  if (!/pricing\.html$/.test(location.pathname)) return;

  var SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  var SUPABASE_ANON = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var CSS = [
    ".pc-wrap{margin:0 0 26px}",
    ".pc-h{font-size:1.15rem;font-weight:700;margin:0 0 4px}",
    ".pc-sub{color:var(--muted,#8FA3B8);font-size:.88rem;margin:0 0 14px}",
    ".pc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}",
    "@media(min-width:1000px){.pc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.pc-grid:has(> .pc-card:only-child){grid-template-columns:1fr}.pc-card:only-child{flex-direction:row;align-items:center;flex-wrap:wrap;gap:14px 18px;padding:18px 20px}.pc-card:only-child .pc-chip{align-self:center}.pc-card:only-child .pc-acts{margin:0;margin-inline-start:auto;flex:0 0 auto;min-width:300px;max-width:420px}}",
    ".pc-card{display:flex;flex-direction:column;gap:8px;background:var(--panel,var(--navy-900));border:1px solid var(--edge,#1B2D42);border-radius:18px;padding:16px}",
    ".pc-card h4{margin:0;font-size:1rem}",
    ".pc-meta{display:flex;gap:10px;flex-wrap:wrap;font-size:.8rem;color:var(--muted,#8FA3B8)}",
    ".pc-meta b{color:var(--ink,#E8EEF5)}",
    ".pc-chip{align-self:flex-start;font-size:.72rem;font-weight:700;border-radius:99px;padding:2px 10px;border:1px solid var(--edge,#1B2D42);color:var(--muted,#8FA3B8)}",
    ".pc-acts{display:flex;gap:8px;margin-top:6px}",
    ".pc-a{flex:1 1 0;text-align:center;padding:9px 12px;border-radius:12px;font-weight:700;font-size:.88rem;text-decoration:none;border:1px solid var(--accent,var(--brand-500))}",
    ".pc-a.primary{background:var(--accent,var(--brand-500));color:#04121C!important}",
    ".pc-a.ghost{color:var(--accent,var(--brand-500))}"
  ].join("");

  function injectCss() {
    if (document.getElementById("pc-css")) return;
    var s = document.createElement("style");
    s.id = "pc-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* قراءة بس عبر REST مباشرة: من غير أي عميل supabase تاني على نفس مفاتيح الجلسة. */
  function token() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var j = JSON.parse(raw);
      return (j && j.access_token) || null;
    } catch (e) { return null; }
  }
  function q(path, auth) {
    var h = { apikey: SUPABASE_ANON };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: h }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }

  /* أعداد الدروس والامتحانات للزائر: من دالة public_counts (الزائر مش مسموح له يقرا الجدولين). */
  function rpcCounts(auth) {
    var h = { apikey: SUPABASE_ANON, "Content-Type": "application/json" };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/rpc/public_counts", { method: "POST", headers: h, body: "{}" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (typeof j === "string") { try { j = JSON.parse(j); } catch (e) { j = null; } } return j; });
  }

  function txt(n) { try { return Number(n || 0).toLocaleString("ar-EG-u-nu-latn"); } catch (e) { return String(n || 0); } }

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  async function build() {
    var app = document.getElementById("app");
    if (!app || app.querySelector(".pc-wrap")) return;
    var tok = token();
    var uid = null;
    try { var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token"); if (raw) uid = JSON.parse(raw).user.id; } catch (e) {}
    var grade = null;
    if (uid && tok) {
      var pr = await q("profiles?select=grade&id=eq." + uid, tok).catch(function () { return null; });
      grade = (pr && pr[0] && pr[0].grade) || null;
    }
    var cr = await q("courses?select=id,title,grade&published=eq.true&order=grade.asc,position.asc", tok).catch(function () { return null; });
    if (!cr) return;
    var courses = cr.filter(function (c) { return !grade || c.grade === grade; });
    if (!courses.length) return;
    var ids = courses.map(function (c) { return c.id; });
    var res = await Promise.all([
      /* الزائر مالوش صلاحية على الجدولين، فمش بنبعت النداء أصلًا (كان بيرجع 401
         في الكونسول من غير فايدة) — الأعداد بتيجي من rpcCounts تحت. */
      (uid && tok) ? q("lessons?select=id,course_id&published=eq.true&course_id=in.(" + ids.join(",") + ")", tok).catch(function () { return null; }) : Promise.resolve([]),
      (uid && tok) ? q("exams?select=id,grade,bank_unit&published=eq.true", tok).catch(function () { return null; }) : Promise.resolve([]),
      rpcCounts(tok).catch(function () { return null; }),
      (uid && tok) ? q("lesson_progress?select=lesson_id&user_id=eq." + uid, tok).catch(function () { return null; }) : Promise.resolve([])
    ]);
    var lessons = res[0] || [];
    var exams = res[1] || [];
    var counts = res[2] || {};
    var done = {};
    (res[3] || []).forEach(function (p) { done[p.lesson_id] = true; });
    var per = {}, mine = {};
    lessons.forEach(function (l) {
      per[l.course_id] = (per[l.course_id] || 0) + 1;
      if (done[l.id]) mine[l.course_id] = (mine[l.course_id] || 0) + 1;
    });
    /* الامتحان بيتعدّ بس لو وحدته فيها درس منشور — نفس قاعدة v861 في كروت الكورسات.
       من غيرها صفحة الأسعار كانت بتقول «٦ امتحان» لصف وحداته فاضية (كريم 28 ديسمبر). */
    var unitsByGrade = {};
    lessons.forEach(function (l) {
      var c = null;
      for (var i = 0; i < courses.length; i++) { if (courses[i].id === l.course_id) { c = courses[i]; break; } }
      if (!c || l.unit == null) return;
      (unitsByGrade[c.grade] = unitsByGrade[c.grade] || {})[l.unit] = 1;
    });
    for (var gi = 0; gi < courses.length; gi++) {
      var gcode = courses[gi].grade;
      if (gcode === "skills" || Object.keys(unitsByGrade[gcode] || {}).length) continue;
      try {
        var pcg = await fetch(SUPABASE_URL + "/rest/v1/rpc/public_curriculum", { method: "POST", headers: { apikey: SUPABASE_ANON, "Content-Type": "application/json" }, body: JSON.stringify({ p_grade: gcode }) }).then(function (r) { return r.ok ? r.json() : null; });
        var pu = (pcg && pcg.units) || [];
        if (pu.length) {
          unitsByGrade[gcode] = {};
          pu.forEach(function (u) { if (u && u.u != null) unitsByGrade[gcode][u.u] = 1; });
        }
      } catch (e) {}
    }
    var exPer = {};
    exams.forEach(function (e) {
      if (grade && e.grade !== grade) return;
      var u = unitsByGrade[e.grade];
      if (e.bank_unit != null && !(u && u[e.bank_unit])) return;
      exPer[e.grade] = (exPer[e.grade] || 0) + 1;
    });
    /* الزائر: الجدولين مقفولين عليه، فبناخد الأعداد من الدالة. */
    if (!lessons.length && counts.lessons) { per = counts.lessons; }
    /* عدد الامتحانات مابقاش ييجي من public_counts: العدد هناك غير مفلتر (كان بيعرض ٦
       لصف وحداته فاضية). بنحسبه من جدول exams بعد فلتر الوحدات، ولو الجدول مش متاح
       (زائر) بنسيب العدد مخفي بدل ما نكتب رقم غلط (كريم 28 ديسمبر). */

    var wrap = el("section", "pc-wrap");
    wrap.appendChild(el("h2", "pc-h", "كورسات مش مشترك فيها"));
    wrap.appendChild(el("p", "pc-sub", "اختار الكورس اللي محتاجه، وشوف تفاصيله أو اشترك على طول."));
    var grid = el("div", "pc-grid");
    courses.forEach(function (c) {
      var card = el("div", "pc-card");
      card.appendChild(el("h4", "", c.title));
      var meta = el("div", "pc-meta");
      /* العدد اللي قيمته صفر مايتكتبش خالص — «0 امتحان في الصف» بتزحم الكارت
         وبتوحي إن حاجة ناقصة. لو كل الأعداد أصفار، سطر الميتا كله يختفي. */
      function metaCount(n, label) {
        n = Number(n) || 0;
        if (n <= 0) return;
        var s = el("span", ""); var b = el("b", "", txt(n));
        s.appendChild(b); s.appendChild(document.createTextNode(" " + label)); meta.appendChild(s);
      }
      if (c.grade === "skills") {
        /* كورس المهارات مش وحدات دروس: عدده من skill_lessons، ومفيش امتحانات صف. */
        metaCount((counts && counts.skills) || 0, "درس مهارات");
      } else {
        metaCount(per[c.id] || 0, "درس");
        metaCount(exPer[c.grade] || 0, "امتحان في الصف");
      }
      card.appendChild(meta);
      var started = (mine[c.id] || 0) > 0;
      card.appendChild(el("span", "pc-chip", started ? "بتذاكرها" : "مش مشترك فيها"));
      var acts = el("div", "pc-acts");
      var detail = el("a", "pc-a ghost", "عرض التفاصيل"); detail.href = "course.html#c-" + c.id;
      acts.appendChild(detail);
      var go = el("a", "pc-a primary", started ? "الدخول للكورس" : "اشترك الآن");
      go.href = started ? "course.html#c-" + c.id : "#";
      if (!started) {
        go.addEventListener("click", function (ev) {
          ev.preventDefault();
          var target = document.querySelector(".card");
          if (target && target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
      acts.appendChild(go);
      card.appendChild(acts);
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    app.insertBefore(wrap, app.firstChild);
  }

  function boot() {
    injectCss();
    build().catch(function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 1200);
})();
