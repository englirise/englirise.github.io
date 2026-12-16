/* Englirise — assistant permissions (v2: areas and grades)
 * Loads the signed-in account's role, areas and grades from the database (public.my_permissions),
 * then shows only the admin-panel areas and grade tabs that account holds.
 * This is convenience only: every rule here is enforced again by RLS and the RPCs on the server.
 */
(function () {
  "use strict";

  var AREA_LABELS = {
    lessons: "الدروس",
    exams: "الامتحانات",
    homework: "الواجبات",
    students: "الطلاب",
    reports: "التقارير"
  };

  /* Static blocks of the admin panel, by area. Anything listed is hidden from an
     assistant who does not hold that area. */
  var GRADE_LABELS = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  var AREA_SELECTORS = {
    lessons: [
      "#course-form", "#lesson-form", "#weekly-plan-form", "#weekly-admin-list", "#adm-list",
      'section[aria-labelledby="lesson-files-title"]',
      'section[aria-labelledby="quizq-title"]',
      'section[aria-labelledby="vocab-title"]',
      'section[aria-labelledby="qa-inbox-title"]',
      'section[aria-labelledby="ls-title"]',
      'section[aria-labelledby="course-groups-admin-title"]'
    ],
    exams: [
      'section[aria-labelledby="exam-manager-title"] > header.exam-admin-heading',
      'section[aria-labelledby="exam-manager-title"] > .exam-admin-grid',
      'section[aria-labelledby="exam-question-editor-title"]',
      'section[aria-labelledby="exam-admin-results-title"]',
      'section[aria-labelledby="placementq-title"]'
    ],
    homework: [
      'section[aria-labelledby="asg-title"]',
      'section[aria-labelledby="voice-inbox-title"]'
    ],
    students: [
      'section[aria-labelledby="teacher-dash-title"]'
    ],
    reports: [
      'section[aria-labelledby="weekly-report-title"]',
      'section[aria-labelledby="exam-reminder-title"]',
      'section[aria-labelledby="follow-up-title"]',
      'section[aria-labelledby="all-reports-title"]'
    ]
  };

  /* Cards that the extras scripts add at run time, matched on their heading text. */
  var HEADING_RULES = [
    ["لوحة المدير", "panel"], ["لوحة المساعد", "panel"], ["المساعدون", "admin"],
    ["سجل التغييرات", "admin"], ["نسخة احتياطية", "admin"],
    ["إدارة الاشتراك الشهري", "admin"], ["استعراض المحتوى الشهري — حساب المدير", "admin"],
    ["إضافة كورس", "lessons"], ["إضافة درس", "lessons"], ["أكواد تفعيل", "lessons"],
    ["ورقة عمل للطباعة", "lessons"], ["ملفات الدروس", "lessons"], ["تدريب سريع", "lessons"],
    ["بنك الكلمات", "lessons"], ["أسئلة الطلاب على الدروس", "lessons"],
    ["ملخص نصي تحت الفيديو", "lessons"], ["صور المفردات", "lessons"],
    ["الأخطاء الشائعة", "lessons"], ["جدولة نشر", "lessons"], ["إعلانات", "lessons"],
    ["استيراد CSV", "lessons"], ["الكورسات", "lessons"], ["خطة الأسبوع", "lessons"],
    ["الحصص اللايف", "lessons"],
    ["مركز الامتحانات", "exams"], ["امتحاناتك", "exams"], ["محرر الأسئلة", "exams"],
    ["بنك الأسئلة", "exams"], ["أسئلة هذا الامتحان", "exams"],
    ["استيراد مجموعة أسئلة", "exams"], ["نتائج الطلاب", "exams"], ["ملخص الأداء", "exams"],
    ["اختبار تحديد المستوى", "exams"], ["تحليل صعوبة الأسئلة", "exams"],
    ["ربط سؤال بدرس", "exams"], ["بنك السنين السابقة", "exams"],
    ["الواجبات", "homework"], ["تصحيح غرفة الكتابة", "homework"],
    ["تسجيلات الطلاب الصوتية", "homework"], ["إجابات جاهزة", "homework"],
    ["موضوع الكتابة الأسبوعي", "homework"],
    ["لوحة متابعة الطلاب", "students"], ["مراقبة غرفة المذاكرة", "students"],
    ["تذاكر الطلاب", "students"],
    ["التقرير الأسبوعي", "reports"], ["تذكير بالامتحان", "reports"],
    ["طلاب محتاجين متابعة", "reports"], ["تقارير كل الطلاب", "reports"],
    ["تحليلات", "reports"], ["روابط أولياء الأمور", "reports"],
    ["الاقتراحات والشكاوى", "reports"], ["تقييمات الدروس", "reports"],
    ["آراء الطلاب", "reports"], ["مستواهم نازل", "reports"], ["تقرير شهري لطالب", "reports"]
  ];

  var state = { role: "student", areas: [], grades: [], loadedFor: null, ready: false };
  var applying = false;
  var observer = null;

  /* One identity per page. Every card that asks "who is signed in" used to make
     its own round trip to /auth/v1/user: a student page fired ~19 of them and an
     admin page 40+, and they queue at the auth server until the page times out.
     Share one answer for ten seconds and drop it when the session changes. */
  var getUserShared = false;
  function shareIdentity(sb) {
    if (getUserShared || !sb || !sb.auth || typeof sb.auth.getUser !== "function") return;
    getUserShared = true;
    var orig = sb.auth.getUser.bind(sb.auth);
    var cached = null, at = 0, TTL = 10000;
    sb.auth.getUser = function () {
      var now = Date.now();
      if (cached && now - at < TTL) return cached;
      at = now;
      cached = orig().catch(function (e) { cached = null; throw e; });
      return cached;
    };
    try {
      sb.auth.onAuthStateChange(function () { cached = null; at = 0; });
    } catch (e) {}
  }

  function client() {
    var sb = window.__sb || null;
    if (sb) shareIdentity(sb);
    return sb;
  }

  /* permissions.js runs just before portal.js creates the client, so catch it
     as soon as it appears instead of waiting for the first card to ask. */
  (function catchClient() {
    if (window.__sb) { shareIdentity(window.__sb); return; }
    var n = 0;
    var t = setInterval(function () {
      if (window.__sb) { shareIdentity(window.__sb); clearInterval(t); }
      else if (++n > 200) clearInterval(t);
    }, 10);
  })();

  function areaFor(text) {
    var t = String(text || "");
    for (var i = 0; i < HEADING_RULES.length; i++) {
      if (t.indexOf(HEADING_RULES[i][0]) >= 0) return HEADING_RULES[i][1];
    }
    return null;
  }

  function can(area) {
    if (state.role === "admin") return true;
    if (area === "admin") return false;
    return state.areas.indexOf(area) >= 0;
  }

  function gradeList() {
    return state.grades.map(function (g) { return GRADE_LABELS[g] || g; });
  }

  function labelList() {
    return state.areas.map(function (a) { return AREA_LABELS[a] || a; });
  }

  /* ---- visibility ------------------------------------------------------- */

  function hide(el) {
    if (!el || el.nodeType !== 1) return;
    el.hidden = true;
    el.setAttribute("data-perm-hidden", "1");
  }

  function gateStatic(panel) {
    Object.keys(AREA_SELECTORS).forEach(function (area) {
      AREA_SELECTORS[area].forEach(function (sel) {
        var nodes = panel.querySelectorAll(sel);
        for (var i = 0; i < nodes.length; i++) {
          if (can(area)) {
            if (nodes[i].getAttribute("data-perm-hidden") === "1") {
              nodes[i].hidden = false;
              nodes[i].removeAttribute("data-perm-hidden");
            }
          } else {
            hide(nodes[i]);
          }
        }
      });
    });
  }

  function gateHeadings(panel) {
    var heads = panel.querySelectorAll("h4, h5, h6");
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i];
      var area = areaFor(h.textContent);
      if (area === "panel") continue;          /* the panel title always stays */
      if (area && can(area)) continue;
      /* climb to the smallest block that this heading heads */
      var block = h;
      while (block.parentElement && block.parentElement !== panel &&
             block.parentElement.querySelectorAll("h4, h5, h6").length === 1) {
        block = block.parentElement;
      }
      if (block === h) {
        /* a bare heading: hide it and its immediate siblings are handled by the selectors above */
        hide(h);
      } else {
        hide(block);
      }
    }
  }

  /* Section tabs of the panel: hide the ones whose area the assistant does not hold,
     and move to a tab that is available. */
  var TAB_AREAS = {
    content: ["lessons"],
    exams: ["exams"],
    asg: ["homework", "lessons"],
    students: ["students", "reports"],
    access: ["admin"]
  };

  function gateTabs() {
    var tabs = [].slice.call(document.querySelectorAll(".ag-stab"));
    if (!tabs.length) return;
    var first = null;
    tabs.forEach(function (b) {
      var need = TAB_AREAS[b.getAttribute("data-tab")] || [];
      var ok = !need.length || need.some(can);
      b.style.display = ok ? "" : "none";
      if (ok && !first) first = b;
    });
    /* the عام tab only holds teacher-only tools */
    if (state.role !== "admin") {
      var gen = document.querySelector('.ag-gtab[data-grade="general"]');
      if (gen) {
        if (gen.classList.contains("on")) {
          var g12 = document.querySelector('.ag-gtab[data-grade="grade12"]') || document.querySelector(".ag-gtab");
          if (g12) { try { g12.click(); } catch (e) {} }
        }
        gen.style.display = "none";
      }
    }
    /* grade tabs: an assistant only gets the grades the teacher gave them */
    if (state.role !== "admin") {
      var gtabs = [].slice.call(document.querySelectorAll(".ag-gtab[data-grade]"));
      var firstG = null;
      gtabs.forEach(function (b) {
        var g = b.getAttribute("data-grade");
        if (g === "general") return;
        var ok = state.grades.indexOf(g) >= 0;
        b.style.display = ok ? "" : "none";
        if (ok && !firstG) firstG = b;
      });
      var curG = document.querySelector(".ag-gtab.on");
      if (curG && curG.style.display === "none" && firstG) { try { firstG.click(); } catch (e) {} }
    }
    var on = document.querySelector(".ag-stab.on");
    if (on && on.style.display === "none" && first) {
      try { first.click(); } catch (e) {}
    }
  }

  function addBadge(panel) {
    if (state.role !== "assistant") return;
    var title = panel.querySelector("h4");
    if (title) title.textContent = "لوحة المساعد";
    if (document.getElementById("perm-badge")) return;
    var p = document.createElement("p");
    p.id = "perm-badge";
    p.className = "sub";
    p.style.margin = "0 0 10px";
    p.textContent = state.areas.length
      ? "أنت مساعد. الأقسام المتاحة لك: " + labelList().join("، ") + ". " +
        (state.grades.length ? "الصفوف: " + gradeList().join("، ") + ". " : "لسه مفيش صف متفعّل لك، كلّم الأستاذ. ") +
        "أي تغيير تعمله بيتسجل باسمك في سجل التغييرات."
      : "حسابك مساعد لكن مفيش أقسام مفعّلة لسه. كلّم الأستاذ.";
    if (title && title.parentNode) title.parentNode.insertBefore(p, title.nextSibling);
    else panel.insertBefore(p, panel.firstChild);
  }

  function apply() {
    if (state.role === "admin") return;
    var panel = document.getElementById("admin-panel");
    if (!panel || panel.hidden) return;
    if (applying) return;
    applying = true;
    try {
      gateStatic(panel);
      gateHeadings(panel);
      gateTabs();
      addBadge(panel);
    } finally {
      applying = false;
    }
  }

  function watch() {
    var panel = document.getElementById("admin-panel");
    if (!panel || observer) return;
    if (typeof MutationObserver === "undefined") return;
    var pending = null;
    observer = new MutationObserver(function () {
      if (pending) return;
      pending = setTimeout(function () { pending = null; apply(); }, 150);
    });
    observer.observe(panel, { childList: true, subtree: true });
    /* the panel is built while hidden, so re-check while it is open */
    /* The observer above only sees the panel; this also covers the panel being
       opened, which is a click, and the tab coming back. No timer. */
    var recheck = function () { if (state.role !== "admin" && state.ready && !panel.hidden) apply(); };
    if (window.engOnChange) window.engOnChange(recheck); else recheck();
  }

  /* ---- load ------------------------------------------------------------- */

  function load(user) {
    var sb = client();
    if (!sb) return Promise.resolve(state);
    if (state.pending) return state.pending;
    var id = user && user.id;
    if (!id) {
      /* One identity lookup per page, shared by every caller. */
      state.pending = sb.auth.getUser().then(function (r) {
        var u = r && r.data && r.data.user;
        state.pending = null;
        return u ? load(u) : state;
      }).catch(function () { state.pending = null; return state; });
      return state.pending;
    }
    if (state.loadedFor === id && state.ready) return Promise.resolve(state);
    return sb.rpc("my_permissions").then(function (r) {
      if (!r.error && r.data) {
        state.role = r.data.role || "student";
        state.areas = Array.isArray(r.data.areas) ? r.data.areas : [];
        state.grades = Array.isArray(r.data.grades) ? r.data.grades : [];
      }
      state.loadedFor = id;
      state.ready = true;
      watch();
      apply();
      return state;
    }).catch(function () {
      state.loadedFor = id;
      state.ready = true;
      return state;
    });
  }

  function reset() {
    state.role = "student";
    state.areas = [];
    state.grades = [];
    state.loadedFor = null;
    state.ready = false;
    state.pending = null;
  }

  window.EnglirisePerm = {
    load: load,
    reset: reset,
    apply: apply,
    can: can,
    isAdmin: function () { return state.role === "admin"; },
    isAssistant: function () { return state.role === "assistant"; },
    role: function () { return state.role; },
    areas: function () { return state.areas.slice(); },
    grades: function () { return state.grades.slice(); },
    hasGrade: function (g) { return state.role === "admin" || state.grades.indexOf(g) >= 0; },
    gradeLabel: function (g) { return GRADE_LABELS[g] || g; },
    label: function (a) { return AREA_LABELS[a] || a; },
    LABELS: AREA_LABELS,
    AREAS: ["lessons", "exams", "homework", "students", "reports"]
  };
})();

