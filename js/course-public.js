/* صفحة عرض كورس عامة: بتقرا اسمها من اللينك (/course/g12m3/) وبتعرض
   اسم الكورس والشهر والسعر واللي شامل بس — مفيش أي محتوى محمي ولا بيانات طلبة. */
(function () {
  var B = "https://muylazfwejossqxfxgis.supabase.co";
  var K = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
  var GRADES = { g10: { grade: "grade10", label: "أولى ثانوي" }, g11: { grade: "grade11", label: "تانية ثانوي" }, g12: { grade: "grade12", label: "تالتة ثانوي" } };

  function slugFromPath() {
    var q = new URLSearchParams(location.search).get("c");
    if (q) return q.toLowerCase();
    var parts = location.pathname.split("/").filter(Boolean);
    var i = parts.indexOf("course");
    var s = i >= 0 ? parts[i + 1] : parts[parts.length - 1];
    return String(s || "").toLowerCase();
  }

  function parseSlug(slug) {
    if (slug === "skills") return { track: "skills", grade: "skills", month: 0, label: "مهارات اللغة" };
    var m = /^(g10|g11|g12)m([1-3])$/.exec(slug);
    if (!m) return null;
    var g = GRADES[m[1]];
    return { track: m[1], grade: g.grade, month: Number(m[2]), label: g.label };
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function applyTheme() {
    try {
      var t = localStorage.getItem("theme");
      if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    } catch (e) {}
  }

  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ apikey: K, "Content-Type": "application/json" }, opts.headers || {});
    return fetch(B + path, opts).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function session() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var s = JSON.parse(raw);
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }

  function render(root, ctx, course, plan, hasSession) {
    var card = el("div", "cp-card");
    var cover = document.createElement("img");
    cover.className = "cp-cover";
    cover.alt = "";
    cover.loading = "eager";
    cover.src = (course && course.cover_url) || "/assets/7-cover-1.webp";
    cover.onerror = function () { cover.src = "/assets/7-cover-1.webp"; };
    card.appendChild(cover);

    var body = el("div", "cp-body");
    body.appendChild(el("span", "cp-eyebrow", ctx.track === "skills" ? "مسار المهارات" : "كورس " + ctx.label));
    body.appendChild(el("h1", "cp-title", ctx.track === "skills" ? "مهارات اللغة" : (MONTHS[ctx.month - 1] + " — " + ctx.label)));
    body.appendChild(el("p", "cp-sub", ctx.track === "skills"
      ? "مسار مستقل عن المنهج: استماع وقراءة وكتابة ومحادثة."
      : "الوحدتان " + (ctx.month * 2 - 1) + " و" + (ctx.month * 2) + " من منهج " + ctx.label + "."));

    if (plan && plan.price_text) {
      var pr = el("div", "cp-price", plan.price_text);
      pr.appendChild(el("small", null, "للشهر"));
      body.appendChild(pr);
      /* مفيش سطر وصف تاني تحت السعر: سطر الوحدات فوق كفاية ومش عايزين تكرار */

    }

    var inc = el("div", "cp-inc");
    inc.appendChild(el("h2", null, "يشمل:"));
    var ul = el("ul");
    var feats = (plan && plan.features && plan.features.length) ? plan.features : [
      "شرح فيديو لكل درس في الوحدتين",
      "ملزمة PDF لكل درس",
      "امتحانات على المنهج بتصحيح فوري",
      "متابعة تقدمك من حسابك"
    ];
    feats.forEach(function (f) { ul.appendChild(el("li", null, f)); });
    inc.appendChild(ul);
    body.appendChild(inc);

    /* الزرار الأساسي بيودي على إنشاء فاتورة (أو تسجيل الدخول الأول لو مش داخل).
       «افتح الكورس» جنبه للطالب اللي اشتراكه شغال — والمحتوى نفسه محمي في course.html. */
    var invHref = "/invoice.html?grade=" + ctx.grade + (ctx.month ? "&month=" + ctx.month : "&month=1");
    var cta = el("a", "cp-cta", hasSession ? "اشترك — إنشاء فاتورة" : "سجل واشترك");
    cta.href = hasSession ? invHref : ("/login.html?next=" + encodeURIComponent(invHref));
    body.appendChild(cta);
    if (hasSession) {
      var open = el("a", "cp-alt", "اشتراكي شغال — افتح الكورس");
      open.href = "/course.html?grade=" + ctx.grade.replace("grade", "") + (ctx.month ? "&month=" + ctx.month : "");
      body.appendChild(open);
    }

    var alt = el("a", "cp-alt", "شوف كل الكورسات والأسعار");
    alt.href = "https://wa.me/201558582141";
    alt.target = "_blank";
    alt.rel = "noopener";
    body.appendChild(alt);

    body.appendChild(el("p", "cp-note", "الدفع والتفعيل بيتم مع مستر كريم. الاشتراك بيتفتح على حسابك بعد التأكيد."));
    card.appendChild(body);

    root.innerHTML = "";
    var back = el("a", "cp-back", "← الرئيسية");
    back.href = "/";
    root.appendChild(back);
    root.appendChild(card);
  }

  function fail(root) {
    root.innerHTML = "";
    var card = el("div", "cp-card");
    var body = el("div", "cp-body");
    body.appendChild(el("h1", "cp-title", "الكورس مش موجود"));
    body.appendChild(el("p", "cp-sub", "اللينك ده مش صح أو الكورس اتشال."));
    var a = el("a", "cp-cta", "شوف كل الكورسات");
    a.href = "courses.html";
    body.appendChild(a);
    card.appendChild(body);
    root.appendChild(card);
  }

  function start() {
    applyTheme();
    var root = document.getElementById("cp-root");
    if (!root) return;
    var slug = slugFromPath();
    var ctx = parseSlug(slug);
    if (!ctx) return fail(root);
    var s = session();
    var planSlug = ctx.month === 1 ? "month1" : ctx.month === 2 ? "month2" : ctx.month === 3 ? "month3" : "month1";
    Promise.all([
      api("/rest/v1/courses?select=title,grade,cover_url,description&published=eq.true&grade=eq." + ctx.grade),
      api("/rest/v1/rpc/public_pricing", { method: "POST", body: "{}" })
    ]).then(function (res) {
      var course = res[0] && res[0][0] ? res[0][0] : null;
      var rows = res[1] || [];
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = []; } }
      var plan = null;
      for (var i = 0; i < rows.length; i++) { if (rows[i] && rows[i].slug === planSlug) { plan = rows[i]; break; } }
      if (!plan) { for (var j = 0; j < rows.length; j++) { if (rows[j] && rows[j].slug === "month1") { plan = rows[j]; break; } } }
      render(root, ctx, course, plan, !!s);
      document.title = (ctx.track === "skills" ? "مهارات اللغة" : MONTHS[ctx.month - 1] + " — " + ctx.label) + " | Englirise";
    }).catch(function () { fail(root); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

/* عدّاد الزيارات: الصفحات اللي بتحمّل السكربت ده مالهاش وسم مباشر للعدّاد،
   فبنحمّله من هنا مرة واحدة (الجارد في analytics.js بيمنع التكرار). */
(function () {
  if (window.__engPV) return;
  if (document.querySelector('script[src*="analytics.js"]')) return;
  var s = document.createElement("script");
  s.src = "/js/analytics.js";
  s.async = true;
  document.head.appendChild(s);
})();
