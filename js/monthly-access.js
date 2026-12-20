/* Englirise monthly subscriptions.
   One card per month = the two units of that month: a cover image, the month
   name, the student's subscription state, the subscription price, and the unit
   lessons inside. The card content (image, title, short line, price) is
   editable from the admin panel and stored in the pricing_plans rows
   month1..month3 (body = JSON with image / normal).
   The lesson gate stays server-side and is off until the course flag
   monthly_access_enabled is turned on. */
(function () {
  "use strict";
  if (window.__engliriseMonthlyAccessUI) return;
  window.__engliriseMonthlyAccessUI = true;

  var MONTHS = [
    { no: 1, slug: "month1", title: "الشهر الأول", units: [1, 2], cover: "assets/7-cover-1.webp" },
    { no: 2, slug: "month2", title: "الشهر الثاني", units: [3, 4], cover: "assets/8-cover-2.webp" },
    { no: 3, slug: "month3", title: "الشهر الثالث", units: [5, 6], cover: "assets/9-cover-3.webp" }
  ];
  /* السعر بتيجي من الباقات في اللوحة؛ مفيش سعر مكتوب في الكود. */
  var DEFAULTS = { normal: "" };
  var WHATSAPP = "https://wa.me/201558582141";
  function tx(k, f) { try { return (window.engText && window.engText(k)) || f; } catch (e) { return f; } }
  var GRADE_LABEL = { grade10: tx("grade.grade10", "أولى ثانوي"), grade11: tx("grade.grade11", "تانية ثانوي"), grade12: tx("grade.grade12", "تالتة ثانوي") };

  var CFG = {};
  var cfgPromise = null;
  var COURSE = null, coursePromise = null;
  var accessRows = [], lessons = [], doneIds = new Set();
  var authUser = null, isAdmin = false, loaded = false, dataReady = false, accessKnown = false, accessFailed = false;
  /* وصول كامل للكورس (اشتراك قديم/تفعيل يدوي) = كل الشهور مفتوحة فعلاً، فالشارة
     لازم تقول كده بدل «مش مفعّل» وهي شايفة المحتوى مفتوح. */
  var fullAccess = false, outlineRows = [];
  var decorateTimer = null, adminStarted = false, decorating = false;

  function client() { return window.__sb || null; }
  /* A slow or stuck request must never hide the cards: everything that reads
     data gives up after a few seconds and the cards render without it. */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = window.setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
      promise.then(function (v) { if (!done) { done = true; window.clearTimeout(timer); resolve(v); } })
        .catch(function () { if (!done) { done = true; window.clearTimeout(timer); resolve(null); } });
    });
  }
  function el(tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = String(value);
    return n;
  }
  function dateLabel(v) {
    if (!v) return "—";
    var d = new Date(v);
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }); }
    catch (e) { return d.toLocaleDateString(); }
  }
  function pageGrade() {
    var g = new URLSearchParams(location.search).get("grade");
    return g || "grade12";
  }
  function monthByNo(no) {
    for (var i = 0; i < MONTHS.length; i++) if (MONTHS[i].no === Number(no)) return MONTHS[i];
    return null;
  }
  /* صور أغلفة الشهور: بتترفع من تاب «الأسعار» وبتتحفظ في site_images بمفاتيح
     month1.cover / month2.cover / month3.cover. لو مفيش صورة مرفوعة، بنستخدم
     الصورة الأصلية اللي في الريبو. */
  var COVERS = {};
  function loadCovers() {
    var sb = client();
    if (!sb) return Promise.resolve();
    /* أغلفة الشهور بتتقرا من كذا مكان في نفس الصفحة: وعد واحد مشترك. */
    var shared = window.__engMonthCovers || (window.__engMonthCovers = withTimeout(sb.from("site_images").select("key,url").in("key", ["month1.cover", "month2.cover", "month3.cover"]), 6000));
    return shared
      .then(function (r) {
        if (!r || r.error) return;
        var got = false;
        (r.data || []).forEach(function (x) {
          var mm = /^month([1-3])\.cover$/.exec(x.key || "");
          if (mm && x.url) { COVERS["month" + mm[1]] = x.url; got = true; }
        });
        /* الكروت بتكون اترسمت قبل ما الصور توصل، فبنعيد الرسم بعد ما نستلمها. */
        if (got) { try { scheduleDecorate(); } catch (e) {} }
      }).catch(function () {});
  }
  function cfgFor(m) {
    var c = CFG[m.slug] || {};
    return {
      title: c.title || m.title,
      subtitle: c.subtitle || "",
      image: COVERS[m.slug] || c.image || m.cover,
      normal: c.normal || DEFAULTS.normal
    };
  }
  function parseBody(body) {
    if (!body) return {};
    var s = String(body).trim();
    if (s.charAt(0) !== "{") return { subtitle: s };
    try { return JSON.parse(s) || {}; } catch (e) { return {}; }
  }

  /* ---------- data ---------- */
  function loadConfig() {
    if (cfgPromise) return cfgPromise;
    var sb = client();
    if (!sb) return Promise.resolve({});
    cfgPromise = sb.rpc("public_pricing").then(function (r) {
      var rows = (!r.error && r.data) || [];
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = []; } }
      (rows || []).forEach(function (row) {
        if (!row || !row.slug || !/^month[1-3]$/.test(row.slug)) return;
        var body = parseBody(row.body);
        CFG[row.slug] = {
          title: row.title || "",
          subtitle: row.subtitle || body.subtitle || "",
          image: body.image || "",
          normal: body.normal || (row.price_text || "")
        };
      });
      return CFG;
    }).catch(function () { return {}; }).then(function (v) { cfgPromise = null; return v; });
    loadCovers();
    return cfgPromise;
  }
  function loadCourse() {
    if (COURSE) return Promise.resolve(COURSE);
    if (coursePromise) return coursePromise;
    var sb = client();
    if (!sb) return Promise.resolve(null);
    coursePromise = sb.from("courses").select("id,title,grade,monthly_access_enabled")
      .eq("grade", pageGrade()).eq("published", true).order("position").limit(1)
      .then(function (r) { COURSE = (!r.error && r.data && r.data[0]) ? r.data[0] : null; return COURSE; })
      .catch(function () { return null; })
      .then(function (v) { coursePromise = null; return v; });
    return coursePromise;
  }
  function loadStudentData() {
    var sb = client();
    if (!sb) return Promise.resolve();
    return withTimeout(sb.auth.getUser(), 6000).then(function (a) {
      authUser = a && a.data && a.data.user ? a.data.user : null;
      if (!authUser) return null;
      return withTimeout(sb.from("admins").select("user_id").eq("user_id", authUser.id).maybeSingle(), 6000)
        .then(function (r) { isAdmin = !!(r && !r.error && r.data); })
        .catch(function () { isAdmin = false; });
    }).catch(function () { authUser = null; }).then(function () {
      return withTimeout(loadCourse(), 6000);
    }).then(function (course) {
      if (!course) return null;
      var lessonsP = withTimeout(sb.from("lessons").select("id,unit,is_free").eq("course_id", course.id).eq("published", true), 8000)
        .then(function (r) { lessons = (r && !r.error && r.data) || lessons || []; })
        .catch(function () {});
      var accessP = authUser ? loadAccess(sb, course.id, 3) : Promise.resolve([]);
      var fullP = authUser
        ? withTimeout(sb.from("course_access").select("course_id").eq("course_id", course.id).maybeSingle(), 6000)
            .then(function (r) { fullAccess = !!(r && !r.error && r.data); })
            .catch(function () {})
        : Promise.resolve();
      /* عناوين وعدد دروس الكورس من دالة عامة (من غير محتوى): الطالب اللي مش مشترك
         يشوف الشكل والعدد زي الزائر، والمحتوى نفسه مقفول في الداتابيز. */
      var outlineP = authUser
        ? withTimeout(sb.rpc("course_outline", { p_grade: course.grade }), 6000).then(function (r) {
            outlineRows = (r && !r.error && r.data && r.data.lessons) || [];
          }).catch(function () { outlineRows = []; })
        : Promise.resolve();
      return Promise.all([accessP, lessonsP, fullP, outlineP]).then(function () {
        /* الدمج بعد ما قراءة الدروس تخلص، وإلا بتتكتب فوقها. */
        if (outlineRows.length) {
          var haveIds = {};
          (lessons || []).forEach(function (l) { haveIds[l.id] = true; });
          outlineRows.forEach(function (x) {
            if (!haveIds[x.id]) lessons.push({ id: x.id, unit: x.unit, is_free: !!x.is_free, outline: true });
          });
        }
        var ids = (lessons || []).map(function (l) { return l.id; });
        if (!authUser || !ids.length) return null;
        return withTimeout(sb.from("lesson_progress").select("lesson_id").eq("user_id", authUser.id).in("lesson_id", ids), 6000)
          .then(function (p) { if (p && !p.error) (p.data || []).forEach(function (x) { doneIds.add(x.lesson_id); }); })
          .catch(function () {});
      });
    }).catch(function () {}).then(function () {
      loaded = true; dataReady = true; scheduleDecorate();
      /* حرس أخير: لو التحقق من الاشتراك ما وصلش خلال 14 ثانية، الكروت تخرج من
         حالة الانتظار وتعرض «تعذّر التحقق» بدل ما تفضل معلّقة. */
      if (authUser && !accessKnown) {
        window.setTimeout(function () {
          if (!accessKnown) { accessKnown = true; accessFailed = true; scheduleDecorate(); }
        }, 14000);
      }
    });
  }
  /* The monthly badge is the one thing a paying student looks at: a single slow
     or failed read must never show "مش مفعّل" to someone whose month is open.
     A failed read is retried with a pause, and the cards redraw as soon as the
     answer arrives instead of keeping the answer the page started with. */
  function loadAccess(sb, courseId, tries) {
    return withTimeout(sb.rpc("my_month_access", { p_course_id: courseId }), 9000).then(function (r) {
      return r && !r.error ? (r.data || []) : null;
    }).catch(function () { return null; }).then(function (rows) {
      if (rows) { accessRows = rows; accessKnown = true; accessFailed = false; scheduleDecorate(); return rows; }
      if (tries <= 0) {
        /* الطلب فشل خالص. الكارت لازم يخرج من «جارٍ التحقق…» في كل الأحوال،
           ويعرض رسالة واضحة بدل ما يفضل معلّق للأبد. */
        accessKnown = true; accessFailed = true; scheduleDecorate();
        return accessRows || [];
      }
      var wait = [1400, 3000, 5000][Math.min(3 - tries, 2)];
      return new Promise(function (res) { window.setTimeout(res, wait); })
        .then(function () { return loadAccess(sb, courseId, tries - 1); });
    });
  }
  function statusFor(no) {
    if (isAdmin) return { kind: "admin", label: "وصول المدير" };
    if (!authUser) return { kind: "guest", label: "" };
    if (!accessKnown) return { kind: "pending", label: "جارٍ التحقق…" };
    if (accessFailed) return { kind: "error", label: "تعذّر التحقق" };
    if (fullAccess) return { kind: "full", label: t("course.month.fullBadge", "اشتراكك مفعّل") };
    var row = null;
    (accessRows || []).forEach(function (r) { if (Number(r.month_no) === Number(no)) row = r; });
    if (!row) return { kind: "none", label: t("course.month.noneBadge", "مش مشترك") };
    var now = Date.now();
    var start = new Date(row.starts_at).getTime();
    var end = new Date(row.expires_at).getTime();
    if (Number.isFinite(start) && start > now) return { kind: "scheduled", label: "لم يبدأ بعد", row: row };
    var active = !!row.is_active && Number.isFinite(end) && end > now;
    return { kind: active ? "active" : "expired", label: active ? "اشتراكك نشط" : "انتهى الاشتراك", row: row };
  }
  function monthProgress(m) {
    var ls = (lessons || []).filter(function (l) { return m.units.indexOf(Number(l.unit)) >= 0; });
    var done = ls.filter(function (l) { return doneIds.has(l.id); }).length;
    return { total: ls.length, done: done, pct: ls.length ? Math.round(done * 100 / ls.length) : 0 };
  }

  /* ---------- styles ---------- */
  function addStyles() {
    if (document.getElementById("eg-monthly-css")) return;
    var s = el("style");
    s.id = "eg-monthly-css";
    s.textContent = [
      ".eg-month-badge{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:99px;padding:4px 9px;font-size:.76rem;font-weight:700;white-space:nowrap}",
      ".eg-month-badge.active,.eg-month-badge.full{color:#16a34a;border-color:rgba(22,163,74,.4)}",
      ".eg-month-locked{color:#b45309}",
      "#app .cu-mhead{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:flex-start}",
      "#app .cu-minfo{flex:1 1 100%!important;min-width:0}",
      "#app .cu-mnames{display:block;min-width:0;white-space:normal;overflow-wrap:break-word;word-break:normal}",
      "#app .cu-mstatus{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:0 1 auto;max-width:100%}",
      "@media(max-width:430px){#app .cu-mhead{flex-direction:column;align-items:stretch}}",
      "#app .cu-mactions .cu-mopen{grid-column:1/-1;display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:46px;padding:0 18px;border-radius:12px;border:1px solid rgba(94,224,245,.45);background:transparent;color:inherit;opacity:1;text-decoration:none;font-weight:800;font-size:.9rem}",
      ":root[data-theme=light] #app .cu-mactions .cu-mopen{border-color:#c9dde8;color:#0f2130}",
      ".cu-month .cu-body,.cu-month.open .cu-body{display:none}",
      ".eg-month-badge.admin{color:#2563eb;border-color:rgba(37,99,235,.4)}",
      ".eg-month-badge.expired{color:#d97706;border-color:rgba(217,119,6,.4)}",
      ".eg-month-badge.scheduled{color:#2563eb;border-color:rgba(37,99,235,.4)}",
      ".eg-month-badge.none{color:var(--muted)}",
      ".eg-month-badge.pending{color:var(--muted);border-style:dashed}",
      ".eg-month-note{font-size:.78rem;color:var(--muted);margin:2px 0 0;line-height:1.6}",
      ".eg-month-pick{display:grid;gap:8px;margin:0 0 8px}",
      ".eg-month-opt{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:rgba(9,20,31,.35);cursor:pointer;min-height:46px}",
      ".eg-month-opt.on{border-color:rgba(94,224,245,.65);background:rgba(34,184,207,.12)}",
      ".eg-month-opt b{margin-inline-start:auto;font-size:.95rem;color:#BFEFFA}",
      ".eg-month-opt.solo b{margin-inline:auto;font-size:1.05rem}",
      ".eg-month-opt input{accent-color:#22B8CF;width:18px;height:18px;margin:0}",
      ":root[data-theme=light] .eg-month-opt{background:#fff}",
      
      
      
      ".eg-monthly-admin{margin:14px 0;padding:15px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}",
      ".eg-monthly-admin h5{margin:0 0 6px;font-size:1rem}",
      ".eg-monthly-admin h6{margin:14px 0 6px;font-size:.94rem}",
      ".eg-monthly-admin p{color:var(--muted);font-size:.85rem;line-height:1.6}",
      ".eg-monthly-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}",
      ".eg-monthly-stat{border:1px solid var(--line);border-radius:11px;padding:10px;background:var(--bg);min-width:0}",
      ".eg-monthly-stat strong{display:block;font-size:1.15rem;line-height:1.4}",
      ".eg-monthly-stat span{display:block;color:var(--muted);font-size:.78rem;line-height:1.45}",
      ".eg-monthly-state-note{padding:9px 11px;border-radius:9px;background:var(--bg);border:1px solid var(--line);font-size:.83rem;line-height:1.6}",
      ".eg-monthly-admin .eg-admin-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:10px 0}",
      ".eg-monthly-admin label{display:flex;flex-direction:column;gap:5px;font-size:.84rem}",
      ".eg-monthly-admin select,.eg-monthly-admin input{width:100%;min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:inherit}",
      ".eg-monthly-admin button{min-height:42px;border:1px solid var(--accent);border-radius:9px;padding:8px 14px;background:var(--accent);color:#08202b;font:inherit;font-weight:700;cursor:pointer}",
      ".eg-monthly-admin button:disabled{opacity:.55;cursor:wait}",
      ".eg-monthly-admin .eg-month-record{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line);font-size:.85rem}",
      ".eg-monthly-admin .eg-month-record button{min-height:34px;padding:5px 10px;background:transparent;color:var(--text);border-color:var(--line);font-size:.8rem}",
      ".eg-monthly-msg{min-height:1.4em;font-size:.84rem;color:var(--muted)}",
      ".eg-card-edit{border:1px solid var(--line);border-radius:12px;padding:11px;margin:10px 0;background:var(--bg)}",
      ".eg-card-edit .eg-ce-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0}",
      ".eg-card-edit .eg-ce-preview{display:flex;align-items:center;gap:9px;margin:8px 0;font-size:.78rem;color:var(--muted);overflow-wrap:anywhere}",
      ".eg-card-edit .eg-ce-preview img{width:78px;height:46px;object-fit:cover;border-radius:8px;border:1px solid var(--line);flex:0 0 auto}",
      "@media(max-width:720px){.eg-monthly-overview{grid-template-columns:repeat(2,minmax(0,1fr))}.eg-monthly-admin .eg-admin-row,.eg-card-edit .eg-ce-row{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(s);
  }

  /* ---------- month cards ---------- */
  function applyContent(card, m) {
    var cfg = cfgFor(m);
    var img = card.querySelector(".cu-mcover img");
    if (img && cfg.image && img.getAttribute("src") !== cfg.image) img.src = cfg.image;
    var over = card.querySelector(".cu-mtitle");
    if (over && cfg.title) over.textContent = cfg.title;
    var sub = card.querySelector(".cu-mnames");
    if (sub && cfg.subtitle) sub.textContent = cfg.subtitle;
  }
  function drawStatus(card, m) {
    var host = card.querySelector(".cu-mstatus");
    if (!host) return;
    var st = statusFor(m.no);
    host.replaceChildren();
    if (st.kind === "guest") return;
    host.appendChild(el("span", "eg-month-badge " + st.kind, st.label));
    if (st.kind === "active" && st.row) host.appendChild(el("span", "eg-month-note", "لحد " + dateLabel(st.row.expires_at)));
    var prog = monthProgress(m);
    if (prog.total) host.appendChild(el("span", "eg-month-note", prog.done + "/" + prog.total + " درس"));
  }
  /* One subscription option: just the price. No tier label next to it — a word
     like «عادي» makes students think there is a premium plan they are missing. */
  function pricePick(cfg) {
    var pick = el("div", "eg-month-pick");
    if (!cfg.normal) return pick;
    var row = el("div", "eg-month-opt on solo");
    row.appendChild(el("b", "", cfg.normal));
    pick.appendChild(row);
    return pick;
  }
  /* سطر «هتاخد إيه في الشهر ده» + معاينة أول درس مجاني، بيظهر لغير المشترك
     عشان يعرف قيمة الشهر قبل ما يدفع. النص من «نصوص الموقع» (course.month.*). */
  function t(key, fb) {
    try { if (window.engText) { var v = window.engText(key); if (v) return v; } } catch (e) {}
    return fb;
  }
  function monthLessons(m) {
    return (lessons || []).filter(function (l) { return m.units.indexOf(Number(l.unit)) >= 0; });
  }
  function monthWhat(m) {
    var n = monthLessons(m).length;
    if (!n) return "";
    return t("course.month.what", "هتاخد إيه في الشهر ده: {n} درس في الوحدتين {u1} و{u2} — شرح وملف لكل درس، تدريبات بتصحيح فوري، وامتحانات على المنهج.")
      .replace("{n}", n).replace("{u1}", m.units[0]).replace("{u2}", m.units[1]);
  }
  function monthPreview(host) {
    var free = (lessons || []).filter(function (l) { return l.is_free; })[0];
    if (!free) return;
    var a = el("a", "eg-month-preview", t("course.month.preview", "👀 اتفرج على درس مجاني من الكورس الأول"));
    a.href = "#l-" + free.id;
    host.appendChild(a);
  }
  function drawPlan(card, m) {
    var host = card.querySelector(".cu-mplan");
    if (!host) return;
    var cfg = cfgFor(m);
    var st = statusFor(m.no);
    var gradeName = GRADE_LABEL[pageGrade()] || "";
    host.replaceChildren(el("div", "cu-mchoose", "طريقة الاشتراك"));
    if (st.kind === "admin") {
      host.appendChild(el("p", "eg-month-note", "حساب المدير بيفتح كل الشهور من غير اشتراك."));
    } else if (st.kind === "full") {
      host.appendChild(el("p", "eg-month-note", t("course.month.fullNote", "الكورس كله مفتوح لك — الدروس والملفات والامتحانات.")));
      monthPreview(host);
    } else if (st.kind === "guest") {
      host.appendChild(el("p", "eg-month-note", "سجّل دخولك أو اعمل حساب عشان تشترك وتتابع تقدمك في الشهر ده."));
      var whatG = monthWhat(m);
      if (whatG) host.appendChild(el("p", "eg-month-note eg-month-what", whatG));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
    } else if (st.kind === "error") {
      host.appendChild(el("p", "eg-month-note", "مش قادرين نتحقق من اشتراكك دلوقتي — جرّب تحديث الصفحة أو اضغط «جرّب تاني»."));
      var whatErr = monthWhat(m);
      if (whatErr) host.appendChild(el("p", "eg-month-note eg-month-what", whatErr));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
      var retry = el("button", "", "جرّب تاني");
      retry.type = "button";
      retry.addEventListener("click", function () {
        accessKnown = false; accessFailed = false;
        host.replaceChildren(el("p", "eg-month-note", "بنتحقق من اشتراكك…"));
        if (COURSE) loadAccess(client(), COURSE.id, 2);
      });
      host.appendChild(retry);
    } else if (st.kind === "pending") {
      host.appendChild(el("p", "eg-month-note", "بنتحقق من اشتراكك في الشهر ده…"));
      host.appendChild(pricePick(cfg));
    } else if (st.kind === "active") {
      host.appendChild(el("p", "eg-month-note", "اشتراكك في " + cfg.title + " نشط لحد " + dateLabel(st.row.expires_at) + "."));
    } else {
      if (st.kind === "expired") host.appendChild(el("p", "eg-month-note", "اشتراكك في الشهر ده انتهى — تقدر تجدده."));
      host.appendChild(el("p", "eg-month-note eg-month-locked", t("course.month.locked", "اشتراكك في الشهر ده مش مفعّل — كلّم مستر كريم للتفعيل")));
      var what = monthWhat(m);
      if (what) host.appendChild(el("p", "eg-month-note eg-month-what", what));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
    }
    /* الشهر بقى له صفحة لوحده: الكارت بيفتح month.html بدل ما المحتوى يتفتح
       جواه. الزرار هنا لينك مباشر، والكارت كله بيفتح نفس الصفحة. */
    var monthHref = "month.html?grade=" + encodeURIComponent(pageGrade()) + "&month=" + m.no;
    var actions = el("div", "cu-mactions" + (st.kind === "active" || st.kind === "admin" ? " single" : ""));
    var more = el("a", "cu-mopen", t("course.month.open", "افتح الشهر"));
    more.href = monthHref;
    more.addEventListener("click", function (ev) { ev.stopPropagation(); });
    actions.appendChild(more);
    if (st.kind !== "active" && st.kind !== "admin" && st.kind !== "pending" && st.kind !== "full") {
      var price = cfg.normal;
      var msg = "أهلاً، عايز أشترك في " + cfg.title + " — الوحدتين " + m.units[0] + " و" + m.units[1] +
        (gradeName ? " (" + gradeName + ")" : "") + (price ? " — السعر " + price : "");
      var join = el("a", "cu-mjoin", st.kind === "guest" ? "سجّل دخولك واشترك" : t("course.month.subscribe", "اشترك الآن"));
      join.href = st.kind === "guest" ? "login.html" : WHATSAPP + "?text=" + encodeURIComponent(msg);
      join.target = "_blank";
      join.rel = "noopener";
      actions.appendChild(join);
    }
    host.appendChild(actions);
  }
  /* Decoration writes into the cards, and the observer watches the same subtree,
     so every card keeps a signature of what it was drawn with. Nothing is
     rewritten while the signature matches, which stops the redraw loop. */
  function signature(card, m) {
    var st = dataReady ? statusFor(m.no) : { kind: "pending", row: null };
    var prog = monthProgress(m);
    var cfg = cfgFor(m);
    return [m.no, st.kind, st.row ? st.row.expires_at : "", prog.done, prog.total,
      cfg.title, cfg.image, cfg.normal,
      card.classList.contains("open") ? "open" : "closed"].join("|");
  }
  function decorate() {
    if (decorating) return;
    decorating = true;
    try {
      var cards = document.querySelectorAll("#app .cu-month[data-cu-month]");
      for (var i = 0; i < cards.length; i++) {
        var m = monthByNo(cards[i].getAttribute("data-cu-month"));
        if (!m) continue;
        var sig = signature(cards[i], m);
        if (cards[i].getAttribute("data-eg-sig") === sig) continue;
        cards[i].setAttribute("data-eg-sig", sig);
        if (!cards[i].getAttribute("data-eg-href")) {
          cards[i].setAttribute("data-eg-href", "1");
          (function (card, no) {
            card.style.cursor = "pointer";
            card.addEventListener("click", function (ev) {
              if (ev.target.closest("a,button,input,select,textarea")) return;
              location.href = "month.html?grade=" + encodeURIComponent(pageGrade()) + "&month=" + no;
            });
          })(cards[i], m.no);
        }
        applyContent(cards[i], m);
        if (dataReady) drawStatus(cards[i], m);
        drawPlan(cards[i], m);
      }
    } finally {
      decorating = false;
    }
  }
  function scheduleDecorate() {
    if (decorateTimer) window.clearTimeout(decorateTimer);
    decorateTimer = window.setTimeout(function () { decorateTimer = null; decorate(); }, 120);
  }

  /* ---------- admin ---------- */
  function saveMonthCard(slug, payload, msg) {
    var sb = client();
    msg.textContent = "جارٍ الحفظ...";
    var row = {
      slug: slug, title: payload.title, subtitle: payload.subtitle,
      price_text: payload.normal, kind: "month",
      body: JSON.stringify({ image: payload.image, normal: payload.normal })
    };
    return sb.from("pricing_plans").upsert(row, { onConflict: "slug" }).then(function (r) {
      if (!r.error) return true;
      return sb.rpc("admin_set_month_card", {
        p_slug: slug, p_title: payload.title, p_subtitle: payload.subtitle,
        p_image: payload.image, p_normal: payload.normal
      }).then(function (r2) {
        if (r2.error) { msg.textContent = "مش حصل حفظ: " + (r2.error.message || r.error.message); return false; }
        var d = r2.data || {};
        if (d && d.ok === false) { msg.textContent = "مش حصل حفظ: " + (d.reason || "غير مسموح"); return false; }
        return true;
      });
    }).catch(function () { msg.textContent = "مش حصل حفظ: مشكلة اتصال."; return false; });
  }
  function cardEditor(msg) {
    var box = el("div");
    box.appendChild(el("h6", "", "بطاقات الشهور: الصورة والنصوص والسعر"));
    box.appendChild(el("p", "", "الصورة اللي فوق كل بطاقة، واسم الشهر، والسطر اللي تحته، وسعر الباقة. اللي تكتبه هنا هو اللي الطالب بيشوفه."));
    MONTHS.forEach(function (m) {
      var cfg = cfgFor(m);
      var card = el("div", "eg-card-edit");
      card.appendChild(el("h6", "", cfg.title + " — الوحدتين " + m.units[0] + " و" + m.units[1]));
      var prev = el("div", "eg-ce-preview");
      var img = document.createElement("img");
      img.src = cfg.image;
      img.alt = "";
      prev.appendChild(img);
      prev.appendChild(el("span", "", cfg.image));
      card.appendChild(prev);
      function field(labelText, value, type, placeholder) {
        var lab = el("label", "", labelText);
        var inp = document.createElement("input");
        inp.type = type || "text";
        inp.value = value || "";
        if (placeholder) inp.placeholder = placeholder;
        lab.appendChild(inp);
        return { lab: lab, inp: inp };
      }
      var fTitle = field("اسم الشهر", cfg.title);
      var fSub = field("سطر قصير تحت الاسم", cfg.subtitle);
      var row1 = el("div", "eg-ce-row");
      row1.append(fTitle.lab, fSub.lab);
      card.appendChild(row1);
      var fImg = field("رابط الصورة", cfg.image, "text", "https://…");
      var fFile = el("label", "", "أو ارفع صورة من جهازك");
      var fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fFile.appendChild(fileInput);
      var row2 = el("div", "eg-ce-row");
      row2.append(fImg.lab, fFile);
      card.appendChild(row2);
      var fNormal = field("سعر الباقة", cfg.normal);
      var row3 = el("div", "eg-ce-row");
      row3.append(fNormal.lab);
      card.appendChild(row3);
      var save = el("button", "", "حفظ " + cfg.title);
      save.type = "button";
      save.addEventListener("click", function () {
        var payload = {
          title: fTitle.inp.value.trim(), subtitle: fSub.inp.value.trim(), image: fImg.inp.value.trim(),
          normal: fNormal.inp.value.trim()
        };
        save.disabled = true;
        var upload = Promise.resolve(true);
        if (fileInput.files && fileInput.files[0]) {
          var sb = client();
          var f = fileInput.files[0];
          var path = "covers/" + m.slug + "-" + Date.now() + "-" + f.name.replace(/[^\w.\-]/g, "_");
          upload = sb.storage.from("course-covers").upload(path, f, { upsert: true, cacheControl: "31536000" }).then(function (up) {
            if (up.error) { msg.textContent = "الصورة ما اترفعتش: " + up.error.message + " — حط رابط صورة بدلها."; return false; }
            var pub = sb.storage.from("course-covers").getPublicUrl(path);
            if (pub && pub.data && pub.data.publicUrl) { payload.image = pub.data.publicUrl; fImg.inp.value = payload.image; }
            return true;
          }).catch(function () { msg.textContent = "الصورة ما اترفعتش — حط رابط صورة بدلها."; return false; });
        }
        upload.then(function (ok) {
          if (ok === false) { save.disabled = false; return; }
          return saveMonthCard(m.slug, payload, msg).then(function (saved) {
            save.disabled = false;
            if (!saved) return;
            CFG[m.slug] = { title: payload.title, subtitle: payload.subtitle, image: payload.image, normal: payload.normal };
            msg.textContent = "اتحفظ: " + payload.title;
            img.src = payload.image || m.cover;
            decorate();
          });
        });
      });
      card.appendChild(save);
      box.appendChild(card);
    });
    box.appendChild(msg);
    return box;
  }

  function renderAdminRecords(sb, courseId, studentId, list, msg) {
    list.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل اشتراكات الطالب..."));
    sb.rpc("admin_month_access", { p_user_id: studentId, p_course_id: courseId }).then(function (r) {
      if (r.error) { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الاشتراكات: " + r.error.message)); return; }
      list.replaceChildren();
      var rows = r.data || [];
      MONTHS.forEach(function (m) {
        var row = null;
        rows.forEach(function (x) { if (Number(x.month_no) === m.no) row = x; });
        var wrap = el("div", "eg-month-record");
        var active = row && row.is_active && new Date(row.expires_at).getTime() > Date.now();
        var label = m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1] + " — " +
          (!row ? "غير مفعّل" : (active ? "نشط لحد " + dateLabel(row.expires_at) : "منتهي"));
        wrap.appendChild(el("span", "", label));
        if (row) {
          var revoke = el("button", "", "إلغاء التفعيل");
          revoke.type = "button";
          revoke.addEventListener("click", function () {
            if (!window.confirm("تأكيد إلغاء اشتراك " + m.title + " للطالب؟\n\nلن يتم حذف التقدم أو الدرجات.")) return;
            revoke.disabled = true;
            sb.rpc("admin_revoke_month_access", { p_user_id: studentId, p_course_id: courseId, p_month_no: m.no }).then(function (out) {
              revoke.disabled = false;
              if (out.error) { msg.textContent = "تعذر الإلغاء: " + out.error.message; return; }
              msg.textContent = "تم إلغاء اشتراك " + m.title + ".";
              renderAdminRecords(sb, courseId, studentId, list, msg);
              if (window.__egMonthlyOverview) window.__egMonthlyOverview();
            }).catch(function () { revoke.disabled = false; msg.textContent = "مشكلة اتصال."; });
          });
          wrap.appendChild(revoke);
        }
        list.appendChild(wrap);
      });
    }).catch(function () { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال بقاعدة البيانات.")); });
  }
  function renderOverview(sb, course, students, target) {
    target.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل ملخص الاشتراكات..."));
    sb.from("student_month_access").select("user_id,month_no,starts_at,expires_at").eq("course_id", course.id).then(function (r) {
      if (r.error) { target.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الملخص: " + r.error.message)); return; }
      var allowed = new Set((students || []).map(function (p) { return p.id; }));
      var now = Date.now(), active = new Set(), scheduled = 0;
      (r.data || []).forEach(function (x) {
        if (!allowed.has(x.user_id)) return;
        var s = new Date(x.starts_at).getTime(), e = new Date(x.expires_at).getTime();
        if (!(Number.isFinite(s) && Number.isFinite(e))) return;
        if (s > now && e > now) scheduled += 1;
        if (s <= now && e > now) active.add(x.user_id);
      });
      var grid = el("div", "eg-monthly-overview");
      [
        { v: allowed.size, l: "حسابات معتمدة" },
        { v: active.size, l: "حسابات باشتراك نشط" },
        { v: scheduled, l: "اشتراكات مجدولة" },
        { v: Math.max(0, allowed.size - active.size), l: "بلا اشتراك نشط" }
      ].forEach(function (x) {
        var stat = el("div", "eg-monthly-stat");
        stat.appendChild(el("strong", "", x.v));
        stat.appendChild(el("span", "", x.l));
        grid.appendChild(stat);
      });
      target.replaceChildren(grid, el("div", "eg-monthly-state-note",
        course.monthly_access_enabled
          ? "القفل الشهري مفعّل على الكورس."
          : "القفل الشهري متوقف: كل الطلاب بيدخلوا الدروس عادي، والأرقام هنا للتفعيلات الشهرية بس."));
    }).catch(function () { target.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال.")); });
  }
  async function mountAdmin() {
    if (adminStarted) return;
    var panel = document.getElementById("admin-panel");
    var sb = client();
    if (!panel || !sb || !isAdmin) return;
    adminStarted = true;
    var course = await withTimeout(loadCourse(), 6000);
    if (!course) { adminStarted = false; return; }
    var section = el("section", "eg-monthly-admin");
    section.id = "eg-monthly-admin"; section.dataset.agGroup = "billing";
    section.appendChild(el("h5", "", "الاشتراك الشهري"));
    var editorMsg = el("p", "eg-monthly-msg", "");
    editorMsg.setAttribute("aria-live", "polite");
    section.appendChild(cardEditor(editorMsg));
    var overview = el("div");
    section.appendChild(overview);
    var profiles = await sb.from("profiles").select("id,full_name,grade,approved")
      .eq("grade", pageGrade()).eq("approved", true).order("full_name").limit(2000);
    if (!profiles.error) {
      var students = profiles.data || [];
      var refresh = function () { return renderOverview(sb, course, students, overview); };
      window.__egMonthlyOverview = refresh;
      refresh();
      var row = el("div", "eg-admin-row");
      var sLab = el("label", "", "الطالب");
      var student = document.createElement("select");
      student.appendChild(new Option("اختر الطالب", ""));
      students.forEach(function (p) { student.appendChild(new Option(p.full_name || "طالب", p.id)); });
      sLab.appendChild(student);
      var mLab = el("label", "", "الشهر");
      var month = document.createElement("select");
      MONTHS.forEach(function (m) { month.appendChild(new Option(m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1], String(m.no))); });
      mLab.appendChild(month);
      row.append(sLab, mLab);
      section.appendChild(row);
      var row2 = el("div", "eg-admin-row");
      var dLab = el("label", "", "مدة الاشتراك بالأيام");
      var days = document.createElement("input");
      days.type = "number"; days.min = "1"; days.max = "365"; days.value = "30";
      dLab.appendChild(days);
      var aLab = el("label", "", "تفعيل");
      var grant = el("button", "", "تفعيل / تجديد الشهر");
      grant.type = "button";
      aLab.appendChild(grant);
      row2.append(dLab, aLab);
      section.appendChild(row2);
      var message = el("p", "eg-monthly-msg", "اختار طالب لعرض اشتراكاته.");
      message.setAttribute("aria-live", "polite");
      section.appendChild(message);
      var list = el("div");
      section.appendChild(list);
      student.addEventListener("change", function () {
        if (student.value) renderAdminRecords(sb, course.id, student.value, list, message);
        else list.replaceChildren();
      });
      grant.addEventListener("click", function () {
        if (!student.value) { message.textContent = "اختار الطالب الأول."; return; }
        var n = Number(month.value), d = Number(days.value);
        if (!Number.isInteger(d) || d < 1 || d > 365) { message.textContent = "مدة الاشتراك من يوم إلى 365 يوم."; return; }
        var name = student.options[student.selectedIndex].textContent;
        var m = MONTHS[n - 1];
        if (!window.confirm("تأكيد التفعيل؟\n\nالطالب: " + name + "\n" + m.title + " (الوحدتين " + m.units.join(" و") + ")\nالمدة: " + d + " يوم\n\nمش بيتخصم أي مبلغ ولا بيتغير تقدم الطالب.")) return;
        grant.disabled = true;
        message.textContent = "جارٍ التفعيل...";
        sb.rpc("admin_grant_month_access", { p_user_id: student.value, p_course_id: course.id, p_month_no: n, p_days: d }).then(function (out) {
          grant.disabled = false;
          if (out.error) { message.textContent = "تعذر التفعيل: " + out.error.message; return; }
          message.textContent = "تم تفعيل " + m.title + " لمدة " + d + " يوم.";
          renderAdminRecords(sb, course.id, student.value, list, message);
          if (window.__egMonthlyOverview) window.__egMonthlyOverview();
        }).catch(function () { grant.disabled = false; message.textContent = "مشكلة اتصال."; });
      });
    } else {
      section.appendChild(el("p", "eg-monthly-msg", "تعذر تحميل قائمة الطلاب: " + profiles.error.message));
    }
    var title = panel.lastElementChild;
    if (title && title.parentNode) title.parentNode.insertBefore(section, title.nextSibling);
    else panel.insertBefore(section, panel.firstChild);
  }

  /* ---------- start ---------- */
  function start() {
    addStyles();
    var sb = client();
    if (!sb) return;
    withTimeout(loadConfig(), 5000).then(function () {
      decorate();
      return loadStudentData();
    }).then(function () {
      decorate();
      if (isAdmin) mountAdmin();
      if (typeof MutationObserver !== "undefined") {
        new MutationObserver(function () {
          if (decorating) return;
          scheduleDecorate();
          if (isAdmin && !adminStarted) mountAdmin();
        }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
      }
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