/* net-dedupe: one shared request for identical Supabase reads.
   Why: an admin page load fires ~170 REST requests at once, the project's
   connection pool serialises them, and single calls then queue for 10s+ even
   though the database answers in under a millisecond. This collapses the
   duplicate reads. It changes no data, no query and no access rule.
   - identical in-flight GETs share one network request
   - a finished GET is reused briefly: 15s for identity, permission and
     reference-table reads, 2s for everything else
   - a write (POST/PATCH/PUT/DELETE) drops the reads for the table it wrote to,
     and for an RPC call everything except the identity lookups, so the next
     read of what changed is fresh and a heartbeat stops wiping the rest
   Turn it off for a page with ?nodedupe or window.__netDedupe = false. */
(function () {
  "use strict";
  if (window.__netDedupeInstalled) return;
  var nativeFetch = window.fetch;
  if (!nativeFetch) return;
  window.__netDedupeInstalled = true;
  var LONG_MS = 15000, SHORT_MS = 2000;
  var CACHE_MAX = 120, CACHE_MAX_BYTES = 4 * 1024 * 1024, cacheBytes = 0;
  var cache = Object.create(null), inflight = Object.create(null);
  var stats = window.__netDedupeStats = { requests: 0, reused: 0 };
  function isApi(url) { return url.indexOf("supabase.co/rest/v1/") !== -1; }
  function isIdentity(url) {
    return /\/rest\/v1\/admins(\?|$)/.test(url) || /\/rest\/v1\/rpc\/my_permissions(\?|$)/.test(url);
  }
  function isReference(url) {
    return /\/rest\/v1\/(profiles|lessons|lesson_progress|exam_results|exams|courses|course_access|vocab_words|exam_questions|exam_attempt_answers|weekly_lesson_plan|study_sessions)(\?|$)/.test(url);
  }
  function ttlFor(url) { return (isIdentity(url) || isReference(url)) ? LONG_MS : SHORT_MS; }
  function make(rec) {
    var body = (rec.status === 204 || rec.status === 304) ? null : rec.body;
    return new Response(body, { status: rec.status, statusText: rec.statusText, headers: rec.headers });
  }
  function drop(key) {
    var old = cache[key];
    if (old) cacheBytes -= old._engBytes || 0;
    delete cache[key];
  }
  function remember(key, rec) {
    rec._engBytes = (rec.body || "").length * 2;
    if (rec._engBytes > CACHE_MAX_BYTES) return;
    drop(key);
    cache[key] = rec;
    cacheBytes += rec._engBytes;
    while (cacheBytes > CACHE_MAX_BYTES || Object.keys(cache).length > CACHE_MAX) {
      var oldestKey = null, oldestAt = Infinity;
      for (var k in cache) {
        if (cache[k].at < oldestAt) { oldestAt = cache[k].at; oldestKey = k; }
      }
      if (oldestKey === null) break;
      drop(oldestKey);
    }
  }
  // A write only drops the reads it can actually change: the table it wrote to,
  // or - for an RPC or storage call, where the table is unknown - everything
  // except the identity lookups, which do not change during a page's life.
  function invalidate(url) {
    var m = /\/rest\/v1\/([A-Za-z0-9_]+)/.exec(url), table = m ? m[1] : "";
    if (!table || table === "rpc") {
      for (var k in cache) { if (!isIdentity(k)) drop(k); }
      return;
    }
    var prefix = "/rest/v1/" + table + "?";
    for (var k2 in cache) { if (k2.indexOf(prefix) !== -1) drop(k2); }
  }
  window.fetch = function (input, init) {
    var url = "", method = "GET";
    try {
      url = typeof input === "string" ? input : (input && input.url) || "";
      method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    } catch (e) {}
    if (window.__netDedupe === false || /[?&]nodedupe(=|&|$)/.test(location.search) || !url || !isApi(url)) {
      return nativeFetch.apply(window, arguments);
    }
    if (method !== "GET" && method !== "HEAD") {
      invalidate(url);
      return nativeFetch.apply(window, arguments);
    }
    // Scope cached and in-flight reads to the active bearer token. RLS can return
    // different rows for the same URL after an account switch; URL-only keys could
    // otherwise briefly reuse the previous student's response in the new session.
    var requestKey = url;
    try {
      var requestHeaders = new Headers((input && input.headers) || {});
      if (init && init.headers) {
        new Headers(init.headers).forEach(function (value, name) {
          requestHeaders.set(name, value);
        });
      }
      requestKey += "|auth:" + (requestHeaders.get("Authorization") || "anonymous");
    } catch (e) {
      requestKey += "|auth:unknown";
    }
    stats.requests++;
    var now = Date.now(), hit = cache[requestKey];
    if (hit && now - hit.at < hit.ttl) { stats.reused++; return Promise.resolve(make(hit)); }
    if (inflight[requestKey]) { stats.reused++; return inflight[requestKey].then(make); }
    var p = nativeFetch.apply(window, arguments).then(function (res) {
      return res.text().then(function (body) {
        var rec = {
          at: Date.now(), ttl: ttlFor(url), body: body,
          status: res.status, statusText: res.statusText, headers: res.headers
        };
        if (res.ok) remember(requestKey, rec);
        return rec;
      });
    });
    inflight[requestKey] = p;
    p.then(function () { delete inflight[requestKey]; }, function () { delete inflight[requestKey]; });
    return p.then(make);
  };
})();
