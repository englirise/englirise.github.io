/* Englirise monthly subscriptions — student cards, admin grants and readiness.
   Server-side content gates are staged but remain disabled at course level
   until existing students have been deliberately transitioned. */
(function () {
  "use strict";
  if (window.__engliriseMonthlyAccessUI) return;
  window.__engliriseMonthlyAccessUI = true;

  var MONTHS = [
    { no: 1, title: "الشهر الأول", units: [1, 2] },
    { no: 2, title: "الشهر الثاني", units: [3, 4] },
    { no: 3, title: "الشهر الثالث", units: [5, 6] }
  ];
  var COURSE = null, COURSE_PROMISE = null, renderToken = 0, observer = null, adminStarted = false, studentRendering = false, scanRetries = 0, scanTimer = null;

  function client() { return window.__sb || null; }
  function el(tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = String(value);
    return n;
  }
  function dateLabel(value) {
    if (!value) return "—";
    var d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }); }
    catch (e) { return d.toLocaleDateString(); }
  }
  function monthName(no) { return MONTHS[Number(no) - 1] ? MONTHS[Number(no) - 1].title : "الشهر"; }
  function addStyles() {
    if (document.getElementById("eg-monthly-access-css")) return;
    var s = el("style");
    s.id = "eg-monthly-access-css";
    s.textContent = [
      ".eg-monthly-wrap{margin:14px 0 20px}",
      ".eg-monthly-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px;margin:0 0 10px}",
      ".eg-monthly-head h2{margin:0;font-size:1.12rem}",
      ".eg-monthly-note{margin:4px 0 0;color:var(--muted);font-size:.85rem;line-height:1.6}",
      ".eg-monthly-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}",
      ".eg-month-card{display:flex;flex-direction:column;gap:12px;min-width:0;overflow:hidden}",
      ".eg-month-card>.cu-unit{display:block;flex:0 0 auto;margin:0;width:100%;max-width:100%;min-width:0;position:relative}",
      ".eg-month-content{display:flex;flex-direction:column;gap:12px;margin-top:12px;min-width:0;width:100%}",
      ".eg-month-card .cu-unit,.eg-month-card .cu-week,.eg-month-card .cu-wplan{min-width:0;max-width:100%;width:100%;box-sizing:border-box}",
      ".eg-month-card .cu-body{display:flex;flex-direction:column;gap:10px;min-width:0}",
      ".eg-month-card .cu-unit.closed .cu-body{display:none}",
      ".eg-month-card .cu-uhead{min-width:0;max-width:100%}",
      ".eg-month-content:empty{display:none}",
      ":root[data-theme=light] .eg-month-card>.cu-unit{background:linear-gradient(180deg,#fff,#f4fafd);border-color:#cfe0ea}",
      ".eg-month-card{background:var(--surface);border:1px solid var(--line);border-radius:15px;padding:14px;min-width:0;box-shadow:0 8px 20px rgba(0,0,0,.08)}",
      ".eg-month-card h3{margin:0 0 4px;font-size:1rem}",
      ".eg-month-units{font-weight:700;color:var(--accent);margin:0 0 8px}",
      ".eg-month-units-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 12px}",
      ".eg-month-unit-tile{display:block;width:100%;padding:10px;border:1px solid var(--line);border-radius:11px;background:var(--bg);color:var(--text);text-align:start;font:inherit;min-width:0;cursor:pointer;transition:border-color .18s,transform .18s}",
      ".eg-month-unit-tile:hover{border-color:var(--accent);transform:translateY(-1px)}",
      ".eg-month-unit-tile:focus-visible{outline:3px solid var(--accent);outline-offset:2px}",
      ".eg-month-unit-tile .eg-unit-open{display:block;margin-top:7px;color:var(--accent);font-size:.78rem;font-weight:700}",
      ".eg-month-unit-tile strong{display:block;font-size:.9rem;color:var(--text);margin-bottom:4px}",
      ".eg-month-unit-tile span{display:block;font-size:.78rem;color:var(--muted);line-height:1.5}",
      ".eg-unit-progress{height:6px;margin-top:7px;border-radius:99px;background:var(--line);overflow:hidden}",
      ".eg-unit-progress i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22B8CF,#5EE0F5)}",
      ".eg-month-unit-tile .eg-unit-percent{margin-top:3px;font-size:.72rem;color:var(--muted)}",
      ".eg-month-state{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:4px 9px;font-size:.78rem;font-weight:700;margin:0 0 8px}",
      ".eg-month-state.active{color:#16a34a;border-color:rgba(22,163,74,.35)}",
      ".eg-month-state.admin{color:#2563eb;border-color:rgba(37,99,235,.35)}",
      ".eg-month-state.expired{color:#d97706;border-color:rgba(217,119,6,.35)}",
       ".eg-month-state.scheduled{color:#2563eb;border-color:rgba(37,99,235,.35)}",
      ".eg-month-meta{font-size:.84rem;color:var(--muted);line-height:1.65}",
      ".eg-month-progress{height:7px;background:var(--bg);border-radius:99px;overflow:hidden;margin:8px 0 4px}",
      ".eg-month-progress i{display:block;height:100%;background:linear-gradient(90deg,#22b8cf,var(--accent));border-radius:99px}",
      ".eg-monthly-admin{margin:14px 0;padding:15px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}",
      ".eg-monthly-admin h5{margin:0 0 6px;font-size:1rem}",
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
      ".eg-account-admin{margin:14px 0;padding:15px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}",
      ".eg-account-tools{display:grid;grid-template-columns:2fr 1fr auto;gap:8px;margin:10px 0}",
      ".eg-account-tools input,.eg-account-tools select{min-width:0;min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:inherit}",
      ".eg-account-list{display:grid;gap:8px;margin-top:10px}",
      ".eg-account-card{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px;border:1px solid var(--line);border-radius:11px;background:var(--bg)}",
      ".eg-account-info{min-width:0;overflow-wrap:anywhere;font-size:.86rem;line-height:1.7}",
      ".eg-account-info strong{display:block;font-size:.96rem}",
      ".eg-account-status{display:inline-block;margin-inline-start:6px;padding:2px 7px;border:1px solid var(--line);border-radius:99px;font-size:.74rem}",
      ".eg-account-card button{min-height:36px;padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--text);font:inherit;font-weight:700;cursor:pointer;white-space:nowrap}",
      ".eg-account-card button:disabled{opacity:.55;cursor:wait}",
      ".eg-account-card .eg-account-delete{border-color:#dc2626;color:#dc2626}",
      ".eg-account-audit{margin-top:16px;padding-top:12px;border-top:1px solid var(--line)}",
      ".eg-account-audit h6{margin:0 0 8px;font-size:.92rem}",
      ".eg-account-audit-list{display:grid;gap:7px}",
      ".eg-account-audit-item{padding:9px;border:1px solid var(--line);border-radius:9px;font-size:.82rem;line-height:1.6}",
      ".eg-account-audit-item time{display:block;color:var(--muted);font-size:.75rem}",
      "@media(max-width:620px){.eg-account-tools{grid-template-columns:1fr}.eg-account-card{align-items:flex-start;flex-direction:column}.eg-account-card button{width:100%}}",
      "@media(max-width:720px){.eg-monthly-grid{grid-template-columns:1fr}.eg-monthly-admin .eg-admin-row{grid-template-columns:1fr}.eg-monthly-overview{grid-template-columns:repeat(2,minmax(0,1fr))}}"
    ].join("");
    document.head.appendChild(s);
  }
  async function courseInfo() {
    if (COURSE) return COURSE;
    if (COURSE_PROMISE) return COURSE_PROMISE;
    var sb = client();
    if (!sb) return null;
    COURSE_PROMISE = sb.from("courses").select("id,title,grade,monthly_access_enabled").eq("grade", "grade12").eq("published", true).order("position").limit(1).maybeSingle()
      .then(function (r) { COURSE = (!r.error && r.data) ? r.data : null; return COURSE; })
      .catch(function () { return null; })
      .finally(function () { COURSE_PROMISE = null; });
    return COURSE_PROMISE;
  }
  function statusFor(rows, no) {
    var r = (rows || []).find(function (x) { return Number(x.month_no) === no; });
    if (!r) return { kind: "none", row: null, label: "غير مُفعّل" };
    var now = Date.now();
    var starts = new Date(r.starts_at).getTime();
    var ends = new Date(r.expires_at).getTime();
    if (Number.isFinite(starts) && starts > now) {
      return { kind: "scheduled", row: r, label: "لم يبدأ بعد" };
    }
    var active = !!r.is_active && Number.isFinite(ends) && ends > now;
    return { kind: active ? "active" : "expired", row: r, label: active ? "اشتراك نشط" : "انتهى الاشتراك" };
  }
  function buildMonthCard(month, status, lessons, doneIds) {
    var unitLessons = (lessons || []).filter(function (l) { return month.units.indexOf(Number(l.unit)) >= 0; });
    var done = unitLessons.filter(function (l) { return doneIds.has(l.id); }).length;
    var total = unitLessons.length;
    var pct = total ? Math.round(done * 100 / total) : 0;
    var card = el("article", "eg-month-card");
    card.setAttribute("data-eg-month-no", String(month.no));
    card.appendChild(el("h3", "", month.title));
    var unitsGrid = el("div", "eg-month-units-grid");
    month.units.forEach(function (unitNo) {
      var unitLessons = (lessons || []).filter(function (l) { return Number(l.unit) === unitNo; });
      var unitDone = unitLessons.filter(function (l) { return doneIds.has(l.id); }).length;
      var tile = el("button", "eg-month-unit-tile");
      tile.type = "button";
      tile.setAttribute("aria-label", "افتح الوحدة " + unitNo + "؛ " + unitLessons.length + " درس، أنجزت " + unitDone + "، نسبة الإنجاز " + (unitLessons.length ? Math.round(unitDone * 100 / unitLessons.length) : 0) + "%");
      tile.appendChild(el("strong", "", "الوحدة " + unitNo));
      tile.appendChild(el("span", "", unitLessons.length + " درس"));
      tile.appendChild(el("span", "", "أنجزت " + unitDone + " من " + unitLessons.length));
      var unitPct = unitLessons.length ? Math.round(unitDone * 100 / unitLessons.length) : 0;
      var unitBar = el("span", "eg-unit-progress");
      unitBar.setAttribute("role", "progressbar");
      unitBar.setAttribute("aria-label", "نسبة إنجاز الوحدة " + unitNo);
      unitBar.setAttribute("aria-valuemin", "0");
      unitBar.setAttribute("aria-valuemax", "100");
      unitBar.setAttribute("aria-valuenow", String(unitPct));
      var unitFill = el("i");
      unitFill.style.width = unitPct + "%";
      unitBar.appendChild(unitFill);
      tile.appendChild(unitBar);
      tile.appendChild(el("span", "eg-unit-percent", unitPct + "% مكتمل"));
      tile.appendChild(el("span", "eg-unit-open", "افتح الوحدة ←"));
      tile.addEventListener("click", function () {
        var target = document.querySelector('#app [data-cu-unit="' + unitNo + '"]');
        if (!target) {
          var courseArea = document.querySelector("#app .cu-wrap");
          if (courseArea) courseArea.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        var head = target.querySelector(".cu-uhead");
        if (target.classList.contains("closed") && head) head.click();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        target.setAttribute("tabindex", "-1");
        if (target.focus) target.focus({ preventScroll: true });
      });
      unitsGrid.appendChild(tile);
    });
    card.appendChild(unitsGrid);
    var badge = el("span", "eg-month-state " + status.kind, status.label);
    card.appendChild(badge);
    var meta = el("div", "eg-month-meta");
    meta.appendChild(el("div", "", total + " درس"));
    if (status.row) {
      if (status.kind === "scheduled") {
        meta.appendChild(el("div", "", "يبدأ الاشتراك: " + dateLabel(status.row.starts_at)));
      }
      meta.appendChild(el("div", "", "ينتهي الاشتراك: " + dateLabel(status.row.expires_at)));
    } else {
      meta.appendChild(el("div", "", status.kind === "admin"
        ? "كل الوحدات متاحة لحساب المدير دون اشتراك طالب."
        : "التفعيل يدوي من الإدارة."));
    }
    meta.appendChild(el("div", "", "إنجازك: " + done + " من " + total + " درس (" + pct + "%)"));
    var bar = el("div", "eg-month-progress");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", "نسبة إنجاز " + month.title);
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(pct));
    var fill = el("i");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    meta.appendChild(bar);
    card.appendChild(meta);
    var content = el("div", "eg-month-content");
    content.setAttribute("aria-label", "دروس " + month.title);
    card.appendChild(content);
    return card;
  }
  function nestCourseUnits(wrap) {
    if (!wrap) return;
    var grid = wrap.querySelector(".eg-monthly-grid");
    if (!grid) return;
    var summary = document.querySelector("#app .cu-wrap > .cu-sum");
    if (summary && !wrap.querySelector(".cu-sum")) wrap.insertBefore(summary, grid);
    var units = document.querySelectorAll("#app .cu-unit[data-cu-unit]");
    units.forEach(function (unit) {
      var no = Number(unit.getAttribute("data-cu-unit"));
      if (!(no >= 1 && no <= 6)) return;
      var monthNo = Math.ceil(no / 2);
      var target = wrap.querySelector('[data-eg-month-no="' + monthNo + '"] .eg-month-content');
      if (target && !unit.hasAttribute("data-eg-month-arranged")) {
        // Keep each month compact until the learner opens a unit.
        unit.classList.add("closed");
        var unitHead = unit.querySelector(".cu-uhead");
        if (unitHead) unitHead.setAttribute("aria-expanded", "false");
        unit.setAttribute("data-eg-month-arranged", "1");
      }
      if (target && unit.parentNode !== target) target.appendChild(unit);
    });
    document.querySelectorAll("#app .cu-wrap").forEach(function (courseWrap) {
      if (!courseWrap.querySelector(".cu-unit[data-cu-unit]")) courseWrap.remove();
    });
  }
  // Render the monthly containers directly from the already-built course DOM.
  // This guarantees the units are visibly nested even if Supabase metadata requests fail.
  function renderStudentFallback(courseWrap) {
    if (!courseWrap || !courseWrap.parentNode) return null;
    var wrap = el("section", "eg-monthly-wrap");
    wrap.setAttribute("aria-label", "محتوى الكورس مقسم بالشهور");
    var head = el("div", "eg-monthly-head");
    var titles = el("div");
    titles.appendChild(el("h2", "", "محتوى الكورس حسب الاشتراك الشهري"));
    titles.appendChild(el("p", "eg-monthly-note", "كل بطاقة تحتوي الوحدتين والدروس الخاصة بالشهر."));
    head.appendChild(titles);
    wrap.appendChild(head);
    var grid = el("div", "eg-monthly-grid");
    MONTHS.forEach(function (month) {
      var card = el("article", "eg-month-card");
      card.setAttribute("data-eg-month-no", String(month.no));
      card.appendChild(el("h3", "", month.title));
      var units = el("div", "eg-month-content");
      units.setAttribute("aria-label", "دروس " + month.title);
      card.appendChild(units);
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    courseWrap.parentNode.insertBefore(wrap, courseWrap);
    nestCourseUnits(wrap);
    return wrap;
  }

  async function renderStudent(pairGrid) {
    var sb = client();
    if (!sb || !pairGrid) return;
    var version = ++renderToken;
    var user = null;
    try {
      var auth = await sb.auth.getUser();
      user = auth && auth.data && auth.data.user ? auth.data.user : null;
    } catch (authError) {
      // Monthly cards are informational while access enforcement is disabled.
      // A temporary auth/session lookup failure must not hide the course layout.
      user = null;
    }
    if (version !== renderToken) return;
    // The page/course is already scoped to Grade 12. Do not make the student-card
    // rendering depend on a second profiles lookup: older/test profiles may use
    // a different grade label even though the signed-in student is on this course.
    var isAdmin = false;
    if (user) {
      try {
        var adminCheck = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
        isAdmin = !!(adminCheck && !adminCheck.error && adminCheck.data);
      } catch (adminError) {}
    }
    if (version !== renderToken) return;
    var course = await courseInfo();
    if (version !== renderToken) return;
    // Monthly cards are a presentation layer: do not hide them if the published-course metadata lookup is temporarily unavailable.
    if (!course) {
      if (!document.querySelector('#app .eg-monthly-wrap') && pairGrid.parentNode) renderStudentFallback(pairGrid);
      return;
    }
    var [access, lessons] = await Promise.all([
      user ? sb.rpc("my_month_access", { p_course_id: course.id }) : Promise.resolve({ data: [], error: null }),
      sb.from("lessons").select("id,unit,is_free").eq("course_id", course.id).eq("published", true)
    ]);
    if (version !== renderToken) return;
    // The subscription overview is informational while the monthly gate is disabled.
    // A failed access RPC must never hide the cards themselves.
    var accessRows = access.error ? [] : (access.data || []);
    var lessonRows = lessons.error ? [] : (lessons.data || []);
    var ids = lessonRows.map(function (l) { return l.id; });
    var doneIds = new Set();
    if (user && ids.length) {
      var progress = await sb.from("lesson_progress").select("lesson_id").eq("user_id", user.id).in("lesson_id", ids);
      if (version !== renderToken) return;
      if (!progress.error) (progress.data || []).forEach(function (p) { doneIds.add(p.lesson_id); });
    }
    var old = document.querySelector("#app .eg-monthly-wrap");
    var wrap = el("section", "eg-monthly-wrap");
    wrap.setAttribute("aria-label", "اشتراكات الشهور");
    var head = el("div", "eg-monthly-head");
    var titles = el("div");
    titles.appendChild(el("h2", "", isAdmin ? "استعراض المحتوى الشهري — حساب المدير" : "اشتراكك الشهري"));
    titles.appendChild(el("p", "eg-monthly-note", isAdmin
      ? "حساب المدير مستثنى من القفل الشهري: يمكنك فتح كل الوحدات والدروس والتمارين ومراجعة المحتوى دون إنشاء اشتراك تجريبي."
      : "كل شهر بيضم وحدتين. تفعيل الاشتراك يدوي من الإدارة، وتقدمك محفوظ حتى بعد انتهاء الاشتراك."));
    head.appendChild(titles);
    wrap.appendChild(head);
    var grid = el("div", "eg-monthly-grid");
    MONTHS.forEach(function (m) {
      var monthStatus = isAdmin
        ? { kind: "admin", row: null, label: "وصول المدير الكامل" }
        : statusFor(accessRows, m.no);
      grid.appendChild(buildMonthCard(m, monthStatus, lessonRows, doneIds));
    });
    wrap.appendChild(grid);
    var note = el("p", "eg-monthly-note", isAdmin
      ? "استثناء المدير دائم ولا يعتمد على تفعيل اشتراك طالب. بيانات الطلاب واشتراكاتهم لا تتغير عند دخولك للمحتوى."
      : (course.monthly_access_enabled
        ? "حالة كل شهر هنا توضح صلاحية الاشتراك الشهري. انتهاء الاشتراك لا يحذف تقدمك أو درجاتك أو محاولاتك."
        : "تنبيه: نظام الاشتراكات الشهرية ما زال في مرحلة التجربة والقفل غير مفعّل. بطاقات الشهور للمتابعة فقط، وحالة (غير مُفعّل) لا تعني منعك من دخول الدروس؛ وصولك الحالي لم يتغير."));
    wrap.appendChild(note);
    if (access.error || lessons.error) {
      wrap.appendChild(el("p", "eg-monthly-note", "البطاقات ظاهرة، لكن تعذّر تحميل بعض بيانات الاشتراك أو الدروس الآن. جرّب تحديث الصفحة لاحقًا."));
    }
    if (old && old.parentNode) old.replaceWith(wrap);
    else if (pairGrid.parentNode) pairGrid.parentNode.insertBefore(wrap, pairGrid);
    else return;
    nestCourseUnits(wrap);
  }

  async function renderAdminOverview(sb, course, students, target) {
    target.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل ملخص الاشتراكات..."));
    var result = await sb.from("student_month_access")
      .select("user_id,month_no,starts_at,expires_at")
      .eq("course_id", course.id);
    if (result.error) {
      target.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل ملخص الاشتراكات: " + result.error.message));
      return;
    }
    var allowed = new Set((students || []).map(function (p) { return p.id; }));
    var now = Date.now();
    var activeUsers = new Set();
    var scheduledUsers = new Set();
    var counts = { 1: new Set(), 2: new Set(), 3: new Set() };
    (result.data || []).forEach(function (r) {
      if (!allowed.has(r.user_id) || !counts[r.month_no]) return;
      var start = new Date(r.starts_at).getTime();
      var end = new Date(r.expires_at).getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && start > now && end > now) {
        scheduledUsers.add(r.user_id + ":" + r.month_no);
      }
      if (start <= now && end > now) {
        counts[r.month_no].add(r.user_id);
        activeUsers.add(r.user_id);
      }
    });
    target.replaceChildren();
    var grid = el("div", "eg-monthly-overview");
    [
      { value: allowed.size, label: "حسابات تجريبية معتمدة" },
      { value: counts[1].size, label: "اشتراك الشهر الأول نشط" },
      { value: counts[2].size, label: "اشتراك الشهر الثاني نشط" },
      { value: counts[3].size, label: "اشتراك الشهر الثالث نشط" },
      { value: scheduledUsers.size, label: "اشتراكات مجدولة لم تبدأ" },
      { value: Math.max(0, allowed.size - activeUsers.size), label: "حسابات بلا اشتراك شهري نشط" }
    ].forEach(function (item) {
      var stat = el("div", "eg-monthly-stat");
      stat.appendChild(el("strong", "", item.value));
      stat.appendChild(el("span", "", item.label));
      grid.appendChild(stat);
    });
    target.appendChild(grid);
    target.appendChild(el("div", "eg-monthly-state-note",
      course.monthly_access_enabled
        ? "القفل الشهري مفعّل على الكورس. تأكد من اكتمال انتقال الطلاب قبل أي تغيير في صلاحياتهم."
        : "القفل الشهري متوقف حاليًا؛ وصول الطلاب الحالي للدروس لم يتغير. الأرقام هنا تعرض التفعيلات الشهرية فقط، ولا تنفّذ أي تعديل على الطلاب."
    ));
  }

  function renderAdminRecords(client, courseId, studentId, list, msg) {
    list.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل اشتراكات الطالب..."));
    client.rpc("admin_month_access", { p_user_id: studentId, p_course_id: courseId }).then(function (r) {
      if (r.error) { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الاشتراكات: " + r.error.message)); return; }
      list.replaceChildren();
      var rows = r.data || [];
      MONTHS.forEach(function (m) {
        var status = statusFor(rows, m.no);
        var row = el("div", "eg-month-record");
        var label = m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1] + " — " + status.label;
        if (status.row) {
          if (status.kind === "scheduled") label += " — يبدأ " + dateLabel(status.row.starts_at);
          else label += " — بدأ " + dateLabel(status.row.starts_at);
          label += " — ينتهي " + dateLabel(status.row.expires_at);
        }
        row.appendChild(el("span", "", label));
        if (status.row) {
          var revoke = el("button", "", "إلغاء التفعيل");
          revoke.type = "button";
          revoke.addEventListener("click", async function () {
            if (!window.confirm("تأكيد إلغاء اشتراك " + m.title + " للطالب؟\n\nسيتم إيقاف صلاحية هذا الشهر فقط. لن يتم حذف التقدم أو الدرجات أو المحاولات.")) return;
            revoke.disabled = true;
            msg.textContent = "جارٍ إلغاء اشتراك " + m.title + "...";
            try {
              var out = await client.rpc("admin_revoke_month_access", { p_user_id: studentId, p_course_id: courseId, p_month_no: m.no });
              if (out.error) { msg.textContent = "تعذر الإلغاء: " + out.error.message; return; }
              msg.textContent = "تم إلغاء اشتراك " + m.title + " دون حذف بيانات الطالب.";
              renderAdminRecords(client, courseId, studentId, list, msg);
              if (typeof window.__egRefreshMonthlyOverview === "function") window.__egRefreshMonthlyOverview();
            } catch (e) {
              msg.textContent = "تعذر إكمال الإلغاء بسبب مشكلة اتصال. راجع حالة الاشتراك قبل إعادة المحاولة.";
            } finally {
              revoke.disabled = false;
            }
          });
          row.appendChild(revoke);
        }
        list.appendChild(row);
      });
    }).catch(function () { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال بقاعدة البيانات.")); });
  }
  async function loadAccountManagement(sb, host) {
    var section = el("section", "eg-account-admin");
    section.appendChild(el("h5", "", "إدارة حسابات المنصة"));
    section.appendChild(el("p", "", "اعرض الحسابات المسجلة في كل الصفوف، وابحث بالاسم أو البريد، وأوقف الدخول أو أعد تفعيله. إيقاف الحساب لا يحذف الدرجات أو نتائج الامتحانات أو تقدم الطالب."));
    var dashboard = el("div", "eg-account-dashboard");
    var dashboardTitle = el("h6", "", "ملخص الحسابات");
    var dashboardStats = el("div", "eg-account-stats");
    dashboard.append(dashboardTitle, dashboardStats);
    var exportButton = el("button", "eg-account-export", "تصدير قائمة الحسابات CSV");
    exportButton.type = "button";
    exportButton.addEventListener("click", function () {
      var columns = [
        ["الاسم", "full_name"], ["البريد الإلكتروني", "email"], ["الصف", "grade"],
        ["حالة الاعتماد", "approved"], ["حالة الدخول", "login_blocked"], ["تاريخ التسجيل", "created_at"]
      ];
      function csvCell(value) {
        var v = value == null ? "" : String(value);
        if (/^[=+\\-@\\t\\r]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      }
      var lines = [columns.map(function (c) { return csvCell(c[0]); }).join(",")];
      rows.forEach(function (a) {
        lines.push(columns.map(function (c) {
          var value = a[c[1]];
          if (c[1] === "approved") value = value ? "معتمد" : "بانتظار الموافقة";
          if (c[1] === "login_blocked") value = value ? "الدخول موقوف" : "الدخول متاح";
          if (c[1] === "grade") value = ({grade10:"أولى ثانوي",grade11:"تانية ثانوي",grade12:"تالتة ثانوي",skills:"المهارات"})[value] || value;
          return csvCell(value);
        }).join(","));
      });
      var blob = new Blob(["\\uFEFF" + lines.join("\\r\\n")], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = el("a");
      link.href = url;
      link.download = "englirise-accounts-" + new Date().toISOString().slice(0,10) + ".csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    });
    dashboard.appendChild(exportButton);
    section.appendChild(dashboard);
    var tools = el("div", "eg-account-tools");
    var search = el("input");
    search.type = "search";
    search.placeholder = "ابحث بالاسم أو البريد الإلكتروني";
    search.setAttribute("aria-label", "البحث في الحسابات");
    var grade = el("select");
    grade.setAttribute("aria-label", "تصفية حسب الصف");
    [["", "كل الصفوف"], ["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["skills", "المهارات"]].forEach(function (x) {
      grade.appendChild(new Option(x[1], x[0]));
    });
    var refresh = el("button", "", "تحديث القائمة");
    refresh.type = "button";
    tools.append(search, grade, refresh);
    section.appendChild(tools);
    var count = el("p", "eg-monthly-msg", "جارٍ تحميل الحسابات...");
    count.setAttribute("aria-live", "polite");
    section.appendChild(count);
    var list = el("div", "eg-account-list");
    section.appendChild(list);
    var audit = el("div", "eg-account-audit");
    audit.appendChild(el("h6", "", "سجل تغييرات الحسابات"));
    var auditRefresh = el("button", "", "تحديث السجل");
    auditRefresh.type = "button";
    audit.appendChild(auditRefresh);
    var auditList = el("div", "eg-account-audit-list");
    audit.appendChild(auditList);
    section.appendChild(audit);
    async function loadAudit() {
      auditRefresh.disabled = true;
      auditList.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل سجل التغييرات..."));
      try {
        var history = await sb.rpc("admin_list_account_audit", { p_limit: 50 });
        if (history.error) {
          auditList.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل سجل التغييرات: " + history.error.message));
          return;
        }
        auditList.replaceChildren();
        var entries = history.data || [];
        if (!entries.length) {
          auditList.appendChild(el("p", "eg-monthly-msg", "لا توجد تغييرات مسجلة حتى الآن."));
          return;
        }
        entries.forEach(function (entry) {
          var item = el("div", "eg-account-audit-item");
          var actionText = entry.action === "account_blocked" ? "أوقف دخول حساب" : entry.action === "account_unblocked" ? "أعاد تفعيل حساب" : "حذف حساب";
          item.appendChild(el("strong", "", (entry.actor_name || "مدير") + " — " + actionText + " " + (entry.target_name || "حساب")));
          var when = el("time", "", new Date(entry.created_at).toLocaleString("ar-EG"));
          item.appendChild(when);
          auditList.appendChild(item);
        });
      } catch (e) {
        auditList.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال بقاعدة البيانات."));
      } finally {
        auditRefresh.disabled = false;
      }
    }
    var rows = [];
    var loading = false;
    function draw() {
      var q = String(search.value || "").trim().toLocaleLowerCase();
      var g = grade.value;
      var filtered = rows.filter(function (a) {
        var hay = ((a.full_name || "") + " " + (a.email || "")).toLocaleLowerCase();
        return (!g || a.grade === g) && (!q || hay.indexOf(q) >= 0);
      });
      count.textContent = "عدد الحسابات المعروضة: " + filtered.length + " من إجمالي " + rows.length;
      var approvedCount = rows.filter(function (a) { return !!a.approved; }).length;
      var blockedCount = rows.filter(function (a) { return !!a.login_blocked; }).length;
      var grade12Count = rows.filter(function (a) { return a.grade === "grade12"; }).length;
      dashboardStats.replaceChildren();
      [
        ["إجمالي الحسابات", rows.length],
        ["حسابات معتمدة", approvedCount],
        ["بانتظار الموافقة", rows.length - approvedCount],
        ["دخول موقوف", blockedCount],
        ["الصف الثالث الثانوي", grade12Count]
      ].forEach(function (stat) {
        var tile = el("div", "eg-account-stat");
        tile.append(el("strong", "", String(stat[1])), el("span", "", stat[0]));
        dashboardStats.appendChild(tile);
      });
      exportButton.disabled = !rows.length;
      list.replaceChildren();
      if (!filtered.length) {
        list.appendChild(el("p", "eg-monthly-msg", rows.length ? "لا توجد نتائج مطابقة للبحث." : "لا توجد حسابات مسجلة."));
        return;
      }
      var grades = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "المهارات" };
      filtered.forEach(function (a) {
        var card = el("article", "eg-account-card");
        var info = el("div", "eg-account-info");
        var name = el("strong", "", a.full_name || "بدون اسم");
        name.appendChild(el("span", "eg-account-status", a.login_blocked ? "الدخول موقوف" : "الدخول متاح"));
        info.appendChild(name);
        info.appendChild(el("div", "", (a.email || "بلا بريد") + " — " + (grades[a.grade] || a.grade || "بدون صف")));
        info.appendChild(el("div", "", (a.approved ? "معتمد" : "بانتظار الموافقة") + " — تاريخ التسجيل: " + dateLabel(a.created_at)));
        var action = el("button", "", a.login_blocked ? "إعادة تفعيل الدخول" : "إيقاف الحساب");
        action.type = "button";
        action.addEventListener("click", async function () {
          var block = !a.login_blocked;
          var prompt = block
            ? "تأكيد إيقاف حساب " + (a.full_name || "") + "؟\nلن يستطيع تسجيل الدخول، وستُحفظ كل نتائجه ودرجاته وتقدمه."
            : "تأكيد إعادة تفعيل حساب " + (a.full_name || "") + "؟\nسيتمكن من تسجيل الدخول مرة أخرى.";
          if (!window.confirm(prompt)) return;
          action.disabled = true;
          count.textContent = block ? "جارٍ إيقاف الحساب..." : "جارٍ إعادة تفعيل الحساب...";
          try {
            var changed = await sb.rpc("admin_set_account_blocked", { p_user_id: a.user_id, p_blocked: block });
            if (changed.error) {
              count.textContent = "تعذر تعديل الحساب: " + changed.error.message;
              action.disabled = false;
              return;
            }
            await load();
          } catch (e) {
            count.textContent = "تعذر الاتصال. حدّث القائمة للتأكد من حالة الحساب.";
            action.disabled = false;
          }
        });
        var remove = el("button", "eg-account-delete", "حذف نهائي");
        remove.type = "button";
        remove.addEventListener("click", async function () {
          var exactName = String(a.full_name || "").trim();
          if (!window.confirm("تحذير: الحذف النهائي سيزيل حساب " + exactName + " وبياناته المرتبطة، ومنها تقدم الدروس ونتائج الامتحانات. لا يمكن التراجع عن ذلك.")) return;
          var typedName = window.prompt("للتأكيد، اكتب اسم الحساب كما يظهر بالضبط:\n" + exactName);
          if (typedName === null || typedName.trim() !== exactName) {
            count.textContent = "تم إلغاء الحذف: الاسم المكتوب غير مطابق.";
            return;
          }
          if (!window.confirm("تأكيد أخير: حذف " + exactName + " نهائيًا؟")) return;
          remove.disabled = true;
          count.textContent = "جارٍ حذف الحساب وبياناته المرتبطة...";
          try {
            var deleted = await sb.rpc("admin_delete_account", { p_user_id: a.user_id });
            if (deleted.error) {
              count.textContent = "تعذر حذف الحساب: " + deleted.error.message;
              remove.disabled = false;
              return;
            }
            count.textContent = "تم حذف حساب " + exactName + " نهائيًا. تم تحديث سجل الإدارة.";
            await load();
          } catch (e) {
            count.textContent = "تعذر تأكيد الحذف بسبب مشكلة اتصال. حدّث القائمة قبل إعادة المحاولة.";
            remove.disabled = false;
          }
        });
        card.append(info, action, remove);
        list.appendChild(card);
      });
    }
    async function load() {
      if (loading) return;
      loading = true;
      refresh.disabled = true;
      count.textContent = "جارٍ تحميل الحسابات...";
      try {
        var result = await sb.rpc("admin_list_accounts", { p_grade: null });
        if (result.error) {
          rows = [];
          list.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الحسابات: " + result.error.message));
          count.textContent = "فشل تحميل القائمة.";
          return;
        }
        rows = result.data || [];
        draw();
        await loadAudit();
      } catch (e) {
        count.textContent = "تعذر الاتصال بقاعدة البيانات.";
      } finally {
        loading = false;
        refresh.disabled = false;
      }
    }
    search.addEventListener("input", draw);
    grade.addEventListener("change", draw);
    refresh.addEventListener("click", load);
    auditRefresh.addEventListener("click", loadAudit);
    host.appendChild(section);
    await load();
  }

  async function mountAdmin() {
    var panel = document.getElementById("admin-panel");
    var P = window.EnglirisePerm;
    var sb = client();
    if (!panel || !sb || panel.querySelector("#eg-monthly-admin") || adminStarted) return;
    adminStarted = true;
    // The main portal reveals this panel using the admins table, while the
    // permissions RPC can briefly report a stale/default role during startup.
    // Confirm the same signed-in account directly against its own admin row
    // before mounting the monthly controls; never rely on a UI role alone.
    var isAdmin = false;
    try {
      if (P && P.load) await P.load();
      isAdmin = !!(P && P.isAdmin && P.isAdmin());
      if (!isAdmin && sb.auth && sb.auth.getUser) {
        var authResult = await sb.auth.getUser();
        var user = authResult && authResult.data && authResult.data.user;
        if (user && !authResult.error) {
          var adminResult = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
          isAdmin = !!(adminResult && !adminResult.error && adminResult.data);
        }
      }
    } catch (e) {
      isAdmin = false;
    }
    if (!isAdmin) { adminStarted = false; return; }
    // Admins can open the Grade 12 course directly from the dashboard,
    // where the URL may not carry ?grade=grade12. courseInfo() is the
    // authoritative Grade 12 course selector for this monthly-access module.
    var course = await courseInfo();
    if (!course) { adminStarted = false; return; }
    var profiles = await sb.from("profiles").select("id,full_name,grade,approved").eq("grade", "grade12").eq("approved", true).order("full_name").limit(2000);
    var section = el("section", "eg-monthly-admin");
    section.id = "eg-monthly-admin";
    section.setAttribute("aria-labelledby", "eg-monthly-admin-title");
    section.appendChild(el("h5", "", "إدارة الاشتراك الشهري"));
    section.appendChild(el("p", "", "الحسابات الموجودة حاليًا للتجربة وليست طلابًا فعليين. استخدمها لاختبار الاشتراك شهرًا بشهر؛ ولا يتغير وصول أي حساب إلا عند تفعيل القفل الشهري بعد اكتمال الاختبار."));
    var accountHost = el("div");
    section.appendChild(accountHost);
    loadAccountManagement(sb, accountHost);
    var overview = el("div", "eg-monthly-overview-wrap");
    section.appendChild(overview);
    if (!profiles.error) {
      var refreshOverview = function () { return renderAdminOverview(sb, course, profiles.data || [], overview); };
      window.__egRefreshMonthlyOverview = refreshOverview;
      refreshOverview();
    }
    if (profiles.error) {
      section.appendChild(el("p", "eg-monthly-msg", "تعذر تحميل قائمة الطلاب: " + profiles.error.message));
    } else {
      var row = el("div", "eg-admin-row");
      var studentLabel = el("label", "", "الطالب");
      var student = el("select");
      student.id = "eg-monthly-student";
      student.appendChild(new Option("اختر الطالب", ""));
      (profiles.data || []).forEach(function (p) {
        var option = new Option((p.full_name || "طالب") + " — " + (p.approved ? "مفعّل" : "غير مفعّل"), p.id);
        student.appendChild(option);
      });
      studentLabel.appendChild(student);
      var monthLabel = el("label", "", "الشهر");
      var month = el("select");
      month.id = "eg-monthly-month";
      MONTHS.forEach(function (m) { month.appendChild(new Option(m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1], String(m.no))); });
      monthLabel.appendChild(month);
      row.append(studentLabel, monthLabel);
      section.appendChild(row);
      var row2 = el("div", "eg-admin-row");
      var daysLabel = el("label", "", "مدة الاشتراك بالأيام");
      var days = el("input");
      days.type = "number"; days.min = "1"; days.max = "365"; days.value = "30"; days.id = "eg-monthly-days";
      daysLabel.appendChild(days);
      var actionLabel = el("label", "", "تفعيل");
      var grant = el("button", "", "تفعيل / تجديد الشهر");
      grant.type = "button";
      actionLabel.appendChild(grant);
      row2.append(daysLabel, actionLabel);
      section.appendChild(row2);
      var preview = el("p", "eg-monthly-state-note", "معاينة فقط: اختار طالبًا وشهرًا لعرض تاريخ الانتهاء المتوقع دون حفظ أي تغيير.");
      preview.setAttribute("aria-live", "polite");
      section.appendChild(preview);
      var message = el("p", "eg-monthly-msg", "اختار الطالب لعرض اشتراكاته الحالية.");
      message.setAttribute("aria-live", "polite");
      section.appendChild(message);
      var previewToken = 0;
      async function updateGrantPreview() {
        var token = ++previewToken;
        if (!student.value) { preview.textContent = "معاينة فقط: اختار طالبًا وشهرًا لعرض تاريخ الانتهاء المتوقع دون حفظ أي تغيير."; return; }
        var n = Number(month.value), d = Number(days.value);
        if (!Number.isInteger(d) || d < 1 || d > 365) { preview.textContent = "أدخل مدة صحيحة من يوم إلى 365 يومًا."; return; }
        preview.textContent = "جارٍ حساب تاريخ التجديد المتوقع...";
        var current = await sb.rpc("admin_month_access", { p_user_id: student.value, p_course_id: course.id });
        if (token !== previewToken) return;
        if (current.error) { preview.textContent = "تعذرت المعاينة: " + current.error.message; return; }
        var existing = (current.data || []).find(function (r) { return Number(r.month_no) === n; });
        var active = existing && existing.is_active && new Date(existing.expires_at).getTime() > Date.now();
        var base = active ? new Date(existing.expires_at).getTime() : Date.now();
        var expected = new Date(base + d * 86400000);
        preview.textContent = active
          ? "معاينة تجديد: الاشتراك نشط؛ ستُضاف " + d + " يومًا إلى تاريخ انتهائه الحالي (" + dateLabel(existing.expires_at) + ")، ليصبح الانتهاء المتوقع " + dateLabel(expected.toISOString()) + ". لم يتم حفظ أي تغيير."
          : "معاينة تفعيل: لا يوجد اشتراك نشط لهذا الشهر؛ سيبدأ من الآن لمدة " + d + " يومًا، والانتهاء المتوقع " + dateLabel(expected.toISOString()) + ". لم يتم حفظ أي تغيير.";
      }
      var list = el("div");
      section.appendChild(list);
      student.addEventListener("change", function () {
        if (student.value) renderAdminRecords(sb, course.id, student.value, list, message);
        else list.replaceChildren();
        updateGrantPreview();
      });
      month.addEventListener("change", updateGrantPreview);
      days.addEventListener("input", updateGrantPreview);
      grant.addEventListener("click", async function () {
        if (!student.value) { message.textContent = "اختار الطالب الأول."; return; }
        var n = Number(month.value), d = Number(days.value);
        if (!Number.isInteger(d) || d < 1 || d > 365) { message.textContent = "مدة الاشتراك من يوم إلى 365 يوم."; return; }
        var selected = student.options[student.selectedIndex];
        var studentName = selected ? selected.textContent : "الطالب المحدد";
        var confirmText = "تأكيد تفعيل / تجديد الاشتراك؟\n\nالطالب: " + studentName +
          "\nالشهر: " + monthName(n) + " (الوحدتان " + MONTHS[n - 1].units.join(" و") + ")" +
          "\nالمدة المضافة: " + d + " يوم\n\nلن يتم خصم أي مبلغ أو تعديل تقدم الطالب أو درجاته.";
        if (!window.confirm(confirmText)) return;
        grant.disabled = true;
        message.textContent = "جارٍ تفعيل " + monthName(n) + "...";
        try {
          var result = await sb.rpc("admin_grant_month_access", { p_user_id: student.value, p_course_id: course.id, p_month_no: n, p_days: d });
          if (result.error) { message.textContent = "تعذر التفعيل: " + result.error.message; return; }
          message.textContent = "تم تفعيل " + monthName(n) + " لمدة " + d + " يوم.";
          renderAdminRecords(sb, course.id, student.value, list, message);
          updateGrantPreview();
          if (typeof window.__egRefreshMonthlyOverview === "function") window.__egRefreshMonthlyOverview();
        } catch (e) {
          message.textContent = "تعذر إكمال العملية بسبب مشكلة اتصال. راجع الاشتراك قبل إعادة المحاولة.";
        } finally {
          grant.disabled = false;
        }
      });
    }
    var title = panel.querySelector("h4");
    if (title && title.parentNode) title.parentNode.insertBefore(section, title.nextSibling);
    else panel.insertBefore(section, panel.firstChild);
  }

  function scan() {
    var grade = new URLSearchParams(location.search).get("grade");
    // Only the student course layout is grade-scoped. Do not return early:
    // doing so also prevented the admin monthly panel from mounting on other
    // dashboard routes (or URLs carrying a different grade parameter).
    if (!grade || grade === "grade12") {
      // Prefer the real unit container. A legacy .pair-cards may exist earlier
      // in a hidden pane and must not become the insertion anchor for month cards.
      // Public curriculum exploration uses .pair-cards; monthly subscription cards belong only inside an opened course lesson layout.
      var grid = document.querySelector("#app .cu-wrap") || document.querySelector("#app .pair-cards");
      var existing = document.querySelector("#app .eg-monthly-wrap");
      if (existing) nestCourseUnits(existing);
      if (grid && !existing && !studentRendering) {
        // Keep the original course container attached until renderStudent has
        // inserted the real monthly cards. The fallback used to move the units
        // and remove every empty .cu-wrap first, which detached `grid`;
        // renderStudent then could not insert its fully populated card layout.
        if (client()) {
          studentRendering = true;
          renderStudent(grid).catch(function () {
            // If the metadata request fails, still show the three month shells
            // and preserve the lesson DOM rather than leaving a blank pane.
            if (grid.parentNode && !document.querySelector("#app .eg-monthly-wrap")) {
              renderStudentFallback(grid);
            }
          }).finally(function () { studentRendering = false; });
        } else {
          existing = renderStudentFallback(grid);
        }
      }
    }
    // Admin mounting must run regardless of the current course URL/grade.
    mountAdmin();
  }
  function start() {
    addStyles();
    scan();
    if (typeof MutationObserver !== "undefined" && !observer) {
      observer = new MutationObserver(function () { scan(); });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", scan);
    window.addEventListener("load", scan, { once: true });
    if (window.EnglirisePerm && window.EnglirisePerm.load) window.EnglirisePerm.load().then(scan).catch(function () {});
    if (!scanTimer) {
      scanTimer = window.setInterval(function () {
        scan();
        scanRetries += 1;
        if (document.querySelector("#app .eg-monthly-wrap") || scanRetries >= 20) {
          window.clearInterval(scanTimer);
          scanTimer = null;
        }
      }, 1000);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();