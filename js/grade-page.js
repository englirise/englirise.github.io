/* صفحة صف واحدة (/grade/<slug>/): الاسم والسعر والمنهج وعينة مجانية وزرار اشتراك.
   الصفحة بتقرا الصف من اللينك، والبيانات كلها من نفس مصادر المنصة العامة
   (public_curriculum + public_pricing + unit_titles) — مفيش أي محتوى محمي هنا.
   لو الصف من غير دروس، بتظهر رسالة قصيرة مفهومة وزرار واتساب بدل صفحة فاضية. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var root = document.getElementById("gp-root");
  if (!root || !G) return;

  var slug = G.slugFromPath();
  var g = G.bySlug(slug);
  /* الأدمن مش بيدفع ولا بيشترك: بيشوف المحتوى على طول، فمفيش أسعار ولا زرار
     اشتراك في صفحته. بنسأل am_i_admin بالتوكن المحفوظ (الصفحة مش بتحمّل
     مكتبة سوبابيز، بس الجلسة موجودة في localStorage). */
  var isAdmin = false;
  function adminCheck() {
    var tok = null;
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      var s2 = raw ? JSON.parse(raw) : null;
      tok = s2 && (s2.access_token || (s2.currentSession && s2.currentSession.access_token));
    } catch (e) {}
    if (!tok) return Promise.resolve(false);
    return fetch("https://muylazfwejossqxfxgis.supabase.co/rest/v1/rpc/am_i_admin", {
      method: "POST",
      headers: { apikey: "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp", Authorization: "Bearer " + tok, "Content-Type": "application/json" },
      body: "{}"
    }).then(function (r) { return r.ok ? r.json() : false; }).then(function (v) { return v === true; }).catch(function () { return false; });
  }

  var FALLBACK_FEATS = [
    "شرح فيديو لكل درس في المنهج",
    "ملزمة PDF لكل درس",
    "امتحان على كل وحدة بتصحيح فوري",
    "متابعة تقدمك ودرجاتك من حسابك"
  ];

  /* جمع عربي صحيح: 1 مفرد، 2 مثنى، 3-10 جمع، 11+ مفرد منصوب */
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function waMsg() {
    return "السلام عليكم، عايز أعرف تفاصيل كورس إنجليزي " + (g ? g.name : "") + " على منصة Englirise.";
  }

  function notFound() {
    root.textContent = "";
    var back = el("a", "gp-back", "← الرئيسية");
    back.href = "/";
    root.appendChild(back);
    var sec = el("section", "gp-sec");
    sec.appendChild(el("h1", "gp-notfound-title", "الصفحة مش موجودة"));
    sec.appendChild(el("p", "gp-sample-note", "اللينك ده مش صح. ارجع للرئيسية واختار مرحلتك وصفّك من جديد."));
    var a = el("a", "gp-btn", "ارجع للرئيسية");
    a.href = "/";
    a.style.background = "var(--brand-600,#0A93A6)";
    a.style.color = "#fff";
    a.style.marginTop = "12px";
    sec.appendChild(a);
    root.appendChild(sec);
  }

  function priceRow(prices) {
    var want = [["month1", "الشهر"], ["term1", "الترم"], ["year", "السنة"]];
    var map = {};
    (prices || []).forEach(function (p) { if (p && p.slug) map[p.slug] = p; });
    var row = el("div", "gp-price");
    var used = 0;
    want.forEach(function (w) {
      var p = map[w[0]];
      if (!p || !p.price_text) return;
      used++;
      var s = el("span");
      s.appendChild(document.createTextNode(w[1] + " "));
      s.appendChild(el("b", null, p.price_text));
      row.appendChild(s);
    });
    if (!used) return null;
    return row;
  }

  function chips(d) {
    var wrap = el("div", "gp-chips");
    var lessons = Number(d && d.lessons) || 0;
    var units = d && Array.isArray(d.units) ? d.units.length : 0;
    if (lessons > 0) {
      wrap.appendChild(el("span", "gp-chip", lessons + " " + plural(lessons, "درس", "درسان", "دروس", "درس") + " على المنصة"));
      if (units > 0) wrap.appendChild(el("span", "gp-chip", "وحدات فيها دروس: " + units));
    } else {
      wrap.appendChild(el("span", "gp-chip", "المحتوى بيتحضّر"));
    }
    wrap.appendChild(el("span", "gp-chip", "امتحان على كل وحدة"));
    return wrap;
  }

  function hero(d, prices, hasContent) {
    /* صفحة الصف: العنوان + سطر واحد + أرقام + زرار. مفيش شيب المرحلة فوق
       العنوان (كان تكرار لاسم المرحلة) ولا باراجراف شرح. */
    var sec = el("section", "gp-hero");
    sec.appendChild(el("h1", "gp-title", "إنجليزي " + g.name));
    sec.appendChild(el("p", "gp-tag", G.tag(g)));
    sec.appendChild(chips(d));
    if (isAdmin) {
      /* الأدمن: مفيش أسعار ولا اشتراك — زرار واحد يفتح الكورس. */
      var ctaA = el("div", "gp-cta");
      var openA = el("a", "gp-btn", "افتح الكورس");
      openA.href = "/course.html?grade=" + encodeURIComponent(g.grade);
      ctaA.appendChild(openA);
      sec.appendChild(ctaA);
      return sec;
    }
    var pr = priceRow(prices);
    if (pr) sec.appendChild(pr);
    var cta = el("div", "gp-cta");
    var wa = el("a", "gp-btn", hasContent ? "اشترك — كلّم مستر كريم" : "كلّم مستر كريم على واتساب");
    wa.href = G.wa(waMsg());
    wa.target = "_blank";
    wa.rel = "noopener";
    cta.appendChild(wa);
    if (hasContent) {
      var ex = el("a", "gp-btn ghost", "استكشف المنهج");
      ex.href = "/course.html?grade=" + encodeURIComponent(g.grade);
      cta.appendChild(ex);
    }
    var grp = G.group(g);
    if (grp) {
      var gj = el("a", "gp-btn ghost", "جروب واتساب الصف");
      gj.href = grp;
      gj.target = "_blank";
      gj.rel = "noopener";
      cta.appendChild(gj);
    }
    if (g.signup && hasContent) {
      var su = el("a", "gp-btn ghost", "ابدأ التسجيل");
      su.href = "/login.html?grade=" + encodeURIComponent(g.grade) + "&signup=1";
      cta.appendChild(su);
    }
    sec.appendChild(cta);
    return sec;
  }

  /* الوحدات مقسومة على ترمين زي المنهج: كل ترم 6 وحدات، فالترم الأول = 1-6
     والترم الثاني = من 7 وطالع. أي وحدة من غير رقم مفهوم بتتحط في «وحدات تانية». */
  function unitList(d, titles) {
    var sec = el("section", "gp-sec");
    sec.appendChild(el("h2", null, "المنهج"));
    var names = {};
    (titles || []).forEach(function (t) { if (t && t.unit) names[Number(t.unit)] = t.title; });
    var units = (d && Array.isArray(d.units)) ? d.units.slice() : [];
    units.sort(function (a, b) { return (Number(a.u) || 0) - (Number(b.u) || 0); });
    var t1 = [], t2 = [], other = [];
    units.forEach(function (u) {
      var n = Number(u.u);
      if (!n || isNaN(n) || n < 1) other.push(u);
      else if (n <= 6) t1.push(u);
      else t2.push(u);
    });
    function block(label, arr) {
      if (!arr.length) return;
      sec.appendChild(el("h3", "gp-term", label));
      var ul = el("ul", "gp-units");
      arr.forEach(function (u) {
        var li = el("li", "gp-unit");
        li.appendChild(el("span", "gp-unum", String(u.u || "•")));
        li.appendChild(el("span", "gp-uname", names[Number(u.u)] || (u.u ? ("الوحدة " + u.u) : "دروس من غير وحدة")));
        var n = Array.isArray(u.lessons) ? u.lessons.length : 0;
        li.appendChild(el("span", "gp-ucount", n + " " + plural(n, "درس", "درسان", "دروس", "درس")));
        ul.appendChild(li);
      });
      sec.appendChild(ul);
    }
    if (!G.termHidden(g, 1)) block("الترم الأول", t1);
    if (!G.termHidden(g, 2)) block("الترم الثاني", t2);
    block("وحدات تانية", other);
    if (!units.length) return null;
    return sec;
  }

  function sample(d) {
    var f = d && d.first;
    if (!f || !f.title) return null;
    var sec = el("section", "gp-sec gp-sample");
    sec.appendChild(el("h2", null, "عينة مجانية"));
    sec.appendChild(el("div", "gp-sample-title", f.title));
    sec.appendChild(el("p", "gp-sample-note", "ده أول درس في الصف — اتفرج عليه قبل ما تشترك، وشوف طريقة الشرح."));
    if (f.video) {
      var a = el("a", "gp-btn", "اتفرج على الدرس الأول");
      a.href = f.video;
      a.target = "_blank";
      a.rel = "noopener";
      sec.appendChild(a);
    }
    return sec;
  }

  function features(prices) {
    var sec = el("section", "gp-sec");
    sec.appendChild(el("h2", null, "إيه اللي جواه؟"));
    var feats = FALLBACK_FEATS;
    (prices || []).forEach(function (p) {
      if (p && p.slug === "term1" && Array.isArray(p.features) && p.features.length) feats = p.features;
    });
    var ul = el("ul", "gp-feats");
    feats.forEach(function (f) { ul.appendChild(el("li", null, f)); });
    sec.appendChild(ul);
    return sec;
  }

  /* الصف الفاضي: رسالة قصيرة مفهومة بس — زرار الواتساب موجود فوق في أول الصفحة،
     فمفيش زرارين لنفس الحاجة. */
  function emptyBlock() {
    var sec = el("section", "gp-sec");
    var box = el("div", "gp-empty");
    box.appendChild(el("p", null, "دروس " + g.name + " بتنزل قريب — كلّم مستر كريم تعرف الميعاد."));
    sec.appendChild(box);
    return sec;
  }

  function noteEl() {
    return el("p", "gp-note", "الاشتراك بيتفعّل بعد التأكيد مع مستر كريم.");
  }

  function render(d, prices, titles) {
    var lessons = Number(d && d.lessons) || 0;
    root.textContent = "";
    var back = el("a", "gp-back", "← الرئيسية");
    back.href = "/";
    root.appendChild(back);
    root.appendChild(hero(d, prices, lessons > 0));
    if (lessons > 0) {
      var u = unitList(d, titles);
      if (u) root.appendChild(u);
      var s = sample(d);
      if (s) root.appendChild(s);
    } else {
      root.appendChild(emptyBlock());
    }
    /* قايمة «إيه اللي جواه؟» بالـ✓ اتشالت: الصفحة بتقول العنوان والأرقام
       والزرار، والتفاصيل في صفحة الأسعار. */
    root.appendChild(noteEl());
  }

  /* ---------- الرسم الفوري ----------
     الصفحة كانت فاضية («جاري التحميل…») لحد ما الشبكة ترد. دلوقتي:
     ١) لو فيه نسخة محفوظة من آخر رسم ناجح لنفس الصف، بتتعرض على طول كما هي.
     ٢) لو مفيش، بيتعرض هيكل ثابت من الكتالوج (العنوان والمرحلة والوصف وزرار
        «استكشف المنهج») — من غير أي طلب شبكة.
     الرسم الحقيقي بعد كده بياخد مكانه في نفس المكان، فمفيش صفحة فاضية أبدًا. */
  var SNAP_KEY = "grade:" + slug;

  function snapRestore() {
    try {
      var c = window.EngVC && window.EngVC.get(SNAP_KEY);
      if (!c || !c.d || !c.d.html) return false;
      root.innerHTML = c.d.html;
      return true;
    } catch (e) { return false; }
  }

  function snapSave() {
    try { if (window.EngVC) window.EngVC.set(SNAP_KEY, { html: root.innerHTML }); } catch (e) {}
  }

  function paintShell() {
    root.textContent = "";
    var back = el("a", "gp-back", "← الرئيسية");
    back.href = "/";
    root.appendChild(back);
    var sec = el("section", "gp-hero");
    sec.appendChild(el("h1", "gp-title", "إنجليزي " + g.name));
    sec.appendChild(el("p", "gp-tag", G.tag(g)));
    var cta = el("div", "gp-cta");
    var ex = el("a", "gp-btn ghost", "استكشف المنهج");
    ex.href = "/course.html?grade=" + encodeURIComponent(g.grade);
    cta.appendChild(ex);
    sec.appendChild(cta);
    root.appendChild(sec);
  }

  function start() {
    if (!g) { notFound(); return; }
    var pre = root.getAttribute("data-pre") === "1";
    if (!pre && !snapRestore()) paintShell();
    Promise.all([adminCheck(), G.load()]).then(function (a) {
      isAdmin = !!a[0];
      return Promise.all([G.curriculum(g.grade), G.pricing(), G.unitTitles(g.grade)]);
    }).then(function (res) {
      render(res[0] || {}, res[1] || [], res[2] || []);
      snapSave();
    }).catch(function () {
      render({}, [], []);
      snapSave();
    });
  }

  start();
})();
