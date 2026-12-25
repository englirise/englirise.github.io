/* كتالوج المراحل والصفوف — مصدر واحد لأسماء الصفوف ولينكاتها ونصوصها.
   بيستخدمه الرئيسية (طبقة اختيار المرحلة) وصفحات الصفوف ولوحة التحكم.
   الترتيب والإظهار ونصوص كل صف بتتحفظ في site_images:
     grade.cfg  = JSON {order:[slug…], hidden:[slug…], stages:{prep:1|0, sec:1|0}}
     text.gradepage.<slug>.tag / .note = نص الصفحة اللي كريم بيعدّله من اللوحة
   لو مفيش حاجة محفوظة، اللي في الكود ده هو الأصل. */
(function () {
  "use strict";
  var API = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var WA_DEFAULT = "201558582141";

  var STAGES = [
    { id: "prep", name: "المرحلة الإعدادية", note: "من أولى إعدادي لتالتة إعدادي", icon: "🏫" },
    { id: "sec", name: "المرحلة الثانوية", note: "من أولى ثانوي لتالتة ثانوي", icon: "📚" }
  ];

  /* signup:false يعني الصف لسه مش في فورم التسجيل، فالزرار الأساسي بيبقى واتساب. */
  var GRADES = [
    { slug: "first-prep", grade: "grade7", stage: "prep", name: "أولى إعدادي", eyebrow: "الصف الأول الإعدادي",
      tag: "تأسيس من الأول: قواعد وكلمات وقراءة بشرح مبسّط، خطوة ورا خطوة.", signup: false },
    { slug: "second-prep", grade: "grade8", stage: "prep", name: "تانية إعدادي", eyebrow: "الصف الثاني الإعدادي",
      tag: "قواعد وقراءة وكتابة على منهج تانية إعدادي، بشرح واضح وتدريبات.", signup: false },
    { slug: "third-prep", grade: "grade9", stage: "prep", name: "تالتة إعدادي", eyebrow: "الصف الثالث الإعدادي",
      tag: "تأسيس قوي قبل الثانوي: قواعد وقراءة وقصة، شرح كامل بالفيديو.", signup: true },
    { slug: "first-secondary", grade: "grade10", stage: "sec", name: "أولى ثانوي", eyebrow: "الصف الأول الثانوي",
      tag: "أساس قوي في القواعد والقراءة والكتابة.", signup: true },
    { slug: "second-secondary", grade: "grade11", stage: "sec", name: "تانية ثانوي", eyebrow: "الصف الثاني الثانوي",
      tag: "قواعد متقدمة وكتابة بمستوى الامتحان.", signup: true },
    { slug: "third-secondary", grade: "grade12", stage: "sec", name: "تالتة ثانوي", eyebrow: "الصف الثالث الثانوي",
      tag: "مراجعة شاملة وتدريب مكثف على نظام الامتحان.", signup: true },
    { slug: "third-secondary-azhar", grade: "azhar3", stage: "sec", name: "ثالثة ثانوي أزهر", eyebrow: "الصف الثالث الثانوي — أزهر",
      tag: "مراجعة كلمات المنهج وليلة الامتحان على منهج الأزهر.", signup: true }
  ];

  var state = {
    cfg: { order: [], hidden: [], stages: { prep: 1, sec: 1 }, stageOrder: [] },
    wa: WA_DEFAULT,
    texts: {},
    stageTexts: {},
    loaded: null
  };

  function get(url) {
    /* no-store: إعدادات المراحل لازم تبان فورًا بعد ما كريم يحفظ، من غير ما
       المتصفح يرجّع نسخة قديمة من الكاش. */
    return fetch(url, { cache: "no-store", headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function rpc(name, body) {
    return fetch(API + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function parseRows(rows) {
    var cfg = { order: [], hidden: [], stages: { prep: 1, sec: 1 }, stageOrder: [] };
    (rows || []).forEach(function (r) {
      if (!r || !r.key) return;
      if (r.key === "grade.cfg") {
        try {
          var v = JSON.parse(r.url || "{}");
          if (v && typeof v === "object") {
            if (Array.isArray(v.order)) cfg.order = v.order;
            if (Array.isArray(v.hidden)) cfg.hidden = v.hidden;
            if (v.stages) { cfg.stages.prep = v.stages.prep ? 1 : 0; cfg.stages.sec = v.stages.sec ? 1 : 0; }
            if (Array.isArray(v.stageOrder)) cfg.stageOrder = v.stageOrder;
          }
        } catch (e) {}
      } else if (r.key === "text.contact.whatsapp") {
        var n = String(r.url || "").replace(/[^0-9]/g, "");
        if (n.length > 7) state.wa = n;
      } else if (String(r.key).indexOf("text.gradepage.") === 0) {
        state.texts[String(r.key).slice("text.gradepage.".length)] = r.url;
      } else if (String(r.key).indexOf("text.gradestage.") === 0) {
        state.stageTexts[String(r.key).slice("text.gradestage.".length)] = r.url;
      }
    });
    state.cfg = cfg;
  }

  /* كل مفتاح بطلبه لوحده: فلتر in.(...) بيرجع فاضي في المتصفح لما القيمة فيها نقطة. */
  function load() {
    if (state.loaded) return state.loaded;
    var urls = [
      API + "/rest/v1/site_images?select=key,url&key=eq.grade.cfg&order=key",
      API + "/rest/v1/site_images?select=key,url&key=eq.text.contact.whatsapp&order=key",
      API + "/rest/v1/site_images?select=key,url&key=like.text.gradepage.*",
      API + "/rest/v1/site_images?select=key,url&key=like.text.gradestage.*"
    ];
    state.loaded = Promise.all(urls.map(get)).then(function (res) {
      var rows = [];
      res.forEach(function (r) { if (Array.isArray(r)) rows = rows.concat(r); });
      parseRows(rows);
      return state.cfg;
    });
    return state.loaded;
  }

  function bySlug(slug) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].slug === slug) return GRADES[i];
    return null;
  }
  function byGrade(grade) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].grade === grade) return GRADES[i];
    return null;
  }
  function ordered() {
    var list = GRADES.slice(), o = state.cfg.order || [];
    if (o.length) {
      list.sort(function (a, b) {
        var ia = o.indexOf(a.slug), ib = o.indexOf(b.slug);
        if (ia < 0) ia = 999; if (ib < 0) ib = 999;
        return ia - ib;
      });
    }
    return list;
  }
  function stages() {
    var list = STAGES.filter(function (s) { return state.cfg.stages[s.id]; });
    var o = state.cfg.stageOrder || [];
    if (o.length) {
      list.sort(function (a, b) {
        var ia = o.indexOf(a.id), ib = o.indexOf(b.id);
        if (ia < 0) ia = 99; if (ib < 0) ib = 99;
        return ia - ib;
      });
    }
    return list;
  }
  function stageImage(id) { return state.stageTexts[id + ".img"] || ""; }
  function stageUrl(id) { return "/stage/" + (id === "sec" ? "secondary" : "prep") + "/"; }
  /* نفس القايمة من غير ما نستنى إعدادات الشبكة — عشان الكروت ترسم فورًا. */
  function gradesStatic(stageId) {
    return GRADES.filter(function (g) { return !stageId || g.stage === stageId; });
  }
  function grades(stageId) {
    var hid = state.cfg.hidden || [];
    return ordered().filter(function (g) {
      return (!stageId || g.stage === stageId) && hid.indexOf(g.slug) < 0;
    });
  }
  function stageName(id) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i].name;
    return "";
  }
  function tag(g) { return state.texts[g.slug + ".tag"] || g.tag; }
  function note(g) { return state.texts[g.slug + ".note"] || ""; }
  /* صورة كارت الصف في صفحة المرحلة — بتترفع من «المراحل والصفوف» في اللوحة. */
  function gradeImage(slug) { return state.texts[slug + ".img"] || ""; }
  /* لينك جروب واتساب الصف — بيتحدد من لوحة الأدمن، ولو مش محدد مابيظهرش. */
  function group(g) { return state.texts[g.slug + ".group"] || ""; }
  /* الترم بيتخفي من «المراحل والصفوف»: text.gradepage.<slug>.term1/.term2 = "0".
     مفيش مفتاح = ظاهر. */
  function termHidden(g, n) { return state.texts[g.slug + ".term" + n] === "0"; }
  function wa(msg) {
    return "https://wa.me/" + state.wa + "?text=" + encodeURIComponent(msg || "").replace(/%20/g, "+");
  }
  function url(slug) { return "/grade/" + slug + "/"; }
  function slugFromPath() {
    var parts = location.pathname.split("/").filter(Boolean);
    var i = parts.indexOf("grade");
    var s = i >= 0 ? parts[i + 1] : parts[parts.length - 1];
    return String(s || "").toLowerCase();
  }
  function curriculum(grade) { return rpc("public_curriculum", { p_grade: grade }); }
  function pricing() { return rpc("public_pricing", {}); }
  function unitTitles(grade) {
    return get(API + "/rest/v1/unit_titles?select=grade,unit,title&grade=eq." + encodeURIComponent(grade) + "&order=unit");
  }

  window.EGGrade = {
    STAGES: STAGES, GRADES: GRADES, state: state,
    load: load, stages: stages, grades: grades, gradesStatic: gradesStatic, gradeImage: gradeImage, allGrades: ordered,
    stageImage: stageImage, stageUrl: stageUrl,
    bySlug: bySlug, byGrade: byGrade, stageName: stageName,
    tag: tag, note: note, group: group, termHidden: termHidden, wa: wa, url: url, slugFromPath: slugFromPath,
    curriculum: curriculum, pricing: pricing, unitTitles: unitTitles, rpc: rpc
  };
})();
