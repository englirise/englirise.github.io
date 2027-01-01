/* Englirise sync bundle - built in course.html script order. Originals stay on the server. */
/* ==== js/access-mode.js ==== */
/* حالة فتح الكورسات والشهور: لكل كورس مفتاح، وجوه كل كورس مفتاح لكل شهر.
   القيم: all (مفتوح للكل) / sub (حسب الاشتراك — الافتراضي) / off (مقفول للكل).
   الإعداد محفوظ في site_images بمفتاح flag.access_map كـJSON، وقراءته متاحة
   للزوار — نفس مكان الترم والمسار البريطاني، من غير جداول جديدة. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var map = { courses: {} };

  function norm(v) {
    v = String(v == null ? "" : v).trim().toLowerCase();
    if (v === "all" || v === "open") return "all";
    if (v === "off" || v === "closed") return "off";
    return "sub";
  }
  function parse(raw) {
    try {
      var j = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (j && typeof j === "object") {
        map = { courses: (j.courses && typeof j.courses === "object") ? j.courses : {} };
      }
    } catch (e) {}
  }

  try { parse(sessionStorage.getItem("eng_access_map")); } catch (e) {}

  /* الافتراضي دايمًا «حسب الاشتراك» لو مفيش إعداد. */
  window.engAccessCourse = function (courseId) {
    var c = map.courses[String(courseId || "")];
    return norm(c && c.mode);
  };
  window.engAccessMonth = function (courseId, month) {
    var c = map.courses[String(courseId || "")];
    if (!c) return "sub";
    var m = c.months && c.months[String(Number(month) || "")];
    if (m) return norm(m);
    return norm(c.mode);
  };
  window.engAccessMode = function () { return "sub"; }; /* توافق للنسخة القديمة */

  window.engAccessReady = fetch(URL + "/rest/v1/site_images?select=url&key=eq.flag.access_map", {
    headers: { apikey: KEY, Authorization: "Bearer " + KEY }
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
    if (Array.isArray(rows) && rows.length) {
      parse(rows[0].url);
      try { sessionStorage.setItem("eng_access_map", JSON.stringify(map)); } catch (e) {}
    }
    return map;
  }).catch(function () { return map; });
})();

;
/* ==== js/net-cache.js ==== */
/* Englirise: answer duplicate reads once.
   The course page loads a dozen scripts and several of them ask for the same
   tables at the same moment (profiles, courses, exams, lessons... each asked
   three or four times). That is most of why a course page fires ~180 requests
   and takes seconds to show the lessons. This wraps window.fetch so an
   identical read (same URL and same session) is fetched once and shared, and
   any write to the database clears the whole read cache.

   Only GET requests to /rest/v1/ are affected. Auth, storage, realtime and
   every write go straight through. */
(function () {
  "use strict";
  if (window.__engNetCache) return;
  window.__engNetCache = true;

  /* بوابة الجلسة: البلوكات اللي بتسأل عن بيانات الطالب نفسه (أخطائي، سلسلتي،
     تقدمي) مش بتتحط خالص لو مفيش جلسة — بدل ما تسأل السيرفر وترجع 401.
     لو مقدرناش نتأكد (خطأ أو مهلة) بنسمح بالتحميل زي الأول، عشان طالب مسجل
     ميفقدش بلوكاته أبداً بسبب شبكة وحشة. */

  /* الجلسة المتخزنة في المتصفح: بنقراها بشكل متزامن بدل ما نستنى
     auth.getSession()، لأن النداء ده ممكن يعلّق (قفل المتصفح أو شبكة واقفة)
     فيقفل الصفحة كلها على «جارٍ التحميل». */
  window.engStoredSession = function () {
    try {
      var store = window.localStorage, base = null;
      for (var i = 0; i < store.length; i++) {
        var k = store.key(i);
        if (!k || k.indexOf("sb-") !== 0 || k.indexOf("-auth-token") === -1) continue;
        base = k.split(".0")[0];
        break;
      }
      if (!base) return null;
      var raw = store.getItem(base);
      if (!raw) {
        var parts = [], j = 0, piece = store.getItem(base + "." + j);
        while (piece != null) { parts.push(piece); j++; piece = store.getItem(base + "." + j); }
        raw = parts.length ? parts.join("") : null;
      }
      if (!raw) return null;
      var s = JSON.parse(raw);
      return s && s.user ? s : null;
    } catch (e) { return null; }
  };
  /* وعد واحد للجلسة بحد زمني: المتخزنة الأول، وبعدها getSession كتحقق. */
  window.engSessionReady = function () {
    var stored = window.engStoredSession();
    if (stored) return Promise.resolve(stored);
    var c = window.__sb;
    if (!c || !c.auth || !c.auth.getSession) return Promise.resolve(null);
    return Promise.race([
      c.auth.getSession().then(function (r) { return (r && r.data && r.data.session) || null; },
                               function () { return null; }),
      new Promise(function (res) { setTimeout(function () { res(window.engStoredSession()); }, 4000); })
    ]);
  };
  window.__engNoSession = false;
  window.__engReady = false;
  var gates = [];
  var bound = false;
  function bindAuth(c) {
    if (bound || !c || !c.auth || !c.auth.onAuthStateChange) return;
    bound = true;
    try {
      c.auth.onAuthStateChange(function (event, session) {
        /* هاتف مشترك: طالب تاني بيدخل، أو خروج — لازم الكاش يتمسح. بس مسحه
           مع كل حدث دخول كان بيمسح كاش دافي بعد ما الصفحة قرأت، فالشرط هنا
           إن المستخدم نفسه اتغير أو خرج. تجديد التوكن مش تغيير حساب. */
        var id = (session && session.user && session.user.id) || "";
        if (event === "SIGNED_OUT" || (id && window.__engUid && id !== window.__engUid)) {
          cache.clear(); clearLastGood(); clearSaved(); clearIdMemo();
        }
        if (id) window.__engUid = id;
        if (!(session && session.user)) return;
        window.__engNoSession = false;
        window.__engReady = true;
        if (window.__engHadSession) return;
        window.__engHadSession = true;
        gates.slice().forEach(function (cb) {
          try { cb(true); } catch (e) {}
          var gi = gates.indexOf(cb);
          if (gi !== -1) gates.splice(gi, 1);
        });
      });
    } catch (e) {}
  }
  window.engSignedIn = function (cb) {
    gates.push(cb);
    var done = false;
    function finish(ok) {
      if (done) return;
      done = true;
      if (!ok) window.__engNoSession = true;
      window.__engReady = true;
      /* أول رد: لو فيه جلسة، البلوك بيرسم نفسه بنفسه زي ما كان قبل البوابة. */
      if (!ok) return;
      if (!window.__engHadSession) { window.__engHadSession = true; return; }
      try { cb(true); } catch (e) {}
      var gi = gates.indexOf(cb);
      if (gi !== -1) gates.splice(gi, 1);
    }
    var waited = 0;
    var tick = setInterval(function () {
      waited += 50;
      var c = window.__sb;
      if (c && c.auth && c.auth.getSession) {
        clearInterval(tick);
        try {
          bindAuth(c);
          /* الجلسة المتخزنة بتجاوب فوراً؛ getSession بيبقى التحقق في الخلفية. */
          if (window.engStoredSession()) { finish(true); return; }
          c.auth.getSession().then(function (r) {
            finish(!!(r && r.data && r.data.session));
          }, function () { finish(true); });
        } catch (e) { finish(true); }
        return;
      }
      if (waited >= 4000) { clearInterval(tick); finish(true); }
    }, 50);
  };

  /* بعض الوحدات القديمة تبدأ قراءات الطالب مباشرة عند تحميل course.html،
     قبل أن يخلص مسار init() من getSession(). القراءات دي لا معنى لها للزائر
     أصلًا، وتركها تخرج بالـ anon key ينتج 401 في الـConsole. نحجز فقط الجداول
     وRPCs الخاصة بالجلسة؛ الطلبات العامة وتسجيل الدخول والكتابات لا تمر من هنا.
     لو مفيش جلسة نرجّع قائمة فارغة محليًا، من غير إرسال طلب غير صالح للسيرفر. */
  var privateTableReadRe = /\/rest\/v1\/(?:exams|exam_attempts|exam_results|lesson_progress|mock_results|mistake_notebook|study_sessions|student_profiles|notify_prefs|saved_words|my_cards|parent_links)(?:\?|$)/;
  var privateRpcReadRe = /\/rest\/v1\/rpc\/(?:my_|weekly_|daily_|current_|review_|top_)[^?]*(?:\?|$)|\/rest\/v1\/rpc\/(?:publish_due|am_i_admin)(?:\?|$)/;
  var sessionDecision = null;
  function getSessionDecision() {
    if (sessionDecision) return sessionDecision;
    sessionDecision = new Promise(function (resolve) {
      var waited = 0;
      var tick = setInterval(function () {
        var c = window.__sb;
        if (c && c.auth && c.auth.getSession) {
          clearInterval(tick);
          try {
            c.auth.getSession().then(function (r) {
              resolve(!!(r && r.data && r.data.session));
            }, function () { resolve(true); });
          } catch (e) { resolve(true); }
          return;
        }
        waited += 25;
        if (waited >= 4000) { clearInterval(tick); resolve(true); }
      }, 25);
    });
    return sessionDecision;
  }
  function emptyPrivateRead() {
    return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
  }

  /* ~40 modules each watch the page and rebuild their card the moment it
     disappears. The course page re-renders its container, every card is
     "missing", every observer rebuilds and fetches, the data arrives, the
     container re-renders again — a build/read loop that was the top source of
     database calls. One central brake: each observer runs at most once every
     1.5s and bursts are collapsed into a single call. The cards still appear
     (a little later), but the loop cannot spin at full speed. */
  (function () {
    var Native = window.MutationObserver;
    if (!Native || Native.__engThrottled) return;
    function Throttled(cb) {
      var last = 0, timer = null, pending = null, self = this;
      var observer = new Native(function (muts) {
        pending = muts;
        var now = Date.now(), wait = Math.max(0, 1500 - (now - last));
        if (timer) return;
        timer = setTimeout(function () {
          timer = null; last = Date.now();
          try { cb(pending, self); } catch (e) {}
        }, wait);
      });
      this._o = observer;
      this.observe = function (t, o) { return observer.observe(t, o); };
      this.disconnect = function () { if (timer) { clearTimeout(timer); timer = null; } return observer.disconnect(); };
      this.takeRecords = function () { return observer.takeRecords(); };
      return this;
    }
    Throttled.__engThrottled = true;
    Throttled.prototype = Native.prototype;
    try { window.MutationObserver = Throttled; } catch (e) {}
  })();

  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!origFetch || typeof Response !== "function") return;

  /* pg_stat_statements on the live database: these read-only rpcs are called tens
     of thousands of times (my_skill_report 138k, my_study_group 132k,
     current_story 79k, review_due 62k, daily_word 61k, my_mistakes 59k,
     my_looks 57k, weekly_snapshot 56k, top_wrong_questions 49k, am_i_admin 30k)
     on a 20 MB database. Each one is an HTTP request with a pooler auth and a
     set_config round trip, which is what the NANO box cannot afford. */

  /* نسخة على الجهاز من آخر رد ناجح لكل قراءة. قاعدة البيانات لما تقع، الصفحة
     بتفتح بآخر بيانات معروفة بدل سكرول لانهائي أو صفحة فاضية، وبعدين تحدّث في
     الخلفية. المفتاح بياخد آخر 10 حروف من التوكن، مش التوكن نفسه. */
  var PERSIST_PREFIX = "eng-read:";
  var PERSIST_MAX = 120;
  var PERSIST_MAX_BYTES = 2 * 1024 * 1024;
  function persistKey(key) {
    var parts = String(key).split("|");
    var tag = (parts[1] || "").slice(-10);
    return PERSIST_PREFIX + parts[0] + (tag ? "#" + tag : "");
  }
  /* تنظيف مرة واحدة عند الفتح: أي رد فاضي محفوظ من نسخة قديمة (قبل ما نمنع
     حفظ الردود الفاضية) بيتمسح، عشان الطالب اللي عنده نسخة قديمة مايفضلش
     شايف «مفيش حاجة» لحد ما مدة الكاش تخلص. */
  (function purgeEmptySaved() {
    try {
      var store = window.localStorage, kill = [];
      for (var i = 0; i < store.length; i++) {
        var k = store.key(i);
        if (!k || k.indexOf(PERSIST_PREFIX) !== 0) continue;
        var v = store.getItem(k);
        if (v && v.indexOf('"body":"[]"') !== -1) kill.push(k);
      }
      kill.forEach(function (k) { try { store.removeItem(k); } catch (e) {} });
    } catch (e) {}
  })();
  function saveRead(pk, snap, sel) {
    try {
      if (!snap || snap.status < 200 || snap.status >= 300) return;
      if (!snap.body || snap.body.length > 300000) return;
      /* رد فاضي ([]) ميتحفظش على الجهاز: ده أكتر رد بيتغيّر — كورس جديد، درس
         جديد، أو صف الطالب اللي الأستاذ لسه ظابطه. كان بيتحفظ، فالطالب يفضل
         شايف «مفيش حاجة» لحد ما مدة الكاش تخلص حتى بعد ما البيانات تتضاف. */
      if (snap.body === "[]") return;
      var store = window.localStorage;
      var index = [];
      try { index = JSON.parse(store.getItem(PERSIST_PREFIX + "__index") || "[]"); } catch (e) { index = []; }
      var rec = JSON.stringify({ t: Date.now(), body: snap.body, status: snap.status,
                                 sel: sel === undefined ? null : sel, uid: uidOf() });
      /* مدخل لوحده أكبر من ميزانية الكاش كلها مش بيتحفظ من الأصل: كان بيتكتب
         وبعدين يتشال في نفس اللحظة، وده بيحجز أكبر مساحة ممكنة على الفاضي. */
      if (rec.length * 2 > PERSIST_MAX_BYTES) return;
      store.setItem(pk, rec);
      index = index.filter(function (k) { return k !== pk; });
      index.push(pk);
      while (index.length > PERSIST_MAX) { try { store.removeItem(index.shift()); } catch (e) {} }
      var total = 0;
      index.forEach(function (k) {
        var item = null;
        try { item = store.getItem(k); } catch (e) {}
        total += item ? item.length * 2 : 0;
      });
      while (index.length > PERSIST_MAX || total > PERSIST_MAX_BYTES) {
        var oldestKey = index.shift();
        var oldestItem = null;
        try { oldestItem = store.getItem(oldestKey); } catch (e) {}
        total -= oldestItem ? oldestItem.length * 2 : 0;
        try { store.removeItem(oldestKey); } catch (e) {}
      }
      store.setItem(PERSIST_PREFIX + "__index", JSON.stringify(index));
    } catch (e) {}
  }
  function loadRead(pk) {
    try {
      var raw = window.localStorage.getItem(pk);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o.body !== "string") return null;
      /* نسخة محفوظة لحساب تاني على نفس الموبايل مش بتتقرأ. */
      var me = uidOf();
      if (o.uid && me && o.uid !== me) return null;
      return { body: o.body, status: o.status || 200, statusText: "OK", t: o.t || 0,
               sel: o.sel === undefined ? null : o.sel,
               headers: new Headers({ "Content-Type": "application/json" }) };
    } catch (e) { return null; }
  }
  function clearSaved() {
    try {
      var store = window.localStorage, index = [];
      try { index = JSON.parse(store.getItem(PERSIST_PREFIX + "__index") || "[]"); } catch (e) { index = []; }
      index.forEach(function (k) { try { store.removeItem(k); } catch (e) {} });
      store.removeItem(PERSIST_PREFIX + "__index");
    } catch (e) {}
  }
  /* am_assistant و feature_flags كانوا بيتنادوا 4 و5 مرات في فتحة الصفحة الواحدة
     (كل موديول بيسأل لوحده) — بقوا داخلين على نفس كاش الهوية. */
  var IDENTITY_RPC = /\/rest\/v1\/rpc\/(am_i_admin|am_assistant|feature_flags|my_[a-z_]+|current_story|weekly_[a-z_]+|daily_word|review_due|top_wrong_questions)\b/;
  /* مفاتيح الميزات بتتغير من اللوحة، فالكاش بتاعها قصير مش 5 دقايق. */
  var FLAGS_TTL = 30000;
  var IDENTITY_TTL = 300000; // identity answers stay shared for the whole session window
  /* The name lists (profiles, admins) change when someone signs up, not between
     two page loads. A saved copy younger than this is used as-is with no request
     at all: a directory lookup per page load becomes one per half hour. */
  var DIRECTORY_TTL = 1800000;
  /* Content the teacher edits now and then, not per second: courses, lessons,
     exams, questions, word lists, files. Ten minutes is fresh enough for a study
     session and saves re-reading the same rows on every screen. */
  var CONTENT_RE = /\/rest\/v1\/(courses|lessons|exams|exam_questions|lesson_quiz_questions|placement_questions|vocab_words|lesson_files|weekly_lesson_plan|course_groups)\b/;
  var CONTENT_TTL = 1200000;   // 20 min: content tables are served from the saved copy, no request
  /* المحتوى اللي الأستاذ بيكتبه والتلميذ بيقراه زي ما هو: دروس، كورسات، بنك
     أسئلة، خطط، ملفات، إعدادات. مفيش حاجة فيه بتتغير في ثانية، فنسخة محفوظة
     عمرها أقل من ربع ساعة بتتقدم من غير أي طلب. أسئلة الامتحان ونتائجه مش هنا. */
  var STABLE_RE = /\/rest\/v1\/(courses|lessons|lesson_files|exam_question_bank|placement_questions|vocab_words|weekly_lesson_plan|course_groups|past_paper_sets|past_papers|app_settings|testimonials|announcements|site_images|unit_titles|skill_lessons|listening_scripts)\b/;
  var STABLE_TTL = 1800000;
  /* صفوف بتتغير والامتحان شغال: أسئلة، محاولات، إجابات، نتايج. مبتتحفظش. */
  var VOLATILE_RE = /\/rest\/v1\/(exam_questions|exam_attempts|exam_attempt_answers|exam_answers|exam_results|exam_written_answers|mock_results|lesson_quiz_results|lesson_quiz_answers|review_items|tickets|ticket_messages|assignment_submissions)\b/;
  function identityEmpty() {
    return rebuild({ body: "[]", status: 200, statusText: "OK",
                     headers: new Headers({ "Content-Type": "application/json" }) });
  }
  var TTL = 30000;          // a read stays shared for 30s
  var RPC_SHARE_TTL = 30000; // identical read-only rpc calls share one answer
  var AUTH_TTL = 10000;     // the signed-in identity stays shared for 10s
  var MAX = 400;            // hard cap on cached reads

  /* Boot opens ~180 reads at once. Chrome then holds dozens of sockets to the
     project, and when the proxy drops an idle one the tab can stop reaching
     Supabase entirely while a fresh tab is fine. So reads go through a small
     queue, and a read that never answers is abandoned and retried once instead
     of leaving a card spinning forever. */
  var MAX_CONCURRENT = 12;
  var READ_TIMEOUT = 15000;
  var active = 0;
  var waiting = [];

  /* A read that fails is retried twice with a growing pause (400ms then 1.2s),
     and only for failures that look temporary: a 5xx from the gateway, 429, 408,
     or a socket that died. A 404 or a 401 is the server answering, and retrying
     it just adds load. After BREAKER_LIMIT temporary failures in a row the
     breaker opens for 20s: reads are answered from the last saved copy instead
     of hammering a box that is already down. */
  var MAX_ATTEMPTS = 2;
  var BACKOFF = [800];
  var BREAKER_LIMIT = 3;
  var BREAKER_OPEN_MS = 60000;
  var failures = 0;
  var breakerUntil = 0;

  function acquire() {
    if (active < MAX_CONCURRENT) { active++; return Promise.resolve(); }
    /* A read waiting behind eight hung requests must not wait for ever: after
       10s it goes out anyway. On a database that is timing out, this is what
       keeps one slow query from freezing every other card on the page. */
    return new Promise(function (res) {
      var settled = false;
      var timer = setTimeout(function () { if (settled) return; settled = true; active++; res(); }, 10000);
      waiting.push(function () { if (settled) return; settled = true; clearTimeout(timer); res(); });
    });
  }
  function release() {
    var next = waiting.shift();
    if (next) { next(); return; }
    active = Math.max(0, active - 1);
  }
  function timed(fn) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error("supabase_read_timeout"));
      }, READ_TIMEOUT);
      fn().then(function (r) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(r);
      }, function (e) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(e);
      });
    });
  }
  /* A read that fails must never turn into a thrown TypeError inside this
     wrapper: callers get the last value we did get for that URL if we have one,
     otherwise a plain 503 the app can show as "could not load" instead of a
     broken screen. */
  var lastGood = new Map();
  var LAST_GOOD_MAX = 80;
  var LAST_GOOD_MAX_BYTES = 6 * 1024 * 1024;
  var LAST_GOOD_TTL = 10 * 60 * 1000;
  var lastGoodBytes = 0;

  function clearLastGood() {
    lastGood.clear();
    lastGoodBytes = 0;
  }

  function rememberLastGood(key, snap) {
    if (!snap || typeof snap.body !== "string") return;
    var bytes = snap.body.length * 2;
    if (bytes > LAST_GOOD_MAX_BYTES) return;
    if (lastGood.has(key)) {
      lastGoodBytes -= lastGood.get(key)._engBytes || 0;
      lastGood.delete(key);
    }
    lastGood.set(key, {
      body: snap.body,
      status: snap.status,
      statusText: snap.statusText,
      headers: snap.headers,
      t: Date.now(),
      _engBytes: bytes
    });
    lastGoodBytes += bytes;
    while (lastGood.size > LAST_GOOD_MAX || lastGoodBytes > LAST_GOOD_MAX_BYTES) {
      var oldestKey = lastGood.keys().next().value;
      if (oldestKey === undefined) break;
      var oldest = lastGood.get(oldestKey);
      lastGoodBytes -= oldest._engBytes || 0;
      lastGood.delete(oldestKey);
    }
  }

  function unreachable() {
    return { body: JSON.stringify({ message: "unreachable", code: "ENGLIRISE_UNREACHABLE" }),
             status: 503, statusText: "Service Unavailable",
             headers: new Headers({ "Content-Type": "application/json" }) };
  }

  function transient(status) { return status >= 500 || status === 429 || status === 408; }
  function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function noteFail() {
    failures++;
    if (failures >= BREAKER_LIMIT) { breakerUntil = Date.now() + BREAKER_OPEN_MS; failures = 0; }
  }
  function noteOk() { failures = 0; breakerUntil = 0; }

  function queuedRead(fn, key, retried) {
    function fallback() {
      if (key && lastGood.has(key)) {
        var saved = lastGood.get(key);
        if (Date.now() - saved.t > LAST_GOOD_TTL) {
          lastGoodBytes -= saved._engBytes || 0;
          lastGood.delete(key);
        } else {
          try { console.warn("englirise: using the last saved copy of " + key.split("?")[0].split("/").pop()); } catch (x) {}
          return rebuild(saved);
        }
      }
      try { console.warn("englirise: could not reach the server for " + String((key || "").split("?")[0].split("/").pop())); } catch (x) {}
      return rebuild(unreachable());
    }
    /* The breaker: the server is down or out of memory, so asking again only
       makes it worse. A read we already have an answer for is answered from
       that copy. A read we have never seen (a page opening during the outage)
       waits for the breaker to close and then asks once: answering it with a
       503 straight away left the page on a spinner for ever, because the page
       had already given up by the time the database came back. */
    if (Date.now() < breakerUntil) {
      if (key && lastGood.has(key)) return Promise.resolve(fallback());
      if (retried) return Promise.resolve(fallback());
      var waitMs = Math.min(BREAKER_OPEN_MS, Math.max(0, breakerUntil - Date.now()) + 60);
      return pause(waitMs).then(function () { return queuedRead(fn, key, true); });
    }
    return acquire().then(function () {
      var done = false;
      function finish() { if (!done) { done = true; release(); } }
      function attempt(n) {
        return timed(fn).then(function (r) {
          if (r && transient(r.status)) {
            noteFail();
            if (n + 1 < MAX_ATTEMPTS) {
              return pause(BACKOFF[Math.min(n, BACKOFF.length - 1)]).then(function () { return attempt(n + 1); });
            }
            finish();
            return fallback();
          }
          noteOk();
          return r;
        }, function (err) {
          /* مهلة معناها السيرفر بطيء مش واقف؛ فتح القاطع عليها كان بيحوّل
             شبكة بطيئة لصفحة فاضية. الفشل الحقيقي (5xx/شبكة) بس هو اللي بيتحسب. */
          if (!(err && err.message === "supabase_read_timeout")) noteFail();
          /* A timeout means the box is loaded. Retrying it adds load and makes
             the wait longer, so a timeout is never retried. */
          var max = (err && err.message === "supabase_read_timeout") ? 1 : MAX_ATTEMPTS;
          if (n + 1 < max) {
            return pause(BACKOFF[Math.min(n, BACKOFF.length - 1)]).then(function () { return attempt(n + 1); });
          }
          throw err;
        });
      }
      return attempt(0).then(function (r) { finish(); return r; }, function (e) { finish(); return fallback(); });
    });
  }
  var cache = new Map();    // key -> {t: timestamp, p: Promise<Response>}

  /* أسئلة الهوية (am_i_admin / my_permissions / am_assistant) بتتسأل من كذا
     موديول في نفس فتحة الصفحة: 4–5 نداءات متطابقة. الرد بيتحسب من التوكن، فمفيش
     سبب نسأل تاني قبل ما يخلص. كاش صغير لوحده، بيتفضى لما الحساب يتغير أو يخرج،
     والفشل (401 وغيره) مابيتحفظش. */
  var ID_MEMO_TTL = 120000;
  var idMemo = new Map();
  function clearIdMemo() { idMemo.clear(); }

  function authOf(init) {
    var h = init && init.headers;
    if (!h) return "";
    try {
      if (typeof Headers !== "undefined" && h instanceof Headers) return h.get("authorization") || "";
      if (Array.isArray(h)) {
        for (var i = 0; i < h.length; i++) if (String(h[i][0]).toLowerCase() === "authorization") return String(h[i][1]);
        return "";
      }
      for (var k in h) if (String(k).toLowerCase() === "authorization") return String(h[k]);
    } catch (e) {}
    return "";
  }

  /* Two scripts can ask for the same rows with the filters written in a different
     order; the URL differs but the answer is identical. Sort the query string so
     those collapse into one request. */
  function normalize(url) {
    var cut = url.indexOf("?");
    if (cut === -1) return url;
    var base = url.slice(0, cut);
    var parts = url.slice(cut + 1).split("&").filter(Boolean);
    parts.sort();
    return base + "?" + parts.join("&");
  }

  function methodOf(init) {
    return String((init && init.method) || "GET").toUpperCase();
  }

  /* ---- مجموعة القراءة: رد واحد لكل (جدول + فلتر) ----
     عشرين موديول بيسألوا عن نفس الصفوف بأعمدة مختلفة
     (`profiles?select=full_name` جنب `profiles?select=full_name,grade`).
     PostgREST بيعتبرهم URLs مختلفة، فكل واحد كان طلب لوحده و~900 بايت
     هيدرز حتى لما الرد `[]`. دلوقتي المفتاح جدول+فلتر، والمجموعة فاكرة
     الأعمدة اللي معاها: الطلب الأضيق بيتجاوب من الكاش، والأوسع بيقرأ
     المجموعة مرة واحدة باتحاد العمودين. */
  function groupOf(url) {
    var cut = url.indexOf("?");
    if (cut === -1) return { key: url, sel: null };
    var base = url.slice(0, cut);
    var parts = url.slice(cut + 1).split("&").filter(Boolean);
    var sel = null, rest = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].indexOf("select=") === 0) { sel = parts[i].slice(7); continue; }
      rest.push(parts[i]);
    }
    rest.sort();
    if (sel === null) return { key: base + "?" + rest.join("&"), sel: null };
    var decoded;
    try { decoded = decodeURIComponent(sel); } catch (e) { decoded = sel; }
    /* embeds/casts/aliases مش آمن دمجها، فبتاخد مفتاح URL كامل زي الأول. */
    if (/[():]/.test(decoded)) { parts.sort(); return { key: base + "?" + parts.join("&"), sel: null }; }
    return { key: base + "?" + rest.join("&"), sel: decoded };
  }
  function selSet(sel) {
    if (sel === null || sel === undefined) return null;
    var out = [], parts = String(sel).split(",");
    for (var i = 0; i < parts.length; i++) { var p = parts[i].trim(); if (p) out.push(p); }
    return out;
  }
  /* هل الرد اللي معانا فيه كل الأعمدة اللي الطالب بيسأل عنها؟ */
  function covers(held, want) {
    if (want === null || want === undefined) return held === null || held === undefined;
    if (held === null || held === undefined) return false;
    if (String(held) === "*" || String(want) === "*") return true;
    var have = selSet(held), need = selSet(want);
    if (!have || !need) return false;
    for (var i = 0; i < need.length; i++) if (have.indexOf(need[i]) === -1) return false;
    return true;
  }
  function unionSel(a, b) {
    if (a === null || a === undefined) return b;
    if (b === null || b === undefined) return a;
    if (a === "*" || b === "*") return "*";
    var out = selSet(a).slice();
    selSet(b).forEach(function (c) { if (out.indexOf(c) === -1) out.push(c); });
    return out.join(",");
  }
  function withSelect(url, sel) {
    if (sel === null || sel === undefined) return url;
    var cut = url.indexOf("?");
    var base = cut === -1 ? url : url.slice(0, cut);
    var parts = cut === -1 ? [] : url.slice(cut + 1).split("&").filter(Boolean)
      .filter(function (p) { return p.indexOf("select=") !== 0; });
    parts.push("select=" + encodeURIComponent(sel));
    return base + "?" + parts.join("&");
  }

  /* ---- قراءات الفتحة في طلب واحد ----
     عشرين موديول كل واحد بيقرأ جدوله. دالة read_bundle على السيرفر بتقرأ
     كل الجداول المطلوبة في نداء واحد (SECURITY INVOKER، يعني RLS بيطبّق زي
     أي قراءة عادية). هنا بنجمع طلبات القراءة اللي بتحصل في نفس اللحظة
     (60 مللي) ونبعتها مرة واحدة، وكل مستدعي بياخد رده. أي حاجة مش بسيطة
     (embeds، in.(...)، count=exact، single) بتروح بطريقها العادي، ولو الدالة
     رجّعت أي خطأ كل الطلبات بترجع للطريق العادي ومش بنحاول تاني. */
  var BUNDLE_GAP = 500, BUNDLE_MAX = 14, BUNDLE_TIMEOUT = 12000, BUNDLE_ITEM_TIMEOUT = 6000;
  /* الدفعة الواحدة لازم تكون كلها بنفس الجلسة: لو أول طلب فيها كان بلا توكن،
     الفانكشن كانت بتتنفّذ كـ anon وترجع [] لكل الجداول المحمية، والرد الفاضي
     ده كان بيتخزن تحت مفتاح الطالب المسجّل. عشان كده كل جلسة ليها طابور لوحدها. */
  var bundleQ = {}, bundleTimer = null, bundleBroken = false, BUNDLE_WAIT = 1500;
  var FILTER_OPS = { eq: 1, neq: 1, gt: 1, gte: 1, lt: 1, lte: 1, is: 1, like: 1, ilike: 1 };

  function bundleable(url, init, sel) {
    if (bundleBroken) return null;
    if (sel === null || sel === undefined) return null;
    if (!/^(\*|[a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*)$/.test(sel)) return null;
    var m = /^https?:\/\/[^/]+\/rest\/v1\/([a-z_][a-z0-9_]{1,40})(\?|$)/.exec(url);
    if (!m) return null;
    var table = m[1];
    var h = init && init.headers, acc = "";
    try {
      if (h && typeof h.get === "function") acc = h.get("accept") || "";
      else if (h) for (var hk in h) if (String(hk).toLowerCase() === "accept") acc = String(h[hk]);
    } catch (e) {}
    if (/pgrst\.object/.test(acc)) return null;
    var q = url.indexOf("?") === -1 ? "" : url.slice(url.indexOf("?") + 1);
    var parts = q.split("&").filter(Boolean);
    /* ٣١ ديسمبر: الدفعة كانت بترجّع صفوف سؤال تاني على نفس الجدول — الفلتر
       والـlimit والـorder بيتوهوا في رد read_bundle، فالطالب بيشوف دروس أو
       حجوزات مش بتاعته أو صفر. الدفعة بقت للقراءة الكاملة بس (select لوحده)،
       وأي طلب فيه فلتر أو ترتيب أو حد بيروح لطلبه لوحده. */
    for (var bp = 0; bp < parts.length; bp++) {
      var bn = parts[bp].split("=")[0];
      try { bn = decodeURIComponent(bn); } catch (e) {}
      if (bn !== "select") return null;
    }
    var filters = [], order = "", limit = null, offset = null;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], eqi = p.indexOf("=");
      if (eqi === -1) return null;
      var name, value;
      try { name = decodeURIComponent(p.slice(0, eqi)); value = decodeURIComponent(p.slice(eqi + 1)); } catch (e) { return null; }
      if (name === "select") continue;
      if (name === "order") { order = value; continue; }
      if (name === "limit") { limit = parseInt(value, 10); continue; }
      if (name === "offset") { offset = parseInt(value, 10); continue; }
      if (name === "count" || name === "head" || name === "on_conflict" || name === "columns") return null;
      if (!/^[a-z_][a-z0-9_]{0,40}$/.test(name)) return null;
      var dot = value.indexOf(".");
      if (dot === -1) return null;
      var op = value.slice(0, dot), val = value.slice(dot + 1);
      /* PostgREST بيكتبها not.is.null / not.eq.x، والدالة بتفهم is/not.null وneq. */
      if (op === "not") {
        var d2 = val.indexOf("."), op2 = d2 === -1 ? val : val.slice(0, d2), v2 = d2 === -1 ? "" : val.slice(d2 + 1);
        if (op2 === "is" && v2 === "null") { op = "is"; val = "not.null"; }
        else if (op2 === "eq") { op = "neq"; val = v2; }
        else return null;
      }
      if (op === "in") {
        /* in.(a,b,c) — الدالة بتستقبلها كقايمة، مش كنص، عشان الاقتباس يبقى آمن. */
        if (!/^\(.*\)$/.test(val)) return null;
        var items = val.slice(1, -1).split(",").map(function (v) { return v.trim().replace(/^"|"$/g, ""); })
          .filter(function (v) { return v !== ""; });
        if (!items.length || items.length > 200) return null;
        filters.push([name, "in", items]);
        continue;
      }
      if (!FILTER_OPS[op]) return null;
      if (op === "like" || op === "ilike") val = val.replace(/\*/g, "%");
      filters.push([name, op, val]);
    }
    return { t: table, c: sel, f: filters, o: order, l: limit, s: offset };
  }

  function bundleAuth(init) {
    var h = init && init.headers;
    try {
      if (h && typeof h.get === "function") return h.get("authorization") || "";
      if (Array.isArray(h)) { for (var i = 0; i < h.length; i++) if (String(h[i][0]).toLowerCase() === "authorization") return String(h[i][1]); return ""; }
      for (var k in h) if (String(k).toLowerCase() === "authorization") return String(h[k]);
    } catch (e) {}
    return "";
  }
  /* كل عنصر في الدفعة ليه مهلة خاصة: لو الدفعة اتأخرت، العنصر بيرجع للطريق
     العادي من غير ما يستنى باقي الدفعة، وبيمر على بوابة الاتصالات عشان
     مايبعتش عشرين طلب مرة واحدة على شبكة بطيئة. */
  function bundleRequest(item, url, init, key) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve(queuedRead(function () { return origFetch(url, init); }, key));
      }, BUNDLE_ITEM_TIMEOUT);
      function settle(p) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(p);
      }
      var slot = bundleAuth(init);
      var q = bundleQ[slot] || (bundleQ[slot] = []);
      if (!bundleQ.firstAt) bundleQ.firstAt = Date.now();
      q.push({ item: item, url: url, init: init, settle: settle });
      if (q.length >= BUNDLE_MAX) return flushBundle();
      /* في فترة الفتح القراءات بتيجي متفرقة على ثانية تقريبًا؛ نافذة أوسع
         بتلمّها في نداء واحد بدل خمسة، وده اللي بيوفر مسارات على شبكة بطيئة. */
      /* كل قراءة جديدة بتعيد تشغيل النافذة، بس بحد أقصى BUNDLE_WAIT من أول
         عنصر: قراءات الفتحة بتيجي متفرقة على ثانية، والنافذة الثابتة كانت
         بتقفل قبل ما الدفعة تكمّل فبتطلع ٧-١١ نداء بدل واحد. */
      var age = Date.now() - (bundleQ.firstAt || Date.now());
      if (bundleTimer) clearTimeout(bundleTimer);
      bundleTimer = setTimeout(flushBundle, Math.max(60, Math.min(BUNDLE_GAP, BUNDLE_WAIT - age)));
    });
  }

  function flushBundle() {
    if (bundleTimer) { clearTimeout(bundleTimer); bundleTimer = null; }
    var queues = bundleQ; bundleQ = {};
    for (var slot in queues) if (queues.hasOwnProperty(slot)) flushOne(queues[slot]);
  }
  function flushOne(batch) {
    if (!batch.length) return;
    var first = batch[0];
    var origin = /^https?:\/\/[^/]+/.exec(first.url)[0];
    var headers = { "Content-Type": "application/json" };
    try {
      var h = first.init && first.init.headers;
      if (h && typeof h.forEach === "function") h.forEach(function (v, k) { headers[k] = v; });
      else if (h) for (var k in h) headers[k] = h[k];
    } catch (e) {}
    headers["Content-Type"] = "application/json";
    var body = JSON.stringify({ p_requests: batch.map(function (b, i) {
      return { k: String(i), t: b.item.t, c: b.item.c, f: b.item.f, o: b.item.o, l: b.item.l, s: b.item.s };
    }) });
    var ctrl = (typeof AbortController === "function") ? new AbortController() : null;
    var bail = setTimeout(function () { if (ctrl) try { ctrl.abort(); } catch (e) {} }, BUNDLE_TIMEOUT);
    origFetch(origin + "/rest/v1/rpc/read_bundle", { method: "POST", headers: headers, body: body, signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { clearTimeout(bail); if (!res.ok) throw new Error("bundle " + res.status); return res.json(); })
      .then(function (data) {
        batch.forEach(function (b, i) {
          var rows = data && data[String(i)];
          if (!Array.isArray(rows)) {
            b.settle(queuedRead(function () { return origFetch(b.url, b.init); }, null));
            return;
          }
          b.settle(new Response(JSON.stringify(rows), { status: 200, statusText: "OK",
            headers: new Headers({ "Content-Type": "application/json" }) }));
        });
      })
      .catch(function () {
        clearTimeout(bail);
        bundleBroken = true;
        batch.forEach(function (b) { b.settle(queuedRead(function () { return origFetch(b.url, b.init); }, null)); });
      });
  }

  function uidOf() {
    try {
      var s = window.engStoredSession ? window.engStoredSession() : null;
      return (s && s.user && s.user.id) || "";
    } catch (e) { return ""; }
  }

  /* Session gate for private reads only. On a cold profile the page fires its
     private GETs (my rows, my progress, my balance) before supabase-js has
     restored the session, so the first answers come back as the signed-out
     shape and get cached under that URL. A signed-in read then reuses the
     anonymous answer for its 30s window and the portal shows numbers that are
     not the student's. So a read that carries a bearer token waits for the
     session decision first. Public reads, sign-in and every write are untouched,
     and the wait gives up after 2.5s so a page can never hang on it. */
  var SESSION_WAIT = 2500;
  function waitForSession() {
    if (window.__engReady) return Promise.resolve();
    return new Promise(function (res) {
      var waited = 0;
      var t = setInterval(function () {
        waited += 50;
        if (window.__engReady || waited >= SESSION_WAIT) { clearInterval(t); res(); }
      }, 50);
    });
  }

  function snapshot(res) {
    return res.text().then(function (body) {
      return { body: body, status: res.status, statusText: res.statusText, headers: res.headers };
    });
  }

  function rebuild(snap) {
    var noBody = snap.status === 204 || snap.status === 304;
    try {
      return new Response(noBody ? null : snap.body, { status: snap.status, statusText: snap.statusText, headers: snap.headers });
    } catch (e) {
      return new Response(noBody ? null : snap.body, { status: 200, headers: snap.headers });
    }
  }

  /* One place for "run this when the page changes", instead of a timer that runs
     for ever. Debounced, and it also runs once now and once when the tab comes
     back. Returns a stop() function so a caller that is finished can disconnect. */
  window.engOnChange = function (fn, opts) {
    opts = opts || {};
    var gap = opts.debounce || 300;
    var t = null, stopped = false;
    function run() {
      if (stopped) return;
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; if (!stopped) fn(); }, gap);
    }
    var mo = null;
    if (window.MutationObserver) {
      mo = new MutationObserver(run);
      try {
        mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style"] });
      } catch (e) {}
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) run(); });
    window.addEventListener("load", run);
    run();
    return function stop() { stopped = true; if (t) clearTimeout(t); if (mo) mo.disconnect(); };
  };

  /* A signed storage URL, asked for once. The old code signed the same file
     again on every page load and retried on failure, which turned one slow sign
     request into a loop of them. Now: memory + sessionStorage cache until shortly
     before the URL expires, one shared request for callers that ask at the same
     moment, and no retry at all - a failure is remembered for the rest of the
     session so a broken box is asked once, not fifty times. */
  window.engSignedUrl = function (client, bucket, path, ttl, opts) {
    ttl = ttl || 3600;
    var key = "eng-sign:" + bucket + "/" + path;
    var mem = window.__engSign || (window.__engSign = {});
    var now = Date.now();
    if (mem[key] && mem[key].t > now) return Promise.resolve(mem[key].url);
    var failed = window.__engSignFail || (window.__engSignFail = {});
    /* فشل التوقيع بيتفتكر 20 ثانية بس مش للجلسة كلها: لو الشبكة قطعتها لحظة
       أو الجلسة اتجددت، الطالب مش لازم يفضل من غير الملف لحد ما يقفل الصفحة. */
    if (failed[key] && failed[key] > now) return Promise.resolve(null);
    if (failed[key]) delete failed[key];
    /* رابط طويل الأجل (صوت/فيديو، 7 أيام) بيتخزن في localStorage عشان يفضل
       نفسه بين الجلسات والتابات — الرابط المتغير كل مرة معناه تنزيل الملف من
       الأول كل مرة. الروابط القصيرة (pdf) تفضل في sessionStorage زي ما هي. */
    var signStore = (ttl >= 86400) ? window.localStorage : window.sessionStorage;
    try {
      var raw = signStore.getItem(key);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.url && o.t > now) { mem[key] = o; return Promise.resolve(o.url); }
      }
    } catch (e) {}
    var inflight = window.__engSignP || (window.__engSignP = {});
    if (inflight[key]) return inflight[key];
    if (!client || !client.storage) return Promise.resolve(null);
    var p = client.storage.from(bucket).createSignedUrl(path, ttl, opts).then(function (r) {
      delete inflight[key];
      var url = r && r.data && r.data.signedUrl;
      if (!url) { failed[key] = Date.now() + 20000; return null; }
      var rec = { url: url, t: Date.now() + Math.max(60, ttl - 120) * 1000 };
      mem[key] = rec;
      try { signStore.setItem(key, JSON.stringify(rec)); } catch (e) {}
      return url;
    }, function () { delete inflight[key]; failed[key] = Date.now() + 20000; return null; });
    inflight[key] = p;
    return p;
  };

  /* الملف نفسه مش الرابط بس: التوقيع بيتكرر، لكن رد سوبابيز على ملف الستوريج
     مش متكاش، فالمتصفح كان بيعيد تنزيل نفس الـmp3/الـmp4 مع كل فتحة درس.
     هنا الملف بيتحفظ في Cache Storage بمفتاح ثابت (اسم الـbucket + مسار الملف)
     فأي فتحة تانية بتاخده من الكاش من غير أي طلب شبكة. لو الطلب رجّع
     400/402/403 (رابط انتهى أو اتلغى) بنطلب رابط جديد ونكمل من غير ما الطالب
     يحس. مفيش أي تغيير في الصلاحيات: التوقيع من السيرفر وبيفشل لغير
     المشتركين زي ما هو. */
  window.engSignForget = function (bucket, path) {
    var key = "eng-sign:" + bucket + "/" + path;
    try { delete (window.__engSign || {})[key]; } catch (e) {}
    try { delete (window.__engSignFail || {})[key]; } catch (e) {}
    try { window.localStorage.removeItem(key); } catch (e) {}
    try { window.sessionStorage.removeItem(key); } catch (e) {}
  };
  window.engMediaCache = (function () {
    var NAME = "eng-media-v1";
    var MAX_FILES = 60;
    var mem = window.__engMediaBlobs || (window.__engMediaBlobs = {});
    var inflight = window.__engMediaP || (window.__engMediaP = {});
    function supported() { return typeof caches !== "undefined" && !!caches.open; }
    function keyFor(bucket, path) { return location.origin + "/__engmedia/" + bucket + "/" + path; }
    function openCache() {
      if (!supported()) return Promise.resolve(null);
      try { return caches.open(NAME); } catch (e) { return Promise.resolve(null); }
    }
    function prune(c) {
      try {
        c.keys().then(function (keys) {
          if (!keys || keys.length <= MAX_FILES) return;
          keys.slice(0, keys.length - MAX_FILES).forEach(function (k) { c.delete(k); });
        }, function () {});
      } catch (e) {}
    }
    function readAll(res, onProgress) {
      var total = 0;
      try { total = Number(res.headers.get("content-length") || 0); } catch (e) {}
      var type = "";
      try { type = res.headers.get("content-type") || ""; } catch (e) {}
      if (!onProgress || !res.body || !total || !res.body.getReader) return res.blob();
      var reader = res.body.getReader(), parts = [], got = 0;
      return (function pump() {
        return reader.read().then(function (r) {
          if (r.done) return new Blob(parts, { type: type });
          parts.push(r.value); got += r.value.length;
          try { onProgress(Math.min(1, got / total)); } catch (e) {}
          return pump();
        });
      })();
    }
    function ask(client, bucket, path, ttl) {
      if (window.engSignedUrl) return window.engSignedUrl(client, bucket, path, ttl);
      if (!client || !client.storage) return Promise.resolve(null);
      return client.storage.from(bucket).createSignedUrl(path, ttl).then(function (r) {
        return (r && r.data && r.data.signedUrl) || null;
      }, function () { return null; });
    }
    /* المقطع الصوتي على شبكة بطيئة كان ممكن يعلّق من غير نهاية، أو يقف عند
       أول انقطاع. دلوقتي كل محاولة ليها سقف زمني (45 ثانية للملفات الصوتية)،
       ولو اتأخرت أو الشبكة قطعت بنجرّب مرة تانية برابط جديد بدل ما نقول للطالب
       «مش راضي يحمّل» من أول مرة. */
    /* الملف الصوتي على شبكة بطيئة كان بياخد سقف زمني ثابت ٤٥ ثانية للتحميل
       كله، فملف ٢ ميجا على خط بطيء بيتقتل في نص الطريق وهو شغال، ويتجرّب مرة
       تانية من الأول وياخد ٤٥ ثانية كمان ويفشل — والطالب يشوف «مش راضي يحمّل».
       دلوقتي السقف على السكوت مش على المدة: طالما فيه بايتات بتوصل التحميل
       مكمّل، ولو الشبكة سكتت ٢٥ ثانية بنجرّب من جديد برابط جديد. */
    function fetchSigned(bucket, path, ttl, onProgress, client) {
      var who = client || window.__sb;
      var isAudio = /(^|\/)(listening|audio|voice)\//.test(path) || /\.mp3$|\.m4a$|\.wav$/i.test(path);
      var firstByte = isAudio ? 25000 : 15000;  /* مهلة أول رد من السيرفر */
      var overall = isAudio ? 300000 : 90000;   /* سقف أمان للمحاولة الواحدة */
      function attempt(tries) {
        return ask(who, bucket, path, ttl).then(function (url) {
          if (!url) return null;
          var ctrl = (typeof AbortController === "function") ? new AbortController() : null;
          function kill() { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }
          var tFirst = setTimeout(kill, firstByte), tAll = setTimeout(kill, overall);
          /* كل بايت جديد بيصفّر عدّاد السكوت وبياخد وقت إضافي للمحاولة */
          var prog = function (p) {
            clearTimeout(tFirst);
            clearTimeout(tAll);
            tAll = setTimeout(kill, overall);
            if (onProgress) { try { onProgress(p); } catch (e) {} }
          };
          return fetch(url, { credentials: "omit", signal: ctrl ? ctrl.signal : undefined }).then(function (res) {
            clearTimeout(tFirst);
            if (res && (res.status === 400 || res.status === 402 || res.status === 403)) {
              clearTimeout(tAll);
              if (tries > 0) return null;
              window.engSignForget(bucket, path);
              return attempt(0);
            }
            if (!res || !res.ok) { clearTimeout(tAll); return null; }
            return readAll(res, prog).then(function (b) { clearTimeout(tAll); return b; },
                                            function (e) { clearTimeout(tAll); throw e; });
          }, function (e) { clearTimeout(tFirst); clearTimeout(tAll); throw e; });
        });
      }
      /* انقطاع أو سكوت أو سقف: رابط جديد ومحاولة تانية واحدة (زي الأول) */
      function retryOnce(tries) {
        return attempt(tries).then(function (b) { return b; }, function () {
          if (tries <= 0) return null;
          window.engSignForget(bucket, path);
          return attempt(tries - 1).then(function (b) { return b; }, function () { return null; });
        });
      }
      return retryOnce(1);
    }
    function store(c, bucket, path, b) {
      try {
        c.put(keyFor(bucket, path), new Response(b)).then(function () { prune(c); }, function () {});
      } catch (e) {}
    }
    function blob(bucket, path, ttl, onProgress, client) {
      ttl = ttl || 604800;
      var k = bucket + "/" + path;
      if (mem[k]) { try { if (onProgress) onProgress(1); } catch (e) {} return Promise.resolve(mem[k]); }
      if (inflight[k]) return inflight[k];
      var p = openCache().then(function (c) {
        if (!c) return null;
        return c.match(keyFor(bucket, path)).then(function (hit) { return hit || null; }, function () { return null; })
          .then(function (hit) {
            if (!hit) return null;
            return hit.blob().then(function (b) { return (b && b.size) ? b : null; }, function () { return null; });
          })
          .then(function (hitBlob) {
            if (hitBlob) return hitBlob;
            return fetchSigned(bucket, path, ttl, onProgress, client).then(function (b) {
              if (b && b.size) store(c, bucket, path, b);
              return b;
            });
          });
      }).then(function (b) {
        delete inflight[k];
        if (b && b.size) mem[k] = b;
        return b || null;
      }, function () { delete inflight[k]; return null; });
      inflight[k] = p;
      return p;
    }
    function forget(bucket, path) {
      var k = bucket + "/" + path;
      delete mem[k];
      openCache().then(function (c) { if (c) { try { c.delete(keyFor(bucket, path)); } catch (e) {} } }, function () {});
    }
    return { blob: blob, forget: forget };
  })();

  /* ---- قراءات مش على أول شاشة بتستنى ----
     الفتحة بتعمل ~90 قراءة مرة واحدة: الدروس والتقدم جزء صغير منها، والباقي
     كروت تذاكر وآراء وامتحانات سابقة وبرومبتات كتابة وقراءات تانية مش ظاهرة
     على الشاشة الأولى. على شبكة بطيئة الباقي ده بيزاحم اللي الطالب مستنيه على
     نفس الاتصالات، فالمحتوى بيتأخر. القراءات دي بتستنى لحد ما الصفحة ترسم
     حاجة (أو الطالب يلمس، أو 20 ثانية كسقف) وبعدها بتخرج عادي — مفيش قراءة
     بتتلغي، ومفيش كتابة بتتأجل. */
  var DEFER_RE = /\/rest\/v1\/(tickets|testimonials|past_papers|past_paper_sets|past_paper_attempts|writing_prompts|writing_submissions|live_sessions|canned_replies|question_voice_replies|audit_log|leaderboard_optout|daily_challenge_results|streak_freezes|vocab_words|saved_words|review_items|mock_results|mistake_notebook|study_plan_tasks|weekly_lesson_plan|my_cards)\b/;
  var deferOpenFlag = false, deferWaiters = [];
  function deferOpen() {
    if (deferOpenFlag) return;
    deferOpenFlag = true;
    var ws = deferWaiters; deferWaiters = [];
    for (var i = 0; i < ws.length; i++) { try { ws[i](); } catch (e) {} }
  }
  function deferGate() {
    if (deferOpenFlag) return null;
    return new Promise(function (res) { deferWaiters.push(res); });
  }
  (function armDefer() {
    try {
      document.addEventListener("pointerdown", deferOpen, { once: true, passive: true });
      document.addEventListener("keydown", deferOpen, { once: true });
    } catch (e) {}
    setTimeout(deferOpen, 20000);
    var tries = 0;
    var tick = setInterval(function () {
      tries++;
      var app = document.getElementById("app");
      var painted = false;
      try { painted = !!app && app.innerText.length > 300; } catch (e) {}
      if (painted) { clearInterval(tick); setTimeout(deferOpen, 600); return; }
      if (tries > 400) clearInterval(tick);
    }, 100);
  })();

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var isRest = url.indexOf("/rest/v1/") !== -1;
    var isAuthUser = url.indexOf("/auth/v1/user") !== -1;
    if (!isRest && !isAuthUser) return origFetch(input, init);

    if (isRest && url.indexOf("/site_images") !== -1 && String((init && init.method) || "GET").toUpperCase() === "GET") {
      var siP = siteImageAnswer(url, init);
      if (siP) return siP;
    }

  /* site_images بيتقرأ من ٥ موديولات (نص الموقع، الخط، نوع الدرس، خريطة الوصول،
     الكورس) وكل واحد بيطلب مفتاح واحد — خمس رحلات لجدول صغير. هنا بنقراه مرة
     واحدة (key,url) وكل مستدعي بياخد صفه من النسخة دي. */
  var SI_TTL = 300000, siCache = null;
  function siteImageAnswer(url, init) {
    var q = url.indexOf("?") === -1 ? "" : url.slice(url.indexOf("?") + 1);
    var m = /(?:^|&)key=([^&]+)/.exec(q);
    if (!m) return null;
    var spec;
    try { spec = decodeURIComponent(m[1]); } catch (e) { return null; }
    var mode = "", pat = spec, items = null;
    if (spec.indexOf("eq.") === 0) { mode = "eq"; pat = spec.slice(3); }
    else if (spec.indexOf("like.") === 0) { mode = "like"; pat = spec.slice(5); }
    else if (spec.indexOf("in.(") === 0 && /\)$/.test(spec)) {
      mode = "in";
      items = spec.slice(4, -1).split(",").map(function (v) { return v.trim().replace(/^"|"$/g, ""); });
    } else return null;
    var wantKey = pat;
    var urlOnly = /(?:^|&)select=url(?:&|$)/.test(q);
    var single = false;
    try {
      var hh = init && init.headers, acc = "";
      if (hh && typeof hh.get === "function") acc = hh.get("accept") || "";
      else if (hh) acc = hh.Accept || hh.accept || "";
      single = /pgrst\.object/.test(acc);
    } catch (e) {}
    var om = /^https?:\/\/[^/]+/.exec(url);
    if (!om) return null;
    var now = Date.now();
    if (!siCache || now - siCache.t > SI_TTL) {
      siCache = { t: now, p: origFetch(om[0] + "/rest/v1/site_images?select=key,url", { headers: init && init.headers })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) { return Array.isArray(rows) ? rows : []; }, function () { return []; }) };
    }
    return siCache.p.then(function (rows) {
      var hit = rows.filter(function (r) {
        if (!r || typeof r.key !== "string") return false;
        if (mode === "eq") return r.key === wantKey;
        if (mode === "in") return items.indexOf(r.key) > -1;
        var rx = new RegExp("^" + wantKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/\*/g, ".*") + "$");
        return rx.test(r.key);
      });
      if (/(?:^|&)order=key(?:&|$)/.test(q)) hit.sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
      var json = { "Content-Type": "application/json" };
      if (single) {
        if (!hit.length) return new Response(JSON.stringify({ code: "PGRST116", message: "no rows" }), { status: 406, headers: new Headers(json) });
        return new Response(JSON.stringify(urlOnly ? { url: hit[0].url } : hit[0]), { status: 200, headers: new Headers(json) });
      }
      return new Response(JSON.stringify(hit.map(function (r) { return urlOnly ? { url: r.url } : r; })), { status: 200, headers: new Headers(json) });
    });
  }

    /* قراءات الطالب فقط: لا نمنع أي GET عام ولا أي POST/كتابة. */
    var requestMethod = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    /* قراءة مش على أول شاشة: بنستنى الرسم الأول قبل ما نبعتها. */
    if (false) {
      var g = deferGate();
      if (g) return g.then(function () { return window.fetch(input, init); });
    }
    var IDQ = window.__engIdq || (window.__engIdq = { q: [], timer: null, broken: false });
    function idFlush() {
      if (IDQ.timer) { clearTimeout(IDQ.timer); IDQ.timer = null; }
      var batch = IDQ.q; IDQ.q = [];
      if (!batch.length) return;
      var first = batch[0];
      var src = typeof first.input === "string" ? first.input : (first.input && first.input.url) || "";
      var origin = /^https?:\/\/[^/]+/.exec(src);
      if (!origin) { batch.forEach(function (b) { b.done(queuedRead(function () { return origFetch(b.input, b.init); }, null)); }); return; }
      var headers = { "Content-Type": "application/json" };
      try {
        var h = first.init && first.init.headers;
        if (h && typeof h.forEach === "function") h.forEach(function (v, k) { headers[k] = v; });
        else if (h) for (var k in h) headers[k] = h[k];
      } catch (e) {}
      headers["Content-Type"] = "application/json";
      var names = batch.map(function (b) { return b.name; });
      origFetch(origin[0] + "/rest/v1/rpc/read_bundle_rpcs",
        { method: "POST", headers: headers, body: JSON.stringify({ p_names: names }) })
        .then(function (res) { if (!res.ok) throw new Error("rpcbundle " + res.status); return res.json(); })
        .then(function (data) {
          batch.forEach(function (b) {
            if (!data || !(b.name in data)) {
              b.done(queuedRead(function () { return origFetch(b.input, b.init); }, null));
              return;
            }
            b.done(Promise.resolve(new Response(JSON.stringify(data[b.name]), { status: 200, statusText: "OK",
              headers: new Headers({ "Content-Type": "application/json" }) })));
          });
        })
        .catch(function () {
          /* الدالة مش موجودة أو رجّعت خطأ: بنرجع للطريق العادي مرة واحدة بس. */
          IDQ.broken = true;
          batch.forEach(function (b) { b.done(queuedRead(function () { return origFetch(b.input, b.init); }, null)); });
        });
    }
    function idQueue(name, input, init) {
      return new Promise(function (resolve) {
        IDQ.q.push({ name: name, input: input, init: init, done: resolve });
        if (IDQ.q.length >= 20) return idFlush();
        if (!IDQ.timer) IDQ.timer = setTimeout(idFlush, 200);
      });
    }
    var privateRead = isRest && (
      (requestMethod === "GET" && privateTableReadRe.test(url)) ||
      (requestMethod === "POST" && privateRpcReadRe.test(url))
    );
    if (privateRead) {
      return getSessionDecision().then(function (signedIn) {
        if (!signedIn) return emptyPrivateRead();
        var memoKey = null;
        if (requestMethod === "POST" && IDENTITY_RPC.test(url)) {
          var mbody = "";
          try { mbody = typeof init.body === "string" ? init.body : ""; } catch (e) {}
          memoKey = normalize(url) + "|" + authOf(init) + "|" + mbody;
          var mhit = idMemo.get(memoKey);
          if (mhit && Date.now() - mhit.t < ID_MEMO_TTL) return mhit.p.then(function (r) { return r.clone(); });
        }
        /* النداءات دي كانت بتروح كل واحد لوحده: ٢٠ مسار و٢٠ اتصال على شبكة
           بطيئة، وكلهم بيقعدوا يستنوا بعض. الدالة read_bundle_rpcs بتنفّذهم
           مرة واحدة، فبنجمّعهم هنا بدل ما نسيب كل موديول يفتح اتصاله. */
        /* قراءات الجداول الخاصة (exams, lesson_progress, site_images…) كانت
           برضه بتروح كل واحدة لوحدها، مع إن read_bundle بيقرأها كلها في نداء
           واحد. هنا بنمرّرها على نفس التجميع. */
        if (requestMethod === "GET") {
          var selM = /[?&]select=([^&]*)/.exec(url);
          var selV = null;
          try { selV = selM ? decodeURIComponent(selM[1]) : null; } catch (e) { selV = null; }
          var bit = selV ? bundleable(url, init, selV) : null;
          if (bit) return bundleRequest(bit, url, init, null);
        }
        var mp;
        var qn = requestMethod === "POST"
          ? (/(my_[a-z_]+|am_i_admin|am_assistant|current_story|weekly_[a-z_]+|daily_word|review_due|top_wrong_questions)/.exec(url) || [])[0]
          : "";
        var qb = init && init.body;
        var qnoArgs = !qb || qb === "{}" || qb === "null" || qb === "";
        if (qn && qnoArgs && !IDQ.broken) {
          mp = idQueue(qn, input, init).then(snapshot).then(rebuild);
        } else {
          mp = origFetch(input, init);
        }
        if (!memoKey) return mp;
        idMemo.set(memoKey, { t: Date.now(), p: mp });
        mp.then(function (r) { if (!r || !r.ok) idMemo.delete(memoKey); }, function () { idMemo.delete(memoKey); });
        if (idMemo.size > 40) {
          var oldest = null;
          idMemo.forEach(function (v, k) { if (!oldest || v.t < oldest.t) oldest = { k: k, t: v.t }; });
          if (oldest) idMemo.delete(oldest.k);
        }
        return mp.then(function (r) { return r.clone(); });
      });
    }

    /* Identity lookups: the page has ~20 cards and each one used to ask the
       auth server who is signed in. Same token, same answer, so share it for a
       few seconds. A different token is a different key, and a write clears it. */
    if (isAuthUser) {
      if (methodOf(init) !== "GET") return origFetch(input, init);
      var akey = normalize(url) + "|" + authOf(init);
      var anow = Date.now();
      var ahit = cache.get(akey);
      if (ahit && anow - ahit.t < AUTH_TTL) return ahit.p.then(function (r) { return r.clone(); });
      var ap = queuedRead(function () { return origFetch(input, init); }, null).then(snapshot).then(function (snap) { return rebuild(snap); });
      cache.set(akey, { t: anow, p: ap });
      ap.catch(function () { cache.delete(akey); });
      return ap.then(function (r) { return r.clone(); });
    }

    /* Identity reads (am_i_admin, my_bonus, current_story, my_permissions,
       weekly_challenge_board) are POST rpcs, so they never hit the GET cache.
       The dashboard shows them being called hundreds of times an hour, and each
       one is a database query on a box that is already out of memory. Two rules:
       never send one without a session (that was the 401 storm), and share the
       answer for the whole session. */
    /* ---- قراءات الهوية في مسار واحد ----
       ~20 نداء rpc/my_* كل واحد مسار مختلف، وكل مسار جديد بيدفع تمن اتصال
       كامل على شبكة بطيئة. الدالة read_bundle_rpcs بتنفّذهم مرة واحدة
       بجلسة الطالب نفسه (security invoker) وبترجّع نتيجة كل واحد بمفتاحه. */
    if (methodOf(init) !== "GET" && IDENTITY_RPC.test(url)) {
      var hasSession = !!window.engStoredSession();
      if (!hasSession && window.__engReady) return Promise.resolve(identityEmpty());
      var ikey = normalize(url) + "|" + authOf(init);
      var inow = Date.now();
      var ittl = /feature_flags/.test(url) ? FLAGS_TTL : IDENTITY_TTL;
      var ihit = cache.get(ikey);
      if (ihit && inow - ihit.t < ittl) return ihit.p.then(function (r) { return r.clone(); });
      var rpcName = (/(my_[a-z_]+|am_i_admin|current_story|weekly_[a-z_]+|daily_word|review_due|top_wrong_questions)/.exec(url) || [])[0];
      var rbody = init && init.body;
      var noArgs = !rbody || rbody === "{}" || rbody === "null" || rbody === "";
      var ip = waitForSession().then(function () {
        if (!window.engStoredSession() && window.__engReady) return identityEmpty();
        if (rpcName && noArgs && !IDQ.broken) {
          return idQueue(rpcName, input, init).then(snapshot).then(rebuild);
        }
        return queuedRead(function () { return origFetch(input, init); }, null).then(snapshot).then(rebuild);
      });
      cache.set(ikey, { t: inow, p: ip });
      ip.catch(function () { cache.delete(ikey); });
      return ip.then(function (r) { return r.clone(); });
    }

    if (methodOf(init) !== "GET") {
      /* During a boot this page makes ~20 read-only rpc calls (my_permissions,
         current_story, my_bonus, weekly_challenge_board...). Each POST used to
         wipe the whole shared read cache, so nothing was ever reused: 180
         requests went out where 75 would have. Writes only happen after the
         student acts, i.e. after the boot window. */
      var booting = (typeof window !== "undefined" && window.__bootPhase === true);
      if (!(booting && url.indexOf("/rest/v1/rpc/") !== -1)) {
        /* A write to one table must not throw away the whole read cache: the
           boot burst of ~20 upserts used to wipe it and every later card
           re-read the same rows. Only the written table's entries go. */
        var written = /\/rest\/v1\/([a-z_]+)/.exec(url);
        var tname = written ? written[1] : "";
        /* RPC قراءة بس: مش كتابة، فمش لازم يمسح كاش القراءات. قبل كده كل نداء
           من دول كان بيمسح الكاش كله، فصور الموقع والبروفايل كانت بتتعاد قراءتها
           عشر مرات في نفس الفتحة. */
        /* bind_device بيسجّل الجهاز الحالي وبيتنادى كذا مرة في نفس الفتحة؛ كان بيمسح
           كاش القراءات كل مرة، فالصفحة كانت بتعيد قراءة نفس البيانات مرتين. */
        var RPC_READ_ONLY = /^\/rest\/v1\/rpc\/(read_bundle|read_bundle_rpcs|public_[a-z_]+|my_[a-z_]+|student_[a-z_]+|grade_points_board|course_outline|am_i_admin|am_assistant|feature_flags|bind_device|current_story|weekly_challenge_board)\b/;
        /* بعض الموديولات (admin-no-pay, onboarding, features-bundle, grade-page)
           بتنادي fetch بالعنوان الكامل https://…supabase.co/rest/v1/rpc/… بدل
           المسار. الاختبار اللي بيبدأ بـ«/» كان بيفشل عليهم، فكل نداء منهم كان
           بيتعامل كإنه كتابة ويمسح كاش القراءات كله — وده اللي كان بيخلّي الصفحة
           تعيد قراءة نفس الجداول وتعمل طلبات مكررة. بنقارن بالمسار من غير
           الأصل، فالنداء بيتعرف عليه كقراءة ومابيمسحش حاجة. */
        var rpcPath = url.replace(/^https?:\/\/[^/]+/, "");
        /* نداءات القراءة (rpc) كانت بتروح للسيرفر كل مرة من غير ما تتشارك:
           في فتحة الكورس الواحدة my_month_access اتنادى 7 مرات وsite_images
           5 مرات وread_bundle 10 مرات، وكلهم نفس الرد بالظبط. دلوقتي النداء
           المتطابق (نفس المسار ونفس البادي ونفس الجلسة) بيتنفّذ مرة واحدة،
           وأي مستدعي تاني بياخد نفس الرد وهو في الطريق أو خلال 30 ثانية. */
        if (RPC_READ_ONLY.test(rpcPath)) {
          var rkey = "rpc|" + rpcPath + "|" + authOf(init) + "|" +
            (init && init.body ? String(init.body) : "");
          var rnow = Date.now();
          var rhit = cache.get(rkey);
          if (rhit && rnow - rhit.t < RPC_SHARE_TTL) return rhit.p.then(function (r) { return r.clone(); });
          var rp = origFetch(input, init).then(snapshot).then(function (snap) {
            if (!(snap.status >= 200 && snap.status < 300)) cache.delete(rkey);
            return rebuild(snap);
          });
          cache.set(rkey, { t: rnow, p: rp, sel: null });
          rp.catch(function () { cache.delete(rkey); });
          return rp.then(function (r) { return r.clone(); });
        }
        /* ٣١ ديسمبر: الحجز الجديد ماكانش بيبان للطالب لأن الرد القديم (فاضي)
           فضل في الكاش — مقارنة المفتاح كانت بتفترض عنوان نسبي، ولما بييجي
           كامل (https://…) الاختبار بيفشل والكتابة مابتامسحش قراءة نفس الجدول.
           وكمان بنمسح المحفوظ على الجهاز عشان أول قراءة بعد أي كتابة تروح للشبكة. */
        if (!tname || rpcPath.indexOf("/rest/v1/rpc/") !== -1) { cache.clear(); clearLastGood(); clearSaved(); }
        else {
          cache.forEach(function (v, k) { if (k.indexOf("/rest/v1/" + tname + "?") !== -1) cache.delete(k); });
          clearLastGood(); clearSaved();
        }
      }
      return origFetch(input, init);
    }

    var auth = authOf(init);
    var group = groupOf(url);
    var key = group.key + "|" + auth;
    var want = group.sel;
    var now = Date.now();
    var pk = persistKey(key);
    var isDir = /\/rest\/v1\/(profiles|admins)\b/.test(url);
    var isStable = STABLE_RE.test(url);
    var ttl = isDir ? DIRECTORY_TTL : (isStable ? STABLE_TTL : (CONTENT_RE.test(url) ? CONTENT_TTL : TTL));
    /* ٣١ ديسمبر: النسخة المحفوظة على الجهاز بتتخدم لقراءة الجدول الكاملة بس.
       أي طلب فيه فلتر أو ترتيب أو limit أو offset بيقرأ من الشبكة، عشان ما
       يتقدّمش ليه رد سؤال تاني على نفس الجدول (صفوف غلط أو فاضي). */
    var plainRead = (function () {
      var qi = url.indexOf("?");
      if (qi === -1) return true;
      var ps = url.slice(qi + 1).split("&").filter(Boolean);
      for (var i2 = 0; i2 < ps.length; i2++) {
        var nm = ps[i2].split("=")[0];
        try { nm = decodeURIComponent(nm); } catch (e2) {}
        if (nm !== "select") return false;
      }
      return true;
    })();
    var saved = plainRead ? loadRead(pk) : null;
    if (saved && !covers(saved.sel, want)) saved = null;
    /* دليل الأسماء والمحتوى: نسخة محفوظة طازة = صفر طلب. المحتوى اللي الأستاذ
       بيحرره (كورسات، دروس، ملفات، كلمات، خطة أسبوع) بقى داخل معاهم: النسخة
       المحفوظة عمرها أقل من TTL بتتقدم من غير أي طلب شبكة، وأي كتابة من
       اللوحة بتمسح المحفوظ كله (clearSaved) فالطالب بيشوف التعديل الجديد.
       أسئلة الامتحانات مش بتتحفظ أصلاً (VOLATILE). */
    var isContent = CONTENT_RE.test(url);
    if (saved && now - saved.t < ttl && (isDir || isStable || isContent)) return Promise.resolve(rebuild(saved));
    var hit = cache.get(key);
    if (hit && now - hit.t < ttl && covers(hit.sel, want)) return hit.p.then(function (r) { return r.clone(); });

    var started = auth ? waitForSession() : Promise.resolve();
    /* لو المجموعة معاها أعمدة ناقصة، بنقرأها مرة واحدة باتحاد العمودين بدل
       طلبين: الطالب اللي طلب الأوسع ياخد رده، واللي طلب الأضيق يتجاوب من نفس الرد. */
    var ask = want;
    if (want !== null && hit && hit.sel !== null && hit.sel !== undefined && !covers(hit.sel, want)) ask = unionSel(hit.sel, want);
    var fetchUrl = (typeof input === "string" && ask !== want) ? withSelect(input, ask) : input;
    var batchItem = (typeof input === "string") ? bundleable(fetchUrl, init, ask) : null;
    var p = started.then(function () {
      /* الدفعة مش بتعدّي على بوابة الـ12 اتصال: لو عدّت، كل عنصر فيها بيحجز
         مكان وهو مستني الفلاش، فالبوابة تقفل وباقي الصفحة تستنى 10 ثواني.
         الدفعة نفسها طلب واحد، فمش محتاجة البوابة أصلاً. */
      if (batchItem) return bundleRequest(batchItem, fetchUrl, init, key);
      return queuedRead(function () { return origFetch(fetchUrl, init); }, key);
    }).then(snapshot).then(function (snap) {
      /* رد فاشل (400 عمود مش موجود، 401، 500) ميتخزنش في المجموعة: كان بيخدم
         طلبات تانية بنفس الجدول والفلتر بأعمدة أقل وترجع فاضية. */
      if (!(snap.status >= 200 && snap.status < 300)) cache.delete(key);
      if (snap.status >= 200 && snap.status < 300) {
        rememberLastGood(key, snap);
        /* أسئلة الامتحانات ونتايجها مش بتتحفظ على الجهاز خالص: بتتشارك داخل
           الصفحة الواحدة بس، ولو الطالب قفل وفتح تاني بتتقرأ من جديد. */
        if (plainRead && !VOLATILE_RE.test(url)) saveRead(pk, snap, ask);
      }
      return rebuild(snap);
    });
    /* A signed-in read answered before the session was decided used to be kept
       out of the shared cache. The token is part of the key, so an answer can
       only ever be handed back to the same session: keeping it collapses the
       boot burst where twenty modules ask for the same rows at once. */
    cache.set(key, { t: now, p: p, sel: ask });
    /* عندنا نسخة قديمة؟ ارسمها فورًا وحدّث في الخلفية. ده اللي بيخلي الصفحة
       تفتح على قاعدة بيانات واقعة. */
    if (saved) { p.catch(function () {}); return Promise.resolve(rebuild(saved)); }
    p.catch(function () { cache.delete(key); });
    if (cache.size > MAX) {
      var oldest = null;
      cache.forEach(function (v, k) { if (!oldest || v.t < oldest.t) oldest = { k: k, t: v.t }; });
      if (oldest) cache.delete(oldest.k);
    }
    return p.then(function (r) { return r.clone(); });
  };
})();

;
/* ==== js/media-guard.js ==== */
/* حماية الفيديو (منع التحميل والكليك اليمين والصورة داخل الصورة).
   ملاحظة صريحة: ده بيمنع الطرق السهلة بس، مش حماية كاملة — أي حد عارف
   أدوات المتصفح يقدر يسجّل الشاشة. الهدف إن التحميل المباشر والكليك اليمين
   مايبقوش طريق مفروش، من غير ما نتعب الطالب في المشاهدة. */
(function () {
  "use strict";
  function guard(v) {
    if (!v || v.tagName !== "VIDEO" || v.__engGuarded) return;
    v.__engGuarded = 1;
    try { v.disablePictureInPicture = true; } catch (e) {}
    try { v.setAttribute("disablepictureinpicture", ""); } catch (e) {}
    var cl = (v.getAttribute("controlsList") || "").split(/\s+/).filter(Boolean);
    ["nodownload", "noremoteplayback"].forEach(function (k) { if (cl.indexOf(k) < 0) cl.push(k); });
    try { v.setAttribute("controlsList", cl.join(" ")); } catch (e) {}
    v.addEventListener("contextmenu", function (e) { e.preventDefault(); }, { passive: false });
  }
  function scan() {
    var all = document.querySelectorAll("video");
    for (var i = 0; i < all.length; i++) guard(all[i]);
  }
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (t && (t.tagName === "VIDEO" || (t.closest && t.closest("video")))) e.preventDefault();
  }, { passive: false });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
  try {
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  /* منع نسخ نص الدرس من غير ما نلمس الفورمات: بنمنع النسخ بس لو التحديد
     جوه محتوى الدرس، وأي input/textarea/محرر محتوى يفضل شغال عادي. */
  var GUARDED = ".cu-body,.read-body,.cu-sec,.cu-uhead";
  function editable(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return false;
    return !!el.closest("input,textarea,select,[contenteditable=''],[contenteditable='true']");
  }
  function guarded(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return false;
    return !!el.closest(GUARDED);
  }
  function blockCopy(e) {
    var sel = document.getSelection && document.getSelection();
    var node = sel && (sel.anchorNode || sel.focusNode);
    if (!node) return;
    if (editable(node)) return;
    if (guarded(node)) { e.preventDefault(); }
  }
  document.addEventListener("copy", blockCopy, true);
  document.addEventListener("cut", blockCopy, true);
  var st = document.createElement("style");
  st.textContent = GUARDED.split(",").map(function (sel) {
    return sel + "{ -webkit-user-select:none; user-select:none; }";
  }).join("");
  (document.head || document.documentElement).appendChild(st);
})();

;
/* ==== js/login-log.js ==== */
/* سجل دخول الطلاب: كل فتحة للصفحة بتسجّل صف واحد (الطالب، الوقت، الجهاز،
   المنطقة الزمنية). القراءة لكريم بس — الـRLS بتمنع أي طالب من قراءة سجل
   حد تاني، والكتابة مسموحة للطالب على صفه هو بس. */
(function () {
  "use strict";
  var KEY = "eng_login_logged";
  function client() { return window.__sb || null; }
  function deviceId() {
    try {
      var k = "eng_device_id";
      var v = localStorage.getItem(k);
      if (v && v.length >= 8) return v;
      var n = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ("dev-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
      localStorage.setItem(k, n);
      return n;
    } catch (e) { return null; }
  }
  function label() {
    var ua = navigator.userAgent || "";
    var os = /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "جهاز";
    var br = /Edg/.test(ua) ? "Edge" : (/Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : /Firefox/.test(ua) ? "Firefox" : "");
    return (os + (br ? " · " + br : "")).slice(0, 60);
  }
  function tz() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) { return null; }
  }
  function once(uid) {
    var c = client();
    if (!c || !uid) return;
    var stamp = "";
    try { stamp = localStorage.getItem(KEY) || ""; } catch (e) {}
    var now = Date.now();
    /* صف واحد كل ساعتين لنفس الجهاز — كفاية للسجل ومن غير طلبات زيادة */
    if (stamp) {
      var parts = stamp.split(":");
      if (parts[0] === uid && now - Number(parts[1] || 0) < 2 * 3600 * 1000) return;
    }
    try { localStorage.setItem(KEY, uid + ":" + now); } catch (e) {}
    c.from("login_events").insert({
      user_id: uid,
      device_id: deviceId(),
      label: label(),
      ua: (navigator.userAgent || "").slice(0, 300),
      tz: tz(),
      lang: (navigator.language || "").slice(0, 12),
      scr: (window.screen ? window.screen.width + "x" + window.screen.height : null)
    }).then(function () {}, function () {});
  }
  function start() {
    var c = client();
    if (!c || !c.auth) return;
    c.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (s && s.user) once(s.user.id);
    }, function () {});
    c.auth.onAuthStateChange(function (ev, s) {
      if (s && s.user && (ev === "SIGNED_IN" || ev === "TOKEN_REFRESHED" || ev === "INITIAL_SESSION")) once(s.user.id);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1200); });
  else setTimeout(start, 1200);
})();

;
/* ==== js/streak-freeze.js ==== */
/* Englirise: تجميد السلسلة ❄️ — الطالب يقدر يجمّد يوم واحد كل أسبوع، والسلسلة ما تتقطعش.
   بيكتب صف واحد بس في streak_freezes (يومه هو)، وبيقرأ اللي هو كتبه.

   الكارت كان بيظهر متأخر (مع الباندل التقيل) فوق العنوان، وبعدين الصفحة تعيد
   الرسم فيختفي. دلوقتي:
   - بيتحمّل مع الصفحة (مش مع الباندل)، والقراءة بتبدأ على طول من التوكن المتخزن.
   - بيتحط في نفس فريم الرسم عن طريق __engAfterRender، فمفيش ظهور واختفاء.
   - ارتفاعه محجوز من أول لحظة (min-height) فمفيش قفزة لو البيانات وصلت بعده.
   - ملوش أي علاقة بالصفحة لو الطالب مش مسجّل. مكانه صفحة «إضافات». */
(function () {
  "use strict";
  if (!/(course|profile)\.html$/.test(location.pathname)) return;
  if (window.__sfLoaded) return;
  window.__sfLoaded = 1;

  var ID = "sf-card", COOLDOWN_DAYS = 7;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var rows = null;      /* null = بنقرأ، [] = مفيش تجميد قبل كده */
  var failed = false;

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function hdr(tok, extra) {
    var h = { apikey: KEY, Authorization: "Bearer " + (tok || KEY) };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }
  function key(d) {
    var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  function homeHost() {
    var host = document.getElementById("app");
    if (!host) return null;
    if (location.hash && location.hash !== "#") return null;
    var h1 = host.querySelector("h1");
    if (!h1 || h1.textContent.trim() !== "كورساتي") return null;
    return host;
  }

  function build() {
    /* div مش section: الـsection في styles.css عليها padding 46px (مسافة أقسام
       الصفحة) وكانت بتعمل فراغ كبير حوالين الكارت. */
    var card = el("div", "card");
    card.id = ID;
    /* الارتفاع محجوز: نفس الكارت في كل الحالات (تحميل / جاهز / مش متاح). */
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px;min-height:160px;align-content:start;padding:0";
    card.appendChild(el("b", "", "تجميد السلسلة ❄️"));
    var note = el("p", "best");
    note.style.cssText = "margin:0;min-height:3.2em;line-height:1.6;font-size:.9rem";
    card.appendChild(note);
    var btn = el("button", "btn", "جمّد النهارده ❄️");
    btn.type = "button";
    btn.disabled = true;
    btn.style.cssText = "justify-self:start;padding:8px 14px;border-radius:10px;border:1px solid var(--edge,#22323f);background:transparent;color:inherit;font:inherit;cursor:pointer";
    card.appendChild(btn);
    btn.addEventListener("click", function () {
      if (btn.disabled) return;
      var s = sess();
      if (!s || !s.user) { note.textContent = "سجّل دخول الأول."; return; }
      btn.disabled = true;
      fetch(URL + "/rest/v1/streak_freezes", {
        method: "POST",
        headers: hdr(s.access_token, { "Content-Type": "application/json", Prefer: "return=minimal" }),
        body: JSON.stringify({ user_id: s.user.id, day: key(new Date()) })
      }).then(function (r) {
        if (!r.ok) { note.textContent = "مش قادر أجمّد دلوقتي. جرّب تاني بعد شوية."; btn.disabled = false; return; }
        rows = (rows || []).concat([{ day: key(new Date()) }]);
        paint(card);
      }).catch(function () { note.textContent = "مش قادر أجمّد دلوقتي. جرّب تاني بعد شوية."; btn.disabled = false; });
    });
    return card;
  }

  function paint(card) {
    var note = card.querySelector("p.best");
    var btn = card.querySelector("button");
    if (!note || !btn) return;
    if (rows === null && !failed) {
      /* بنقرأ: شرطات هادية في نفس مساحة النص، مفيش كلام بيتغيّر. */
      note.textContent = "";
      note.setAttribute("aria-busy", "true");
      note.style.display = "grid";
      note.style.gap = "7px";
      note.style.alignContent = "start";
      [[100, 0], [86, 40], [58, 0]].forEach(function (w) {
        var bar = el("span");
        bar.style.cssText = "display:block;height:10px;border-radius:99px;background:rgba(120,145,165,.20);width:" + w[0] + "%" + (w[1] ? ";margin-inline-start:" + w[1] + "%" : "");
        note.appendChild(bar);
      });
      btn.disabled = true;
      return;
    }
    note.removeAttribute("aria-busy");
    note.style.display = "";
    note.style.gap = "";
    note.style.alignContent = "";
    note.textContent = "";
    if (failed) {
      note.textContent = "التجميد مش متاح دلوقتي.";
      btn.disabled = true;
      return;
    }
    var list = rows || [];
    var today = key(new Date());
    var frozenToday = list.some(function (r) { return String(r.day) === today; });
    var last = list.map(function (r) { return String(r.day); }).sort().pop();
    var daysSince = last ? Math.floor((new Date(today) - new Date(last)) / 86400000) : null;
    var ready = !frozenToday && (daysSince === null || daysSince >= COOLDOWN_DAYS);
    if (frozenToday) {
      note.textContent = "النهارده متجمّد ❄️ لو ما ذاكرتش النهارده، السلسلة مش هتقطع.";
      btn.disabled = true; btn.textContent = "متجمّد النهارده";
      return;
    }
    if (!ready) {
      note.textContent = "استخدمت التجميد يوم " + last + ". تقدر تجمّد تاني بعد " + (COOLDOWN_DAYS - daysSince) + " يوم.";
      btn.disabled = true; btn.textContent = "مش متاح دلوقتي";
      return;
    }
    note.textContent = "عندك تجميد واحد متاح. لو حسّيت إنك مش هتذاكر النهارده، جمّده والسلسلة تفضل زي ما هي.";
    btn.disabled = false; btn.textContent = "جمّد النهارده ❄️";
  }

  function mount() {
    var old = document.getElementById(ID);
    if (!sess()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    /* مكانه صفحة «إضافات» الجديدة — صفحة كورساتي بقت كورسات بس. */
    var hub = document.getElementById('streak-host');
    if (!hub) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var card = old;
    if (!card) {
      card = build();
      hub.insertBefore(card, hub.firstChild || null);
    } else if (card.parentNode !== hub) {
      hub.insertBefore(card, hub.firstChild || null);
    }
    paint(card);
  }

  function start() {
    var s = sess();
    if (!s) return;
    fetch(URL + "/rest/v1/streak_freezes?select=day&limit=60", { headers: hdr(s.access_token) })
      .then(function (r) { if (!r.ok) throw new Error("read"); return r.json(); })
      .then(function (data) { rows = Array.isArray(data) ? data : []; mount(); })
      .catch(function () { failed = true; mount(); });
  }

  (window.__engAfterRender = window.__engAfterRender || []).push(mount);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mount(); start(); });
  else { mount(); start(); }
})();

;
/* ==== js/week-strip.js ==== */
/* شريط الأسبوع في شاشة الطالب: ٧ أيام من النهاردة، ونقطة على أي يوم فيه امتحان
   لصفّه. القراءة للامتحانات المنشورة بس (نفس اللي الطالب بيشوفه في تاب الامتحانات).

   الشريط بيترسم مع رسم الصفحة نفسها، مش بعدها: الصفحة بترسم #app أكتر من مرة،
   وكل رسم بيمسح اللي جواه. قبل كده الشريط كان بيتحط بعد ١.٥ ثانية من التحميل،
   فكان بينزل فوق المحتوى ويزق العنوان والكروت لتحت (قفزة في الشاشة). دلوقتي
   بيسجّل نفسه في خطافات الرسم (__engAfterRender) وبيتحط في نفس الفريم، والأرقام
   جاهزة من غير شبكة — الشبكة بس بتحط نقط الامتحانات في مكانها. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__wkStrip) return;
  window.__wkStrip = 1;

  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var DAY = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var marks = null;        /* {'2026-12-21': ['امتحان ١']} — null يعني */
  var focusText = "";      /* سطر جلسات المذاكرة النهاردة */

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function api(path, tok) {
    var h = { apikey: KEY };
    if (tok) h.Authorization = "Bearer " + tok;
    return fetch(URL + "/rest/v1/" + path, { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  function homeHost() {
    var host = document.getElementById("app");
    if (!host) return null;
    var h1 = host.querySelector("h1");
    if (!h1 || h1.textContent.trim() !== "كورساتي") return null;
    return host;
  }

  function cells(wrap) {
    var days = wrap.querySelector(".wk-days");
    if (!days) { days = document.createElement("div"); days.className = "wk-days"; wrap.appendChild(days); }
    days.style.cssText = "display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding:4px 2px 0";
    days.textContent = "";
    var today = new Date(); today.setHours(0, 0, 0, 0);
    for (var i = 0; i < 7; i++) {
      var d = new Date(today.getTime() + i * 86400000);
      var list = (marks && marks[ymd(d)]) || [];
      var has = list.length > 0;
      var cell = document.createElement("div");
      cell.style.cssText = "min-width:0;box-sizing:border-box;text-align:center;border:1px solid var(--line);border-radius:14px;padding:8px 2px;white-space:nowrap;" +
        (has ? "border-color:rgba(18,200,220,.55);background:rgba(18,200,220,.10)" : "");
      cell.title = has ? list.join(" · ") : "";
      var top = document.createElement("div");
      top.style.cssText = "font-size:9px;color:var(--muted);white-space:nowrap";
      top.textContent = i === 0 ? "النهاردة" : DAY[d.getDay()];
      var num = document.createElement("div");
      num.style.cssText = "font-weight:800;font-size:15px";
      num.textContent = String(d.getDate());
      var dot = document.createElement("div");
      dot.style.cssText = "height:6px;width:6px;border-radius:99px;margin:5px auto 0;" + (has ? "background:#12C8DC" : "background:transparent");
      cell.appendChild(top); cell.appendChild(num); cell.appendChild(dot);
      days.appendChild(cell);
    }
  }

  /* مكان سطر جلسات المذاكرة محجوز من أول رسم (مخفي) عشان لما البيانات توصل
     مايزقش اللي تحته. */
  function focusLine(wrap) {
    var p = wrap.querySelector(".wk-focus");
    if (!p) {
      p = document.createElement("p");
      p.className = "wk-focus";
      p.style.cssText = "margin:4px 0 0;font-size:.82rem;line-height:1.35;min-height:1.35em;color:var(--muted,#5a6c7c);visibility:hidden";
      wrap.appendChild(p);
    }
    if (focusText) { p.textContent = focusText; p.style.visibility = "visible"; }
    return p;
  }

  function build() {
    var host = homeHost();
    var old = document.querySelector(".wk-strip");
    if (!host || !sess()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var wrap = old;
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "wk-strip";
      wrap.style.cssText = "margin:0 0 6px";
    }
    cells(wrap);
    focusLine(wrap);
    host.insertBefore(wrap, host.firstChild);
  }

  function start() {
    var s = sess();
    if (!s) return;
    api("profiles?select=grade&id=eq." + s.user.id, s.access_token).then(function (p) {
      var grade = p && p[0] && p[0].grade;
      if (!grade) return;
      api("exams?select=title,opens_at,closes_at&published=eq.true&grade=eq." + encodeURIComponent(grade), s.access_token).then(function (ex) {
        var m = {};
        (ex || []).forEach(function (e) {
          var when = e.opens_at || e.closes_at;
          if (!when) return;
          var k = ymd(new Date(when));
          (m[k] = m[k] || []).push(e.title || "امتحان");
        });
        marks = m;
        build();
      });
    });
    var startDay = new Date(); startDay.setHours(0, 0, 0, 0);
    api("focus_sessions?select=minutes&started_at=gte." + encodeURIComponent(startDay.toISOString()), s.access_token).then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return;
      var mins = rows.reduce(function (a, x) { return a + (Number(x.minutes) || 0); }, 0);
      focusText = "⏱ جلسات المذاكرة النهاردة: " + rows.length + " · " + mins + " دقيقة";
      build();
    });
  }

  /* نفس الفريم مع أي رسم للصفحة: مفيش ظهور متأخر ومفيش اختفاء. */
  (window.__engAfterRender = window.__engAfterRender || []).push(build);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { build(); start(); });
  else { build(); start(); }
})();

;
/* ==== js/permissions.js ==== */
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
        (state.grades.length ? "الصفوف: " + gradeList().join("، ") + ". " : "مفيش صف متفعّل لك، كلّم الأستاذ. ") +
        "أي تغيير تعمله بيتسجل باسمك في سجل التغييرات."
      : "حسابك مساعد لكن مفيش أقسام مفعّلة. كلّم الأستاذ.";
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

;
/* ==== js/view-cache.js ==== */
/* Englirise: كاش العرض — آخر نسخة ناجحة من أي شاشة بتترسم فورًا بعدين بنجيب الجديد.
   الفكرة: الشاشة اللي بتستنى الشبكة بتحس إنها واقفة. بنحفظ آخر بايلود (أو HTML
   جاهز) لكل مستخدم، وبنرسمه من غير أي انتظار، وبعدين بنقارن مع اللي جاي من
   السيرفر ونبدّل بس لو فيه فرق فعلي. الهيكل المؤقت (skeleton) مابيظهرش غير لما
   مايكونش فيه كاش خالص.
   كل المفاتيح مربوطة بمعرّف المستخدم، وبتتمسح أول ما الحساب يتغيّر أو يخرج. */
(function () {
  "use strict";
  if (window.EngVC) return;

  var PREFIX = "eg:vc:";
  var CAP = 400 * 1024;   /* سقف حجم معقول للكاش كله، عشان ما ناكلش مساحة المتصفح */

  function uid() {
    try {
      var s = window.engStoredSession && window.engStoredSession();
      return (s && s.user && s.user.id) || "anon";
    } catch (e) { return "anon"; }
  }
  function full(k) { return PREFIX + uid() + ":" + k; }

  function get(k) {
    try {
      var raw = localStorage.getItem(full(k));
      if (!raw) return null;
      var o = JSON.parse(raw);
      return (o && typeof o === "object" && o.d !== undefined) ? o : null;
    } catch (e) { return null; }
  }

  function sizeOf(k) {
    try { return (localStorage.getItem(k) || "").length; } catch (e) { return 0; }
  }

  function trim() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      var total = keys.reduce(function (s, k) { return s + sizeOf(k); }, 0);
      if (total <= CAP) return;
      keys.sort(function (a, b) {
        var ta = 0, tb = 0;
        try { ta = (JSON.parse(localStorage.getItem(a)) || {}).t || 0; } catch (e) {}
        try { tb = (JSON.parse(localStorage.getItem(b)) || {}).t || 0; } catch (e) {}
        return ta - tb;
      });
      for (var j = 0; j < keys.length && total > CAP * 0.7; j++) {
        total -= sizeOf(keys[j]);
        localStorage.removeItem(keys[j]);
      }
    } catch (e) {}
  }

  function set(k, d) {
    var payload = JSON.stringify({ t: Date.now(), d: d });
    try { localStorage.setItem(full(k), payload); }
    catch (e) { trim(); try { localStorage.setItem(full(k), payload); } catch (_) {} }
  }

  function del(k) { try { localStorage.removeItem(full(k)); } catch (e) {} }

  function sig(x) { try { return JSON.stringify(x); } catch (e) { return ""; } }

  /* رسم فوري من الكاش: بترجّع true لو فيه نسخة محفوظة واترسمت. */
  function paint(k, mount, build) {
    var o = get(k);
    if (!o || !mount) return false;
    try {
      var out = build(o.d);
      var nodes = Array.isArray(out) ? out : [out];
      mount.replaceChildren.apply(mount, nodes);
      return true;
    } catch (e) { return false; }
  }

  function clear() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      keys.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  /* تسجيل الخروج أو تغيير الحساب: الكاش بتاع حد مايتعرضش لحد تاني */
  try {
    var c = window.__sb || window.supabase;
    if (c && c.auth && c.auth.onAuthStateChange) {
      c.auth.onAuthStateChange(function (evt, session) {
        var id = (session && session.user && session.user.id) || "";
        if (evt === "SIGNED_OUT" || (id && window.__engUid && id !== window.__engUid)) clear();
        if (id) window.__engUid = id;
      });
    }
  } catch (e) {}

  window.EngVC = { get: get, set: set, del: del, sig: sig, paint: paint, clear: clear, uid: uid };
})();

;
/* ==== js/account-center.js ==== */
/* Englirise: the student's own account, without the teacher in the middle.
   Two things live here:
     1) "نسيت كلمة المرور؟" asks for the mobile number and the contact email on
        the account, checks the pair against the database, and asks Supabase to
        email a reset link. The link brings the student back to the site, where
        the existing recovery form sets the new password.
     2) "بياناتي" lets a signed-in student change their name, their mobile
        number (which is their login) and their password.
   No database write happens from here except the student's own row and the
   two account functions the migration adds. */
(function () {
  "use strict";

  /* The reset email needs custom SMTP in Supabase: with the built-in mailer only
     addresses on the project team receive it. Until that is set up the entry
     point stays hidden, so no student sees a form that cannot send. Flip this
     one flag after SMTP is on. */
  var RESET_ENABLED = false;

  var mountedFor = null;
  var mountRequest = 0;
  var forgotShown = false;

  function sb() { return window.__sb || null; }

  /* رسايل الأخطاء التقنية (JWT، فشل شبكة، صلاحيات) مش مفهومة للطالب —
     بنحوّلها لجملة عربية واضحة، وأي رسالة تانية بتفضل زي ما هي. */
  function friendly(msg) {
    var m = String(msg == null ? "" : msg);
    if (/JWT|Failed to fetch|NetworkError|Load failed|fetch failed|timeout|timed out|ETIMEDOUT|ECONNRESET/i.test(m)) return "تعذر الاتصال بالسيرفر. جرّب تاني بعد لحظة.";
    if (/permission denied|row-level security|42501|insufficient/i.test(m)) return "مش مسموح بتعديل الحقل ده. كلّم أ/ كريم.";
    if (/duplicate key|already exists/i.test(m)) return "القيمة دي محفوظة عند حساب تاني.";
    return m;
  }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function digits(v) {
    return String(v == null ? "" : v)
      .replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1632 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1776 + 48); })
      .replace(/\D/g, "");
  }

  function egPhone(v) {
    var d = digits(v);
    if (d.indexOf("0020") === 0) d = d.slice(4);
    if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    return /^01[0125]\d{8}$/.test(d) ? d : null;
  }

  function phoneOf(user) {
    var m = user && user.user_metadata && user.user_metadata.phone;
    if (m) return m;
    var x = /^englirise\.(\d+)@/.exec((user && user.email) || "");
    return x ? x[1] : "";
  }

  /* ---------- password recovery is intentionally disabled ---------- */
  // The platform uses phone-derived internal Auth emails. A safe reset flow
  // needs a server-side recovery endpoint and a configured transactional mailer.
  // Do not restore the old client-side email-match RPC flow.
  /* ---------- 2) the student's own account ---------- */

  function row(label, input, button, hintText) {
    var wrap = h("div", "acc-row");
    wrap.style.cssText = "display:grid;gap:6px;margin:0 0 12px";
    var lab = h("label", "", label);
    lab.style.fontWeight = "600";
    wrap.appendChild(lab);
    var line = h("div", "acc-line");
    line.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    line.appendChild(input);
    line.appendChild(button);
    wrap.appendChild(line);
    if (hintText) {
      var hint = h("p", "exam-muted", hintText);
      hint.style.cssText = "margin:2px 0 0;font-size:12px";
      wrap.appendChild(hint);
    }
    return wrap;
  }

  function field(id, type, value, placeholder, extra) {
    var i = h("input", "");
    i.id = id; i.type = type || "text"; i.value = value == null ? "" : value;
    if (placeholder) i.placeholder = placeholder;
    i.style.cssText = "flex:1 1 180px;min-width:150px;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#243b53);background:transparent;color:inherit;font:inherit";
    if (extra) for (var k in extra) i.setAttribute(k, extra[k]);
    return i;
  }

  function action(text) {
    var b = h("button", "btn btn-outline");
    b.type = "button";
    b.appendChild(h("span", "", text));
    b.style.cssText = "padding:10px 16px;white-space:nowrap";
    return b;
  }

  /* ---------- كارت «بياناتي»: صفوف معلومات هادية، والتعديل في بانل بيتفتح ---------- */
  var GRADE_NAMES = { grade9: "تالتة إعدادي", grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات اللغة", business: "Business English" };

  function ensureCss() {
    if (document.getElementById("acc-css")) return;
    var st = document.createElement("style");
    st.id = "acc-css";
    st.textContent = [
      ".acc2{display:grid;grid-template-columns:minmax(0,1fr);gap:0;margin-top:4px}",
      ".acc2-row{display:flex;align-items:center;gap:10px;padding:15px 2px;border-bottom:1px solid var(--line,#243b53);min-height:56px;min-width:0}",
      ".acc2-id{display:flex;align-items:center;gap:12px;padding:2px 0 14px;border-bottom:1px solid var(--line,#243b53);margin:0 0 4px}",
      ".acc2-av{flex:0 0 auto;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.05rem;background:linear-gradient(135deg,#0A93A6,#0B2230);color:#fff}",
      ".acc2-nm{display:grid;gap:3px;min-width:0}",
      ".acc2-nm b{font-size:1.04rem;font-weight:800;line-height:1.3}",
      ".acc2-nm small{font-size:.82rem;color:var(--muted,#8aa0b4);line-height:1.4}",
      "#student-dashboard .acct-head{display:none}",
      "#student-hub:has(#student-dashboard:not([hidden])) .hub-heading{display:none}",
      ".acc2-row:last-of-type{border-bottom:0}",
      ".acc2-k{flex:0 0 auto;min-width:92px;font-size:.84rem;color:var(--muted,#8aa0b4);font-weight:600}",
      ".acc2-v{flex:1 1 auto;min-width:0;font-weight:700;font-size:.97rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".acc2-v.dim{color:var(--muted,#8aa0b4);font-weight:600;letter-spacing:.12em}",
      ".acc2-btn{flex:0 0 auto;padding:6px 2px;border:0;background:transparent;color:var(--muted,#8aa0b4);font:inherit;font-weight:700;font-size:.8rem;cursor:pointer;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}",
      ".acc2-btn:hover{color:var(--cyan,#12C8DC)}",
      ".acc2-btn.primary{background:var(--brand-500,#12C8DC);border-color:transparent;color:#04121C}",
      ".acc2-btn.primary:hover{filter:brightness(1.05)}",
      ".acc2-panel{margin:2px 0 14px;padding:14px;border-radius:14px;border:1px solid var(--line,#243b53);background:rgba(18,200,220,.07);display:grid;gap:10px}",
      ".acc2-panel[hidden]{display:none}",
      ".acc2-panel .fld{display:grid;gap:5px}",
      ".acc2-panel label{font-size:.8rem;font-weight:700;color:var(--muted,#8aa0b4)}",
      ".acc2-panel input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:11px;border:1px solid var(--line,#243b53);background:var(--surface,#fff);color:inherit;font:inherit}",
      ".acc2-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:2px}",
      ".acc2-actions .acc2-btn{flex:1 1 auto;min-width:118px;padding:11px 16px}",
      "@media(max-width:480px){.acc2-k{min-width:76px;font-size:.79rem}.acc2-v{font-size:.93rem}.acc2-btn{padding:8px 12px}}"
    ].join("");
    document.head.appendChild(st);
  }

  function buildAccount(user, profile) {
    /* الحالة بعد الدخول — منطق More English بتصميم Englirise:
       أفاتار + الاسم + شيب الصف، وتحته كروت صغيرة للنقاط والمستوى والترتيب.
       مفيش موبايل ولا إيميل ولا خانات ولا لابلات. */
    var details = h("div", "acc-card");
    details.id = "account-card";

    var box = h("div", "acc3-box");
    box.style.cssText = "display:block;border:1px solid var(--edge);border-radius:18px;padding:20px;background:var(--bg)";
    details.appendChild(box);

    var sessionName = (user && user.user_metadata && user.user_metadata.full_name) || "";
    var name = String(profile.full_name || sessionName || "").trim();
    var phone = phoneOf(user);
    var gradeName = GRADE_NAMES[String(profile.grade || "").toLowerCase()] || "";
    var first = name.trim().charAt(0) || "E";

    var head = h("div", "");
    head.style.cssText = "display:flex;align-items:center;gap:12px;justify-content:flex-start";
    var av = h("div", "", first);
    av.style.cssText = "flex:0 0 auto;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.15rem;background:linear-gradient(135deg,#0A93A6,#0B2230);color:#fff";
    var nm = h("div", "");
    nm.style.cssText = "display:grid;gap:6px;min-width:0";
    var nmB = h("b", "", name || "طالب Englirise");
    nmB.style.cssText = "font-size:17px;font-weight:800;line-height:1.3";
    nm.appendChild(nmB);
    /* رقم الموبايل تحت الاسم على طول، سطر صغير رمادي من غير لابل (كريم ٣٠ ديسمبر). */
    if (phone) {
      var phEl = h("span", "", phone);
      phEl.dir = "ltr";
      phEl.style.cssText = "display:block;font-size:13px;font-weight:600;line-height:1.2;color:var(--muted,#8aa0b4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;unicode-bidi:plaintext;justify-self:start";
      nm.appendChild(phEl);
    }
    if (gradeName) {
      var chip = h("span", "", gradeName);
      chip.style.cssText = "justify-self:start;display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid var(--edge);font-size:12px;font-weight:700;color:var(--muted,#8aa0b4)";
      nm.appendChild(chip);
    }
    head.append(av, nm);
    box.appendChild(head);

    var grid = h("div", "");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px";
    function mini(label) {
      var c = h("div", "");
      c.style.cssText = "border:1px solid var(--edge);border-radius:14px;padding:12px;background:var(--panel);text-align:center";
      var l = h("p", "", label);
      l.style.cssText = "margin:0 0 6px;font-size:11.5px;font-weight:700;color:var(--muted,#8aa0b4)";
      var v = h("div", "", "—");
      v.style.cssText = "font-size:19px;font-weight:800;line-height:1.2";
      c.append(l, v);
      grid.appendChild(c);
      return v;
    }
    var pointsV = mini("رصيد النقاط");
    var levelV = mini("الترتيب على الصف");
    box.appendChild(grid);

    try {
      var client = sb();
      if (client && client.rpc) {
        client.rpc("student_profile_bundle").then(function (r) {
          var d = (r && r.data) || {};
          var pts = d.points || {};
          var rk = d.rank || {};
          var available = Number(pts.available);
          pointsV.textContent = isFinite(available) ? String(available) : "0";
          var me = rk.me == null ? null : Number(rk.me);
          var of = rk.of == null ? null : Number(rk.of);
          if (me && of) levelV.textContent = me + " من " + of;
          else levelV.textContent = "—";
        }, function () { pointsV.textContent = "—"; levelV.textContent = "—"; });
      }
    } catch (e) {}

    try {
      var oldHead = document.querySelector("#student-dashboard .acct-head");
      if (oldHead) oldHead.style.display = "none";
      var oldTitle = document.querySelector("#student-dashboard .acct-title");
      if (oldTitle) oldTitle.style.display = "none";
    } catch (e) {}

    /* تغيير كلمة المرور بقى من الملف الشخصي — مفيش سطر بيقول إن مستر كريم بيغيّرها. */
    var note = h("p", "", "تقدر تغيّر كلمة المرور بنفسك من ملفك الشخصي.");
    note.style.cssText = "margin:16px 0 0;font-size:12.5px;color:var(--muted,#8aa0b4);text-align:center";
    var pwLink = h("a", "text-action", "غيّر كلمة المرور");
    pwLink.href = "profile.html#pf-account";
    pwLink.style.cssText = "display:block;margin:2px auto 0;font-size:13px;text-align:center";
    box.append(note, pwLink);

    return details;
  }

  function relocate() {
    var card = document.getElementById("account-card");
    if (!card) return;
    var pane = document.querySelector("#pane-more .pane-dyn") || document.querySelector("#pane-more");
    if (pane && card.parentElement !== pane) {
      card.style.margin = "12px 0 0";
      pane.appendChild(card);
    }
  }

  function mount(user) {
    if (!user || !user.id || mountedFor === user.id) return;
    var client = sb();
    if (!client) return;

    // A direct account switch must not leave the previous student's card or
    // unsaved field values visible while the new profile is loading.
    var request = ++mountRequest;
    mountedFor = user.id;
    var oldCard = document.getElementById("account-card");
    if (oldCard) oldCard.remove();

    function placeCard(profile, loadError) {
      if (request !== mountRequest || mountedFor !== user.id) return;
      var card = buildAccount(user, profile || {});
      var haveSessionName = !!(user && user.user_metadata && user.user_metadata.full_name);
      if (loadError && !haveSessionName) {
        var note = h("div", "");
        note.style.cssText = "margin:10px 0 0;font-size:12px";
        var message = h("p", "exam-muted", "تعذر تحميل بعض بيانات الحساب بسبب الاتصال. تقدر تحاول تاني من غير ما تعيد تحميل الصفحة.");
        var retry = action("إعادة المحاولة");
        retry.addEventListener("click", function () {
          retry.disabled = true;
          retry.textContent = "بيحاول...";
          loadProfile();
        });
        note.append(message, retry);
        card.insertBefore(note, card.children[1] || null);
      }
      /* الكارت بيعيش جوه «المزيد» في صفحة الكورس بس. صفحة الدخول بقى فيها
         زرار «بياناتي وإعدادات الحساب» بيروح على course.html#tab-more،
         فمفيش داعي لكارت تاني يتحط تحت كارت الحساب. */
      var pane = document.querySelector("#pane-more .pane-dyn") || document.querySelector("#pane-more");
      var inline = document.getElementById("acct-inline");
      if (pane) {
        card.style.margin = "12px 0 0";
        pane.appendChild(card);
      } else if (inline) {
        /* صفحة الدخول: «بياناتي» تاب جوه كارت الحساب نفسه — مفيش تحويل لصفحة تانية. */
        inline.textContent = "";
        card.style.margin = "0";
        inline.appendChild(card);
        try { card.open = true; } catch (e) {}
      }
    }

    function loadProfile() {
      var thisRequest = request;
      Promise.resolve().then(function () {
        return client.from("profiles").select("full_name, contact_email, grade").eq("id", user.id).maybeSingle();
      }).then(function (r) {
        if (thisRequest !== mountRequest || mountedFor !== user.id) return;
        placeCard((r && r.data) || {}, !!(r && r.error));
      }).catch(function () {
        if (thisRequest !== mountRequest || mountedFor !== user.id) return;
        placeCard({}, true);
      });
    }
    loadProfile();
  }

  /* فيه جلسة متخزنة على الجهاز أصلًا؟ الزائر مالوش جلسة، وgetUser بترجّع له
     «Auth session missing» — اللي كان بيتقري كـ«توكن مرفوض» فبيطرده على صفحة
     الدخول. من غير الفحص ده، أي صفحة فيها كارت الحساب كانت بتقفل على الزوار
     (صفحة الكورس مثلًا)، والزائر مش شايف اللي بيتباع. */
  function hasStoredSession() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return false;
      var s = JSON.parse(raw);
      return !!(s && (s.access_token || (s.currentSession && s.currentSession.access_token)));
    } catch (e) { return false; }
  }

  /* بنسمع حدث الدخول من أول ما عميل سوبابيز يبقى موجود — مش بس لما يكون فيه
     جلسة متخزنة وقت فتح الصفحة. الطالب اللي بيكتب رقمه وكلمة مروره بهدوء على
     الموبايل (أكتر من ١٥ ثانية) كان المؤقت بيقف قبل ما يدخل، والكارت كان بيفضل
     «بنجهّز بياناتك…» لحد ما يعمل ريفريش (كريم ٣٠ ديسمبر). */
  function watchAuth(client) {
    if (!client || !client.auth || client.__engAcctAuthWatch) return;
    client.__engAcctAuthWatch = true;
    client.auth.onAuthStateChange(function (event, session) {
      if (session && session.user) {
        if (event !== "TOKEN_REFRESHED") mount(session.user);
      } else {
        ++mountRequest;
        mountedFor = null;
        var c = document.getElementById("account-card");
        if (c) c.remove();
      }
    });
  }

  function boot() {
    var client = sb();
    if (!client) return false;
    watchAuth(client);
    if (!hasStoredSession()) return false;
    /* التوكن ممكن يكون بايت أو الحساب نفسه اتشال: getSession بترجّع الجلسة
       المحفوظة على الجهاز من غير ما تسأل السيرفر، فالطالب كان بيشوف كارت
       حساب فاضي. بنسأل السيرفر (getUser) — ولو رفض التوكن (401/403) بنسجّل
       خروج ونرجّعه لصفحة الدخول. أي غلط تاني (نت ضعيف) بيسيب الجلسة زي ما هي. */
    client.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user;
      var err = r && r.error;
      var code = err && (err.status || err.code);
      if (err && (code === 401 || code === 403 || /jwt|token|session.*(missing|invalid)/i.test(String(err.message || "")))) {
        ++mountRequest; mountedFor = null;
        var c0 = document.getElementById("account-card");
        if (c0) c0.remove();
        client.auth.signOut().catch(function () {}).then(function () {
          try { location.replace("login.html"); } catch (e) {}
        });
        return;
      }
      if (u) mount(u);
      return;
    }).catch(function () {});
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    var done = boot();
    /* المؤقت بيقف لما الكارت يتركّب، أو بعد ١٥ ثانية لو المستمع اتعلّق (ساعتها
       الدخول الجاي بيوصل من الحدث نفسه). */
    if (done || (sb() && sb().__engAcctAuthWatch && tries > 60)) clearInterval(timer);
  }, 250);

  // The course page builds its tabs after login; move the card into "المزيد" when
  // that pane appears, and keep it there across repaints.
  if (window.engOnChange) window.engOnChange(relocate); else relocate();

  /* زرار «نسيت كلمة المرور؟»: إعادة التعيين بالإيميل لسه مقفولة، لكن الاستعادة
     بقت عن طريق واتساب مستر كريم — فالزرار بيظهر وبيجهّز رسالة جاهزة فيها رقم
     الطالب. كان مخفي فمكانش فيه أي طريق للاستعادة في صفحة الكورس. */
  (function () {
    var forget = document.getElementById("forgot-password");
    if (!forget || forget.__engForgotBound || window.__engForgotHandlerInstalled) return;
    forget.__engForgotBound = true;
    forget.addEventListener("click", function () {
      var phoneInput = document.querySelector('#login-form input[name="phone"]');
      var phone = phoneInput ? String(phoneInput.value || "").replace(/\D/g, "") : "";
      if (phone.indexOf("20") === 0) phone = "0" + phone.slice(2);
      var msg = "السلام عليكم مستر كريم، أنا طالب على Englirise ونسيت كلمة المرور بتاعتي."
        + (phone ? (" رقم الموبايل بتاعي: " + phone + ".") : "")
        + " ممكن تعملي كلمة مرور جديدة؟";
      var wa = window.engWa ? window.engWa(msg) : "https://wa.me/201558582141?text=" + encodeURIComponent(msg);
      var host = document.getElementById("auth-message") || document.querySelector(".auth-message");
      if (host) {
        host.textContent = "كلمة المرور بتتغير عن طريق مستر كريم. اضغط الزرار تحت وابعتله الرسالة الجاهزة وهو هيغيّرها لك.";
        host.className = "auth-message success";
      }
      var old = document.getElementById("forgot-wa");
      if (old) old.remove();
      var a = document.createElement("a");
      a.id = "forgot-wa";
      a.className = "btn";
      a.href = wa;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "اطلب كلمة مرور جديدة على واتساب";
      a.style.cssText = "display:inline-block;margin-top:10px";
      if (host && host.parentNode) host.parentNode.insertBefore(a, host.nextSibling);
    });
  })();
})();

;
/* ==== js/config-i18n.js ==== */
var CONFIG = {
  whatsapp: "https://wa.me/201558582141?text=%D8%B9%D8%A7%D9%8A%D8%B2%20%D8%A3%D8%B9%D8%B1%D9%81%20%D8%AA%D9%81%D8%A7%D8%B5%D9%8A%D9%84%20%D8%A7%D9%84%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83%20%D9%81%D9%8A%20%D9%83%D9%88%D8%B1%D8%B3%D8%A7%D8%AA%20Englirise",
  telegram: "https://t.me/+201558582141",
  youtube: "https://youtube.com/@englirisekareemfarrag?si=IuMA9s7EIcxjmHI4",
  facebook: "https://www.facebook.com/share/1NAsK1J85s/",
  instagram: "https://www.instagram.com/englirise__kareem_farrag?evlk=ajA2Ym0wcTlweXg2",
  stats: []
};

(function () {

  var currentLang = "ar";
  var arToEn = window.__ENG_DICT || {};
  /* تحميل القاموس عند الحاجة بس (تبديل اللغة أو فتح الموقع بإنجليزي). */
  var __dictLoading = false, __dictWaiters = [];
  function ensureDict(cb) {
    if (window.__ENG_DICT) { arToEn = window.__ENG_DICT; buildEnToAr(); cb(); return; }
    __dictWaiters.push(cb);
    if (__dictLoading) return;
    __dictLoading = true;
    var v = "";
    try {
      var ref = document.querySelector('script[src*="?v="]');
      var m = ref && ref.getAttribute("src").match(/\?v=[^&]+/);
      if (m) v = m[0];
    } catch (e) {}
    function flush() {
      __dictLoading = false;
      if (window.__ENG_DICT) { arToEn = window.__ENG_DICT; buildEnToAr(); }
      var w = __dictWaiters; __dictWaiters = [];
      w.forEach(function (f) { try { f(); } catch (e) {} });
    }
    var el = document.createElement("script");
    el.src = "js/i18n-dict.js" + v;
    el.onload = flush;
    el.onerror = flush;
    document.head.appendChild(el);
  }
  var enToAr = {};
  function buildEnToAr() {
    enToAr = {};
    Object.keys(arToEn).forEach(function (key) { enToAr[arToEn[key]] = key; });
  }
  buildEnToAr();
  /* ترجمة العبارات اللي فيها أرقام بتتغيّر (عدّ الدروس والملفات...) */
  var AR_NOUN = { "درس": "lesson", "دروس": "lessons", "ملف": "file", "ملفات": "files", "تدريب": "practice",
    "تدريبات": "practice", "امتحان": "exam", "امتحانات": "exams", "سؤال": "question", "أسئلة": "questions",
    "وحدة": "unit", "وحدات": "units", "جزء": "part", "أجزاء": "parts", "كلمة": "word" };
  function ARD(v) {
    var map = { "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9" };
    return String(v).replace(/[0-9]/g, function (d) { return map[d]; });
  }
  var EN_DAYS = { "السبت":"Sat", "الأحد":"Sun", "الاثنين":"Mon", "الثلاثاء":"Tue", "الأربعاء":"Wed", "الخميس":"Thu", "الجمعة":"Fri" };
  var EN_MONTHS = { "يناير":"January", "فبراير":"February", "مارس":"March", "أبريل":"April", "مايو":"May", "يونيو":"June", "يوليو":"July", "أغسطس":"August", "سبتمبر":"September", "أكتوبر":"October", "نوفمبر":"November", "ديسمبر":"December" };
  /* «السبت 19 ديسمبر» ← «Sat 19 December» */
  function weekdayDate(t) {
    var m = t.match(/^(السبت|الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة)\s+(\S+)\s+(\S+)$/);
    if (!m) return null;
    var mon = EN_MONTHS[m[3]];
    if (!mon) return null;
    return EN_DAYS[m[1]] + " " + ARD(m[2]) + " " + mon;
  }
  function enPattern(t) {
    /* الأرقام العربية بتيجي محاطة بعلامات عزل اتجاه (U+2066..U+2069) فبتخلي
       المطابقة تفشل. بنشيلها قبل أي مطابقة. */
    t = t.replace(/[\u2066-\u2069\u200e\u200f]/g, "");
    var m;
    if ((m = t.match(/^([A-C][12])\s*·\s*(.+)$/))) { var LN = { "مبتدئ":"Beginner", "أساسي":"Elementary", "متوسط":"Intermediate", "فوق المتوسط":"Upper-intermediate", "متقدم":"Advanced", "إتقان":"Mastery" }; if (LN[m[2].trim()]) return m[1] + " · " + LN[m[2].trim()]; }
    if ((m = t.match(/^الوحدة\s*(\d+)\s*[—-]\s*(.+)$/))) return "Unit " + m[1] + " — " + m[2];
    if ((m = t.match(/^الشهر\s*(الأول|الثاني|الثالث|الرابع|الخامس|السادس)$/))) return ({ "الأول": "Month one", "الثاني": "Month two", "الثالث": "Month three", "الرابع": "Month four", "الخامس": "Month five", "السادس": "Month six" })[m[1]];
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " and " + m[2];
    if ((m = t.match(/^([0-9\d]+)\s*دروس في الشهر$/))) return ARD(m[1]) + " lessons a month";
    if ((m = t.match(/^([0-9\d]+)\s*دروس$/))) return ARD(m[1]) + " lessons";
    if ((m = t.match(/^([0-9\d]+)\s*وحدات$/))) return ARD(m[1]) + " units";
    if ((m = t.match(/^([0-9\d]+)\s*سؤالًا$/))) return ARD(m[1]) + " questions";
    if ((m = t.match(/^([0-9\d]+)\s*ملفات$/))) return ARD(m[1]) + " files";
    if ((m = t.match(/^([0-9\d]+)\s*جنيه$/))) return ARD(m[1]) + " EGP";
    if ((m = t.match(/^(\d+)\s*(درس|دروس|ملف|ملفات|تدريب|تدريبات|امتحان|امتحانات|سؤال|أسئلة|وحدة|وحدات|جزء|أجزاء)$/))) {
      var w = AR_NOUN[m[2]];
      if (w && String(m[1]) !== "1" && !/s$/.test(w)) w += "s";
      return w ? (m[1] + " " + w) : null;
    }
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)\s*درس$/))) return "Completed " + m[1] + " of " + m[2] + " lessons";
    if ((m = t.match(/^(\d+)\/(\d+)\s*درس$/))) return m[1] + "/" + m[2] + " lessons";
    if ((m = t.match(/^فاضلك\s*(\d+)\s*دروس/))) return m[1] + " lessons left";
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)$/))) return "Completed " + m[1] + " of " + m[2];
    if ((m = t.match(/^(\d+)\s*محاضرة\s*·\s*(\d+)\s*تدريب\s*·\s*(\d+)\s*ملف$/)))
      return m[1] + " lectures · " + m[2] + " practice · " + m[3] + " files";
    if ((m = t.match(/^(\d+)\s*جنيه$/))) return m[1] + " EGP";
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " & " + m[2];
    if ((m = t.match(/^اختبار نهاية الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " final test";
    if ((m = t.match(/^الدرس\s*(\d+)$/))) return "Lesson " + m[1];
    if ((m = t.match(/^الوحدة\s*(\d+)$/))) return "Unit " + m[1];
    if ((m = t.match(/^دروس الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " lessons";
    if ((m = t.match(/^حوالي\s*(\d+)\s*دقيقة$/))) return "About " + m[1] + " minutes";
    if ((m = t.match(/^تمارين\s*\((\d+)\)$/))) return "Exercises (" + m[1] + ")";
    if ((m = t.match(/^خلصت\s*(\d+)\s*من\s*(\d+)\s*مهمة$/))) return "Completed " + m[1] + " of " + m[2] + " tasks";
    if ((m = t.match(/^خطة\s*(\d+)\s*يوم من النهاردة$/))) return m[1] + "-day plan from today";
    if ((m = t.match(/^فاضل\s*(\d+)\s*يوم على أقرب امتحان$/))) return m[1] + " days to the next exam";
    if ((m = t.match(/^الخطة كلها\s*\((\d+)\s*مهمة جاية\)$/))) return "The whole plan (" + m[1] + " tasks ahead)";
    if ((m = t.match(/^⏰ عليك\s*(\d+)\s*مهمة متراكمة$/))) return "⏰ You have " + m[1] + " tasks behind";
    if ((m = t.match(/^📖 ذاكر:\s*(.+)$/))) return "📖 Study: " + m[1];
    if ((m = t.match(/^✍️ اختبر نفسك:\s*(.+)$/))) return "✍️ Test yourself: " + m[1];
    if ((m = t.match(/^كمّل مذاكرتك:\s*(.+)$/))) return "Carry on: " + m[1];
    if ((m = t.match(/^النهاردة\s*—\s*(.+)$/))) return "Today — " + (weekdayDate(m[1]) || m[1]);
    if ((m = t.match(/^تقدّمك:\s*(\d+)\s*من\s*(\d+)\s*درس\s*\((\d+)%\)$/))) return "Your progress: " + m[1] + " of " + m[2] + " lessons (" + m[3] + "%)";
    if ((m = t.match(/^الجزء\s*(\d+)\s*من\s*(\d+)$/))) return "Part " + m[1] + " of " + m[2];
    if ((m = t.match(/^المستوى فيه (\d+) درس$/))) return "This level has " + m[1] + " lessons";
    if ((m = t.match(/^(\d+) أجزاء · (\d+) كلمة · (\d+) سؤال فهم$/))) return m[1] + " parts · " + m[2] + " words · " + m[3] + " comprehension questions";
    if ((m = t.match(/^(\d+) كلمة · (\d+) سؤال فهم$/))) return m[1] + " words · " + m[2] + " comprehension questions";
    if ((m = t.match(/^جزء (\d+)$/))) return "Part " + m[1];
    if ((m = t.match(/^مستوى (A\d|B\d|C\d) من مسار الأكسنت الأمريكي/))) return "Level " + m[1] + " of the American accent track — all the skills in one place.";
    if ((m = t.match(/^مستوى (A\d|B\d|C\d) من مسار الأكسنت البريطاني/))) return "Level " + m[1] + " of the British accent track — all the skills in one place.";
    if ((m = t.match(/^(\d+) مقطع$/))) return m[1] + " clips";
    if ((m = t.match(/^(\d+) قطع$/))) return m[1] + " clips";
    if ((m = t.match(/^(\d+) مواضيع$/))) return m[1] + " topics";
    if ((m = t.match(/^USA1 · مبتدئ$/))) return "US A1 · Beginner";
    if ((m = t.match(/^UKA1 · مبتدئ$/))) return "UK A1 · Beginner";
    if ((m = t.match(/^(US|UK)\s*(A\d|B\d|C\d)\s*[·•]\s*(مبتدئ|متوسط|متقدم)$/))) return m[1] + " " + m[2] + " · " + ({"مبتدئ":"Beginner","متوسط":"Intermediate","متقدم":"Advanced"}[m[3]]);
    if ((m = t.match(/^(A\d|B\d|C\d)\s*·\s*(مبتدئ|متوسط|متقدم)$/))) return m[1] + " · " + ({"مبتدئ":"Beginner","متوسط":"Intermediate","متقدم":"Advanced"}[m[2]]);
    if ((m = t.match(/^(\d+) من (\d+) درس$/))) return m[1] + " of " + m[2] + " lessons";
    if ((m = t.match(/^(\d+) تعبيرات$/))) return m[1] + " expressions";
    if ((m = t.match(/^(\d+) تعبير$/))) return m[1] + " expression";
    if ((m = weekdayDate(t))) return m;
    return null;
  }
  function translatePage(lang) {
    var toEnglish = lang === "en";
    /* مفيش قاموس لسه؟ نجيبه وبعدها نترجم. */
    if (toEnglish && !window.__ENG_DICT && !Object.keys(arToEn).length) {
      ensureDict(function () { translatePage("en"); });
      return;
    }
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var raw = node.nodeValue;
      var trimmed = raw.trim();
      /* بنحفظ النص العربي الأصلي على العُقدة وقت الترجمة، عشان الرجوع للعربي
         يرجّعه زي ما كان بالظبط — الجمل اللي بتترجم بقاعدة (زي «Unit 1
         lessons») مالهاش مقابل في القاموس فكانت بتفضل إنجليزي. */
      if (!toEnglish && node.__en && raw === node.__en && node.__ar != null) {
        node.nodeValue = node.__ar;
        return;
      }
      var translated = (toEnglish ? arToEn : enToAr)[trimmed];
      if (!translated && toEnglish) translated = enPattern(trimmed);
      if (!translated && toEnglish && /^الوحدات المعلّمة «مجاني»/.test(trimmed)) {
        /* السطر ده بيتكتب من جديد بعد الترجمة (بيتحدّث بالسعر)، فمش بيطابق
           القاموس بالحرف. بنترجمه من أوله مهما كانت الأرقام. */
        translated = "Units marked “Free” are available without an activation code. Prices and plans are all on the pricing page.";
      }
      if (translated) {
        var out = raw.replace(trimmed, translated);
        if (toEnglish) { node.__ar = raw; node.__en = out; }
        node.nodeValue = out;
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[placeholder], [title], [aria-label]"), function (element) {
      ["placeholder", "title", "aria-label"].forEach(function (attribute) {
        var value = element.getAttribute(attribute);
        var translated = value && (toEnglish ? arToEn : enToAr)[value.trim()];
        if (translated) element.setAttribute(attribute, translated);
      });
    });
    var langChanged = currentLang !== lang;
    currentLang = lang;
    document.documentElement.lang = toEnglish ? "en" : "ar";
    document.documentElement.dir = toEnglish ? "ltr" : "rtl";
    document.title = toEnglish ? "EngliriseKareemFarrag | Raise Your English" : "EngliriseKareemFarrag | Raise Your English";
    var languageButton = document.getElementById("langButton");
    if (languageButton) {
      languageButton.textContent = toEnglish ? "AR" : "EN";
      languageButton.setAttribute("aria-label", toEnglish ? "AR — Switch to Arabic" : "EN — Switch to English");
      languageButton.title = toEnglish ? "العربية" : "English";
    }
    var menu = document.getElementById("menu");
    if (menu) menu.setAttribute("aria-label", toEnglish ? "Main menu" : "القائمة");
    try { localStorage.setItem("site-language", lang); } catch (e) {}
    /* نصوص الموقع اللي ليها ترجمة محفوظة من اللوحة بتتكتب بعد الترجمة. */
    try { if (window.engApplyText) window.engApplyText(); } catch (e) {}
    /* تبديل اللغة بيعيد رسم الصفحة الحالية عشان النصوص المبنية في الكود تتولد بلغة الوضع الجديد. */
    if (langChanged) { try { if (typeof route === 'function') route(); } catch (e) {} }
  }
  /* بعض الأجزاء بتترسم بعد تحميل الصفحة (زرار التثبيت مثلًا)، فبنعيد الترجمة بعد ما تظهر. */
  window.translatePage = translatePage;
  function retranslate() { if (currentLang === "en") translatePage("en"); }
  window.addEventListener("load", retranslate);
  setTimeout(retranslate, 3200);
  /* أجزاء كتير بتترسم بعد الترجمة (القائمة، الكروت، أزرار تحت الصفحة)، فكانت
     تفضل عربي وسط صفحة إنجليزي. بنراقب الصفحة ونترجم أي جزء جديد بيظهر. */
  (function () {
    if (!window.MutationObserver) return;
    var queued = false;
    var obs = new MutationObserver(function () {
      if (currentLang !== "en" || queued) return;
      queued = true;
      setTimeout(function () { queued = false; if (currentLang === "en") translatePage("en"); }, 150);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  })();

  var root = document.documentElement;
  var themeButton = document.getElementById("tb");
  var menuButton = document.getElementById("mb");
  var menu = document.getElementById("menu");

  try {
    var savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      root.setAttribute("data-theme", savedTheme);
    }
  } catch (e) {}

  function updateThemeLabel() {
    if (!themeButton) return;
    var isLight = root.getAttribute("data-theme") === "light";
    themeButton.setAttribute("aria-label", isLight ? "تفعيل الوضع الداكن" : "تفعيل الوضع الفاتح");
    themeButton.setAttribute("title", isLight ? "الوضع الداكن" : "الوضع الفاتح");
  }
  updateThemeLabel();
  var languageButton = document.getElementById("langButton");
  if (languageButton) languageButton.addEventListener("click", function () { translatePage(currentLang === "ar" ? "en" : "ar"); });
  try { if (localStorage.getItem("site-language") === "en") translatePage("en"); } catch (e) {}

  if (themeButton) themeButton.addEventListener("click", function () {
    var nextTheme = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", nextTheme);
    try { localStorage.setItem("theme", nextTheme); } catch (e) {}
    updateThemeLabel();
  });

  function closeMenu() {
    if (!menu || !menuButton) return;
    menu.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }

  if (menuButton && menu) menuButton.addEventListener("click", function () {
    var isOpen = menu.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  if (menu) menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenu();
  });

  Array.prototype.forEach.call(document.querySelectorAll(".tgl"), function (button) {
    button.addEventListener("click", function () {
      var units = document.getElementById(button.getAttribute("aria-controls"));
      var isOpen = units.classList.toggle("open");
      button.setAttribute("aria-expanded", String(isOpen));
      button.querySelector("span").textContent = isOpen ? "إخفاء الدروس" : "شوف الدروس";
    });
  });

  function makeLink(label, href, className) {
    var anchor = document.createElement("a");
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    if (className) anchor.className = className;
    anchor.setAttribute("aria-label", label);
    return anchor;
  }

  /* الصفحات اللي مش الرئيسية (زي صفحة الدخول) مفيهاش #actions ولا #stats
     ولا #note، فبنتخطاها بدل ما السكربت يقع على عنصر مش موجود. */
  var actions = document.getElementById("actions");
  if (actions) {
    [
      [currentLang === "en" ? "Facebook" : "فيسبوك", CONFIG.facebook],
      [currentLang === "en" ? "Instagram" : "إنستجرام", CONFIG.instagram],
      [currentLang === "en" ? "YouTube" : "يوتيوب", CONFIG.youtube],
      [currentLang === "en" ? "Telegram" : "تيليجرام", (window.engTg ? window.engTg() : "") || CONFIG.telegram],
      [currentLang === "en" ? "WhatsApp" : "واتساب", (window.engWa ? window.engWa() : "") || CONFIG.whatsapp]
    ].forEach(function (item) {
      if (!item[1]) return;
      var anchor = makeLink(item[0], item[1], "btn");
      var span = document.createElement("span");
      span.textContent = item[0];
      anchor.appendChild(span);
      actions.appendChild(anchor);
    });
  }

  var noteEl = document.getElementById("note");
  if (noteEl && (CONFIG.whatsapp || CONFIG.telegram || CONFIG.youtube)) {
    noteEl.textContent =
      "للاستفسار عن الكورسات وطريقة الاشتراك، اختار وسيلة التواصل المناسبة.";
  }

  var stats = document.getElementById("stats");
  if (stats) CONFIG.stats.forEach(function (item) {
    if (!Array.isArray(item) || item.length < 2) return;
    var wrapper = document.createElement("div");
    var value = document.createElement("b");
    var label = document.createElement("small");
    value.textContent = item[1];
    label.textContent = item[0];
    wrapper.appendChild(value);
    wrapper.appendChild(label);
    stats.appendChild(wrapper);
  });

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();

;
/* ==== js/course-app.js ==== */
/* Englirise course app — moved out of course.html so the page HTML stays small and this file caches on its own. */
const db = (window.__sb && typeof window.__sb.from === 'function') ? window.__sb : supabase.createClient(
  'https://muylazfwejossqxfxgis.supabase.co',
  'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp',
  { auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage,
            lock: function (name, acquireTimeout, fn) { return fn(); } } }
);
try { window.__engDb = db; } catch (e) {}
// Share the course Supabase client with permission and monthly-access modules.
window.__sb = db;
const app = document.getElementById('app');
(function(){
  /* زرار الوضع الفاتح/الغامق بيتظبط من js/config-i18n.js لكل الصفحات.
     كان فيه مستمع تاني هنا، والاتنين كانوا بيشتغلوا مع بعض فبعضهم بيلغي
     بعض والتغيير ما كانش بيظهر. اتشال المستمع المكرر. */
})();
const HUB = {};
['student-exams','assign-card','live-card'].forEach(id => { HUB[id] = document.getElementById(id); });
const TABS = [['lessons','الوحدات','tab.lessons'],['plan','خطتي','tab.plan'],['exams','الامتحانات','tab.exams'],['grades','درجاتي','tab.grades'],['assign','واجبات','tab.assign'],['ach','إنجازاتي','tab.ach'],['tools','أدواتي','tab.tools'],['words','الكلمات والنصوص','tab.words'],['rank','الترتيب','tab.rank'],['groups','مجموعاتي','tab.groups'],['extra','تدريب وإضافات','tab.extra'],['more','المزيد','tab.more']];
const PANES = {};
TABS.forEach(t => {
  const note = document.createElement('p'); note.className = 'pane-empty'; note.hidden = true; note.textContent = 'مفيش حاجة هنا.'; note.setAttribute('data-txt', 'empty.pane');
  const dyn = document.createElement('div'); dyn.className = 'pane-dyn';
  const sec = document.createElement('section'); sec.className = 'cpane'; sec.id = 'pane-' + t[0]; sec.setAttribute('role','tabpanel'); sec.setAttribute('aria-labelledby','tab-' + t[0]); sec.tabIndex = -1; sec.hidden = true;
  sec.append(dyn, note); PANES[t[0]] = { sec, dyn, note };
});

/* قناة المستر على تليجرام: مقاطع استماع قصيرة، كل واحد في بوست. الرابط بيفتح البوست نفسه. */
/* بيانات الستين درس بقت في js/listening-data.js وبتتحمّل أول مرة حد يفتح الاستماع،
   مش مع تحميل الصفحة. الملف ده بيتولّد من gen_listening_data.py — متعدّلوش بإيدك. */
const LS_COUNT = 60;
const LS_DATA_V = "c91f2fa1c1";
let LISTEN = [], LSF = {}, LSLESS = {};
let lsDataReq = null;
/* عناوين المقاطع ومستوياتها بقت في جدول listening_clips ويتعدّلوا من اللوحة.
   الملف المتولّد فضل مصدر الأسئلة والإجابات، ولو الجدول فاضي بنرجع للملف زي الأول. */
let lsDbReq = null;
/* بترجّع {ok:true, rows:[...]} لو الطلب نجح — حتى لو مفيش صفوف ظاهرة —
   و{ok:false} لو الطلب فشل أو مفيش اتصال. الفرْق مهم: «الأدمن خفى كل المقاطع»
   مش زي «البيانات مش متاحة»، والتانية بس هي اللي بترجع للملف القديم. */
function lsLoadDbRows(){
  if (lsDbReq) return lsDbReq;
  const sb = window.__sb;
  if (!sb) return Promise.resolve({ ok: false, rows: [] });
  /* v1101 — الصفوف لازم تبقى من جدول المقاطع نفسه: حصل إن الطلب رجع صفوف
     جدول تاني (٥ صفوف مفيهاش ext_id ولا title)، فالتاب كان يطلع «مفيش مقاطع
     استماع» رغم إن المقاطع موجودة. بنتحقق من شكل الصف، وبنعيد الطلب مرة،
     وبعدها بنرجع للملف المتولّد بدل ما نعرض حالة فاضية غلط. */
  const lsGoodRows = function (data) {
    return (data || []).filter(function (x) {
      return x && (typeof x.ext_id === "number" || /^\d+$/.test(String(x.ext_id || ""))) && x.title;
    });
  };
  const lsRowsOf = function (data) {
    return lsGoodRows(data).map(function (x) { return [Number(x.ext_id), x.title, x.level]; });
  };
  const lsRetryClips = function () {
    return sb.from("listening_clips").select("ext_id,title,level").eq("published", true).order("position")
      .then(function (r2) {
        const rows2 = (r2 && !r2.error) ? lsRowsOf(r2.data) : [];
        return rows2.length ? { ok: true, rows: rows2 } : { ok: false, rows: [] };
      }, function () { return { ok: false, rows: [] }; });
  };
  lsDbReq = sb.from("listening_clips").select("ext_id,title,level,position,published").eq("published", true).order("position")
    .then(function (r) {
      if (r.error) return { ok: false, rows: [] };
      const rows = lsRowsOf(r.data);
      if (!rows.length && (r.data || []).length) return lsRetryClips();
      return { ok: true, rows: rows };
    })
    .catch(function () { return { ok: false, rows: [] }; });
  return lsDbReq;
}
/* أسئلة وإجابات دروس الاستماع بقت في جدول listening_questions ويتعدلوا من اللوحة.
   بنجيبها مرة واحدة بعد الملف، وبنحطها مكان الأسئلة اللي في الملف. لو الجدول فاضي
   أو الطلب فشل، الأسئلة القديمة بتفضل زي ما هي. */
function lsLoadQuestions(){
  if (window.__lsQReq) return window.__lsQReq;
  const sb = window.__sb;
  if (!sb) return Promise.resolve();
  window.__lsQReq = sb.from('listening_questions')
    .select('lesson_slug,kind,position,question,correct_answer,distractors,published')
    .eq('published', true).order('position')
    .then(function (r) {
      if (r.error || !r.data || !r.data.length) return;
      const map = {};
      r.data.forEach(function (row) {
        const slug = row.lesson_slug;
        if (!map[slug]) map[slug] = { g: null, q: [] };
        if (row.kind === 'gist') map[slug].g = { q: row.question, a: row.correct_answer, d: row.distractors || [] };
        else map[slug].q.push([row.question, row.correct_answer, row.distractors || []]);
      });
      Object.keys(map).forEach(function (slug) {
        const L = LSLESS[slug];
        if (!L) return;
        if (map[slug].g) L.g = map[slug].g;
        if (map[slug].q.length) L.q = map[slug].q;
      });
      window.__lsQMap = map;
    })
    .catch(function () {});
  return window.__lsQReq;
}
function lsUseData(){
  const d = window.LS_DATA;
  if (!d || !d.listen) return false;
  const db = window.__LS_DB;
  LISTEN = (db && db.ok) ? db.rows : d.listen;
  LSF = d.lsf || {}; LSLESS = d.lsless || {};
  if (typeof buildLsLevels === 'function') buildLsLevels();
  return true;
}
function lsLoadData(){
  if (lsUseData()) return Promise.resolve();
  if (lsDataReq) return lsDataReq;
  function attempt(n){
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      /* محاولة تانية بتتخطى الكاش عشان الطلب اللي اتقطع ميتكررش زي ما هو. */
      s.src = 'js/listening-data.js?v=723' + LS_DATA_V + (n > 1 ? '&r=' + Date.now() : '');
      s.async = true;
      /* طلب بيعلّق من غير ما يرد ولا يفشل: بنعتبره فشل بعد 8 ثواني عشان المحاولة التانية تشتغل. */
      const t = setTimeout(function () { reject(new Error("listening data timeout")); }, 20000);
      s.onload = function () { clearTimeout(t); if (lsUseData()) resolve(); else reject(new Error('bad listening data')); };
      s.onerror = function () { clearTimeout(t); reject(new Error('listening data failed')); };
      document.head.appendChild(s);
    });
  }
  /* نت الموبايل بيقطع الطلب مرة واحدة ويرجع: بنجرّب تاني مرة واحدة بعد لحظة،
     وبعد كده بس بنسيب للطالب زرار «جرّب تاني». */
  /* نصوص السكريبت في ملف تاني، بيتحمّل بعد بيانات الاستماع وبنفس الطريقة. */
  function loadScripts(n){
    if (window.UK_SCRIPTS) return Promise.resolve();
    return new Promise(function (resolve) {
      const s = document.createElement('script');
      s.src = 'js/listening-scripts.js?v=723' + (n > 1 ? '&r=' + Date.now() : '');
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }
  /* الداتابيز ممكن تتأخر دقيقة كاملة على نت ضعيف وتمنع ملف الاستماع يتحمّل؛
     بنستناها ٢.٥ ثانية وبعدها بنكمّل من الملف على طول. */
  const dbOrTimeout = Promise.race([lsLoadDbRows(), new Promise(function (res) { setTimeout(function () { res(null); }, 2500); })]);
  lsDataReq = dbOrTimeout.then(function (res) {
    window.__LS_DB = res || { ok: false, rows: [] };
    return attempt(1);
  }).then(function () {
    return loadScripts(1);
    /* الأسئلة من الجدول بعد ما الملف يتحمّل، قبل أي رسم. */
    return lsLoadQuestions();
  })
    .catch(function () { return new Promise(function (res) { setTimeout(res, 700); }).then(function () { return attempt(2); }); })
    .catch(function (e) { lsDataReq = null; throw e; });
  return lsDataReq;
}

function lsDecode(s){
  try {
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes).split('').reverse().join('');
  } catch (e) { return ''; }
}
function lsStep(n, title){
  const s = document.createElement('section'); s.className = 'ls-step';
  const h = document.createElement('h4'); h.className = 'ls-stept'; h.textContent = (n === '' || n == null) ? title : (n + '. ' + title);
  s.appendChild(h); return s;
}
function lsShuffle(a){
  const b = a.slice();
  for (let k = b.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const t = b[k]; b[k] = b[j]; b[j] = t; }
  return b;
}
/* تقدّم الطالب في تمارين الاستماع بيتحفظ على الجهاز لكل درس، ويرجع زي ما هو لما
   يفتح الدرس تاني: المطابقات اللي خلّصها والأسئلة اللي جاوبها. */
function lsAnsGet(key){
  try { const all = JSON.parse(localStorage.getItem('lsAns') || '{}'); return all[key] || null; } catch (e) { return null; }
}
function lsAnsSet(key, val){
  try { const all = JSON.parse(localStorage.getItem('lsAns') || '{}'); all[key] = val; localStorage.setItem('lsAns', JSON.stringify(all)); } catch (e) {}
}

/* تمرين خطوة بخطوة: كلمة واحدة على الشاشة، ٣ اختيارات معنى، الطالب يدوس،
   يشوف الصح/الغلط، وبعدها تنتقل لوحدها للتانية. شريط فوق بيقول هو فين
   («٢ من ٧»)، وفي الآخر نتيجته وزرار «جرّب تاني». ده بديل المطابقة المكوّمة
   اللي كانت بتحط كل الكلمات وكل التعريفات في نفس الشاشة. */
function lsQuiz(pairs, opts){
  opts = opts || {};
  const wrap = document.createElement('div'); wrap.className = 'lq';
  if (!pairs || !pairs.length) return wrap;
  const bar = document.createElement('div'); bar.className = 'lq-bar';
  const barTxt = document.createElement('span'); barTxt.className = 'lq-count';
  const track = document.createElement('div'); track.className = 'lq-track';
  const fill = document.createElement('i'); track.appendChild(fill);
  bar.append(barTxt, track);
  const stage = document.createElement('div'); stage.className = 'lq-stage';
  wrap.append(bar, stage);
  let i = 0, right = 0, timer = null;

  function paintBar(){
    barTxt.textContent = i < pairs.length ? ('السؤال ' + arDigits(i + 1) + ' من ' + arDigits(pairs.length))
      : ('خلصت ' + arDigits(pairs.length) + (pairs.length > 1 ? ' كلمات' : ' كلمة'));
    fill.style.width = (Math.min(i, pairs.length) / pairs.length * 100).toFixed(1) + '%';
  }

  function finish(){
    paintBar();
    stage.textContent = '';
    const box = document.createElement('div'); box.className = 'lq-done';
    const t = document.createElement('p'); t.className = 'lq-score';
    t.textContent = 'نتيجتك: ' + arDigits(right) + ' من ' + arDigits(pairs.length);
    const m = document.createElement('p'); m.className = 'lq-hint';
    m.textContent = right === pairs.length ? 'كلهم صح 👏'
      : (right >= Math.ceil(pairs.length * 0.6) ? 'كويس — راجع اللي غلطت فيه.' : 'جرّب تاني، هتثبت أكتر.');
    const again = document.createElement('button'); again.type = 'button'; again.className = 'lq-again';
    again.textContent = 'جرّب تاني';
    again.addEventListener('click', function () { i = 0; right = 0; show(); });
    box.append(t, m, again);
    stage.appendChild(box);
    if (opts.onDone) { try { opts.onDone(right, pairs.length); } catch (e) {} }
  }

  function show(){
    stage.textContent = '';
    if (timer) { clearTimeout(timer); timer = null; }
    if (i >= pairs.length) { finish(); return; }
    paintBar();
    const word = pairs[i][0], meaning = pairs[i][1];
    const others = [];
    pairs.forEach(function (pr, k) { if (k !== i && pr[1] && pr[1] !== meaning) others.push(pr[1]); });
    const choices = lsShuffle([meaning].concat(lsShuffle(others).slice(0, 2)));
    const q = document.createElement('div'); q.className = 'lq-q';
    const hint = document.createElement('p'); hint.className = 'lq-hint';
    hint.textContent = opts.hint || 'اختار المعنى الصح:';
    const w = document.createElement('p'); w.className = 'lq-word'; w.dir = 'ltr'; w.lang = 'en';
    w.textContent = word;
    const optsBox = document.createElement('div'); optsBox.className = 'lq-opts';
    choices.forEach(function (text) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lq-opt';
      b.dir = 'ltr'; b.textContent = text;
      b.addEventListener('click', function () {
        if (optsBox.dataset.done) return;
        optsBox.dataset.done = '1';
        Array.prototype.forEach.call(optsBox.children, function (o) {
          o.disabled = true;
          if (o.textContent === meaning) o.classList.add('ok');
        });
        const good = text === meaning;
        if (good) right++; else b.classList.add('bad');
        const fb = document.createElement('p'); fb.className = 'lq-fb ' + (good ? 'good' : 'bad');
        fb.textContent = good ? 'صح ✓' : ('الصح: ' + meaning);
        q.appendChild(fb);
        timer = setTimeout(function () { i++; show(); }, good ? 700 : 1500);
      });
      optsBox.appendChild(b);
    });
    q.append(hint, w, optsBox);
    stage.appendChild(q);
  }

  show();
  return wrap;
}
function lsReview(rows){
  const box = document.createElement('div'); box.className = 'ls-review'; box.hidden = true;
  rows.forEach(function (x) {
    const row = document.createElement('div'); row.className = 'ls-ph';
    const b = document.createElement('b'); b.dir = 'ltr'; b.textContent = x[0];
    const ar = document.createElement('span'); ar.dir = 'ltr'; ar.textContent = x[1];
    row.append(b, ar); box.appendChild(row);
  });
  return box;
}
/* ===== درس الاستماع: أربع خطوات، شاشة واحدة لكل قرار =====
   ١) اسمع: كارت الدرس + مشغّل واحد كبير بالموجة.
   ٢) كلمة واحدة: زرار صوت + الكلمة + ٣ معاني، وشاشة لكل كلمة.
   ٣) اسمع واختار: صوت من غير كتابة الكلمة + ٣ كلمات مكتوبة (٣ شاشات).
   ٤) النتيجة: دايرة نسبة + نجوم + الكلمات اللي غلط فيها + زرارين.
   مفيش أكتر من سؤال في الشاشة، ومفيش سكرول جوه التمرين. */
let __lxAC = null;
function lxBeep(ok){
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    __lxAC = __lxAC || new AC();
    const t = __lxAC.currentTime;
    const o = __lxAC.createOscillator(), g = __lxAC.createGain();
    o.type = 'sine';
    if (ok) { o.frequency.setValueAtTime(660, t); o.frequency.linearRampToValueAtTime(990, t + .12); }
    else { o.frequency.setValueAtTime(240, t); o.frequency.linearRampToValueAtTime(150, t + .18); }
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.16, t + .02);
    g.gain.exponentialRampToValueAtTime(.0001, t + .3);
    o.connect(g); g.connect(__lxAC.destination); o.start(t); o.stop(t + .32);
  } catch (e) {}
}
function lxSay(text){
  try {
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(String(text || '').replace(/[^\w\s'’-]/g, ''));
    u.lang = 'en-US'; u.rate = .9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function lxPlayer(file){
  const wrap = document.createElement('div'); wrap.className = 'lx-playwrap';
  const au = document.createElement('audio'); au.className = 'lx-audio'; au.preload = 'none'; au.dir = 'ltr';
  const big = document.createElement('button');
  big.type = 'button'; big.className = 'lx-playbig'; big.setAttribute('aria-label', 'شغّل المقطع');
  big.innerHTML = '<span aria-hidden="true">▶</span>';
  const wave = document.createElement('div'); wave.className = 'lx-wave'; wave.setAttribute('aria-hidden', 'true');
  for (let k = 0; k < 14; k++) wave.appendChild(document.createElement('i'));
  const status = document.createElement('p'); status.className = 'lx-status';
  big.addEventListener('click', function () {
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    if (au.dataset.ready && au.src) {
      if (au.paused) au.play().catch(function () {}); else au.pause();
      return;
    }
    if (lsGuest) { location.href = 'login.html'; return; }
    big.disabled = true; status.textContent = 'بنحمّل المقطع… 0%';
    LS_AUDIO.load('us', file, function (pp) { status.textContent = 'بنحمّل المقطع… ' + Math.round(pp * 100) + '%'; })
      .then(function (u) {
        big.disabled = false;
        if (!u) { status.textContent = 'المقطع مش راضي يحمّل — دوس تاني'; return; }
        au.src = u; au.dataset.ready = '1'; status.textContent = '';
        au.play().catch(function () {});
      }, function () { big.disabled = false; status.textContent = 'المقطع مش راضي يحمّل — دوس تاني'; });
  });
  au.addEventListener('play', function () { wrap.classList.add('is-playing'); big.innerHTML = '<span aria-hidden="true">❚❚</span>'; });
  au.addEventListener('pause', function () { wrap.classList.remove('is-playing'); big.innerHTML = '<span aria-hidden="true">▶</span>'; });
  au.addEventListener('ended', function () { wrap.classList.remove('is-playing'); big.innerHTML = '<span aria-hidden="true">▶</span>'; });
  wrap.append(big, wave, status, au);
  return wrap;
}
/* جمل السكريبت اللي بتتبني عليها خطوة «كرر بعد المتحدث». بنستخدم السكريبت
   المتخزّن للدرس لو موجود، وإلا بنقسّم نص المقطع لجمل. */
/* ماركرات داخلية في نص السكريبت زي «[title read aloud]» أو «[music]» مش جزء
   من الحوار، ومالهاش لازمة للطالب. بنشيلها من العرض بس — النص الأصلي في
   الملف/الداتابيز زي ما هو. */
function lsCleanScript(t){
  return String(t == null ? '' : t).split('\n').map(function (line) {
    var marker = /^\s*\[[^\]]{1,60}\]\s*$/.test(line);
    if (marker) return '';
    return line.replace(/^\s*\[[^\]]{1,60}\]\s*/, '');
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function lsSentences(file, L){
  const out = [];
  const uk = (typeof UK_SCRIPTS !== 'undefined' && UK_SCRIPTS) ? UK_SCRIPTS[file] : null;
  const src = (uk && uk.length) ? uk : String(lsDecode((L && L.t) || '') || '').split(/(?<=[.!?])\s+/);
  src.forEach(function (x) {
    const t = String(x || '').replace(/\s+/g, ' ').trim();
    if (!t) return;
    if (t.length < 4) return;                 /* حروف المتحدثين لوحدها: A / B */
    if (!/[A-Za-z]/.test(t)) return;
    if (/^\[/.test(t) || /read aloud/i.test(t)) return;   /* علامات النص مش جمل */
    if (out.length < 40) out.push(t);
  });
  return out;
}
/* \u0623\u064a\u0642\u0648\u0646\u0627\u062a \u0627\u0644\u062f\u0631\u0648\u0633: \u062e\u0637 \u0648\u0627\u062d\u062f\u060c SVG \u0645\u0631\u0633\u0648\u0645 \u0628\u0627\u0644\u0643\u0648\u062f (\u0645\u0634 \u0625\u064a\u0645\u0648\u062c\u064a \u0648\u0644\u0627 \u0635\u0648\u0631)\u060c
   \u0648\u0643\u0644 \u062f\u0631\u0633 \u0628\u064a\u0627\u062e\u062f \u0623\u064a\u0642\u0648\u0646\u0629 \u0645\u0646 \u0645\u0648\u0636\u0648\u0639\u0647. \u0623\u064a \u062f\u0631\u0633 \u0645\u0644\u0648\u0634 \u0645\u0648\u0636\u0648\u0639 \u0648\u0627\u0636\u062d \u0628\u064a\u0627\u062e\u062f \u0627\u0644\u0647\u064a\u062f\u0641\u0648\u0646\u0632. */
var LS_ICONS = {
  home: ['M3 10.6 12 3.2l9 7.4', 'M5.6 9.6V21h12.8V9.6', 'M9.6 21v-6.2h4.8V21'],
  phone: ['M6.6 3.6h2.9l1.4 3.8-2 1.4a11.4 11.4 0 0 0 4.9 4.9l1.4-2 3.8 1.4v2.9a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.6 5.8a2 2 0 0 1 2-2.2z'],
  suitcase: ['M3.4 8.2h17.2V20H3.4z', 'M9.2 8.2V5.4h5.6v2.8', 'M3.4 13.4h17.2', 'M12 13.4v2.2'],
  food: ['M6.2 3.4v7.2', 'M9.4 3.4v7.2', 'M7.8 10.6V20.6', 'M16.4 3.4c2.2 1.4 2.2 5 0 6.4v10.8'],
  doctor: ['M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8z', 'M12 8.2v7.6', 'M8.2 12h7.6'],
  car: ['M3.6 16.2h16.8', 'M5 16.2 6.8 10h10.4l1.8 6.2', 'M5 16.2v3h2.8v-3', 'M16.2 16.2v3H19v-3'],
  work: ['M3.4 9h17.2v11H3.4z', 'M9 9V6.2h6V9', 'M3.4 13.8h17.2'],
  music: ['M9.2 17.6V6.4l9.4-1.8v11.2', 'M6.4 20.2a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z', 'M15.8 18.4a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z'],
  sport: ['M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2z', 'M12 3.4c3 3.4 3 13.8 0 17.2', 'M3.4 12h17.2'],
  shop: ['M6.2 8.2h11.6l-1 11.6H7.2L6.2 8.2z', 'M9.4 8.2a2.6 2.6 0 0 1 5.2 0'],
  bank: ['M3.2 20.4h17.6', 'M4.6 10.2h14.8', 'M6.6 10.2v8', 'M12 10.2v8', 'M17.4 10.2v8', 'M12 4.2l9.2 5.2H2.8L12 4.2z'],
  school: ['M3.2 9.2 12 5l8.8 4.2L12 13.4 3.2 9.2z', 'M7.2 11.2v5c0 1.6 2.1 2.8 4.8 2.8s4.8-1.2 4.8-2.8v-5'],
  weather: ['M7.2 17.4a4.2 4.2 0 1 1 .9-8.3A5.2 5.2 0 0 1 17.6 10a3.7 3.7 0 0 1 .3 7.4H7.2z'],
  animals: ['M6.4 12.6a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', 'M17.6 12.6a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z', 'M9.4 8.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z', 'M14.6 8.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z', 'M12 20.2c2.6 0 4.4-1.6 4.4-3.6S14.6 12 12 12s-4.4 2.6-4.4 4.6 1.8 3.6 4.4 3.6z'],
  headphones: ['M4.2 14.4v-2.2a7.8 7.8 0 0 1 15.6 0v2.2', 'M4.2 14.4h2.9v5.8H5.9a1.7 1.7 0 0 1-1.7-1.7v-4.1z', 'M19.8 14.4h-2.9v5.8h1.2a1.7 1.7 0 0 0 1.7-1.7v-4.1z']
};
/* \u0627\u0644\u0645\u0637\u0627\u0628\u0642\u0629 \u0628\u0627\u0644\u0643\u0644\u0645\u0627\u062a: \u0627\u0644\u0625\u0646\u062c\u0644\u064a\u0632\u064a \u0628\u064a\u062a\u0637\u0627\u0628\u0642 \u0643\u0627\u0645\u0644 \u0627\u0644\u0643\u0644\u0645\u0629 (\u0623\u0648 \u0628\u062f\u0627\u064a\u062a\u0647\u0627) \u0645\u0634 \u062c\u0648\u0651\u0627\u0647\u0627\u060c
   \u0639\u0634\u0627\u0646 \u0645\u0627\u0646\u062c\u064a\u0628\u0634 \u0623\u064a\u0642\u0648\u0646\u0629 \u063a\u0644\u0637: \u00abPhotographs\u00bb \u0641\u064a\u0647\u0627 hot \u0648\u00abLocation\u00bb \u0641\u064a\u0647\u0627 cat. */
var LS_TOPICS = [
  ['phone', ['phone', 'phones', 'call', 'calls', 'calling', 'voicemail', 'telephone', 'mobile', 'ringing'], ['\u062a\u0644\u064a\u0641\u0648\u0646', '\u0645\u0643\u0627\u0644\u0645', '\u0631\u0633\u0627\u0644\u0629 \u0635\u0648\u062a\u064a\u0629', '\u0627\u062a\u0635\u0627\u0644']],
  ['home', ['home', 'house', 'flat', 'apartment', 'room', 'rooms', 'furniture', 'moving'], ['\u0627\u0644\u0628\u064a\u062a', '\u0628\u064a\u062a', '\u0645\u0646\u0632\u0644', '\u0634\u0642\u0629', '\u063a\u0631\u0641\u0629', '\u0623\u062b\u0627\u062b', '\u0627\u0646\u062a\u0642\u0627\u0644']],
  ['suitcase', ['travel', 'airport', 'hotel', 'holiday', 'trip', 'station', 'train', 'bus', 'taxi', 'flight', 'journey', 'tourist', 'abroad'], ['\u0633\u0641\u0631', '\u0645\u0637\u0627\u0631', '\u0641\u0646\u062f\u0642', '\u0631\u062d\u0644\u0629', '\u0642\u0637\u0627\u0631', '\u0623\u062a\u0648\u0628\u064a\u0633', '\u0645\u062d\u0637\u0629']],
  ['food', ['restaurant', 'cafe', 'caf\u00e9', 'food', 'menu', 'meal', 'breakfast', 'lunch', 'dinner', 'coffee', 'waiter', 'bakery', 'eating'], ['\u0645\u0637\u0639\u0645', '\u0643\u0627\u0641\u064a\u0647', '\u0623\u0643\u0644', '\u0645\u0646\u064a\u0648', '\u0641\u0637\u0627\u0631', '\u063a\u062f\u0627', '\u0639\u0634\u0627', '\u0642\u0647\u0648\u0629', '\u0637\u0644\u0628 \u0627\u0644\u0623\u0643\u0644']],
  ['doctor', ['doctor', 'chemist', 'hospital', 'health', 'ill', 'sick', 'pharmacy', 'appointment', 'dentist', 'medicine'], ['\u062f\u0643\u062a\u0648\u0631', '\u0635\u064a\u062f\u0644\u064a\u0629', '\u0645\u0633\u062a\u0634\u0641\u0649', '\u0635\u062d\u0629', '\u0645\u0631\u064a\u0636', '\u0645\u0648\u0639\u062f', '\u062f\u0648\u0627']],
  ['car', ['car', 'cars', 'driving', 'drive', 'road', 'parking', 'traffic', 'petrol', 'garage', 'bike'], ['\u0639\u0631\u0628\u064a\u0629', '\u0633\u064a\u0627\u0631\u0629', '\u0637\u0631\u064a\u0642', '\u0645\u0648\u0627\u0635\u0644\u0627\u062a', '\u0628\u0646\u0632\u064a\u0646', '\u062c\u0631\u0627\u062c']],
  ['work', ['work', 'office', 'job', 'meeting', 'boss', 'team', 'business', 'cv', 'interview', 'email', 'manager', 'colleague'], ['\u0634\u063a\u0644', '\u0645\u0643\u062a\u0628', '\u0648\u0638\u064a\u0641\u0629', '\u0627\u062c\u062a\u0645\u0627\u0639', '\u0645\u062f\u064a\u0631', '\u0641\u0631\u064a\u0642', '\u0628\u064a\u0632\u0646\u0633', '\u0625\u064a\u0645\u064a\u0644']],
  ['music', ['music', 'concert', 'song', 'songs', 'band', 'singing', 'guitar'], ['\u0645\u0648\u0633\u064a\u0642\u0649', '\u062d\u0641\u0644\u0629', '\u0623\u063a\u0646\u064a\u0629', '\u0641\u0631\u0642\u0629']],
  ['sport', ['sport', 'football', 'gym', 'exercise', 'running', 'swimming', 'match', 'tennis'], ['\u0631\u064a\u0627\u0636\u0629', '\u0643\u0648\u0631\u0629', '\u062c\u064a\u0645', '\u062a\u0645\u0631\u064a\u0646', '\u0633\u0628\u0627\u062d\u0629']],
  ['shop', ['shop', 'shops', 'store', 'buy', 'buying', 'shopping', 'clothes', 'market', 'price', 'sale', 'supermarket'], ['\u062a\u0633\u0648\u0642', '\u0645\u062d\u0644', '\u0634\u0631\u0627', '\u0633\u0648\u0642', '\u0645\u0644\u0627\u0628\u0633', '\u0633\u0639\u0631']],
  ['bank', ['bank', 'money', 'pay', 'paying', 'salary', 'card', 'account', 'cash', 'bill'], ['\u0628\u0646\u0643', '\u0641\u0644\u0648\u0633', '\u062f\u0641\u0639', '\u0631\u0627\u062a\u0628', '\u062d\u0633\u0627\u0628', '\u0643\u0627\u0631\u062a']],
  ['school', ['school', 'university', 'class', 'classes', 'teacher', 'student', 'students', 'exam', 'library', 'study', 'course', 'lesson', 'homework'], ['\u0645\u062f\u0631\u0633\u0629', '\u062c\u0627\u0645\u0639\u0629', '\u0641\u0635\u0644', '\u0645\u062f\u0631\u0633', '\u0637\u0627\u0644\u0628', '\u0627\u0645\u062a\u062d\u0627\u0646', '\u0645\u0643\u062a\u0628\u0629', '\u062f\u0631\u0627\u0633\u0629', '\u062f\u0631\u0633']],
  ['weather', ['weather', 'rain', 'raining', 'snow', 'sunny', 'hot', 'cold', 'forecast', 'wind', 'storm'], ['\u0637\u0642\u0633', '\u0645\u0637\u0631', '\u062b\u0644\u062c', '\u0634\u0645\u0633', '\u062d\u0631', '\u0628\u0631\u062f']],
  ['animals', ['animal', 'animals', 'dog', 'dogs', 'cat', 'cats', 'pet', 'pets', 'zoo', 'bird', 'horse'], ['\u062d\u064a\u0648\u0627\u0646', '\u0643\u0644\u0628', '\u0642\u0637\u0629', '\u062d\u062f\u064a\u0642\u0629 \u062d\u064a\u0648\u0627\u0646', '\u0637\u064a\u0631']]
];
function lsTopicKey(title) {
  var raw = String(title || '');
  var words = raw.toLowerCase().replace(/[^a-z\u0600-\u06ff\s']/g, ' ').split(/\s+/).filter(Boolean);
  for (var i = 0; i < LS_TOPICS.length; i++) {
    var latin = LS_TOPICS[i][1], ar = LS_TOPICS[i][2];
    for (var j = 0; j < latin.length; j++) {
      var kw = latin[j];
      for (var k = 0; k < words.length; k++) {
        if (words[k] === kw || words[k].indexOf(kw) === 0) return LS_TOPICS[i][0];
      }
    }
    for (var m = 0; m < ar.length; m++) if (raw.indexOf(ar[m]) >= 0) return LS_TOPICS[i][0];
  }
  return 'headphones';
}
function lsTopicIcon(title) {
  var key = lsTopicKey(title);
  var wrap = document.createElement('span');
  wrap.className = 'ls-ic'; wrap.setAttribute('aria-hidden', 'true');
  var ns = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('width', '22'); svg.setAttribute('height', '22');
  (LS_ICONS[key] || LS_ICONS.headphones).forEach(function (d) {
    var p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.appendChild(p);
  });
  wrap.appendChild(svg);
  return wrap;
}


/* ===== صفحة الدرس: هيدر واحد + كارت + زر بدء + خطوات كصفوف ===== */
var LPV = (function () {
  try { var m = location.search.match(/[?&]lpv=([ab])/i); return m ? m[1].toLowerCase() : 'a'; }
  catch (e) { return 'a'; }
})();
if (LPV === 'b') { try { document.documentElement.classList.add('lpv-b'); } catch (e) {} }
function lpSVG(key) {
  var P = {
    exercise: ['M8 6h8', 'M8 12h8', 'M8 18h5', 'M4.5 4.5h15v15h-15z'],
    script: ['M7 3.5h7l4 4v13H7z', 'M14 3.5v4h4', 'M9.5 12.5h5', 'M9.5 16h5'],
    words: ['M4.5 7h8', 'M4.5 12h8', 'M4.5 17h5', 'M15.5 9.5l3 9', 'M18.5 9.5l-3 9'],
    task: ['M4.5 19.5h15', 'M6.5 16.5l9-9 2.5 2.5-9 9H6.5z'],
    quiz: ['M5 4.5h14v15H5z', 'M8.5 9.5l1.6 1.6 3-3', 'M8.5 15.5l1.6 1.6 3-3', 'M15 10h2', 'M15 16h2']
  };
  var d = P[key] || P.exercise, out = '';
  for (var i = 0; i < d.length; i++) out += '<path d="' + d[i] + '"/>';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + out + '</svg>';
}
function lpTop(o) {
  var bar = document.createElement('div'); bar.className = 'lp-top';
  var back = document.createElement('button');
  back.type = 'button'; back.className = 'lp-back'; back.setAttribute('aria-label', 'رجوع للدروس');
  back.textContent = '→';
  back.addEventListener('click', function () {
    var pp = bar.closest('.ls-partpage');
    if (pp && pp.__lsClose) { pp.__lsClose(); return; }
    var card = bar.closest('.ls-card');
    if (card) {
      card.classList.remove('lp-on');
      var h = card.querySelector('.ls-open');
      if (h && h.getAttribute('aria-expanded') === 'true') h.click();
    }
    var body = bar.closest('.ls-body');
    if (body) body.hidden = true;
  });
  var ctx = document.createElement('span'); ctx.className = 'lp-ctx'; ctx.textContent = o.series || '';
  bar.append(back, ctx);
  if (o.level) { var lv = document.createElement('span'); lv.className = 'lp-lvl'; lv.textContent = o.level; bar.appendChild(lv); }
  return bar;
}
function lpHead(o) {
  var box = document.createElement('div'); box.className = 'lp-hero';
  var icw = document.createElement('div'); icw.className = 'lp-icw';
  icw.appendChild(lsTopicIcon(o.iconTitle || ''));
  var txt = document.createElement('div'); txt.className = 'lp-txt';
  var ar = document.createElement('p'); ar.className = 'lp-ar'; ar.textContent = o.ar || o.en || '';
  txt.appendChild(ar);
  if (o.en && o.en !== o.ar) { var en = document.createElement('p'); en.className = 'lp-en'; en.dir = 'ltr'; en.textContent = o.en; txt.appendChild(en); }
  if (o.desc) { var ds = document.createElement('p'); ds.className = 'lp-desc'; ds.textContent = o.desc; txt.appendChild(ds); }
  box.append(icw, txt);
  var nums = document.createElement('div'); nums.className = 'lp-nums';
  function chip(t) { if (!t) return; var c = document.createElement('span'); c.className = 'lp-num'; c.textContent = t; nums.appendChild(c); }
  if (o.words) chip(arDigits(o.words) + ' كلمة');
  if (o.qs) chip(arDigits(o.qs) + ' سؤال فهم');
  if (o.mins) chip(arDigits(o.mins) + ' دقايق');
  if (nums.children.length) box.appendChild(nums);
  return box;
}
function lpStepsLabel() {
  var p = document.createElement('p'); p.className = 'lp-steps'; p.textContent = 'خطوات الدرس';
  return p;
}
function lpMins(txt) {
  var w = String(txt || '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  if (!w) return 0;
  return Math.max(2, Math.round(w / 130));
}
function lsFlow(file, L, vocab, title, partLabel, sents){
  const root = document.createElement('div'); root.className = 'lx';
  /* المشغّل بيفضل ظاهر فوق كل خطوات التمرين: كان جوه كارت البداية، وأول ما
     الطالب يدوس «ابدأ» الكارت بيتغيّر فالمشغّل يختفي ومش يقدر يسمع المقطع
     تاني. دلوقتي هو شريط ثابت فوق الشاشات كلها. */
  const playerBar = document.createElement('div'); playerBar.className = 'lx-playerbar';
  playerBar.appendChild(lxPlayer(file));
  function show() {
    const old = playerBar.querySelector('.lx-introrow');
    if (old) old.remove();
    const kids = [playerBar];
    for (let k = 0; k < arguments.length; k++) kids.push(arguments[k]);
    root.replaceChildren.apply(root, kids);
  }
  let words = (vocab || []).slice();
  let lxAuto = null;
  const total = Math.max(1, words.length);
  const st = { phase: 'intro', i: 0, right: 0, wrong: [], round: 0, rounds: [] };
  const posKey = 'lxPos:' + file, doneKey = 'lxDone:' + file;

  function savePos() {
    try {
      localStorage.setItem(posKey, JSON.stringify({ phase: st.phase, i: st.i, right: st.right, wrong: st.wrong, round: st.round }));
    } catch (e) {}
  }
  function doneNow() { try { localStorage.setItem(doneKey, '1'); } catch (e) {} }
  function meaningsExcept(correct, idx) {
    const pool = [];
    words.forEach(function (w, k) { if (k !== idx && w[1] && w[1] !== correct && pool.indexOf(w[1]) < 0) pool.push(w[1]); });
    return pool;
  }
  function three(correct, pool) { return lsShuffle([correct].concat(lsShuffle(pool).slice(0, 2))); }

  function progress(kind) {
    const wrap = document.createElement('div'); wrap.className = 'lx-prog';
    const segs = document.createElement('div'); segs.className = 'lx-segs';
    const count = kind === 'listen' ? 3 : total;
    for (let k = 0; k < count; k++) {
      const i2 = document.createElement('i');
      if (kind === 'word' && k < st.i) i2.className = 'on';
      if (kind === 'listen' && k < st.round) i2.className = 'on';
      segs.appendChild(i2);
    }
    const num = document.createElement('b'); num.className = 'lx-count';
    num.textContent = kind === 'listen'
      ? (arDigits(Math.min(st.round + 1, 3)) + '/' + arDigits(3))
      : (arDigits(Math.min(st.i + 1, total)) + '/' + arDigits(total));
    const x = document.createElement('button'); x.type = 'button'; x.className = 'lx-x';
    x.setAttribute('aria-label', 'اقفل التمرين'); x.textContent = '✕';
    x.addEventListener('click', function () {
      let leave = true;
      try { leave = window.confirm('تسيب التمرين وتخرج؟ اللي جاوبته محفوظ.'); } catch (e) { leave = true; }
      if (leave) { savePos(); paint(); }
    });
    wrap.append(segs, num, x);
    return wrap;
  }

  function renderIntro() {
    st.phase = 'intro';
    /* العنوان والأرقام موجودين في هيدر كارت الدرس فوق خلاص، فمفيش داعي نكررهم تاني.
       المشغّل و«ابدأ» في كتلة واحدة، والخطوات بعدهم مباشرة. */
    /* على صفحة الدرس مفيش زرار «ابدأ» خالص — الدخول من خلية «الاختبار». */
    if (!root.__inStage) { show(); return; }
    const hint = document.createElement('p'); hint.className = 'lx-hint lx-lead';
    hint.textContent = 'اسمع المقطع مرة واحدة، وبعدين ابدأ. المشغّل بيفضل معاك في كل خطوة.';
    show(hint);
    const row = document.createElement('div'); row.className = 'lx-introrow';
    const go = document.createElement('button'); go.type = 'button'; go.className = 'lx-primary lx-startbtn';
    /* «ابدأ» لوحدها كانت مبهمة — الزر بيقول دلوقتي هو بيبدأ إيه، وتحته سطر
       صغير بعدد أسئلة الفهم عشان الطالب يعرف مستني منه إيه. */
    /* مفيش كلمة «ابدأ» في صفحة الدرس: الزرار بيقول هو إيه — اختبار الدرس. */
    go.innerHTML = '<span class="lx-btntxt">\u0627\u062e\u062a\u0628\u0627\u0631 \u0627\u0644\u062f\u0631\u0633</span>';
    (function () {
      const bits = [];
      if (total > 1) bits.push(arDigits(total) + ' \u0643\u0644\u0645\u0629');
      const qn = (L && L.q) ? L.q.length : 0;
      if (qn) bits.push(arDigits(qn) + ' \u0633\u0624\u0627\u0644');
      if (!bits.length) return;
      const sub = document.createElement('span'); sub.className = 'lx-btnsub';
      sub.textContent = bits.join(' \u00b7 ');
      go.appendChild(sub);
    })();
    go.addEventListener('click', function () {
      /* على صفحة الدرس: الزرار بيفتح سلسلة الدرس من أولها. جوه السلسلة:
         بيبدأ التمرين نفسه. */
      if (root.__lpStart && !root.__inStage) { root.__lpStart(); return; }
      st.phase = 'word'; st.i = 0; st.right = 0; st.wrong = []; savePos(); paint();
    });
    row.appendChild(go);
    playerBar.appendChild(row);
  }

  function renderWord() {
    st.phase = 'word';
    const pair = words[st.i];
    /* خلصت الكلمات ← أسئلة الفهم على طول. */
    if (!pair) { st.phase = 'q'; st.qi = 0; savePos(); return renderQ(); }
    const scr = document.createElement('div'); scr.className = 'lx-screen';
    scr.appendChild(progress('word'));
    const body = document.createElement('div'); body.className = 'lx-body';
    const sound = document.createElement('button'); sound.type = 'button'; sound.className = 'lx-sound';
    sound.setAttribute('aria-label', 'اسمع الكلمة'); sound.textContent = '🔊';
    sound.addEventListener('click', function () { lxSay(pair[0]); });
    const w = document.createElement('p'); w.className = 'lx-word'; w.dir = 'ltr'; w.lang = 'en'; w.textContent = pair[0];
    body.append(sound, w);
    const opts = document.createElement('div'); opts.className = 'lx-opts';
    three(pair[1], meaningsExcept(pair[1], st.i)).forEach(function (text) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lx-opt';
      b.dir = 'ltr'; b.textContent = text;
      b.addEventListener('click', function () {
        if (opts.dataset.done) return;
        opts.dataset.done = '1';
        const good = text === pair[1];
        Array.prototype.forEach.call(opts.children, function (o) {
          o.disabled = true;
          if (o.textContent === pair[1]) o.classList.add('ok');
        });
        if (!good) b.classList.add('bad');
        if (good) { st.right++; lxBeep(true); }
        else { st.wrong.push(pair); lxBeep(false); }
        lxSay(pair[0]);
        const panel = document.createElement('div'); panel.className = 'lx-panel';
        const line = document.createElement('p'); line.className = 'lx-explain';
        line.textContent = good ? ('صح \u2014 ' + pair[0] + ' = ' + pair[1]) : ('\u0627\u0644\u0635\u062d: ' + pair[1]);
        panel.append(line);
        body.appendChild(panel);
        /* مفيش زرار «كمّل»: الكلمة اللي بعدها بتيجي لوحدها بعد ما يشوف التصحيح. */
        clearTimeout(lxAuto);
        lxAuto = setTimeout(function () { st.i++; savePos(); paint(); }, good ? 900 : 1600);
      });
      opts.appendChild(b);
    });
    body.appendChild(opts);
    scr.appendChild(body);
    show(scr);
  }

  function makeRounds() {
    const out = [];
    const pool = words.map(function (w, k) { return k; });
    const pick = lsShuffle(pool).slice(0, Math.min(3, words.length));
    pick.forEach(function (k) {
      const target = words[k][0];
      const others = [];
      words.forEach(function (w, j) { if (j !== k && others.indexOf(w[0]) < 0) others.push(w[0]); });
      out.push({ word: target, opts: lsShuffle([target].concat(lsShuffle(others).slice(0, 2))) });
    });
    return out;
  }

  function renderListen() {
    st.phase = 'listen';
    if (!st.rounds.length) st.rounds = makeRounds();
    const r = st.rounds[st.round];
    if (!r) { st.phase = 'q'; st.qi = 0; savePos(); return renderQ(); }
    const scr = document.createElement('div'); scr.className = 'lx-screen';
    scr.appendChild(progress('listen'));
    const body = document.createElement('div'); body.className = 'lx-body';
    const hint = document.createElement('p'); hint.className = 'lx-hint';
    hint.textContent = 'اسمع الكلمة واختار المكتوب اللي سمعته.';
    const sound = document.createElement('button'); sound.type = 'button'; sound.className = 'lx-sound';
    sound.setAttribute('aria-label', 'اسمع الكلمة'); sound.textContent = '🔊';
    sound.addEventListener('click', function () { lxSay(r.word); });
    body.append(hint, sound);
    const opts = document.createElement('div'); opts.className = 'lx-opts';
    r.opts.forEach(function (text) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lx-opt';
      b.dir = 'ltr'; b.textContent = text;
      b.addEventListener('click', function () {
        if (opts.dataset.done) return;
        opts.dataset.done = '1';
        const good = text === r.word;
        Array.prototype.forEach.call(opts.children, function (o) {
          o.disabled = true;
          if (o.textContent === r.word) o.classList.add('ok');
        });
        if (!good) b.classList.add('bad');
        if (good) { st.right++; lxBeep(true); } else { lxBeep(false); st.wrong.push([r.word, '']); }
        lxSay(r.word);
        const panel = document.createElement('div'); panel.className = 'lx-panel';
        const line = document.createElement('p'); line.className = 'lx-explain';
        line.textContent = good ? 'صح ✓' : ('الصح: ' + r.word);
        const next = document.createElement('button'); next.type = 'button'; next.className = 'lx-primary';
        next.textContent = st.round >= 2 ? 'أسئلة الفهم' : 'كمّل';
        next.addEventListener('click', function () { st.round++; savePos(); paint(); });
        panel.append(line, next);
        body.appendChild(panel);
      });
      opts.appendChild(b);
    });
    body.appendChild(opts);
    scr.appendChild(body);
    show(scr);
    setTimeout(function () { lxSay(r.word); }, 350);
  }

  function renderQ() {
    st.phase = 'q';
    const qs = (L.q || []);
    const q = qs[st.qi || 0];
    if (!q) {
      if (shSent.length && !st.shadowDone) { st.phase = 'shadow'; savePos(); return renderShadow(); }
      return renderResult();
    }
    const scr = document.createElement('div'); scr.className = 'lx-screen';
    const segs = document.createElement('div'); segs.className = 'lx-prog';
    const bar = document.createElement('div'); bar.className = 'lx-segs';
    qs.forEach(function (_, k) { const i2 = document.createElement('i'); if (k < (st.qi || 0)) i2.className = 'on'; bar.appendChild(i2); });
    const num = document.createElement('b'); num.className = 'lx-count';
    num.textContent = arDigits((st.qi || 0) + 1) + '/' + arDigits(qs.length);
    segs.append(bar, num);
    scr.appendChild(segs);
    const body = document.createElement('div'); body.className = 'lx-body';
    const sound = document.createElement('button'); sound.type = 'button'; sound.className = 'lx-sound';
    sound.setAttribute('aria-label', 'اسمع السؤال'); sound.textContent = '🔊';
    sound.addEventListener('click', function () { lxSay(q[0]); });
    const w = document.createElement('p'); w.className = 'lx-qtext'; w.dir = 'ltr'; w.lang = 'en'; w.textContent = q[0];
    body.append(sound, w);
    const opts = document.createElement('div'); opts.className = 'lx-opts';
    lsShuffle([q[1]].concat(q[2] || []).slice(0, 2)).forEach(function (text) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'lx-opt';
      b.dir = 'ltr'; b.textContent = text;
      b.addEventListener('click', function () {
        if (opts.dataset.done) return;
        opts.dataset.done = '1';
        const good = text === q[1];
        Array.prototype.forEach.call(opts.children, function (o) {
          o.disabled = true;
          if (o.textContent === q[1]) o.classList.add('ok');
        });
        if (!good) b.classList.add('bad');
        if (good) { st.right++; lxBeep(true); } else lxBeep(false);
        const panel = document.createElement('div'); panel.className = 'lx-panel';
        const line = document.createElement('p'); line.className = 'lx-explain';
        line.textContent = good ? 'صح ✓' : ('\u0627\u0644\u0635\u062d: ' + q[1]);
        clearTimeout(lxAuto);
        lxAuto = setTimeout(function () { st.qi = (st.qi || 0) + 1; savePos(); paint(); }, good ? 900 : 1600);
        const next = document.createElement('button'); next.type = 'button'; next.className = 'lx-primary';
        next.textContent = ((st.qi || 0) + 1 >= qs.length) ? 'النتيجة' : 'كمّل';
        next.addEventListener('click', function () { st.qi = (st.qi || 0) + 1; savePos(); paint(); });
        panel.append(line, next);
        body.appendChild(panel);
      });
      opts.appendChild(b);
    });
    body.appendChild(opts);
    scr.appendChild(body);
    show(scr);
    setTimeout(function () { lxSay(q[0]); }, 300);
  }

  /* ===== كرر بعد المتحدث (Shadowing) ===== */
  const shSent = (sents || []).slice(0, 40);
  const sh = { i: 0, done: 0, seen: {}, url: null, rec: null, mr: null, timer: 0 };

  function shStopAudio() {
    try { if (sh.rec && !sh.rec.paused) sh.rec.pause(); } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    /* قاعدة «صوت واحد بس»: أي مشغّل تاني في الصفحة يقف */
    Array.prototype.forEach.call(document.querySelectorAll('audio,video'), function (a) {
      try { if (!a.paused) a.pause(); } catch (e) {}
    });
  }
  function shKillRec() {
    try { if (sh.mr && sh.mr.state !== 'inactive') sh.mr.stop(); } catch (e) {}
    clearTimeout(sh.timer);
  }
  function shPlayMine() {
    if (!sh.url) return;
    shStopAudio();
    if (!sh.rec) { sh.rec = document.createElement('audio'); sh.rec.dir = 'ltr'; sh.rec.preload = 'auto'; }
    if (sh.rec.src !== sh.url) sh.rec.src = sh.url;
    try { sh.rec.currentTime = 0; } catch (e) {}
    sh.rec.play().catch(function () {});
  }

  function renderShadow() {
    st.phase = 'shadow';
    if (!shSent.length) { st.phase = 'result'; return renderResult(); }
    if (sh.i >= shSent.length) return renderShadowDone();
    const line = shSent[sh.i];

    const scr = document.createElement('div'); scr.className = 'lx-screen';
    const prog = document.createElement('div'); prog.className = 'lx-prog';
    const bar = document.createElement('div'); bar.className = 'lx-segs';
    shSent.forEach(function (_, k) { const i2 = document.createElement('i'); if (k < sh.i) i2.className = 'on'; bar.appendChild(i2); });
    const num = document.createElement('b'); num.className = 'lx-count';
    num.textContent = arDigits(sh.i + 1) + '/' + arDigits(shSent.length);
    prog.append(bar, num);
    scr.appendChild(prog);

    const body = document.createElement('div'); body.className = 'lx-body';
    const kick = document.createElement('p'); kick.className = 'lx-kicker'; kick.textContent = 'كرر بعد المتحدث';
    const txt = document.createElement('p'); txt.className = 'lx-qtext lx-shline';
    txt.dir = 'ltr'; txt.lang = 'en'; txt.textContent = line;
    const hint = document.createElement('p'); hint.className = 'lx-hint';
    hint.textContent = 'اسمع الجملة، سجّل صوتك وأنت بتكررها، وبعدين اسمع نفسك واقارن.';

    const row1 = document.createElement('div'); row1.className = 'lx-shrow';
    const playO = document.createElement('button'); playO.type = 'button'; playO.className = 'lx-shbtn';
    playO.innerHTML = '<span aria-hidden="true">🔊</span> الأصل';
    playO.addEventListener('click', function () { shStopAudio(); lxSay(line); });
    const recB = document.createElement('button'); recB.type = 'button'; recB.className = 'lx-shbtn is-rec';
    recB.innerHTML = '<span aria-hidden="true">🎙</span> سجّل صوتك';
    row1.append(playO, recB);

    const status = document.createElement('p'); status.className = 'lx-hint lx-shstatus'; status.hidden = true;
    const row2 = document.createElement('div'); row2.className = 'lx-shrow'; row2.hidden = true;
    const playM = document.createElement('button'); playM.type = 'button'; playM.className = 'lx-shbtn';
    playM.innerHTML = '<span aria-hidden="true">▶</span> صوتي';
    const again = document.createElement('button'); again.type = 'button'; again.className = 'lx-shbtn';
    again.innerHTML = '<span aria-hidden="true">↻</span> سجّل تاني';
    row2.append(playM, again);

    const next = document.createElement('button'); next.type = 'button'; next.className = 'lx-primary lx-shnext';
    next.textContent = (sh.i + 1 >= shSent.length) ? 'خلصت الجمل' : 'الجملة اللي بعدها';
    next.hidden = true;
    next.addEventListener('click', function () {
      shKillRec(); shStopAudio(); sh.i++;
      if (sh.rec) { try { sh.rec.removeAttribute('src'); sh.rec.load(); } catch (e) {} }
      if (sh.url) { try { URL.revokeObjectURL(sh.url); } catch (e) {} sh.url = null; }
      savePos(); paint();
    });

    recB.addEventListener('click', function () {
      if (sh.mr && sh.mr.state === 'recording') { shKillRec(); return; }
      if (lsGuest) { location.href = 'login.html'; return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        status.hidden = false;
        status.textContent = 'المتصفح ده مش بيدعم التسجيل — جرّب من كروم أو سفاري.';
        return;
      }
      status.hidden = false; status.textContent = 'بنجهّز الميكروفون…';
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        const chunks = [];
        const mr = new MediaRecorder(stream);
        sh.mr = mr;
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          sh.mr = null;
          recB.classList.remove('is-on');
          recB.innerHTML = '<span aria-hidden="true">🎙</span> سجّل صوتك';
          if (!chunks.length) { status.textContent = 'مفيش صوت اتسجل — جرّب تاني.'; return; }
          if (sh.url) { try { URL.revokeObjectURL(sh.url); } catch (e) {} }
          sh.url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
          if (!sh.rec) { sh.rec = document.createElement('audio'); sh.rec.dir = 'ltr'; sh.rec.preload = 'auto'; }
          sh.rec.src = sh.url;
          row2.hidden = false; next.hidden = false;
          status.textContent = 'تمام — اسمع نفسك، أو سجّل تاني لو عايز.';
          if (!sh.seen[sh.i]) { sh.seen[sh.i] = 1; sh.done++; }
          savePos();
        };
        mr.start();
        recB.classList.add('is-on');
        recB.innerHTML = '<span aria-hidden="true">⏹</span> وقف التسجيل';
        status.textContent = 'بنسجّل… اتكلم بصوت واضح.';
        clearTimeout(sh.timer);
        sh.timer = setTimeout(function () { if (sh.mr && sh.mr.state === 'recording') shKillRec(); }, 20000);
      }).catch(function (err) {
        const n = (err && err.name) || '';
        status.hidden = false;
        status.textContent = (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError')
          ? 'محتاج تسمح للمتصفح بالميكروفون: دوس على علامة القفل جنب عنوان الصفحة ← الميكروفون ← سماح، وبعدها جرّب تاني.'
          : (n === 'NotFoundError' || n === 'DevicesNotFoundError')
            ? 'مفيش ميكروفون متاح على الجهاز ده — وصّل ميكروفون وجرّب تاني.'
            : 'الميكروفون مش راضي يفتح — اقفل أي برنامج تاني شغال بيه وجرّب تاني.';
      });
    });
    playM.addEventListener('click', shPlayMine);
    again.addEventListener('click', function () { if (sh.mr) shKillRec(); else recB.click(); });

    body.append(kick, txt, hint, row1, status, row2, next);
    scr.appendChild(body);
    show(scr);
  }

  function renderShadowDone() {
    st.phase = 'shadowDone';
    const card = document.createElement('div'); card.className = 'lx-card lx-result';
    const h = document.createElement('h3'); h.className = 'lx-title'; h.textContent = 'كرر بعد المتحدث';
    const p = document.createElement('p'); p.className = 'lx-score';
    p.textContent = 'خلصت ' + arDigits(sh.done) + ' من ' + arDigits(shSent.length) + ' جملة';
    const acts = document.createElement('div'); acts.className = 'lx-acts';
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'lx-ghost';
    redo.textContent = 'أعمل الخطوة تاني';
    redo.addEventListener('click', function () { sh.i = 0; sh.done = 0; sh.seen = {}; savePos(); paint(); });
    const go = document.createElement('button'); go.type = 'button'; go.className = 'lx-primary';
    go.textContent = 'النتيجة';
    go.addEventListener('click', function () {
      st.shadowDone = true; st.phase = 'result'; savePos();
      if (root.__lpNext) { root.__lpNext(); return; }
      paint();
    });
    acts.append(go, redo);
    card.append(h, p, acts);
    show(card);
  }

  function renderResult() {
    st.phase = 'result';
    doneNow();
    const totalQ = total + 3 + (L.q || []).length;
    const pct = Math.max(0, Math.min(100, Math.round(st.right / totalQ * 100)));
    const stars = pct === 100 ? 3 : (pct >= 70 ? 2 : (pct >= 40 ? 1 : 0));
    const card = document.createElement('div'); card.className = 'lx-card lx-result';
    const ring = document.createElement('div'); ring.className = 'lx-ring';
    ring.style.setProperty('--pct', pct + '%');
    const ringIn = document.createElement('div'); ringIn.className = 'lx-ring-in';
    const pctTxt = document.createElement('b'); pctTxt.textContent = arDigits(pct) + '٪';
    const pctSub = document.createElement('span'); pctSub.textContent = 'النتيجة';
    ringIn.append(pctTxt, pctSub); ring.appendChild(ringIn);
    const sc = document.createElement('p'); sc.className = 'lx-score';
    sc.textContent = arDigits(st.right) + ' من ' + arDigits(totalQ) + ' صح';
    const strow = document.createElement('p'); strow.className = 'lx-stars';
    strow.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    card.append(ring, sc, strow);
    const uniq = [];
    st.wrong.forEach(function (w) { if (!uniq.some(function (x) { return x[0] === w[0]; })) uniq.push(w); });
    if (uniq.length) {
      const h = document.createElement('p'); h.className = 'lx-hint'; h.textContent = 'راجع دول:';
      const ul = document.createElement('ul'); ul.className = 'lx-wronglist';
      uniq.forEach(function (w) {
        const li = document.createElement('li');
        const b = document.createElement('b'); b.dir = 'ltr'; b.textContent = w[0];
        li.appendChild(b);
        if (w[1]) { const sp = document.createElement('span'); sp.dir = 'ltr'; sp.textContent = w[1]; li.appendChild(sp); }
        ul.appendChild(li);
      });
      card.append(h, ul);
    }
    const acts = document.createElement('div'); acts.className = 'lx-acts';
    if (shSent.length) {
      const shBtn = document.createElement('button'); shBtn.type = 'button'; shBtn.className = 'lx-ghost';
      shBtn.textContent = 'كرر بعد المتحدث';
      shBtn.addEventListener('click', function () {
        st.shadowDone = false; sh.i = 0; sh.done = 0; sh.seen = {}; savePos(); paint();
      });
      acts.appendChild(shBtn);
    }
    if (uniq.length) {
      const again = document.createElement('button'); again.type = 'button'; again.className = 'lx-primary';
      again.textContent = 'راجع اللي غلطت فيه';
      again.addEventListener('click', function () {
        words = uniq.slice(); st.phase = 'word'; st.i = 0; st.right = 0; st.wrong = []; st.round = 0; st.rounds = [];
        paint();
      });
      acts.appendChild(again);
    }
    const back = document.createElement('button'); back.type = 'button'; back.className = 'lx-ghost';
    back.textContent = 'ارجع للدروس';
    back.addEventListener('click', function () {
      const card2 = root.closest('.ls-card');
      const hdr = card2 && card2.querySelector('.ls-open');
      if (hdr && hdr.getAttribute('aria-expanded') === 'true') hdr.click();
      const body2 = root.closest('.ls-body');
      if (body2) body2.hidden = true;
    });
    acts.appendChild(back);
    card.appendChild(acts);
    show(card);
  }

  root.__lpBegin = function () { st.phase = 'word'; st.i = 0; st.right = 0; st.wrong = []; savePos(); paint(); };
  function paint() {
    if (st.phase === 'intro') return renderIntro();
    if (st.phase === 'word') return renderWord();
    if (st.phase === 'listen') return renderListen();
    if (st.phase === 'q') return renderQ();
    if (st.phase === 'shadow') return renderShadow();
    if (st.phase === 'shadowDone') return renderShadowDone();
    return renderResult();
  }
  paint();
  return root;
}

function lsLesson(file, seriesTitle, partLabel, inline, showShadow){
  loadArDefs();
  const L = LSLESS[file];
  let data = {};
  try { data = JSON.parse(lsDecode(L.m) || '{}'); } catch (e) { data = {}; }
  const vocab = data.v || [];
  const sent = data.sm || [];
  const wrap = document.createElement('div'); wrap.className = 'ls-lesson lp-menu';
  const stepsRow = document.createElement('div'); stepsRow.className = 'lp-stepsrow';
  const panels = document.createElement('div'); panels.className = 'lp-panels';
  wrap.appendChild(lpTop({ series: seriesTitle || 'الاستماع', level: partLabel || '' }));
  /* جوّه القائمة (الكارت المفتوح): كارت الدرس برّا بيعرض العنوان والأرقام
     والمشغّل خلاص — فمفيش داعي نكررهم جوّه تاني. */
  if (!inline) wrap.appendChild(lpHead({
    iconTitle: seriesTitle || '',
    ar: lsArTitle(seriesTitle) || seriesTitle || '',
    en: lsArTitle(seriesTitle) ? cleanLsTitle(seriesTitle) : '',
    desc: '\u0627\u0633\u0645\u0639 \u0627\u0644\u0645\u0642\u0637\u0639\u060c \u0627\u062a\u0639\u0644\u0651\u0645 \u0627\u0644\u0643\u0644\u0645\u0627\u062a\u060c \u0648\u0628\u0639\u062f\u0647\u0627 \u062c\u0631\u0651\u0628 \u0627\u0644\u0645\u0647\u0645\u0629.',
    words: vocab.length,
    qs: (L.q || []).length,
    mins: lpMins(lsDecode(L.t))
  }));

  let player = null, sentBox = null, review = null, listenHint = null;

  function unlockListen(){
    if (sentBox) sentBox.hidden = false;
  }
  /* خلّص الكلمات: مفيش حاجة بتتقفل، بنطمّن بس إن المشغّل جاهز. */
  function allDone(){
    if (player && player.btn && !lsGuest) {
      player.btn.disabled = false;
      if (!player.btn.dataset.started) player.btn.textContent = '▶ شغّل المقطع';
    }
  }

  const flow = lsFlow(file, L, vocab, seriesTitle, partLabel, lsSentences(file, L));

  /* أسئلة الفهم بقت خطوة جوه التمرين نفسه (سؤال واحد في الشاشة) — مفيش
     قايمة أسئلة مكوّمة تحت التمرين. */
  let transBox = null;

  /* \u0643\u0644 \u0642\u0633\u0645 \u0644\u0648\u062d\u062f\u0647 \u0628\u0632\u0631\u0627\u0631\u0647: \u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a\u060c \u0627\u0644\u0643\u0644\u0645\u0627\u062a \u0627\u0644\u0645\u0647\u0645\u0629\u060c \u0627\u0644\u0645\u0647\u0645\u0629 \u2014 \u0648\u0643\u0644 \u0648\u0627\u062d\u062f \u064a\u0641\u062a\u062d \u0648\u064a\u0642\u0641\u0644 \u0644\u0648\u062d\u062f\u0647. */
  /* الأقسام بقت خلايا في صف واحد (أيقونة فوق والنص تحتها)، والمحتوى بيفتح
     في لوحة بعرض الصفحة تحت الصف — عشان النص مايتقطعش في خلية تلت الشاشة. */
  function lsSection(n, title, build, iconKey, short) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ls-locked lp-cell'; btn.dataset.open = '0';
    const body = document.createElement('div'); body.className = 'ls-secbody lp-panel'; body.hidden = true;
    function label(open) {
      btn.innerHTML = '<span class="lp-sicon" aria-hidden="true">' + lpSVG(iconKey) + '</span>'
        + '<span class="ls-secname">' + (short || title) + '</span>';
      btn.dataset.open = open ? '1' : '0';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', (open ? '\u0627\u0642\u0641\u0644 ' : '\u0627\u0639\u0631\u0636 ') + title);
      btn.classList.toggle('is-on', open);
    }
    label(false);
    btn.addEventListener('click', function () {
      /* الخلية بقت اختصار: بتفتح العرض على الخطوة بتاعتها. لو العرض مش موجود
         (نسخة قديمة) بترجع للسلوك القديم: تفتح المحتوى تحت الصف. */
      if (typeof wrap.__lpOpenStep === 'function') { wrap.__lpOpenStep(n); return; }
      const willOpen = body.hidden;
      if (willOpen && !body.dataset.built) { build(body); body.dataset.built = '1'; }
      body.hidden = !willOpen;
      label(willOpen);
      try { btn.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    });
    stepsRow.appendChild(btn);
    panels.appendChild(body);
    return btn;
  }

  const B = {};
  const s4 = lsSection(4, '\u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a', B[2] = function (body) {
    transBox = document.createElement('div'); transBox.className = 'ls-trans'; transBox.dir = 'ltr';
    transBox.textContent = lsCleanScript(lsDecode(L.t));
    body.appendChild(transBox);
    if (L.note) {
      const nt = document.createElement('p'); nt.className = 'ls-hint';
      /* الملاحظة إنجليزي: من غير dir=ltr النقطة بتنط أول السطر على الشمال. */
      nt.dir = 'ltr'; nt.lang = 'en'; nt.style.textAlign = 'left';
      nt.textContent = L.note; body.appendChild(nt);
    }
  }, 'script', '\u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a');

  const s5 = lsSection(5, '\u0627\u0644\u0643\u0644\u0645\u0627\u062a \u0627\u0644\u0645\u0647\u0645\u0629', B[3] = function (body) {
    /* الشرح العربي ممكن ييجي بعد ما القسم يترسم — بنعيد بناءه مرة واحدة بس لما يوصل. */
    if (!window.LS_AR_DEFS && body.dataset.arRetry !== '1') {
      body.dataset.arRetry = '1';
      loadArDefs().then(function () { if (window.LS_AR_DEFS && body.dataset.built === '1') { body.textContent = ''; B[3](body); } });
    }
    const ph = document.createElement('div'); ph.className = 'ls-phs';
    (L.p || []).forEach(function (x) {
      const row = document.createElement('div'); row.className = 'ls-ph';
      const b = document.createElement('b'); b.dir = 'ltr'; b.textContent = x[0];
      const ar = document.createElement('span'); ar.dir = 'ltr'; ar.textContent = x[1];
      row.append(b, ar);
      /* السطر العربي تحت التعريف الإنجليزي — في قسم الكلمات بس، والتمارين تفضل إنجليزي. */
      const arDef = (window.LS_AR_DEFS || {})[x[1]];
      if (arDef) {
        const tr = document.createElement('span'); tr.className = 'ls-phar';
        tr.dir = 'rtl'; tr.lang = 'ar'; tr.textContent = arDef;
        row.appendChild(tr);
      }
      ph.appendChild(row);
    });
    body.appendChild(ph);
  }, 'words', '\u0627\u0644\u0643\u0644\u0645\u0627\u062a');

  const s6 = lsSection(6, '\u0645\u0647\u0645\u062a\u0643', B[4] = function (body) {
    const sp = document.createElement('p'); sp.className = 'ls-task';
    sp.dir = 'ltr'; sp.append('Speak: '); sp.append(L.speak);
    const wr = document.createElement('p'); wr.className = 'ls-task';
    wr.dir = 'ltr'; wr.append('Write: '); wr.append(L.write);
    const ta = document.createElement('textarea'); ta.className = 'ls-ta'; ta.dir = 'ltr';
    ta.placeholder = 'Write your answer here\u2026';
    const save = document.createElement('button'); save.type = 'button'; save.className = 'ls-save'; save.textContent = '\u0627\u062d\u0641\u0638 \u0625\u062c\u0627\u0628\u062a\u064a';
    const saved = document.createElement('p'); saved.className = 'ls-score';
    try {
      const prev = localStorage.getItem('lsTask:' + file);
      if (prev) { ta.value = prev; saved.textContent = '\u0639\u0646\u062f\u0643 \u0625\u062c\u0627\u0628\u0629 \u0645\u062d\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0627\u0644\u062c\u0647\u0627\u0632 \u062f\u0647.'; }
    } catch (e) {}
    save.addEventListener('click', function () {
      try { localStorage.setItem('lsTask:' + file, ta.value); saved.textContent = '\u0627\u062a\u062d\u0641\u0638\u062a \u0639\u0644\u0649 \u0627\u0644\u062c\u0647\u0627\u0632 \u062f\u0647.'; }
      catch (e) { saved.textContent = '\u0627\u0644\u0645\u062a\u0635\u0641\u062d \u0645\u0634 \u0633\u0627\u0645\u062d \u0628\u0627\u0644\u062d\u0641\u0638.'; }
    });
    body.append(sp, wr, ta, save, saved);
  }, 'task', '\u0645\u0647\u0645\u062a\u0643');

  /* ===== سلسلة الدرس: خطوة واحدة في المرة =====
     «ابدأ الدرس» بيفتح عرض من ٤ خطوات: الصوت والأسئلة ← السكريبت ← الكلمات
     المهمة ← مهمتك. المشغّل بيفضل فوق في كل خطوة، والتنقل بدون تحميل صفحة. */
  const STEP_TITLES = ['\u0627\u0644\u0635\u0648\u062a \u0648\u0627\u0644\u0623\u0633\u0626\u0644\u0629', '\u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a', '\u0627\u0644\u0643\u0644\u0645\u0627\u062a \u0627\u0644\u0645\u0647\u0645\u0629', '\u0645\u0647\u0645\u062a\u0643'];
  const stepper = document.createElement('div'); stepper.className = 'lp-stepper'; stepper.hidden = true;
  const progbar = document.createElement('div'); progbar.className = 'lp-progbar';
  const progi = document.createElement('i'); progbar.appendChild(progi);
  const progtop = document.createElement('div'); progtop.className = 'lp-progtop';
  const progline = document.createElement('span'); progline.className = 'lp-progline';
  const closeBtn = document.createElement('button'); closeBtn.type = 'button'; closeBtn.className = 'lp-close';
  closeBtn.setAttribute('aria-label', '\u0627\u0642\u0641\u0644 \u0627\u0644\u0639\u0631\u0636'); closeBtn.textContent = '\u2715';
  progtop.append(progline, closeBtn);
  const stage = document.createElement('div'); stage.className = 'lp-stage';
  const nav = document.createElement('div'); nav.className = 'lp-nav';
  const prevB = document.createElement('button'); prevB.type = 'button'; prevB.className = 'lp-prev';
  prevB.textContent = '\u0627\u0644\u0633\u0627\u0628\u0642';
  const nextB = document.createElement('button'); nextB.type = 'button'; nextB.className = 'lp-next';
  nextB.textContent = '\u0627\u0644\u062a\u0627\u0644\u064a';
  nav.append(prevB, nextB);
  stepper.append(progbar, progtop, stage, nav);
  const cache = {};
  let cur = 1;
  function openStep(n) {
    cur = n;
    stepper.hidden = false;
    progi.style.width = Math.round(n / 4 * 100) + '%';
    progline.textContent = '\u0627\u0644\u062e\u0637\u0648\u0629 ' + arDigits(n) + ' \u0645\u0646 ' + arDigits(4) + ' \u00b7 ' + STEP_TITLES[n - 1];
    prevB.disabled = (n === 1);
    nextB.textContent = (n === 4) ? '\u0625\u0646\u0647\u0627\u0621' : '\u0627\u0644\u062a\u0627\u0644\u064a';
    const pb = flow.querySelector('.lx-playerbar');
    if (n === 1) {
      if (pb && pb.parentNode !== flow) flow.insertBefore(pb, flow.firstChild);
      flow.hidden = false; flow.__inStage = true;
      stage.replaceChildren(flow);
    } else {
      flow.hidden = true;
      if (!cache[n]) { const d = document.createElement('div'); d.className = 'lp-stagebody'; B[n](d); cache[n] = d; }
      if (pb) stage.replaceChildren(pb, cache[n]); else stage.replaceChildren(cache[n]);
    }
    try { stepper.scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function closeStep() {
    stepper.hidden = true;
    const pb = flow.querySelector('.lx-playerbar');
    if (pb && pb.parentNode !== flow) flow.insertBefore(pb, flow.firstChild);
    flow.hidden = false; flow.__inStage = false;
    if (flow.parentNode !== wrap) wrap.insertBefore(flow, stepsRow);
    try { wrap.scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  nextB.addEventListener('click', function () { if (cur >= 4) closeStep(); else openStep(cur + 1); });
  prevB.addEventListener('click', function () { if (cur > 1) openStep(cur - 1); });
  closeBtn.addEventListener('click', closeStep);
  wrap.__lpOpenStep = openStep;
  flow.__lpStart = function () { openStep(1); if (flow.__lpBegin) flow.__lpBegin(); };
  flow.__lpNext = function () { openStep(2); };

  /* ===== كل خلية من الأربعة بتفتح شاشة كاملة لوحدها =====
     هيدر بسهم رجوع وعنوان في النص، والمحتوى جوّه الشاشة. الرجوع بيرجّعك
     لصفحة الدرس في نفس مكانك (الصفحة مش بتتعمل من الأول). */
  let openScreen = null;
  function lpScreen(title, build, onOpen) {
    const sc = document.createElement('div'); sc.className = 'lp-screen'; sc.hidden = true;
    const head = document.createElement('div'); head.className = 'lp-schead';
    const back = document.createElement('button'); back.type = 'button'; back.className = 'lp-scback';
    back.setAttribute('aria-label', '\u0631\u062c\u0648\u0639'); back.textContent = '\u2192';
    const h = document.createElement('h2'); h.className = 'lp-sctitle'; h.textContent = title;
    const sp = document.createElement('span'); sp.className = 'lp-scspacer'; sp.setAttribute('aria-hidden', 'true');
    const body = document.createElement('div'); body.className = 'lp-scbody';
    head.append(back, h, sp); sc.append(head, body);
    const api = { el: sc, body: body };
    api.close = function () {
      sc.hidden = true;
      if (openScreen === api) openScreen = null;
      if (api.onClose) api.onClose();
    };
    api.open = function () {
      if (openScreen && openScreen !== api) openScreen.close();
      if (!sc.dataset.built) { build(body); sc.dataset.built = '1'; }
      sc.hidden = false; openScreen = api;
      body.scrollTop = 0;
      if (onOpen) onOpen(body);
    };
    back.addEventListener('click', function () { api.close(); });
    wrap.appendChild(sc);
    return api;
  }

  /* دروس المهارات: الشادوينج كارت جوّه الدرس تحت الأربع خلايا،
     وبس لو الدرس فيه مقطع صوت (جمل السكريبت موجودة). */
  const shSents = lsSentences(file, L);
  /* الشادوينج مكانه جوه تاب السكريبت، ملزوق في النص نفسه — مش بلوك منفصل
     في صفحة الدرس (كريم، ٢٦ ديسمبر: «شادوينج يبقى جمب الاسكريبت»). */
  const shadowOn = shSents.length > 0 && showShadow !== false;
  function shadowInline(sents){
    const box = document.createElement('div'); box.className = 'ls-shadow-inline';
    const head = document.createElement('div'); head.className = 'ls-step-h';
    head.innerHTML = '<span class="ls-num">🎧</span><h2>تدريب شادوينج</h2>'
      + '<span class="ls-sub">كرر بعد المتحدث جملة جملة</span>';
    const hint = document.createElement('p'); hint.className = 'ls-hint';
    hint.textContent = 'بتسمع الجملة من المقطع، بتكررها، وبيتحسب لك في تقدمك.';
    box.append(head, hint, lsShadowBlock(file, sents || shSents));
    return box;
  }

  /* نمط زيادة في دروس الاستماع: بناء الجملة من الكلمات + الإملاء.
     بيظهر بس لما المقطع فيه جملة كاملة (listening_questions أو أسئلة الدرس). */
  const modePair = lsModeSentence(file, L);
  let modeCard = null;
  if (modePair) {
    modeCard = document.createElement('section'); modeCard.className = 'ls-step ls-shadow-card';
    modeCard.innerHTML = '<div class="ls-step-h"><span class="ls-num">✍️</span>'
      + '<h2>ابنِ الجملة واسمعها</h2>'
      + '<span class="ls-sub">رتّب الكلمات، وبعدها اسمعها واكتبها</span></div>'
      + '<p class="ls-hint">جملة من المقطع نفسه: بترتّب كلماتها بالترتيب الصح، وبعدها بتسمعها وبتكتبها.</p>';
    /* التمرين بيركب في مكانه على طول: سكيلتون لحد ما المحرّك يوصل، وبعدها
       التمرين نفسه. مفيش زرار «ابدأ التمرين». */
    const modeBox = document.createElement('div'); modeBox.className = 'ls-modebox';
    engSkeleton(modeBox);
    engLoad(function (ok) { if (ok) engMount(modeBox, modePair); else engFail(modeBox, modePair); });
    modeCard.appendChild(modeBox);
  }

  const scrScript = lpScreen('\u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a', function (body) {
    B[2](body);
    /* الجمل بتتحسب وقت الفتح، مش وقت بناء الدرس: نص الحوار وبيانات الاستماع
       ممكن تكون لسه ما وصلتش. */
    const liveSents = (typeof lsSentences === 'function') ? lsSentences(file, L) : [];
    const sents = (liveSents && liveSents.length) ? liveSents : shSents;
    if (showShadow === false) return;
    /* نص الحوار بيوصل بعد كده (تحميل غير متزامن) وبيستبدل محتوى الشاشة،
       فبنلزق الشادوينج تاني في آخر النص كل مرة المحتوى يتغيّر. */
    const attach = function () {
      if (body.querySelector('.ls-shadow-inline')) return;
      /* دروس LSLESS نصها بيوصل من جدول السكريبت بعد كده، فبناخد الجمل من
         النص المعروض نفسه لو مفيش جمل جاهزة. */
      let list = sents.slice();
      if (!list.length) {
        const raw = String(body.textContent || '').replace(/\s+/g, ' ').trim();
        list = raw.split(/(?<=[.!?])\s+/).map(function (x) { return x.trim(); })
          .filter(function (t) { return t.length >= 8 && /[A-Za-z]/.test(t) && !/^\[/.test(t) && !/read aloud/i.test(t); });
      }
      if (list.length < 3) return;
      body.appendChild(shadowInline(list));
    };
    try { new MutationObserver(attach).observe(body, { childList: true }); } catch (e) {}
    attach();
    setTimeout(attach, 400);
    setTimeout(attach, 1500);
  });
  const scrWords = lpScreen('\u0627\u0644\u0643\u0644\u0645\u0627\u062a', B[3]);
  const scrTask = lpScreen('\u0645\u0647\u0645\u062a\u0643', B[4]);
  const scrQuiz = lpScreen('\u0627\u0644\u0627\u062e\u062a\u0628\u0627\u0631', function (body) {
    body.appendChild(flow);
    flow.hidden = false; flow.__inStage = false;
  }, function () {
    if (flow.__lpBegin) flow.__lpBegin();
  });
  scrQuiz.onClose = function () {
    /* المشغّل بيرجع مكانه في صفحة الدرس لما الشاشة تقفل. */
    if (flow.parentNode !== wrap) wrap.insertBefore(flow, stepsRow);
    flow.hidden = false; flow.__inStage = false;
  };

  wrap.__lpOpenStep = function (n) {
    if (n === 4) return scrScript.open();
    if (n === 5) return scrWords.open();
    if (n === 6) return scrTask.open();
    if (n === 1) return scrQuiz.open();
    return openStep(n);
  };
  /* نتيجة التمرين بتظهر جوه شاشة الاختبار نفسها، مش بتروح لخطوة تانية. */
  flow.__lpNext = null;

  /* الاختبار بقى خلية رابعة في نفس الصف — مش زرار بارز لوحده. */
  const quizCell = document.createElement('button');
  quizCell.type = 'button'; quizCell.className = 'ls-locked lp-cell';
  quizCell.innerHTML = '<span class="lp-sicon" aria-hidden="true">' + lpSVG('quiz') + '</span>'
    + '<span class="ls-secname">\u0627\u0644\u0627\u062e\u062a\u0628\u0627\u0631</span>';
  quizCell.addEventListener('click', function () { scrQuiz.open(); });
  stepsRow.appendChild(quizCell);

  wrap.append(stepper, flow, stepsRow, panels);
  /* كارت الشادوينج تحت الأربع خلايا — جوّه محتوى الدرس، مش فوقه. */
  if (modeCard) wrap.appendChild(modeCard);
  stepsRow.setAttribute('role', 'group');
  stepsRow.setAttribute('aria-label', '\u062e\u0637\u0648\u0627\u062a \u0627\u0644\u062f\u0631\u0633');
  return wrap;
}
/* روابط الاستماع: الرابط الموقّع بيعيش 7 أيام، فبنحفظه في الذاكرة وفي
   sessionStorage — التشغيل التاني لنفس المقطع بيبقى فوري من غير أي انتظار. */
const LS_URLS = (function () {
  const mem = new Map();
  try {
    const raw = sessionStorage.getItem('ls-urls');
    if (raw) JSON.parse(raw).forEach(function (r) { if (r && r.f && r.u && r.e > Date.now()) mem.set(r.f, r); });
  } catch (e) {}
  function save() {
    try {
      const rows = [];
      mem.forEach(function (v, k) { rows.push({ f: k, u: v.u, e: v.e }); });
      sessionStorage.setItem('ls-urls', JSON.stringify(rows.slice(-40)));
    } catch (e) {}
  }
  return {
    get: function (f) { const v = mem.get(f); return (v && v.e > Date.now() + 60000) ? v.u : null; },
    set: function (f, u) { if (!u) return; mem.set(f, { u: u, e: Date.now() + 6 * 864e5 }); save(); },
    drop: function (f) { mem.delete(f); save(); }
  };
})();
/* بنجهّز رابط المقطع قبل ما الطالب يوصله، فمش بيستنى وقت الضغط. */
function lsWarm(file) {
  if (LS_URLS.get(file)) return;
  if (!window.engSignedUrl) return;
  Promise.resolve(window.engSignedUrl(db, 'lesson-files', 'listening/' + file + '.mp3', 604800))
    .then(function (u) { if (u) LS_URLS.set(file, u); }, function () {});
}
function lsSignPath(path, cacheKey, timeoutMs) {
  const cached = LS_URLS.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const ask = window.engSignedUrl
    ? window.engSignedUrl(db, 'lesson-files', path, 604800)
    : db.storage.from('lesson-files').createSignedUrl(path, 604800)
        .then(function (r) { return r && r.data ? r.data.signedUrl : null; }, function () { return null; });
  const guard = new Promise(function (res) { setTimeout(function () { res(null); }, timeoutMs || 8000); });
  return Promise.race([
    Promise.resolve(ask).then(function (u) { if (u) LS_URLS.set(cacheKey, u); return u || null; }, function () { return null; }),
    guard
  ]);
}
function lsSignUrl(file, timeoutMs) { return lsSignPath('listening/' + file + '.mp3', file, timeoutMs); }
/* المحتوى المدفوع: صوت الليسننج وفيديوهات خطة الأسبوع للمشتركين بس — القفل من السيرفر، وده نص الرسالة اللي الطالب بيشوفها. */
function subGateMsg() {
  try { if (window.engText) { var v = window.engText('course.sub.gate'); if (v) return v; } } catch (e) {}
  return '🔒 المحتوى ده للمشتركين — اشترك من صفحة الأسعار عشان تفتحه.';
}
/* تنزيل المقطع مرة واحدة بحفظه في الذاكرة، مع نسبة تحميل. الملفات من 200 كيلو
   لـ2 ميجا، فالانتظار الساكت هو اللي كان بيخلي المشغّل يبان معلّق. */
const LS_AUDIO = (function () {
  const blobs = new Map(), inflight = new Map();
  function key(track, file) { return track + ':' + file; }
  function pathOf(track, file) { return 'listening/' + (track === 'uk' ? 'uk/' : '') + file + '.mp3'; }
  function get(track, file) { return blobs.get(key(track, file)) || null; }
  function lsFetchBlob(path, cacheKey, onProgress) {
    /* الملف بيتحفظ في كاش المتصفح (Cache Storage) فإعادة فتح نفس الدرس مش
       بتنزّله تاني؛ ولو الكاش مش مدعوم أو فشل، الطريق القديم زي ما هو. */
    if (window.engMediaCache) {
      return window.engMediaCache.blob('lesson-files', path, 604800, onProgress, db).then(function (b) {
        return b || legacy(path, cacheKey, onProgress);
      }, function () { return legacy(path, cacheKey, onProgress); });
    }
    return legacy(path, cacheKey, onProgress);
  }
  function legacy(path, cacheKey, onProgress) {
    return lsSignPath(path, cacheKey, 10000).then(function (url) {
      if (!url) return null;
      return fetch(url, { credentials: 'omit' }).then(function (res) {
        if (!res.ok) { LS_URLS.drop(cacheKey); return null; }
        const total = Number(res.headers.get('content-length') || 0);
        if (!res.body || !total || !res.body.getReader) return res.blob();
        const reader = res.body.getReader();
        const parts = []; let got = 0;
        return (function pump() {
          return reader.read().then(function (r) {
            if (r.done) return new Blob(parts, { type: 'audio/mpeg' });
            parts.push(r.value); got += r.value.length;
            if (onProgress) onProgress(Math.min(1, got / total));
            return pump();
          });
        })();
      }, function () { return null; });
    }, function () { return null; });
  }
  function load(track, file, onProgress) {
    const k = key(track, file), have = blobs.get(k);
    if (have) { if (onProgress) onProgress(1); return Promise.resolve(have); }
    if (inflight.has(k)) return inflight.get(k);
    const cacheKey = track === 'uk' ? 'uk:' + file : file;
    /* سقف زمني: لو الشبكة اتعلّقت، الطالب كان بيفضل شايف «بنحمّل المقطع… 0%»
       والزرار مقفول للأبد. بعد ٢٢ ثانية بنسلّم null فالمشغّل يقول «دوس تاني». */
    const work = lsFetchBlob(pathOf(track, file), cacheKey, onProgress).then(function (b) {
      if (!b) return null;
      const u = URL.createObjectURL(b);
      blobs.set(k, u);
      return u;
    });
    const guard = new Promise(function (res) { setTimeout(function () { res(null); }, 22000); });
    const p = Promise.race([work, guard]).then(function (u) { inflight.delete(k); return u; }, function () { inflight.delete(k); return null; });
    inflight.set(k, p);
    return p;
  }
  return { get: get, load: load };
})();
window.lsAudioLoad = LS_AUDIO.load;
window.lsSignUrl = lsSignUrl; window.lsPlay = lsPlay;
function lsPlay(file, au, btn){
  if (au.dataset.ready && au.src) { au.play().catch(function () {}); return; }
  const was = btn.textContent;
  function state(t) { btn.hidden = false; btn.disabled = true; btn.textContent = t; }
  function attach(url) {
    au.preload = 'auto';
    au.src = url;
    au.hidden = false;
    au.dataset.ready = '1';
    btn.disabled = false;
    btn.textContent = was;
    btn.hidden = true;
    au.play().catch(function () {});
  }
  const ready = LS_AUDIO.get('us', file);
  if (ready) { attach(ready); return; }
  state('بنحمل المقطع… 0%');
  LS_AUDIO.load('us', file, function (p) { state('بنحمل المقطع… ' + Math.round(p * 100) + '%'); }).then(function (u) {
    if (u) { attach(u); return; }
    LS_URLS.drop(file);
    btn.disabled = false;
    btn.textContent = (typeof subGateMsg === 'function') ? subGateMsg() : 'المقطع مش راضي يحمّل — دوس تاني';
  });
}
/* الدرس بيتجهّز لما يقرب من الشاشة. الشكل والسلوك زي ما هما بالظبط، بس الستين
   درس ما بيتبنوش في الـDOM مرة واحدة مع فتح الصفحة. */
const LS_IO = ('IntersectionObserver' in window) ? new IntersectionObserver(function (rows) {
  rows.forEach(function (en) {
    if (!en.isIntersecting) return;
    LS_IO.unobserve(en.target);
    const f = en.target.__lsFill;
    if (f) { en.target.__lsFill = null; f(); }
  });
}, { rootMargin: '600px 0px' }) : null;
/* بيانات دروس الاستماع الأمريكية (179 كيلو) بتتحمّل أول مرة الطالب يفتح درس
   استماع أمريكي، مش مع فتح الصفحة. القائمة نفسها بتيجي من LSF فبتفضل كاملة. */
var __usLessonsP = null;
function loadUsLessons(cb){
  if (window.__usLessonsReady) { cb(); return; }
  if (!__usLessonsP) {
    __usLessonsP = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'js/us-lessons.js?v=723';
      s.onload = function () { window.__usLessonsReady = true; resolve(); };
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
  }
  __usLessonsP.then(cb);
}
/* صفحة الجزء: الجزء بيفتح لوحده على الشاشة كلها، وقايمة الأجزاء تفضل تحته.
   كريم (٢٦ ديسمبر): «كل حاجة أضغط عليها تفتح صفحة لوحدها، والدروس التانية
   متبانش». الرجوع بيرجّعك للقايمة زي ما هي. */

/* v1000 — كل جزء من الدرس صفحة لوحده بلينك خاص (كريم ٣٠ ديسمبر ٢٠٢٦)
   course.html?ls=<series>&part=<n>#listen يفتح نفس الجزء بعد الـrefresh،
   والرجوع بيرجّع الرابط زي ما كان، وفيه تنقّل بين الأجزاء. */
function lsBaseUrl(){
  var u = location.href.split('#')[0];
  u = u.replace(/([?&])ls=[^&]*&?/, '$1').replace(/([?&])part=[^&]*&?/, '$1').replace(/[?&]$/, '');
  return u + (location.hash || '');
}
function lsPartUrl(series, p){
  var h = location.hash || '#listen';
  return '?ls=' + encodeURIComponent(series.key || '') + '&part=' + (p.part || 1) + h;
}
function lsOpenPart(series, p, fill){
  var base = lsBaseUrl(), ov = null, idx = series.parts.indexOf(p);
  function openAt(i){
    var np = series.parts[i];
    if (!np) return;
    var nf = (series.fills && series.fills[np.part || 1]) || fill;
    if (ov) { ov.remove(); document.body.style.overflow = ''; }
    document.querySelectorAll('.ls-partpage').forEach(function (e) { try { e.remove(); } catch (x) {} });
    try { history.replaceState(null, '', lsPartUrl(series, np)); } catch (e) {}
    ov = lsPartPage(series.title + (isEnUi() ? (' · Part ' + (np.part || 1)) : (' · جزء ' + arDigits(np.part || 1))), function (body) { nf(body); }, restore);
    /* الشيب بيفضل «Part 1» لأن الدروس بترسم بعد لحظة؛ بنعدّل النص أول ما يظهر. */
    (function chipFix(tries) {
      var lvc = ov.querySelector('.lp-lvl');
      if (lvc && /^\s*Part\s+\d+\s*$/.test(lvc.textContent)) { lvc.textContent = 'Part ' + (np.part || 1) + ' of ' + series.parts.length; return; }
      if (tries > 0) setTimeout(function () { chipFix(tries - 1); }, 250);
    })(12);
    var nav = document.createElement('div'); nav.className = 'ls-ppnav';
    if (i > 0) {
      var pv = document.createElement('button'); pv.type = 'button'; pv.className = 'ls-ppnav-btn';
      pv.textContent = isEnUi() ? ('← Part ' + (series.parts[i - 1].part || 1)) : ('→ الجزء ' + arDigits(series.parts[i - 1].part || 1));
      pv.addEventListener('click', function () { openAt(i - 1); });
      nav.appendChild(pv);
    }
    if (i < series.parts.length - 1) {
      var nx = document.createElement('button'); nx.type = 'button'; nx.className = 'ls-ppnav-btn is-next';
      nx.textContent = isEnUi() ? ('Part ' + (series.parts[i + 1].part || 1) + ' →') : ('الجزء ' + arDigits(series.parts[i + 1].part || 1) + ' ←');
      nx.addEventListener('click', function () { openAt(i + 1); });
      nav.appendChild(nx);
    }
    if (nav.children.length) { nav.style.cssText = 'display:flex;gap:10px;padding:14px 4px 28px;justify-content:space-between;'; ov.querySelector('.ls-ppbody').appendChild(nav); }
  }
  function restore(){ try { history.replaceState(null, '', base); } catch (e) {} }
  openAt(idx < 0 ? 0 : idx);
  return ov;
}
function lsOpenFromUrl(){
  var q; try { q = new URLSearchParams(location.search); } catch (e) { return false; }
  var l = q.get('ls'), part = q.get('part');
  if (!l || !part) return false;
  var card = null;
  document.querySelectorAll('.ls-card').forEach(function (c) {
    if (!card && c.dataset.series === l && String(c.dataset.part || '1') === String(part)) card = c;
  });
  if (!card) return false;
  var body = card.querySelector('.ls-body'); if (body) body.hidden = false;
  if (card.__lsOpen) { try { card.__lsOpen(); return true; } catch (e) {} }
  /* الأجزاء بتتبني أول ما الكارت يتفتح. الكارت بقى لينك تنقّل لصفحة الجزء،
     فلو الأجزاء لسه مبنيّة بنشغّل نفس التهيئة اللي كانت بتشتغل وقت الفتح. */
  if (card.__lsFillAll) { try { card.__lsFillAll(); } catch (e) {} }
  var row = card.querySelector('.ls-row[data-part="' + part + '"]');
  if (row) { row.click(); return true; }
  /* محاولة تانية بعد ما الأجزاء تتبني (بتحصل في نفس اللحظة على الأجهزة البطيئة) */
  setTimeout(function () {
    var r2 = card.querySelector('.ls-row[data-part="' + part + '"]');
    if (r2) { r2.click(); return; }
    /* دروس من غير أجزاء (زي My Favorite Photographs): بنشغّل أول زرار جوه الدرس
       عشان الوصول بلينك مباشر يفتح حاجة مفيدة بدل صفحة فاضية. */
    var alt = card.querySelector('.ls-item button, .ls-item a');
    if (alt) alt.click();
  }, 150);
  var alt0 = card.querySelector('.ls-item button, .ls-item a');
  if (alt0) { alt0.click(); return true; }
  return false;
}
function lsTryOpenFromUrl(n){
  /* ١٢٠ محاولة (٣٦ ثانية) بدل ٦٠: على شبكة بطيئة الجدول بيتأخر عن نافذة الـ١٨ ثانية
     فالطالب يوصل بلينك الجزء ويلاقي القائمة بس (كريم ٣٠ ديسمبر). */
  n = n == null ? 120 : n;
  if (lsOpenFromUrl() || n <= 0) return;
  setTimeout(function () { lsTryOpenFromUrl(n - 1); }, 300);
}
function lsPartPage(title, build, onClose){
  const ov = document.createElement('div'); ov.className = 'ls-partpage';
  const bar = document.createElement('div'); bar.className = 'ls-ppbar';
  const back = document.createElement('button'); back.type = 'button'; back.className = 'ls-ppback';
  back.setAttribute('aria-label', isEnUi() ? 'Back' : 'رجوع'); back.textContent = '→';
  const h = document.createElement('b'); h.className = 'ls-pptitle'; h.textContent = title || '';
  bar.append(back, h);
  const body = document.createElement('div'); body.className = 'ls-ppbody';
  ov.append(bar, body);
  function close(){ ov.remove(); document.documentElement.classList.remove('ls-pp-on'); document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); if (onClose) { try { onClose(); } catch (e) {} } }
  function onKey(e){ if (e.key === 'Escape') close(); }
  back.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.appendChild(ov); document.body.style.overflow = 'hidden'; ov.__lsClose = close; document.documentElement.classList.add('ls-pp-on');
  try { build(body); } catch (e) {}
  body.scrollTop = 0;
  return ov;
}
/* v1096 — وصف الجزء تحت اسمه: كام كلمة وكام سؤال فهم (زي كارت الدرس). */
function lsPartMeta(file){
  const L = file ? LSLESS[file] : null;
  const bits = [];
  if (L) {
    let d = {};
    try { d = JSON.parse(lsDecode(L.m) || '{}'); } catch (e) {}
    const v = (d.v || []).length, q = (L.q || []).length;
    if (v) bits.push(arDigits(v) + ' كلمة');
    if (q) bits.push(arDigits(q) + ' سؤال فهم');
  }
  if (!bits.length) bits.push(isEnUi() ? 'Listening' : 'استماع');
  return bits.join(' · ');
}
function lsPlayer(series, p){
  const li = document.createElement('li'); li.className = 'ls-item';
  const file = LSF[p.id];
  /* الأجزاء بس هي اللي ليها سطر «جزء ١»؛ الدرس اللي جزء واحد بيفتح من كارت
     الدرس نفسه، فمفيش سطر فاضي مكرر. */
  let head = null;
  if (series.parts.length > 1) {
    /* كل جزء ليه صفحته: لينك حقيقي (?ls=..&part=..) بيتفتح في صفحة الجزء. */
    head = document.createElement('a'); head.className = 'ls-row';
    head.href = 'course.html?ls=' + encodeURIComponent(series.key || '') + '&part=' + (p.part || 1) + '#listen';
    head.dataset.part = String(p.part || 1); head.dataset.series = series.key || '';
    /* v1093 — كل جزء صف لوحده بنفس اسم الدرس ورقمه (كريم ٣٠ ديسمبر):
       «At home» و«At home 2» بدل صف واحد بيقول «جزء ١ من ٢». */
    /* v1096 — الجزء بقى كارت درس عادي (كريم ٣٠ ديسمبر): رقم، اسم، سطر
       «كام كلمة · كام سؤال فهم»، وزرار «ابدأ» — زي «صوري المفضلة» بالظبط. */
    head.style.cssText = 'display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;padding:12px 12px;border-radius:16px;background:var(--surface,#fff);border:1px solid var(--line,#E3EBF1);text-decoration:none;color:inherit;margin:8px 0;text-align:start';
    var pDone = (typeof file !== 'undefined' && file) ? doneSet.has(file) : false;
    const num = document.createElement('span'); num.className = 'ls-num';
    num.style.cssText = 'width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:.85rem;' + (pDone ? 'background:#12C8DC;color:#04121C' : 'background:#EAF7FA;color:#0A7C8C');
    num.textContent = isEnUi() ? String(p.part || 1) : arDigits(p.part || 1);
    const body = document.createElement('span');
    body.style.cssText = 'display:flex;flex-direction:column;gap:3px;min-width:0';
    const tt = document.createElement('b');
    tt.style.cssText = 'font-size:.95rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    var __t = String(series.title || '');
    if (__t) __t = __t.charAt(0).toUpperCase() + __t.slice(1);
    tt.textContent = __t + ((p.part || 1) > 1 ? ' ' + (p.part || 1) : '');
    const meta = document.createElement('small');
    meta.style.cssText = 'font-size:.76rem;color:#5A7184';
    meta.textContent = lsPartMeta(file);
    body.append(tt, meta);
    const go = document.createElement('span');
    go.className = 'ls-start';
    go.textContent = isEnUi() ? 'Start' : 'ابدأ';
    go.style.cssText = 'padding:7px 14px;border-radius:999px;background:#EAF7FA;color:#0A7C8C;border:1px solid #CFE9F0;font-weight:800;font-size:.82rem;white-space:nowrap';
    head.append(num, body, go);
    li.appendChild(head);
  }
  if (!file) return li;
  lsWarm(file);
  function fill(target){
    target = target || li;
    if (target.dataset.built) return;
    if (!UK_LESSONS[file] && window.US_LESSON_IDS && window.US_LESSON_IDS.indexOf(file) >= 0) {
      target.dataset.built = '';
      target.__lsFill = fill;
      loadUsLessons(function () { fill(target); });
      return;
    }
    target.dataset.built = '1';
    if (UK_LESSONS[file] && UK_LESSONS[file].track === 'us') { target.appendChild(ukLesson({ u: file, lv: UK_LESSONS[file].level, t: series.title })); return; }
    if (LSLESS[file]) { target.appendChild(lsLesson(file, series.title, series.parts.length > 1 ? ('جزء ' + arDigits(p.part || 1)) : '', true, (p.part || 1) >= series.parts.length)); return; }
    const au = document.createElement('audio');
    au.className = 'ls-audio'; au.controls = true; au.preload = 'none'; au.dir = 'ltr'; au.hidden = true;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ls-play';
    btn.textContent = lsGuest ? '🔒 سجّل دخول عشان تسمع المقطع' : '▶ شغّل المقطع';
    btn.addEventListener('click', function () {
      if (lsGuest) { location.href = 'login.html'; return; }
      lsPlay(file, au, btn);
    });
    target.append(btn, au);
  }
  li.__fill = fill;
  /* الجزء بيفتح في صفحة لوحده. الدرس اللي جزء واحد بيفضل زي ما هو جوه القايمة
     عشان الكارت نفسه هو الدرس. */
  if (head) {
    head.addEventListener('click', function (e) {
      /* اللينك شغال لوحده (يفتح في تاب جديد أو بدون JS)، والضغط العادي بيفتح
         صفحة الجزء على طول من غير تحميل تاني للصفحة. */
      if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
      e.preventDefault();
      lsOpenPart(series, p, fill);
    });
  } else if (LS_IO) { li.__lsFill = function () { fill(li); }; LS_IO.observe(li); }
  else { fill(li); }
  return li;
}
/* ---- الاستماع البريطاني: 36 مقطع بأكسنت بريطاني، A1 (12) وA2 (12) وB1 (12).
   المقاطع بتشتغل جوه المنصة زي الاستماع الأمريكي بالظبط: الملف في مخزن الدروس تحت
   listening/uk/، والرابط بيتوقّع لحظة التشغيل. مفيش أوراق عمل مستضافة — الصوت بس. */
const UK_LISTEN = [
  {lv:'A1',n:1,t:'A request from your boss',d:'1:39',u:'a1-01-request-from-your-boss'},
  {lv:'A1',n:2,t:'A voicemail message',d:'1:30',u:'a1-02-a-voicemail-message'},
  {lv:'A1',n:3,t:'Booking a table',d:'2:07',u:'a1-03-booking-a-table'},
  {lv:'A1',n:4,t:'Business cards',d:'1:41',u:'a1-04-business-cards'},
  {lv:'A1',n:5,t:'Finding the library',d:'2:09',u:'a1-05-finding-the-library'},
  {lv:'A1',n:6,t:'Meeting a new team member',d:'1:32',u:'a1-06-meeting-a-new-team-member'},
  {lv:'A1',n:7,t:'Meeting other students',d:'1:41',u:'a1-07-meeting-other-students'},
  {lv:'A1',n:8,t:'Meeting people at a dinner',d:'1:19',u:'a1-08-meeting-people-at-a-dinner'},
  {lv:'A1',n:9,t:'Ordering in a café',d:'2:02',u:'a1-09-ordering-in-a-cafe'},
  {lv:'A1',n:10,t:'Organising a group project',d:'1:49',u:'a1-10-organising-a-group-project'},
  {lv:'A1',n:11,t:'Shopping for clothes',d:'1:13',u:'a1-11-shopping-for-clothes'},
  {lv:'A1',n:12,t:'The first English class',d:'2:44',u:'a1-12-the-first-english-class'},
  {lv:'A2',n:1,t:'A morning briefing',d:'2:23',u:'a2-01-a-morning-briefing'},
  {lv:'A2',n:2,t:'An invitation to a party',d:'2:26',u:'a2-02-an-invitation-to-a-party'},
  {lv:'A2',n:3,t:'Changing a meeting time',d:'1:47',u:'a2-03-changing-a-meeting-time'},
  {lv:'A2',n:4,t:'Changing plans',d:'2:02',u:'a2-04-changing-plans'},
  {lv:'A2',n:5,t:'Facts and figures',d:'2:10',u:'a2-05-facts-and-figures'},
  {lv:'A2',n:6,t:'Four conversations',d:'4:12',u:'a2-06-four-conversations'},
  {lv:'A2',n:7,t:'Instructions for an assignment',d:'2:50',u:'a2-07-instructions-for-an-assignment'},
  {lv:'A2',n:8,t:'Leaving a message',d:'2:38',u:'a2-08-leaving-a-message'},
  {lv:'A2',n:9,t:'Missing a class',d:'1:52',u:'a2-09-missing-a-class'},
  {lv:'A2',n:10,t:'Transport announcements',d:'2:28',u:'a2-10-transport-announcements'},
  {lv:'A2',n:11,t:'Understanding an explanation',d:'2:37',u:'a2-11-understanding-an-explanation'},
  {lv:'A2',n:12,t:"Who's who in the office",d:'1:54',u:'a2-12-whos-who-in-the-office'},
  {lv:'B1',n:1,t:'A phone call from a customer',d:'2:26',u:'b1-01-a-phone-call-from-a-customer'},
  {lv:'B1',n:2,t:'A student discussion',d:'3:04',u:'b1-02-student-discussion'},
  {lv:'B1',n:3,t:'A team meeting about diversity',d:'2:56',u:'b1-03-a-team-meeting-about-diversity'},
  {lv:'B1',n:4,t:'A weather forecast',d:'2:08',u:'b1-04-a-weather-forecast'},
  {lv:'B1',n:5,t:'An interview about listening skills',d:'3:11',u:'b1-05-an-interview-about-listening-skills'},
  {lv:'B1',n:6,t:'An introduction to a lecture',d:'3:31',u:'b1-06-an-introduction-to-a-lecture'},
  {lv:'B1',n:7,t:'Arriving late to class',d:'2:24',u:'b1-07-arriving-late-to-class'},
  {lv:'B1',n:8,t:'At the chemist',d:'1:38',u:'b1-08-at-the-chemist'},
  {lv:'B1',n:9,t:'Chatting about a series',d:'3:01',u:'b1-09-chatting-about-a-series'},
  {lv:'B1',n:10,t:'Making a decision',d:'3:29',u:'b1-10-making-a-decision'},
  {lv:'B1',n:11,t:'Meeting an old friend',d:'2:25',u:'b1-11-meeting-an-old-friend'},
  {lv:'B1',n:12,t:'Work-life balance',d:'2:59',u:'b1-12-work-life-balance'}
];

/* قايمة مقاطع الأكسنت البريطاني بقت بتتقرا من جدول skill_lessons في الداتابيز،
   فالمستر يقدر يعدّل الاسم أو المدة أو الترتيب أو يخفي مقطع من لوحة التحكم.
   لو الجدول فاضي أو الشبكة قطعت، بنكمل بالقايمة المكتوبة فوق زي ما هي. */
(function () {
  var SB = 'https://muylazfwejossqxfxgis.supabase.co';
  var KEY = 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp';
  fetch(SB + '/rest/v1/skill_lessons?select=level,position,title,duration,slug&published=eq.true&order=level.asc,position.asc', {
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY }, cache: 'no-store'
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
    if (!rows || !rows.length) return;
    var mapped = rows.map(function (x) {
      return { lv: x.level, n: x.position, t: x.title, d: x.duration || '', u: x.slug };
    });
    UK_LISTEN.length = 0;
    mapped.forEach(function (m) { UK_LISTEN.push(m); });
    try {
      if (/^#(skills|accent-|level-)/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (e) {}
  }).catch(function () {});
})();
function lsPlayUk(file, au, btn){
  if (au.dataset.ready && au.src) { au.play().catch(function () {}); return; }
  btn.disabled = true; btn.textContent = 'بنحمل المقطع… 0%';
  LS_AUDIO.load('uk', file, function (p) { btn.textContent = 'بنحمل المقطع… ' + Math.round(p * 100) + '%'; }).then(function (u) {
    btn.disabled = false;
    if (!u) { btn.textContent = (typeof subGateMsg === 'function') ? subGateMsg() : 'المقطع مش متاح دلوقتي، جرّب تاني'; return; }
    au.preload = 'auto'; au.src = u; au.dataset.ready = '1'; au.hidden = false;
    btn.remove();
    au.play().catch(function () {});
  });
}
/* الستة وتلاتين مقطع بقوا مرفوعين فعلاً في lesson-files/listening/uk/،
   فمفيش شارة «صوت تجريبي» في أي درس. */
const UK_AUDIO_READY = true;
/* ---- دروس بريتانية تفاعلية (نموذجين للمعاينة): أسئلة أوراق عمل British Council
   بالنص مع مفاتيح الإجابات المنشورة في نفس الورقة. التمهيد قبل الاستماع، وبعده
   تمارين الورقة. الملفات الصوتية نفسها مش مرفوعة. ---- */
const UK_LESSONS = {
  'telephone': {
    level: 'A1',
    track: 'us',
    credit: 'المصدر: سلسلة الاستماع الأمريكية — نفس المقطع ونفس الأسئلة.',
    prep: { kind: 'match', hint: 'وصّل كل جملة بالمعنى اللي بتناسبه.', pairs: [["Hello, is Mary there?", "how you ask for a person on the phone"], ["I'm sorry, you have the wrong number.", "how you tell a caller the number is wrong"], ["Is this 6855290?", "checking the number you dialled"], ["That's okay.", "a short, friendly answer"], ["I'm sorry.", "a short apology"]] },
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [["Who does the caller want to speak to?", "Mary", ["Mary's mother", "A company"]], ["What number does the caller ask about?", "6855290", ["6855291", "6855299"]], ["What does the other person say?", "You have the wrong number", ["Mary is not home", "Call back later"]], ["How does the call end?", "Politely: the caller apologises and the other person says it's okay", ["They argue about the number", "The caller dials the same number again"]]] }
    ]
  }
  ,  'a1-01-request-from-your-boss': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'group', hint: 'صنّف كل جملة: مستعجل ولا مش مستعجل.', groups: ['Urgent', 'Not urgent'], items: [
      ["It's important.", 'Urgent'], ['Do this first.', 'Urgent'], ['This is a priority.', 'Urgent'],
      ["There's no hurry.", 'Not urgent'], ['Take your time.', 'Not urgent'], ['Do it when you have time.', 'Not urgent']
    ] },
    after: [
      { kind: 'match', hint: 'وصّل بداية كل جملة بنهايتها.', pairs: [
        ['send an email', 'to the customer'], ['visit', 'the customer'], ['reserve', 'a meeting room'],
        ['invite people', 'to the meeting'], ['write', 'a report'], ['give', 'a presentation']
      ] },
      { kind: 'order', hint: 'رتّب المهام حسب الأولوية في التسجيل.', items: [
        ['Visit the customer.', 2], ['Send an email to the customer.', 1],
        ['Reserve a meeting room.', 3], ['Invite people to the meeting.', 4]
      ] }
    ]
  },
  'a1-05-finding-the-library': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'match', hint: 'وصّل كل كلمة بتعريفها.', pairs: [
      ['registration', "the process of writing down students' information at start of the academic year"],
      ['a library', 'a place where people can use or borrow books, newspapers, CDs, etc.'],
      ['a lecture', 'a talk to teach many people about a subject'],
      ['headphones', 'something you wear over ears to listen to music'],
      ['an office', 'a room or building where people work'],
      ['a lecture theatre', 'a big room with many seats where students listen to teachers']
    ] },
    after: [
      { kind: 'order', hint: 'رتّب الأحداث بالترتيب اللي بتسمعه.', items: [
        ['The librarian gives the student an application form.', 3],
        ['The student asks someone for directions.', 1],
        ['The student asks to borrow some books.', 2],
        ['The librarian explains the rules.', 4]
      ] }
    ]
  },
  'a1-07-meeting-other-students': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'group', hint: 'حط كل مادة في مكانها: Arts ولا Sciences؟', groups: ['Arts', 'Sciences'], items: [
      ['French', 'Arts'], ['history', 'Arts'], ['German', 'Arts'],
      ['chemistry', 'Sciences'], ['maths', 'Sciences'], ['biology', 'Sciences']
    ] },
    after: [
      { kind: 'group', hint: 'كل جملة لمين؟', groups: ['Cara', 'Robert', 'Selim'], items: [
        ['From Glasgow', 'Cara'], ['Studies history and French', 'Cara'],
        ['Mother is from Scotland', 'Robert'], ['From Manchester', 'Robert'], ['Studies history and maths', 'Robert'],
        ['From London', 'Selim'], ['Studies history and German', 'Selim']
      ] },
      { kind: 'order', hint: 'رتّب الجمل بالترتيب اللي بتسمعه.', items: [
        ["I'm Cara. And you are?", 1], ['Nice to meet you!', 2], ['I grew up near London.', 5],
        ['Where are you from?', 3], ['Are you doing history on its own?', 6], ['Do you live in Scotland?', 4]
      ] }
    ]
  },
  'a2-02-an-invitation-to-a-party': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'كل جملة في أي رسالة؟', groups: ['Message 1', 'Message 2'], items: [
        ['The message was at a quarter to four.', 'Message 1'],
        ['The woman says thank you for the card.', 'Message 1'],
        ['The woman describes the house.', 'Message 1'],
        ['The woman talks about a swimming pool.', 'Message 1'],
        ['The woman gives directions.', 'Message 2'],
        ['The woman talks about a bus.', 'Message 2']
      ] }
    ]
  },
  'a2-03-changing-a-meeting-time': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الجملة الصح.', items: [
        ['The meeting time', 'The meeting was first planned for 11 a.m.', ['The meeting was first planned for 9 a.m.', 'The meeting was first planned for 1 p.m.']],
        ['Moving the meeting', 'Lucy wants to bring the meeting forward.', ['Lucy wants to cancel the meeting.', 'Lucy wants to postpone the meeting.']],
        ['The new meeting time', 'The new meeting time is 9 a.m.', ['The new meeting time is 11 a.m.', 'The new meeting time is 1 p.m.']],
        ['The agenda', 'Anna has already sent the agenda.', ['Anna is sending the agenda now.', 'Anna will send the agenda later.']],
        ["Lucy's presentation", 'Lucy is looking forward to her presentation.', ['Lucy is nervous about her presentation.', "Lucy isn't ready to give her presentation."]]
      ] }
    ]
  },
  'a2-06-four-conversations': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: { kind: 'group', hint: 'كل تعبير: بتفكر في اللي هتقوله ولا بتسمع للطرف التاني؟', groups: ['Thinking of something to say', 'Showing you are listening'], items: [
      ["Let's see …", 'Thinking of something to say'], ['Umm …', 'Thinking of something to say'],
      ['I mean …', 'Thinking of something to say'], ['Well …', 'Thinking of something to say'],
      ['Right.', 'Showing you are listening'], ['No way!', 'Showing you are listening'],
      ['Really?', 'Showing you are listening'], ['And?', 'Showing you are listening'], ['I know.', 'Showing you are listening']
    ] },
    after: [
      { kind: 'mcq', hint: 'كل موضوع في أي محادثة؟', items: [
        ['An old photo', 'Conversation C', ['Conversation A', 'Conversation D']],
        ['A university project', 'Conversation D', ['Conversation B', 'Conversation C']],
        ['A holiday', 'Conversation B', ['Conversation A', 'Conversation D']],
        ['A work interview', 'Conversation A', ['Conversation B', 'Conversation C']]
      ] }
    ]
  },
  'a2-09-missing-a-class': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["Diana can't come to class because …", "she has a doctor's appointment.", ['she has a different class.', 'she has a mid-term exam.']],
        ['For homework, she has to read …', 'chapters 17, 19 and 20.', ['chapters 17, 18, 19 and 20.', 'chapters 17 and 20.']],
        ['The articles and video are available …', 'in the library.', ['online.', 'via email.']],
        ['The deadline for the homework is …', 'Friday.', ['Wednesday.', 'Sunday.']],
        ['The teacher can give Diana the practice test …', 'by email.', ['on Friday.', 'after the mid-term exam.']],
        ['The office needs …', 'an email from Diana.', ['a note from the doctor.', 'the mid-term exam.']]
      ] }
    ]
  },
  'a2-05-facts-and-figures': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'order', hint: 'رتّب المواضيع بالترتيب اللي بتسمعه.', items: [
        ['History of the construction of the canal', 2],
        ['Length of the Panama Canal', 1],
        ['How many ships cross the Panama Canal', 4],
        ['Who controls the Panama Canal', 3]
      ] }
    ]
  },
  'b1-01-a-phone-call-from-a-customer': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ["The delivery hasn't arrived yet.", 'False'],
        ['Andrea is having cash flow issues and needs a payment extension.', 'True'],
        ['Andrea usually asks for an extension of the payment terms.', 'False'],
        ['Andrea has a new order to place, even bigger than the last one.', 'False'],
        ['Junko can extend the payment terms on the last order to 60 days.', 'True'],
        ['Junko will send Andrea an email confirmation.', 'True']
      ] }
    ]
  },
  'b1-02-student-discussion': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'كل معلومة عن الأرض ولا عن المريخ؟', groups: ['Earth', 'Mars'], items: [
        ['Has more air', 'Earth'], ['Is closer to the Sun', 'Earth'],
        ['Has stronger gravity', 'Earth'], ['Has more oxygen and nitrogen than carbon dioxide', 'Earth'],
        ['Is colder', 'Mars'], ['Is 50 per cent smaller', 'Mars'],
        ['Used to have water', 'Mars'], ['Has a longer day', 'Mars']
      ] }
    ]
  },
  'a2-10-transport-announcements': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['The Bristol train is at 20.12.', 'False'],
        ['First class is at the back of the train.', 'True'],
        ['Passengers for Oxford are delayed by 8 minutes.', 'True'],
        ['The Paris flight is EV318.', 'False'],
        ['People in the front of the train carriage can get out easily at Liverpool Street.', 'False'],
        ["The back doors won't open.", 'False'],
        ['Liverpool Street has lots of other underground lines.', 'True'],
        ['Redbridge is the last stop.', 'True']
      ] }
    ]
  },
  'b1-03-a-team-meeting-about-diversity': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['The team has grown and become more diverse in the past year.', 'True'],
        ['Everyone in the team respects and values everyone else.', 'False'],
        ["They're going to create a workplace charter to encourage diversity, equality and inclusion.", 'True'],
        ["They're going to involve the whole team when creating the charter.", 'True'],
        ['They have already run some successful workshops this year.', 'False'],
        ['Nina has already shared some positive research.', 'False']
      ] }
    ]
  },
  'b1-04-a-weather-forecast': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'جو مطر ولا جو شمس؟', groups: ['Rainy weather', 'Sunny weather'], items: [
        ['thunderstorms', 'Rainy weather'], ['showers', 'Rainy weather'],
        ['drizzle', 'Rainy weather'], ['wet weather', 'Rainy weather'],
        ['bright', 'Sunny weather'], ['a heatwave', 'Sunny weather'], ['dry', 'Sunny weather']
      ] }
    ]
  },
  'b1-05-an-interview-about-listening-skills': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What does the presenter say about speaking German?", "She finds listening harder than speaking.", ["She finds speaking the hardest part.", "She has never learned German."]],
        ["What does Gabriella say about listening in an exam?", "You usually get only one or two chances to hear the dialogue.", ["You can ask the examiner to repeat things.", "Listening is easier than speaking in exams."]],
        ["What is the first strategy she mentions?", "Pretending to understand and ending the conversation quickly.", ["Asking the person to speak more slowly.", "Writing down every word the person says."]],
        ["What does she advise in an important conversation, like at a bank?", "Start summarising what they said and turn it into a small question.", ["Repeat the same question until they answer.", "Say nothing until the person finishes."]]
      ] }
    ]
  },
  'b1-06-an-introduction-to-a-lecture': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What is the new course about?", "Positive psychology", ["How to treat mental illness", "The history of universities"]],
        ["According to Csikszentmihalyi, what makes us happy or sad?", "How we see the things that happen to us.", ["The things we own.", "The events themselves."]],
        ["What is a state of flow?", "Being completely focused on what you are doing.", ["Working for days without a rest.", "Being carried away by a river."]],
        ["What gave Csikszentmihalyi the idea for the theory?", "Watching how artists worked in a studio.", ["Interviewing happy students.", "Reading books about psychology."]]
      ] }
    ]
  },
  'b1-07-arriving-late-to-class': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["When will the class get their mid-term tests back?", "Next Tuesday", ["Next Thursday", "In five minutes"]],
        ["What page is the class on?", "Page 34", ["Page 43", "Page 14"]],
        ["What does SEO mean?", "Search engine optimisation", ["Software engineering operations", "Search engine organisation"]],
        ["Why does the first student leave?", "He is in the wrong class.", ["The lecture has finished.", "The teacher asks him to leave."]]
      ] }
    ]
  },
  'b1-08-at-the-chemist': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What is the customer's problem?", "He has a sore throat and a cough.", ["He has a headache and a fever.", "He has a bad back."]],
        ["Why does he choose the lozenges?", "They are cheaper than the syrup.", ["The syrup is out of stock.", "The chemist says the syrup is bad for him."]],
        ["How often should he take them?", "One every four to six hours, before meals", ["Two every four hours, after meals", "One every two hours"]],
        ["Why can't he buy antibiotics?", "He needs a prescription for them.", ["They are too expensive.", "The chemist has none left."]]
      ] }
    ]
  },
  'b1-09-chatting-about-a-series': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What did the woman think of the final episode?", "It was the best episode.", ["It was boring.", "She missed it."]],
        ["What didn't she like about this series?", "It was more predictable than the earlier ones.", ["The special effects were bad.", "It was too long."]],
        ["How many episodes did this series have?", "Seven", ["Ten", "Twelve"]],
        ["Who is her favourite character now?", "Cersei", ["Tyrion", "Jaime"]]
      ] }
    ]
  },
  'b1-10-making-a-decision': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What is the meeting about?", "Defining the timeline for a new project", ["Choosing a new project leader", "Planning a team holiday"]],
        ["What does David want?", "A clear plan for the whole project before phase one starts.", ["To start phase one immediately.", "To cancel the project."]],
        ["What does Jani mean by an agile approach?", "Start quickly and adapt as you go along.", ["Plan everything before starting.", "Work faster with fewer people."]],
        ["What do the others decide?", "They follow Jani's approach.", ["They vote for David's plan.", "They postpone the decision."]]
      ] }
    ]
  },
  'b1-11-meeting-an-old-friend': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["How long has it been since they last met?", "At least fifteen years", ["Five years", "Ten years"]],
        ["Why did Selina leave London?", "The job wasn't what she hoped and rent was very expensive.", ["She found a better job at home.", "She didn't like the weather."]],
        ["Where does she live now?", "With her parents", ["In her own flat in London", "With a friend"]],
        ["What is Patrick's news?", "He has been married for ten years and has two children.", ["He has just moved to London.", "He has a new job."]]
      ] }
    ]
  },
  'b1-12-work-life-balance': {
    level: 'B1',
    credit: 'المصدر: British Council LearnEnglish — B1 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What is Chris Svensson's book about?", "Work-life balance", ["How to start a business", "Working from home"]],
        ["In traditional workplaces, what was normal?", "Work and private life were clearly separated.", ["People worked every weekend.", "People never worked overtime."]],
        ["What has changed, according to Chris?", "People can now read and answer work emails on their phones.", ["People work fewer hours.", "People stopped working overtime."]],
        ["What advantage does he mention?", "People can work flexibly and catch up on work later.", ["People earn more money.", "People take longer holidays."]]
      ] }
    ]
  },
  'a2-11-understanding-an-explanation': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ['The professor says there …', 'are lots of questions.', ['is only one question.', 'are no questions.']],
        ['Fibonacci was …', 'a mathematician.', ['from central England.', 'the first in a sequence of scientists.']],
        ['What is the next number in this Fibonacci sequence: 1, 2, 3, 5, …', '8', ['6', '7']],
        ['What does the professor say about Fibonacci numbers?', 'They are common.', ['They are uncommon.', 'They are very difficult to understand.']],
        ['What does the professor promise?', 'To bring examples to next class', ['To explain better', 'To include this in the exam']]
      ] }
    ]
  },
  'a2-12-whos-who-in-the-office': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['Jani is new in the department.', 'False'],
        ['Luciana has short, dark, hair.', 'True'],
        ['The guy on the phone is called Ian.', 'True'],
        ['Maria is responsible for the new orders.', 'False'],
        ['Yuki should write everything down.', 'False'],
        ['Sebastian works in communications.', 'True']
      ] }
    ]
  },
  'a2-07-instructions-for-an-assignment': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What day should you hand in your essay?", "19 October", ["18 October", "28 October"]],
        ["It's OK to …", "give it to the teacher early.", ["give it to the teacher two days late.", "give it to the teacher a week late."]],
        ["How do you write the teacher's email address?", "j.hartshorn@lmu.ac.uk", ["j.hartsorn@lmu.ac.uk", "j.hartshorn@nmu.ac.uk"]],
        ["What goes on the last page of the essay?", "The books you used", ["The alphabet", "Quotes and ideas"]],
        ["Which font should you write the essay with?", "Arial", ["Comic Sans", "Calibri"]]
      ] }
    ]
  },
  'a2-08-leaving-a-message': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: { kind: 'group', hint: 'الجملة دي بتتقال وانت بتسيب رسالة ولا وانت بتاخدها؟', groups: ['Taking a message', 'Leaving a message'], items: [
      ['Would you like to leave a message?', 'Taking a message'],
      ["I'll give her your message when she comes back to the office.", 'Taking a message'],
      ['Could you give me your number, please?', 'Taking a message'],
      ['Thank you for calling.', 'Taking a message'],
      ["I'll call back later.", 'Leaving a message'],
      ["Here's my email address.", 'Leaving a message'],
      ['Please ask her to call me back.', 'Leaving a message'],
      ['Could you take a message, please?', 'Leaving a message']
    ] },
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ["Maria's in a meeting.", 'False'],
        ["Peter's number is 07460 990128.", 'False'],
        ['Peter needs to give Maria the new project figures.', 'False'],
        ['Peter might be in a meeting later that afternoon.', 'True']
      ] }
    ]
  },
  'a2-04-changing-plans': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: { kind: 'group', hint: 'حط كل كلمة في مكانها.', groups: ['Entertainment events', 'Places for entertainment', 'People and entertainment'], items: [
      ['a concert', 'Entertainment events'], ['a ballet', 'Entertainment events'], ['a play', 'Entertainment events'], ['a show', 'Entertainment events'],
      ['a theatre', 'Places for entertainment'], ['an opera house', 'Places for entertainment'], ['a cinema', 'Places for entertainment'], ['a gallery', 'Places for entertainment'],
      ['a band', 'People and entertainment'], ['an artist', 'People and entertainment'], ['a musician', 'People and entertainment'], ['a group', 'People and entertainment']
    ] },
    after: [
      { kind: 'mcq', hint: 'مين اللي بيعمل الحاجة: Francesco ولا Sachi؟', items: [
        ['… runs across the street.', 'Francesco', ['Sachi']],
        ['… is going to buy tickets for the play.', 'Sachi', ['Francesco']],
        ["… can't go to the play this Friday.", 'Francesco', ['Sachi']],
        ['… is a musician.', 'Francesco', ['Sachi']],
        ["… isn't happy about the situation.", 'Sachi', ['Francesco']],
        ['Two weeks ago … had tickets to the cinema.', 'Sachi', ['Francesco']]
      ] }
    ]
  },
  'a2-01-a-morning-briefing': {
    level: 'A2',
    credit: 'المصدر: British Council LearnEnglish — A2 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['The briefing will be short this morning.', 'True'],
        ['The new head of department is starting this week.', 'False'],
        ['The car park will be closed for improvements.', 'True'],
        ['If you arrive first thing in the morning, you should park on Brown Street.', 'True'],
        ['There will be no parking in the church car park after 6 p.m.', 'True'],
        ['You can only pay with credit and debit cards in the canteen.', 'False']
      ] }
    ]
  },
  'a1-11-shopping-for-clothes': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'group', hint: 'حط كل كلمة في مكانها: Size ولا Colour ولا Clothes؟', groups: ['Size', 'Colour', 'Clothes'], items: [
      ['small', 'Size'], ['large', 'Size'], ['extra large', 'Size'], ['medium', 'Size'],
      ['blue', 'Colour'], ['black', 'Colour'], ['red', 'Colour'], ['green', 'Colour'],
      ['shirt', 'Clothes'], ['skirt', 'Clothes'], ['trousers', 'Clothes'], ['jumper', 'Clothes']
    ] },
    after: [
      { kind: 'order', hint: 'رتّب الأسئلة بالترتيب اللي بتسمعه.', items: [
        ['Where are the changing rooms?', 2], ['Would you like a bag for that?', 6],
        ['What size do you need?', 3], ['Can I help you?', 1],
        ['How much is this?', 4], ['Can I pay by credit card?', 5]
      ] },
      { kind: 'match', hint: 'وصّل كل سؤال بالإجابة اللي بتسمعها.', pairs: [
        ['Can I help you?', "I'm just looking, thanks."],
        ['Where are the changing rooms?', "They're over there."],
        ['What size do you need?', 'Extra small, please.'],
        ['How much is this?', "It's £29."],
        ['Can I pay by credit card?', 'Yes, you can. Of course.'],
        ['Would you like a bag for that?', 'Yes, please.']
      ] }
    ]
  },
  'a1-06-meeting-a-new-team-member': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['Peter is new in the company.', 'False'],
        ['Peter is a designer.', 'True'],
        ['Carla works in marketing.', 'True'],
        ['Peter plans events for new products.', 'False'],
        ['Carla is Brazilian.', 'True'],
        ['Peter started his job five years ago.', 'False']
      ] },
      { kind: 'group', hint: 'كل جملة لمين؟', groups: ['Carla', 'Peter'], items: [
        ["I'm new here.", 'Carla'], ["I'm happy to be here.", 'Carla'], ['I started last week.', 'Carla'],
        ['I work in the design team.', 'Peter'], ['I design new products.', 'Peter'],
        ['I moved here from the UK five years ago.', 'Peter']
      ] }
    ]
  },
  'a1-10-organising-a-group-project': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'match', hint: 'وصّل كل طريقة كتابة للوقت اللي بتقابله.', pairs: [
      ['Three till five', '3.00–5.00'], ["Four o'clock", '4.00'], ['Before ten', '9.30'],
      ['After ten', '10.15'], ['Ten to five', '4.50'], ['Twenty to eight', '7.40']
    ] },
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['They want to start the project soon.', 'True'],
        ['The first meeting will be for two hours.', 'False'],
        ['Mornings before ten are good for everyone.', 'False'],
        ['Everyone is free at four.', 'True'],
        ["They're going to have the meeting in the library.", 'False'],
        ['Robert will leave the meeting before 5 p.m.', 'True']
      ] }
    ]
  },
  'a1-12-the-first-english-class': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: null,
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['This is an English course.', 'True'],
        ['There are three classes every week.', 'False'],
        ['The class begins in May.', 'False'],
        ['There is a book for the course.', 'True'],
        ["The students need the teacher's book.", 'False'],
        ['Photocopies of the book are not allowed.', 'True'],
        ['The first class is next Monday.', 'True'],
        ['The next class is on Tuesday.', 'False']
      ] },
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ["What is the teacher's name?", 'Lindsay Black', ['Lindsey Black', 'Linsey Black']],
        ['What room is the class in?', 'Room 13', ['Room 30', 'Room 33']],
        ['What days is the class?', 'Monday and Wednesday', ['Monday and Tuesday', 'Monday and Thursday']],
        ['How long is the class?', 'One hour and a half', ['One hour', 'Two and a half hours']],
        ["When is the teacher's office hour?", 'Friday at 18.00', ['On Monday and Wednesday', 'Room 7B']],
        ['What date does the course begin?', 'Monday 13 March', ['Monday 30 March', 'Monday 13 May']]
      ] }
    ]
  },
  'a1-09-ordering-in-a-cafe': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'group', hint: 'حط كل حاجة في مكانها: Drinks ولا Food ولا Both؟', groups: ['Drinks', 'Food', 'Both'], items: [
      ['bottled', 'Drinks'], ['with ice', 'Drinks'], ['a glass of freshly squeezed', 'Drinks'],
      ['a slice of', 'Food'], ['a piece of', 'Food'], ['eat in', 'Both'], ['take away', 'Both']
    ] },
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['Customer 1 orders a large bottle of orange juice.', 'False'],
        ['The apple juice costs £3.15.', 'False'],
        ['Customer 2 is not going to have their tea and cake inside the café.', 'True'],
        ['Customer 2 pays with a twenty pound note.', 'False'],
        ['Customer 3 orders something to drink.', 'False'],
        ['The cookie costs 85p.', 'False']
      ] }
    ]
  },
  'a1-08-meeting-people-at-a-dinner': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: null,
    after: [
      { kind: 'order', hint: 'رتّب الجمل بالترتيب اللي بتسمعه.', items: [
        ["My name isn't Alison.", 5], ['Do you know Alyssa?', 1], ['Nice to meet you too.', 4],
        ['Do you remember?', 2], ['Alyssa was there.', 3], ['Would you like a drink?', 6]
      ] },
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['Julian remembers Alyssa.', 'False'], ["Ben is Alyssa's brother.", 'True'],
        ["They were at Ben's wedding.", 'True'], ['The wedding was in February.', 'False'],
        ['Julian says the wrong name.', 'True'], ["Alyssa doesn't want a drink.", 'False']
      ] }
    ]
  },
  'a1-03-booking-a-table': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'group', hint: 'حط كل طريقة كتابة في مكانها الصح.', groups: ['7.30', '8.00', '8.30'], items: [
      ['Seven thirty', '7.30'], ['Eight', '8.00'], ["Eight o'clock", '8.00'],
      ['Eight thirty', '8.30'], ['Half past eight', '8.30'], ['Half eight', '8.30']
    ] },
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ['When is the table booked for?', 'Tomorrow night', ['Tonight', 'Tomorrow morning']],
        ["When the woman says, 'About eight, eight thirty', what does she mean?", 'Between eight o\'clock and half past eight', ['At eight o\'clock', 'At half past eight']],
        ['What time is the first booking?', '7.30', ['8.30', '9.00']],
        ['How do you spell the person\'s name?', 'Jamie', ['Jamei', 'Janie']],
        ['Where will the table be now?', 'Close to the kitchen', ['By the door', 'In the corner']],
        ['What time is the new booking?', '8.00', ['6.00', '7.30']]
      ] },
      { kind: 'order', hint: 'رتّب الأسئلة بنفس ترتيب المكالمتين.', items: [
        ['Is it possible to change the time?', 5], ['What time would you like?', 3],
        ['How many people is it for?', 2], ['Can I make it for six people?', 4],
        ['Can I book a table for tomorrow night?', 1], ['Is eight OK for you?', 6]
      ] }
    ]
  },
  'a1-04-business-cards': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'match', hint: 'وصّل كل كلمة بتعريفها.', pairs: [
      ['lead programmer', 'the main programmer'], ['a manager', 'a person who leads other people in a company'],
      ['an intern', 'a person who works in a job to get experience'], ['Ltd', "'Limited', a kind of company that has private owners"],
      ['a director', 'the person at the top of a company'], ['a temporary job', 'a job that is not for a long time'],
      ['a doctorate', 'the highest level of university education'], ['medical equipment', 'machines that doctors use']
    ] },
    after: [
      { kind: 'group', hint: 'صح ولا غلط؟', groups: ['True', 'False'], items: [
        ['Peter is new in the company.', 'True'], ['Peter is a designer.', 'True'],
        ['Carla works in marketing.', 'False'], ['Peter plans events for new products.', 'False'],
        ['Carla is Brazilian.', 'False'], ['Peter started his job five years ago.', 'True']
      ] },
      { kind: 'order', hint: 'رتّب الأسماء بالترتيب اللي بتسمعه.', items: [
        ['Andres Mulligan Jr', 4], ['Dr Peter Miller', 1], ['Megumi Tanaka', 3], ['Alessandro Rossi', 2]
      ] }
    ]
  },
  'a1-02-a-voicemail-message': {
    level: 'A1',
    credit: 'المصدر: British Council LearnEnglish — A1 listening.',
    prep: { kind: 'match', hint: 'وصّل كل كلمة أو رمز بتعريفه.', pairs: [
      ['a colleague', 'someone you work with'], ['-', 'hyphen (or dash)'], ['_', 'underscore'],
      ['an office', 'a place where people work at desks'], ['a brochure', 'a small book with information about a product'],
      ['products', 'things a company makes and sells'], ['the price', 'the amount of money you pay for something'], ['@', 'at']
    ] },
    after: [
      { kind: 'mcq', hint: 'اختار الإجابة الصح.', items: [
        ['John works at Old Time Toys.', 'No', ['Yes']],
        ['Marina wants …', 'product information, a brochure and prices.', ['to call John again later.']],
        ["Marina's number is …", '0208 6557621', ['0208 6656721']],
        ["Marina's email address is …", 'marina.silva@oldtime-toys.com', ['marina.silva@oldtime_toys.com']]
      ] },
      { kind: 'order', hint: 'رتّب اللي بتقوله مارينا بالترتيب اللي بيجي في التسجيل.', items: [
        ['Marina says that she needs some product information.', 3],
        ['Marina introduces herself.', 1],
        ['Marina leaves her email address.', 6],
        ["Marina says how she got John's phone number.", 2],
        ['Marina asks for a brochure and prices.', 5],
        ['Marina asks John to call her back.', 4]
      ] }
    ]
  }
};
function ukGroup(items, groups, onDone, key){
  const box = document.createElement('div');
  const sc = document.createElement('p'); sc.className = 'ls-score';
  let done = 0, right = 0;
  items.forEach(function (it, gi) {
    const row = document.createElement('div'); row.className = 'ls-q';
    const q = document.createElement('p'); q.className = 'ls-qq'; q.dir = 'ltr'; q.textContent = it[0];
    const opts = document.createElement('div'); opts.className = 'ls-opts';
    groups.forEach(function (g) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ls-opt'; b.dir = 'ltr'; b.textContent = g;
      b.addEventListener('click', function () {
        if (row.dataset.done) return;
        row.dataset.done = '1';
        Array.prototype.forEach.call(opts.children, function (o) { o.disabled = true; if (o.textContent === it[1]) o.classList.add('ok'); });
        if (g !== it[1]) b.classList.add('bad'); else right++;
        done++;
        sc.textContent = 'جاوبت ' + done + ' من ' + items.length + ' · صح ' + right + '.';
        if (key) { const got = lsAnsGet(key) || []; got[gi] = g; lsAnsSet(key, got); }
        if (done === items.length && onDone) onDone();
      });
      opts.appendChild(b);
    });
    row.append(q, opts);
    if (key) {
      const savedG = (lsAnsGet(key) || [])[gi];
      if (savedG) { Array.prototype.forEach.call(opts.children, function (o) { if (o.textContent === savedG) o.click(); }); }
    }
    box.appendChild(row);
  });
  box.appendChild(sc);
  return box;
}
function ukOrder(task, key){
  const box = document.createElement('div');
  const score = document.createElement('p'); score.className = 'ls-score';
  const rows = [];
  task.items.forEach(function (it, i) {
    const row = document.createElement('div'); row.className = 'ls-q';
    const q = document.createElement('p'); q.className = 'ls-qq'; q.dir = 'ltr'; q.textContent = it[0];
    const sel = document.createElement('select'); sel.className = 'ls-order-sel';
    for (let n = 1; n <= task.items.length; n++) {
      const o = document.createElement('option'); o.value = String(n); o.textContent = String(n); sel.appendChild(o);
    }
    sel.value = String(i + 1);
    row.append(q, sel);
    rows.push({ row: row, sel: sel, want: it[1] });
    box.appendChild(row);
  });
  const check = document.createElement('button'); check.type = 'button'; check.className = 'ls-save'; check.textContent = 'تحقق';
  check.addEventListener('click', function () {
    let right = 0;
    rows.forEach(function (r) {
      r.row.classList.remove('ok', 'bad');
      if (Number(r.sel.value) === r.want) { r.row.classList.add('ok'); right++; } else { r.row.classList.add('bad'); }
      r.sel.disabled = true;
    });
    check.disabled = true;
    score.textContent = 'صح ' + right + ' من ' + rows.length + '.';
    if (key) lsAnsSet(key, { vals: rows.map(function (r) { return r.sel.value; }), checked: true });
  });
  box.append(check, score);
  if (key) {
    const sv = lsAnsGet(key);
    if (sv && sv.vals) {
      sv.vals.forEach(function (v, i) { if (rows[i]) rows[i].sel.value = String(v); });
      if (sv.checked) check.click();
    }
  }
  return box;
}
/* UK_SCRIPTS بقت في js/listening-scripts.js — بتتحمّل مع lsLoadData(). */;

/* نصوص دروس الاستماع بقت في جدول listening_scripts وبتتعدل من اللوحة
   (شاشة «اسكريبت الاستماع»). اللي في الكود هنا بقى احتياطي لو النداء فشل. */
var LS_DB_SCRIPTS = null;
function loadLsScripts(){
  if (LS_DB_SCRIPTS) return;
  LS_DB_SCRIPTS = {};
  try {
    fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/listening_scripts?select=slug,lines&published=eq.true',
      { headers: { apikey: 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp', Authorization: 'Bearer sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp' }, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (Array.isArray(rows)) rows.forEach(function (x) { if (x && x.slug && Array.isArray(x.lines)) LS_DB_SCRIPTS[x.slug] = x.lines; });
      })
      .catch(function () {});
  } catch (e) {}
}
loadLsScripts();
function ukScript(slug){
  const d = document.createElement('details'); d.className = 'ls-script';
  const sm = document.createElement('summary');
  /* الزرار بيقول حالته: «اعرض السكريبت» وهو مقفول، و«اقفل السكريبت» وهو مفتوح. */
  function label() {
    sm.innerHTML = '<span aria-hidden="true" class="ls-caret">▾</span>'
      + (d.open ? 'اقفل السكريبت' : 'اعرض السكريبت');
    sm.setAttribute('aria-expanded', d.open ? 'true' : 'false');
  }
  label();
  d.addEventListener('toggle', label);
  d.appendChild(sm);
  const box = document.createElement('div'); box.className = 'ls-script-body'; box.dir = 'ltr';
  const lines = (LS_DB_SCRIPTS && LS_DB_SCRIPTS[slug]) || (window.UK_SCRIPTS && window.UK_SCRIPTS[slug]) || [];
  lines.forEach(function (line) {
    const p = document.createElement('p'); p.textContent = line; box.appendChild(p);
  });
  d.appendChild(box);
  return d;
}

/* \u062e\u0637\u0648\u0629 \u00ab\u0643\u0631\u0631 \u0628\u0639\u062f \u0627\u0644\u0645\u062a\u062d\u062f\u062b\u00bb \u0643\u0628\u0644\u0648\u0643 \u0645\u0633\u062a\u0642\u0644 \u2014 \u0628\u062a\u0633\u062a\u062e\u062f\u0645\u0647\u0627 \u062f\u0631\u0648\u0633 \u0627\u0644\u0628\u0631\u064a\u0637\u0627\u0646\u064a\u060c \u0648\u0628\u062a\u0634\u062a\u063a\u0644
   \u0628\u0646\u0641\u0633 \u0634\u0643\u0644 \u0634\u0627\u0634\u0627\u062a \u0627\u0644\u062a\u0645\u0631\u064a\u0646 (\u0646\u0641\u0633 \u0627\u0644\u062d\u062f\u0648\u062f \u0648\u0627\u0644\u0623\u0632\u0631\u0627\u0631 \u0648\u0634\u0631\u064a\u0637 \u0627\u0644\u062a\u0642\u062f\u0645). */
function lsShadowBlock(key, sents){
  const list = (sents || []).slice(0, 40);
  const box = document.createElement('div'); box.className = 'ls-shadow';
  if (!list.length) {
    const n = document.createElement('p'); n.className = 'ls-hint';
    n.textContent = '\u0627\u0644\u062c\u0645\u0644 \u0645\u0634 \u0645\u062a\u0627\u062d\u0629 \u0644\u0644\u062f\u0631\u0633 \u062f\u0647 \u2014 \u0627\u0644\u0633\u0643\u0631\u064a\u0628\u062a \u0644\u0633\u0647 \u0645\u0634 \u0645\u0631\u0641\u0648\u0639.';
    box.appendChild(n);
    return box;
  }
  const stt = { i: 0, done: 0, seen: {}, url: null, rec: null, mr: null, timer: 0 };
  function stopAudio() {
    try { if (stt.rec && !stt.rec.paused) stt.rec.pause(); } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('audio,video'), function (a) {
      try { if (!a.paused) a.pause(); } catch (e) {}
    });
  }
  function killRec() {
    try { if (stt.mr && stt.mr.state !== 'inactive') stt.mr.stop(); } catch (e) {}
    clearTimeout(stt.timer);
  }
  function playMine() {
    if (!stt.url) return;
    stopAudio();
    if (!stt.rec) { stt.rec = document.createElement('audio'); stt.rec.dir = 'ltr'; stt.rec.preload = 'auto'; }
    if (stt.rec.src !== stt.url) stt.rec.src = stt.url;
    try { stt.rec.currentTime = 0; } catch (e) {}
    stt.rec.play().catch(function () {});
  }

  function paint() {
    if (stt.i >= list.length) return doneScreen();
    const line = list[stt.i];
    const scr = document.createElement('div'); scr.className = 'lx-screen';
    const prog = document.createElement('div'); prog.className = 'lx-prog';
    const bar = document.createElement('div'); bar.className = 'lx-segs';
    list.forEach(function (_, k) { const i2 = document.createElement('i'); if (k < stt.i) i2.className = 'on'; bar.appendChild(i2); });
    const num = document.createElement('b'); num.className = 'lx-count';
    num.textContent = arDigits(stt.i + 1) + '/' + arDigits(list.length);
    prog.append(bar, num);
    const body = document.createElement('div'); body.className = 'lx-body';
    const txt = document.createElement('p'); txt.className = 'lx-qtext lx-shline';
    txt.dir = 'ltr'; txt.lang = 'en'; txt.textContent = line;
    const hint = document.createElement('p'); hint.className = 'lx-hint';
    hint.textContent = '\u0627\u0633\u0645\u0639 \u0627\u0644\u062c\u0645\u0644\u0629\u060c \u0633\u062c\u0651\u0644 \u0635\u0648\u062a\u0643 \u0648\u0623\u0646\u062a \u0628\u062a\u0643\u0631\u0631\u0647\u0627\u060c \u0648\u0628\u0639\u062f\u064a\u0646 \u0627\u0633\u0645\u0639 \u0646\u0641\u0633\u0643 \u0648\u0627\u0642\u0627\u0631\u0646.';
    const row1 = document.createElement('div'); row1.className = 'lx-shrow';
    const playO = document.createElement('button'); playO.type = 'button'; playO.className = 'lx-shbtn';
    playO.innerHTML = '<span aria-hidden="true">\ud83d\udd0a</span> \u0627\u0644\u0623\u0635\u0644';
    playO.addEventListener('click', function () { stopAudio(); lxSay(line); });
    const recB = document.createElement('button'); recB.type = 'button'; recB.className = 'lx-shbtn is-rec';
    recB.innerHTML = '<span aria-hidden="true">\ud83c\udf99</span> \u0633\u062c\u0651\u0644 \u0635\u0648\u062a\u0643';
    row1.append(playO, recB);
    const status = document.createElement('p'); status.className = 'lx-hint lx-shstatus'; status.hidden = true;
    const row2 = document.createElement('div'); row2.className = 'lx-shrow'; row2.hidden = true;
    const playM = document.createElement('button'); playM.type = 'button'; playM.className = 'lx-shbtn';
    playM.innerHTML = '<span aria-hidden="true">\u25b6</span> \u0635\u0648\u062a\u064a';
    const again = document.createElement('button'); again.type = 'button'; again.className = 'lx-shbtn';
    again.innerHTML = '<span aria-hidden="true">\u21bb</span> \u0633\u062c\u0651\u0644 \u062a\u0627\u0646\u064a';
    row2.append(playM, again);
    const next = document.createElement('button'); next.type = 'button'; next.className = 'lx-primary lx-shnext';
    next.textContent = (stt.i + 1 >= list.length) ? '\u062e\u0644\u0635\u062a \u0627\u0644\u062c\u0645\u0644' : '\u0627\u0644\u062c\u0645\u0644\u0629 \u0627\u0644\u0644\u064a \u0628\u0639\u062f\u0647\u0627';
    next.hidden = true;
    next.addEventListener('click', function () {
      killRec(); stopAudio(); stt.i++;
      if (stt.url) { try { URL.revokeObjectURL(stt.url); } catch (e) {} stt.url = null; }
      paint();
    });
    recB.addEventListener('click', function () {
      if (stt.mr && stt.mr.state === 'recording') { killRec(); return; }
      if (typeof lsGuest !== 'undefined' && lsGuest) { location.href = 'login.html'; return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        status.hidden = false; status.textContent = '\u0627\u0644\u0645\u062a\u0635\u0641\u062d \u062f\u0647 \u0645\u0634 \u0628\u064a\u062f\u0639\u0645 \u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u2014 \u062c\u0631\u0651\u0628 \u0645\u0646 \u0643\u0631\u0648\u0645 \u0623\u0648 \u0633\u0641\u0627\u0631\u064a.'; return;
      }
      status.hidden = false; status.textContent = '\u0628\u0646\u062c\u0647\u0651\u0632 \u0627\u0644\u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646\u2026';
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        const chunks = [];
        const mr = new MediaRecorder(stream);
        stt.mr = mr;
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          stt.mr = null;
          recB.classList.remove('is-on');
          recB.innerHTML = '<span aria-hidden="true">\ud83c\udf99</span> \u0633\u062c\u0651\u0644 \u0635\u0648\u062a\u0643';
          if (!chunks.length) { status.textContent = '\u0645\u0641\u064a\u0634 \u0635\u0648\u062a \u0627\u062a\u0633\u062c\u0644 \u2014 \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a.'; return; }
          if (stt.url) { try { URL.revokeObjectURL(stt.url); } catch (e) {} }
          stt.url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
          if (!stt.rec) { stt.rec = document.createElement('audio'); stt.rec.dir = 'ltr'; stt.rec.preload = 'auto'; }
          stt.rec.src = stt.url;
          row2.hidden = false; next.hidden = false;
          status.textContent = '\u062a\u0645\u0627\u0645 \u2014 \u0627\u0633\u0645\u0639 \u0646\u0641\u0633\u0643\u060c \u0623\u0648 \u0633\u062c\u0651\u0644 \u062a\u0627\u0646\u064a \u0644\u0648 \u0639\u0627\u064a\u0632.';
          if (!stt.seen[stt.i]) { stt.seen[stt.i] = 1; stt.done++; }
        };
        mr.start();
        recB.classList.add('is-on');
        recB.innerHTML = '<span aria-hidden="true">\u23f9</span> \u0648\u0642\u0641 \u0627\u0644\u062a\u0633\u062c\u064a\u0644';
        status.textContent = '\u0628\u0646\u0633\u062c\u0651\u0644\u2026 \u0627\u062a\u0643\u0644\u0645 \u0628\u0635\u0648\u062a \u0648\u0627\u0636\u062d.';
        clearTimeout(stt.timer);
        stt.timer = setTimeout(function () { if (stt.mr && stt.mr.state === 'recording') killRec(); }, 20000);
      }).catch(function (err) {
        const n = (err && err.name) || '';
        status.hidden = false;
        status.textContent = (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError')
          ? '\u0645\u062d\u062a\u0627\u062c \u062a\u0633\u0645\u062d \u0644\u0644\u0645\u062a\u0635\u0641\u062d \u0628\u0627\u0644\u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646: \u062f\u0648\u0633 \u0639\u0644\u0649 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0642\u0641\u0644 \u062c\u0646\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0635\u0641\u062d\u0629 \u2190 \u0627\u0644\u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646 \u2190 \u0633\u0645\u0627\u062d\u060c \u0648\u0628\u0639\u062f\u0647\u0627 \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a.'
          : (n === 'NotFoundError' || n === 'DevicesNotFoundError')
            ? '\u0645\u0641\u064a\u0634 \u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646 \u0645\u062a\u0627\u062d \u0639\u0644\u0649 \u0627\u0644\u062c\u0647\u0627\u0632 \u062f\u0647 \u2014 \u0648\u0635\u0651\u0644 \u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646 \u0648\u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a.'
            : '\u0627\u0644\u0645\u064a\u0643\u0631\u0648\u0641\u0648\u0646 \u0645\u0634 \u0631\u0627\u0636\u064a \u064a\u0641\u062a\u062d \u2014 \u0627\u0642\u0641\u0644 \u0623\u064a \u0628\u0631\u0646\u0627\u0645\u062c \u062a\u0627\u0646\u064a \u0634\u063a\u0627\u0644 \u0628\u064a\u0647 \u0648\u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a.';
      });
    });
    playM.addEventListener('click', playMine);
    again.addEventListener('click', function () { if (stt.mr) killRec(); else recB.click(); });
    body.append(txt, hint, row1, status, row2, next);
    scr.append(prog, body);
    box.replaceChildren(scr);
  }

  function doneScreen() {
    const card = document.createElement('div'); card.className = 'lx-card lx-result';
    const p = document.createElement('p'); p.className = 'lx-score';
    p.textContent = '\u062e\u0644\u0635\u062a ' + arDigits(stt.done) + ' \u0645\u0646 ' + arDigits(list.length) + ' \u062c\u0645\u0644\u0629';
    const redo = document.createElement('button'); redo.type = 'button'; redo.className = 'lx-ghost';
    redo.textContent = '\u0623\u0639\u0645\u0644 \u0627\u0644\u062e\u0637\u0648\u0629 \u062a\u0627\u0646\u064a';
    redo.addEventListener('click', function () { stt.i = 0; stt.done = 0; stt.seen = {}; paint(); });
    card.append(p, redo);
    box.replaceChildren(card);
  }

  paint();
  return box;
}

/* ===== نمط زيادة: بناء الجملة من الكلمات + الإملاء =====
   الجملة بتيجي من listening_questions الأول (السؤال + الإجابة كجملة)، وبعده من
   أسئلة المقطع نفسها. لو الدرس مفيهوش جملة كاملة، النمطين ما يظهروش خالص —
   مفيش جمل مخترعة. */
function lsModeSentence(u, L) {
  const found = [];
  function take(pair) {
    if (!pair) return;
    const q = String(pair[0] || '').trim();
    const a = String(pair[1] || '').trim();
    if (a.split(/\s+/).filter(Boolean).length < 4) return;
    if (!/[A-Za-z]/.test(a)) return;
    found.push({ q: q, a: a, d: (pair[2] || []).slice() });
  }
  /* بعض المصادر جاية [الجملة الإنجليزية، المعنى] — بناخد العنصر الأول كإجابة. */
  function takeAnswer(pair) {
    if (!pair) return;
    const a = String(pair[0] || '').trim();
    if (a.split(/\s+/).filter(Boolean).length < 4) return;
    if (!/[A-Za-z]/.test(a)) return;
    found.push({ q: '', a: a, d: [] });
  }
  const qm = window.__lsQMap && window.__lsQMap[u];
  if (qm && qm.q && qm.q.length) qm.q.forEach(take);
  if (!found.length && L) {
    if (L.q && L.q.length) L.q.forEach(take);
    /* دروس المسار البريطاني أسئلتها في المهام (mcq) مش في L.q — بناخد السؤال
       والإجابة الصح منه، وبعده أزواج المطابقة. */
    if (!found.length && L.after) {
      L.after.forEach(function (t) {
        if (t && t.kind === 'mcq' && t.items) t.items.forEach(take);
      });
    }
    if (!found.length && L.after) {
      L.after.forEach(function (t) {
        if (t && t.kind === 'match' && t.pairs) t.pairs.forEach(takeAnswer);
      });
    }
    /* آخر مصدر: أزواج كلمات المقطع (vocab pairs) — أحسن من إن النمط يختفي. */
    if (!found.length && L.prep && L.prep.pairs) L.prep.pairs.forEach(takeAnswer);
  }
  return found[0] || null;
}
/* المحرّك (js/match-game.js) مش مضمون إنه متحمّل لحظة بناء الدرس — الصفحات
   بتحمّله defer/عند الطلب. فالكارت بيتبني عادي، والتمرين بيركب أول ما المحرّك
   يبقى موجود (بنحمّله إحنا لو لزم). */
function engReady() { return !!(window.engBuild && window.engDictation); }
function engLoad(cb) {
  if (engReady()) { cb(true); return; }
  var fired = false;
  function go() { if (fired) return; fired = true; cb(engReady()); }
  var s = document.createElement('script');
  s.src = 'js/match-game.js?late=' + Date.now();
  s.async = true;
  s.onload = go;
  s.onerror = go;
  document.head.appendChild(s);
  setTimeout(go, 6000);
}
/* التمرين بيفتح لوحده. السكيلتون ده بس للحظة التحميل — مفيش زرار في الحالة العادية. */
function engSkeleton(box) {
  box.innerHTML = '<div class="lsm-skel" dir="rtl"><span class="lsm-spin" aria-hidden="true"></span>'
    + '<p>بنجهّز التمرين…</p></div>';
}
function engFail(box, pair) {
  box.innerHTML = '';
  var p = document.createElement('p'); p.className = 'lsm-fail';
  p.textContent = 'تعذّر تحميل التمرين — حاول تحدّث الصفحة.';
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'lsm-check'; b.textContent = 'إعادة المحاولة';
  b.addEventListener('click', function () {
    engSkeleton(box);
    engLoad(function (ok) { if (ok) engMount(box, pair); else engFail(box, pair); });
  });
  box.append(p, b);
}
function engMount(box, pair) {
  if (box.dataset.mounted === '1') return;
  box.dataset.mounted = '1';
  box.replaceChildren();
  box.appendChild(window.engBuild({
    prompt: pair.q,
    answer: pair.a,
    hint: 'دوس على الكلمات بالترتيب. الفراغ رقم ١ على الشمال.'
  }));
  box.appendChild(window.engDictation(pair.a));
  var dist = (pair.d || []).filter(function (x) { return String(x || '').trim(); });
  /* نفس الجملة بنمطين سماع: اختيار من متعدد، واختار كلمات سمعتها.
     الاتنين بيقروا الجملة بصوت المتصفح — مفيش اعتماد على ملف المقطع. */
  if (dist.length && window.engListenMcq) {
    var opts = [pair.a].concat(dist.slice(0, 2));
    for (var i = opts.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
    }
    box.appendChild(window.engListenMcq({
      title: 'اسمع واختار',
      question: pair.q || 'اختار الإجابة الصح',
      options: opts,
      correct: opts.indexOf(pair.a),
      audio: pair.q || pair.a
    }));
  }
  if (window.engPickWords) {
    var words = pair.a.split(/\s+/).filter(function (w) { return /[A-Za-z]/.test(w); });
    if (words.length >= 4) {
      var need = 3;
      var correctWords = words.slice(0, need);
      var pool = dist.join(' ').split(/\s+/).map(function (w) { return w.replace(/[^A-Za-z']/g, ''); })
        .filter(function (w) { return w && correctWords.indexOf(w) < 0; });
      var bank = correctWords.concat(pool.slice(0, need));
      if (bank.length >= 5) {
        box.appendChild(window.engPickWords({
          question: 'اختار ' + need + ' كلمات سمعتها في الجملة',
          words: bank, need: need, correct: correctWords, audio: pair.a
        }));
      }
    }
  }
}
function ukModeBlock(u, L) {
  const pair = lsModeSentence(u, L);
  if (!pair) return null;
  const box = document.createElement('div'); box.className = 'ls-modebox';
  engSkeleton(box);
  engLoad(function (ok) { if (ok) engMount(box, pair); else engFail(box, pair); });
  return box;
}
function ukLesson(x){
  const L = UK_LESSONS[x.u];
  let mSeq = 0, tSeq = 0;
  const wrap = document.createElement('div'); wrap.className = 'ls-lesson';
  wrap.appendChild(lpTop({ series: 'الاستماع البريطاني', level: (L.level || x.lv) || '' }));
  wrap.appendChild(lpHead({
    iconTitle: x.t || '',
    ar: lsArTitle(x.t) || cleanLsTitle(x.t) || '',
    en: lsArTitle(x.t) ? cleanLsTitle(x.t) : '',
    desc: 'اسمع المقطع، اتعلّم الكلمات، وبعدها جرّب المهمة.',
    words: (L.p || []).length,
    qs: (L.q || []).length,
    mins: (typeof x.d === 'number' && x.d > 0) ? x.d : 4
  }));

  let pbtn = null, hint = null;

  if (!L.prep) {
    const s0 = lsStep(1, 'اسمع');
    const h0 = document.createElement('p'); h0.className = 'ls-hint'; h0.textContent = 'دوس تشغيل واسمع المقطع مرة واحدة.';
    const pl0 = document.createElement('div'); pl0.className = 'ls-player';
    const au0 = document.createElement('audio');
    au0.className = 'ls-audio'; au0.controls = true; au0.preload = 'none'; au0.dir = 'ltr'; au0.hidden = true;
    const b0 = document.createElement('button'); b0.type = 'button'; b0.className = 'ls-play';
    b0.textContent = lsGuest ? 'سجّل دخول عشان تسمع المقطع' : 'شغّل المقطع';
    b0.addEventListener('click', function () {
      if (lsGuest) { location.href = 'login.html'; return; }
      if (L.track === 'us') lsPlay(x.u, au0, b0); else lsPlayUk(x.u, au0, b0);
    });
    pl0.append(b0, au0);
    s0.append(h0, pl0);
    const s1b = lsStep(2, 'بعد ما تسمع');
    L.after.forEach(function (task) {
      const h = document.createElement('p'); h.className = 'ls-hint'; h.textContent = task.hint;
      s1b.appendChild(h);
      if (task.kind === 'order') s1b.appendChild(ukOrder(task, 'o' + (tSeq++) + ':' + x.u));
      else if (task.kind === 'group') s1b.appendChild(ukGroup(task.items, task.groups, function () {}, 'g' + (tSeq++) + ':' + x.u));
      else if (task.kind === 'match') s1b.append(lsQuiz(task.pairs, { hint: 'المعنى الصح للجملة:' }));
      else if (task.kind === 'mcq') {
        const sc = document.createElement('p'); sc.className = 'ls-score';
        let done = 0, right = 0;
        task.items.forEach(function (q, i) {
          const item = document.createElement('div'); item.className = 'ls-q';
          const p2 = document.createElement('p'); p2.className = 'ls-qq'; p2.dir = 'ltr';
          p2.textContent = (i + 1) + '. ' + q[0];
          item.appendChild(p2);
          const opts = document.createElement('div'); opts.className = 'ls-opts';
          lsShuffle([q[1]].concat(q[2] || [])).forEach(function (text) {
            const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'ls-opt'; b2.dir = 'ltr'; b2.textContent = text;
            b2.addEventListener('click', function () {
              if (item.dataset.done) return;
              item.dataset.done = '1';
              Array.prototype.forEach.call(opts.children, function (o) { o.disabled = true; if (o.textContent === q[1]) o.classList.add('ok'); });
              if (text !== q[1]) b2.classList.add('bad'); else right++;
              done++;
              sc.textContent = 'جاوبت ' + done + ' من ' + task.items.length + ' · صح ' + right + '.';
              lsAnsSet('uq' + i + ':' + x.u, text);
            });
            opts.appendChild(b2);
          });
          item.appendChild(opts);
          const savedB = lsAnsGet('uq' + i + ':' + x.u);
          if (savedB) { Array.prototype.forEach.call(opts.children, function (o) { if (o.textContent === savedB) o.click(); }); }
          s1b.appendChild(item);
        });
        s1b.appendChild(sc);
      }
    });
    /* نفس نمط «ابنِ الجملة واسمعها» في الدروس اللي من غير كلمات تمهيدية —
       الدروس دي بتخرج من هنا بدري، فكانت بتخلو من النمط. */
    const modeBox0 = ukModeBlock(x.u, L);
    const parts0 = [s0, s1b];
    if (modeBox0) {
      const sM0 = lsStep(3, 'ابنِ الجملة واسمعها');
      const mh0 = document.createElement('p'); mh0.className = 'ls-hint';
      mh0.textContent = 'جملة من المقطع: رتّب كلماتها بالترتيب، وبعدها اسمعها واكتبها.';
      sM0.append(mh0, modeBox0);
      parts0.push(sM0);
    }
    const cr0 = document.createElement('p'); cr0.className = 'ls-credit'; cr0.textContent = L.credit;
    parts0.push(cr0);
    wrap.append.apply(wrap, parts0);
    if (UK_SCRIPTS[x.u]) wrap.appendChild(ukScript(x.u));
    return wrap;
  }

  /* اسمع الأول، وبعدين الكلمات كلمة واحدة في المرة. */
  const s1 = lsStep(1, 'اسمع المقطع');
  hint = document.createElement('p'); hint.className = 'ls-hint';
  hint.textContent = lsGuest ? 'سجّل دخول عشان تسمع المقطع.' : 'دوس تشغيل واسمع المقطع مرة واحدة للفكرة العامة.';
  const player = document.createElement('div'); player.className = 'ls-player';
  const au = document.createElement('audio');
  au.className = 'ls-audio'; au.controls = true; au.preload = 'none'; au.dir = 'ltr'; au.hidden = true;
  pbtn = document.createElement('button');
  pbtn.type = 'button'; pbtn.className = 'ls-play';
  pbtn.textContent = lsGuest ? '🔒 سجّل دخول عشان تسمع المقطع' : '▶ شغّل المقطع';
  pbtn.addEventListener('click', function () {
    if (lsGuest) { location.href = 'login.html'; return; }
    if (L.track === 'us') lsPlay(x.u, au, pbtn); else lsPlayUk(x.u, au, pbtn);
  });
  player.append(pbtn, au);
  s1.append(hint, player);
  if (!UK_AUDIO_READY) {
    const tn = document.createElement('p'); tn.className = 'ls-test-note';
    tn.textContent = 'المقطع الأصلي مش مرفوع على المنصة.';
    s1.appendChild(tn);
  }

  const s2 = lsStep(2, 'كلمات المقطع');
  const h1 = document.createElement('p'); h1.className = 'ls-hint';
  h1.textContent = L.prep.kind === 'match' ? 'اختار المعنى الصح لكل كلمة.' : L.prep.hint;
  let prepEl;
  if (L.prep.kind === 'match') prepEl = lsQuiz(L.prep.pairs, { hint: 'المعنى الصح للكلمة:' });
  else prepEl = ukGroup(L.prep.items, L.prep.groups, function () {}, 'pg:' + x.u);
  s2.append(h1, prepEl);

  const s3 = lsStep(3, 'بعد ما تسمع');
  L.after.forEach(function (task) {
    const h = document.createElement('p'); h.className = 'ls-hint'; h.textContent = task.hint;
    s3.appendChild(h);
    if (task.kind === 'match') s3.append(lsQuiz(task.pairs, { hint: 'المعنى الصح للجملة:' }));
    else if (task.kind === 'order') s3.appendChild(ukOrder(task, 'o' + (tSeq++) + ':' + x.u));
    else if (task.kind === 'group') s3.appendChild(ukGroup(task.items, task.groups, function () {}, 'g' + (tSeq++) + ':' + x.u));
    else if (task.kind === 'mcq') {
      const sc = document.createElement('p'); sc.className = 'ls-score';
      let done = 0, right = 0;
      task.items.forEach(function (q, i) {
        const item = document.createElement('div'); item.className = 'ls-q';
        const p = document.createElement('p'); p.className = 'ls-qq'; p.dir = 'ltr';
        p.textContent = (i + 1) + '. ' + q[0];
        item.appendChild(p);
        const opts = document.createElement('div'); opts.className = 'ls-opts';
        lsShuffle([q[1]].concat(q[2] || [])).forEach(function (text) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'ls-opt'; b.dir = 'ltr'; b.textContent = text;
          b.addEventListener('click', function () {
            if (item.dataset.done) return;
            item.dataset.done = '1';
            Array.prototype.forEach.call(opts.children, function (o) { o.disabled = true; if (o.textContent === q[1]) o.classList.add('ok'); });
            if (text !== q[1]) b.classList.add('bad'); else right++;
            done++;
            sc.textContent = 'جاوبت ' + done + ' من ' + task.items.length + ' · صح ' + right + '.';
          });
          opts.appendChild(b);
        });
        item.appendChild(opts);
        s3.appendChild(item);
      });
      s3.appendChild(sc);
    }
  });

  /* خطوة زيادة بالنمطين الجداد — بتبان بس لما يكون في جملة حقيقية للمقطع. */
  const modeBox = ukModeBlock(x.u, L);
  let sModes = null;
  if (modeBox) {
    sModes = lsStep(4, 'ابنِ الجملة واسمعها');
    const mh = document.createElement('p'); mh.className = 'ls-hint';
    mh.textContent = 'جملة من المقطع: رتّب كلماتها بالترتيب، وبعدها اسمعها واكتبها.';
    sModes.append(mh, modeBox);
  }

  const cr = document.createElement('p'); cr.className = 'ls-credit'; cr.textContent = L.credit;
  const sShadow = lsStep(modeBox ? 5 : 4, 'كرر بعد المتحدث');
  const shHint = document.createElement('p'); shHint.className = 'ls-hint';
  shHint.textContent = 'جملة جملة: اسمع الأصل، سجّل صوتك، واسمع نفسك جنبه. مفيش تقييم نطق آلي — المهم إنك تكرر كل الجمل.';
  sShadow.append(shHint, lsShadowBlock(x.u, lsSentences(x.u, L)));
  const parts = [s1, s2, s3];
  if (modeBox) parts.push(sModes);
  parts.push(sShadow, cr);
  wrap.append.apply(wrap, parts);
  if (UK_SCRIPTS[x.u]) wrap.appendChild(ukScript(x.u));
  return wrap;
}
function isEnUi(){ try { var st = localStorage.getItem('site-language'); if (st === 'en' || st === 'ar') return st === 'en'; } catch (e) {} return /^en/i.test(document.documentElement.lang || 'en'); }
function ukCards(level){
  /* نفس كارت المسار الأمريكي بالحرف (نفس .ls-card و.ls-grid و.ls-open):
     رقم في مربع + عنوان عربي وتحته الإنجليزي + سطر المعلومة + سهم، والضغط
     بيفتح الدرس جوه الكارت. قبل كده البريطاني كان لستة صفوف بشريط وزر
     تشغيل منفصل، فالمسارين كانوا شكلين مختلفين لنفس الحاجة. */
  const rows = UK_LISTEN.filter(function (x) { return x.lv === level; });
  const wrap = document.createElement('div'); wrap.className = 'ls-wrap';
  if (!rows.length) {
    const empty = document.createElement('p');
    empty.className = 'ls-lead';
    empty.textContent = 'المستوى ده مفيش فيه مقاطع.';
    wrap.appendChild(empty);
    return wrap;
  }
  const grid = document.createElement('div'); grid.className = 'ls-grid';
  rows.forEach(function (x, i) {
    const card = document.createElement('article'); card.className = 'ls-card'; card.dataset.series = x.u || '';
    /* كارت الدرس بينقّل لصفحة الجزء الأولى بلينك حقيقي (كريم ٣٠ ديسمبر):
       التنقّل حقيقي في نفس التاب، والرابط يشتغل حتى بدون JS. */
    const open = document.createElement('a');
    open.className = 'ls-open';
    open.href = 'course.html?ls=' + encodeURIComponent(x.u || '') + '&part=1#listen';
    open.setAttribute('aria-expanded', 'true');
    const num = document.createElement('span'); num.className = 'ls-num-badge';
    num.textContent = arDigits(i + 1);
    const icon = lsTopicIcon(x.t + ' ' + (lsArTitle(x.t) || ''));
    const col = document.createElement('span'); col.className = 'ls-oc';
    const enTitle = cleanLsTitle(x.t);
    const arTitle = lsArTitle(x.t);
    const name = document.createElement('span'); name.className = 'ls-ot';
    name.textContent = arTitle || enTitle;
    if (arTitle) { name.lang = 'ar'; name.dir = 'rtl'; } else { name.lang = 'en'; name.dir = 'ltr'; }
    col.appendChild(name);
    if (arTitle) {
      const en = document.createElement('span'); en.className = 'ls-oe'; en.lang = 'en'; en.dir = 'ltr';
      en.textContent = enTitle;
      col.appendChild(en);
    }
    const meta = document.createElement('span'); meta.className = 'ls-om';
    const bits = [];
    if (x.d) bits.push(String(x.d));
    const L0 = UK_LESSONS[x.u];
    if (L0 && L0.q && L0.q.length) bits.push(arDigits(L0.q.length) + ' سؤال فهم');
    meta.textContent = bits.join(' · ');
    col.appendChild(meta);
    const arrow = document.createElement('span'); arrow.className = 'ls-arrow';
    arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '←';
    open.append(icon, num, col, arrow);
    card.appendChild(open);

    const body = document.createElement('div'); body.className = 'ls-body'; body.hidden = true;
    const holder = document.createElement('ul'); holder.className = 'ls-parts';
    const li = document.createElement('li'); li.className = 'ls-item';
    if (UK_LESSONS[x.u]) {
      li.appendChild(ukLesson(x));
    } else {
      const au = document.createElement('audio');
      au.className = 'ls-audio'; au.controls = true; au.preload = 'none'; au.dir = 'ltr'; au.hidden = true;
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ls-play';
      btn.textContent = lsGuest ? '🔒 سجّل دخول عشان تسمع المقطع' : '▶ شغّل المقطع';
      btn.addEventListener('click', function () {
        if (lsGuest) { location.href = 'login.html'; return; }
        lsPlayUk(x.u, au, btn);
      });
      li.append(btn, au);
    }
    holder.appendChild(li);
    body.appendChild(holder);
    card.appendChild(body);
    /* مفيش فتح جوه الصفحة: الضغط على الكارت تنقّل حقيقي لصفحة الجزء. */
    grid.appendChild(card);
  });
  wrap.appendChild(grid);
  setTimeout(lsTryOpenFromUrl, 200);
  return wrap;
}
function arDigits(n){ return String(n).replace(/[0-9]/g, function (d) { return '0123456789'[+d]; }); }

/* الجمع بالعربي: 1 تعبير، 2 تعبيرين، 3-10 تعبيرات، 11+ تعبير. */
function exprWord(n){
  n = Number(n) || 0;
  if (isEnUi()) return n === 1 ? '1 expression' : n + ' expressions';
  if (n === 1) return 'تعبير واحد';
  if (n === 2) return 'تعبيرين';
  if (n >= 3 && n <= 10) return arDigits(n) + ' تعبيرات';
  return arDigits(n) + ' تعبير';
}
/* أسماء دروس الاستماع بالعربي — العنوان الكبير في الكارت، والإنجليزي الأصلي
   بيفضل سطر صغير تحته لأن الصوت إنجليزي. المفتاح هو العنوان الإنجليزي بحروف
   صغيرة، فأي فرق في حالة الحروف أو المسافات مش بيكسر المطابقة. */
const LS_AR = {
  "at home": "في البيت",
  "my favorite photographs": "صوري المفضلة",
  "location": "المكان",
  "color": "الألوان",
  "no questions": "من غير أسئلة",
  "short answer": "إجابة قصيرة",
  "telephone call": "مكالمة تليفون",
  "what's a grant?": "إيه هي المنحة؟",
  "i'm busy on friday": "أنا مشغول يوم الجمعة",
  "bless you": "ربنا يعافيك",
  "i don't feel well": "مش حاسس إني كويس",
  "can you help me?": "ممكن تساعدني؟",
  "taking a cab": "ركوب تاكسي",
  "i hate to get up": "مش بحب أصحى بدري",
  "a hot day": "يوم حر",
  "phone out of order": "التليفون عطلان",
  "getting a visa": "استخراج فيزا",
  "employing a new member": "تعيين موظف جديد",
  "a date": "خروجة مع حد",
  "what did you do yesterday?": "عملت إيه امبارح؟",
  "travelling by air": "السفر بالطيارة",
  "at the customs": "في الجمارك",
  "a new baby": "مولود جديد",
  "is english difficult?": "الإنجليزي صعب؟",
  "washing his car": "بيغسل عربيته",
  "at the restaurant": "في المطعم",
  "when's the baby due?": "البيبي هييجي إمتى؟",
  "bus stop": "موقف الأتوبيس",
  "gardening": "شغل الجنينة",
  "a lazy boy": "ولد كسول",
  "can i drive there?": "أقدر أسوق لحد هناك؟",
  "a new dress": "فستان جديد",
  "a picnic": "نزهة",
  "i'm going skiing": "هروح أتزحلق على الجليد",
  "traffic rules": "قواعد المرور",
  "housework": "شغل البيت",
  "oral exams": "امتحانات شفهية",
  "would you call me?": "ممكن تتصل بيّا؟",
  "can i let you know?": "أقولك بعدين؟",
  "on the phone-a less formal call": "على التليفون — مكالمة عادية",
  "a cup of coffee": "فنجان قهوة",
  "how about a drink?": "إيه رأيك في مشروب؟",
  "i have a sore throat": "زوري بيوجعني",
  "on sale": "في تخفيضات",
  "not a cloud in the sky": "السما صافية",
  "cold and windy": "برد وهوا",
  "it's beginning to snow.": "الثلج بدأ ينزل",
  "a house at the shore": "بيت على البحر",
  "a soccer game": "ماتش كورة",
  "not so young": "مش شباب قوي",
  "is she single?": "هي مش متجوزة؟",
  "to buy a birthday present": "شراء هدية عيد ميلاد",
  "telephone": "التليفون",
  "a light eater": "أكله قليل",
  "a nice flat": "شقة حلوة",
  "a request from your boss": "طلب من مديرك",
  "a voicemail message": "رسالة صوتية على التليفون",
  "booking a table": "حجز ترابيزة",
  "business cards": "كروت العمل",
  "finding the library": "الوصول للمكتبة",
  "meeting a new team member": "تعرّف على زميل جديد",
  "meeting other students": "تعرّف على طلبة تانيين",
  "meeting people at a dinner": "تعرّف على ناس في عشاء",
  "ordering in a café": "الطلب في كافيه",
  "organising a group project": "تنظيم مشروع جماعي",
  "shopping for clothes": "شراء هدوم",
  "the first english class": "أول حصة إنجليزي",
  "a morning briefing": "اجتماع الصبح",
  "an invitation to a party": "دعوة لحفلة",
  "changing a meeting time": "تغيير ميعاد اجتماع",
  "changing plans": "تغيير الخطط",
  "facts and figures": "أرقام وإحصاءات",
  "four conversations": "أربع محادثات",
  "instructions for an assignment": "تعليمات واجب",
  "leaving a message": "تسجيل رسالة",
  "missing a class": "غياب عن حصة",
  "transport announcements": "إعلانات المواصلات",
  "understanding an explanation": "فهم شرح",
  "a phone call from a customer": "مكالمة من عميل",
  "a student discussion": "مناقشة بين طلبة",
  "a team meeting about diversity": "اجتماع فريق عن التنوع",
  "a weather forecast": "نشرة جوية",
  "an interview about listening skills": "إنترفيو عن مهارة الاستماع",
  "an introduction to a lecture": "مقدمة محاضرة",
  "arriving late to class": "الوصول متأخر للحصة",
  "at the chemist": "في الصيدلية",
  "chatting about a series": "كلام عن مسلسل",
  "making a decision": "أخذ قرار",
  "meeting an old friend": "مقابلة صديق قديم",
  "work-life balance": "التوازن بين الشغل والحياة"
};

function lsArTitle(t) {
  const k = String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' ');
  return LS_AR[k] || LS_AR[k.replace(/^\d+\s*[-.)]?\s*/, '')] || '';
}
/* عنوان الدرس زي ما هو من المصدر: بنشيل الرقم اللي التصق بأوله («2at home»). */
function cleanLsTitle(t){
  let x = String(t == null ? '' : t).trim();
  const cut = x.replace(/^\s*\d+\s*[-.)]?\s*/, '');
  if (cut) x = cut;
  return x.charAt(0).toUpperCase() + x.slice(1);
}
/* سطر المعلومة تحت عنوان الدرس: كام كلمة وكام سؤال فهم. */
function lsSeriesMeta(s){
  const bits = [];
  if (s.parts.length > 1) bits.push(arDigits(s.parts.length) + ' أجزاء');
  const id = s.parts[0] && s.parts[0].id;
  const f = id != null ? LSF[id] : null;
  /* «✓ مكتمل» اتشالت من سطر الأرقام وبقت شارة في ركن الكارت (كريم 26 ديسمبر). */
  const L = f ? LSLESS[f] : null;
  if (L) {
    let d = {};
    try { d = JSON.parse(lsDecode(L.m) || '{}'); } catch (e) {}
    const v = (d.v || []).length, q = (L.q || []).length;
    if (v) bits.push(arDigits(v) + ' كلمة');
    if (q) bits.push(arDigits(q) + ' سؤال فهم');
  }
  if (!bits.length) bits.push('استماع');
  return bits.join(' · ');
}
/* levelFilter (اختياري): 'A1'..'C2' — بيفلتر الدروس على المستوى المسجّل في
   بيانات الدرس نفسه (LSLESS[file].level). من غير فلتر بيرجع كل الدروس زي الأول. */
function listeningCards(levelFilter){
  const series = new Map();
  const rowsIn = levelFilter
    ? LISTEN.filter(function (row) { const f = LSF[row[0]]; if (!f) return false; return lsLevelOf(row) === levelFilter; })
    : LISTEN;
  rowsIn.forEach(function (row) {
    const title = row[1], part = row[2];
    const key = title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!series.has(key)) series.set(key, { title: title, key: key, parts: [] });
    series.get(key).parts.push({ id: row[0], part: part });
  });
  const list = [...series.values()].map(function (s) {
    /* v1094 — ترقيم الأجزاء كان بييجي من عمود level بعد ما الدروس انتقلت
       للداتابيز، فكل الأجزاء بقت «١». بنرقّمهم بالترتيب حسب معرّف المقطع
       (نفس ترتيب الملف الأصلي)، فالجزء التاني يبقى ٢ فعلًا. */
    s.parts.sort(function (a, b) { return (a.id || 0) - (b.id || 0); });
    s.parts.forEach(function (pp, ii) { pp.part = ii + 1; });
    s.first = Math.min.apply(null, s.parts.map(function (p) { return p.id; }));
    return s;
  }).sort(function (a, b) { return (a.first || 0) - (b.first || 0); });

  const wrap = document.createElement('div'); wrap.className = 'ls-wrap';

  /* كل المقاطع مخفية من اللوحة: حالة فاضية حقيقية، مش رجوع للستين القديمة. */
  if (!series.size) {
    const emptyLead = document.createElement('p');
    emptyLead.className = 'ls-lead';
    const lsEmpty = function (k, fb) { try { const v = window.engText && window.engText(k); return v || fb; } catch (e) { return fb; } };
    emptyLead.textContent = (window.__LS_DB && window.__LS_DB.ok)
      ? lsEmpty('empty.listening.on', 'مفيش مقاطع استماع ظاهرة دلوقتي — كلّم مستر كريم لو محتاجها.')
      : lsEmpty('empty.listening.fail', 'مش قادرين نجيب مقاطع الاستماع دلوقتي. جرّب تحديث الصفحة بعد شوية.');
    wrap.appendChild(emptyLead);
    return wrap;
  }
  /* القايمة القديمة (شريط السلاسل + سطر «اختار درس من القايمة») اتشالت:
     كانت بتكرر نفس الدروس اللي الكروت تحت بتعرضها. الكروت هي الشكل الوحيد. */
  /* شريط السلاسل: قفزة سريعة بدل سكرول طويل. الضغط على سلسلة بيبني دروسها لو
     مابنتتش (عشان القفزة توصل لمكانها الصح) وبعدين ينطّ لها. */
  const bar = document.createElement('div'); bar.className = 'ls-bar';
  bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'سلاسل الاستماع');
  const grid = document.createElement('div'); grid.className = 'ls-grid';
  const chips = [];
  /* v1098 — كل جزء كارت درس مستقل (كريم ٣٠ ديسمبر): «At home» و«At home 2»
     بقوا كروت دروس عادية زي «صوري المفضلة» — أيقونة، رقم الدرس، الاسم، سطر
     «كام كلمة · كام سؤال فهم»، وزرار «ابدأ». */
  const flat = [];
  list.forEach(function (s) { s.parts.forEach(function (p) { flat.push({ s: s, p: p }); }); });
  function firstCardOf(key) {
    for (let k = 0; k < flat.length; k++) { if (flat[k].s.key === key) return grid.children[k]; }
    return null;
  }
  function lsPick(i) {
    const s = list[i];
    const card = s ? firstCardOf(s.key) : null;
    chips.forEach(function (c, k) { c.setAttribute("aria-selected", String(k === i)); });
    if (!card) return;
    card.querySelectorAll(".ls-item").forEach(function (li) {
      const f = li.__lsFill; if (f) { li.__lsFill = null; f(); }
    });
    const root = document.documentElement, prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 8);
    root.style.scrollBehavior = prev;
  }
  list.forEach(function (s, i) {
    const chip = document.createElement("button");
    chip.type = "button"; chip.className = "ls-chip";
    chip.setAttribute("role", "tab"); chip.setAttribute("aria-selected", "false");
    chip.setAttribute("aria-label", s.title + " — " + (s.parts.length > 1 ? arDigits(s.parts.length) + " أجزاء" : "جزء واحد"));
    const nm = document.createElement("span"); nm.dir = "ltr"; nm.lang = "en"; nm.textContent = s.title;
    nm.style.textTransform = "capitalize";
    chip.append(nm);
    if (s.parts.length > 1) {
      const ct = document.createElement("b"); ct.textContent = arDigits(s.parts.length) + " أجزاء";
      chip.append(ct);
    }
    chip.addEventListener("click", function () { lsPick(i); });
    chips.push(chip);
  });
  /* v1100 — شكل كارت الدرس بقى أخف وأوضح (كريم ٣١ ديسمبر): رقم الدرس دايرة
     صغيرة على الشمال، سطر الوصف بقى شرائح صغيرة، وحالة على كل كارت
     (مفتوح / مقفول / خلصت) بألوان مختلفة، وارتفاع أقل عشان يبان ٧ دروس. */
  flat.forEach(function (item, i) {
    const s = item.s, p = item.p, partNo = p.part || 1;
    const file = LSF[p.id];
    const card = document.createElement("article");
    card.className = "ls-card";
    card.dataset.series = s.key || ""; card.dataset.part = String(partNo);
    card.style.cssText = "margin:6px 0;padding:0;border:0;background:transparent";
    const open = document.createElement("a");
    open.className = "ls-open";
    open.href = "course.html?ls=" + encodeURIComponent(s.key || "") + "&part=" + partNo + "#listen";
    open.setAttribute("aria-expanded", "false");
    open.style.cssText = "display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:8px;padding:8px 10px;border-radius:14px;background:var(--surface,#fff);border:1px solid var(--line,#E3EBF1);text-decoration:none;color:inherit;text-align:start";
    const icon = lsTopicIcon(s.title + " " + (lsArTitle(s.title) || ""));
    if (icon && icon.style) { icon.style.width = "28px"; icon.style.height = "28px"; icon.style.borderRadius = "9px"; icon.style.display = "inline-flex"; icon.style.alignItems = "center"; icon.style.justifyContent = "center"; icon.style.background = "#F1F9FB"; icon.style.color = "#0A7C8C"; icon.style.flex = "0 0 auto"; }
    const col = document.createElement("span");
    col.style.cssText = "display:flex;flex-direction:column;gap:1px;min-width:0";
    const enTitle = cleanLsTitle(s.title) + (partNo > 1 ? " " + partNo : "");
    const arTitle = lsArTitle(s.title);
    const name = document.createElement("b");
    name.style.cssText = "font-size:.9rem;font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
    name.textContent = arTitle ? (arTitle + (partNo > 1 ? " " + arDigits(partNo) : "")) : enTitle;
    if (arTitle) { name.lang = "ar"; name.dir = "rtl"; } else { name.lang = "en"; name.dir = "ltr"; }
    col.appendChild(name);
    if (arTitle) { const en = document.createElement("span"); en.style.cssText = "font-size:.64rem;color:#7A8FA1;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"; en.lang = "en"; en.dir = "ltr"; en.textContent = enTitle; col.appendChild(en); }
    const bits = String(lsPartMeta(file) || "").split(" · ").filter(Boolean);
    const chipsRow = document.createElement("span");
    chipsRow.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin-top:2px";
    bits.forEach(function (b) {
      const ch = document.createElement("span");
      ch.style.cssText = "font-size:.62rem;font-weight:700;color:#41586B;background:#F1F7FA;border:1px solid #E4EEF4;border-radius:999px;padding:1px 7px;line-height:1.45";
      ch.textContent = b;
      chipsRow.appendChild(ch);
    });
    col.appendChild(chipsRow);
    let pDone = false;
    try { pDone = !!file && doneSet.has(file); } catch (e) {}
    const num = document.createElement("span");
    num.className = "ls-num-badge";
    num.style.cssText = "width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:.7rem;flex:0 0 auto;background:#EAF7FA;color:#0A7C8C;border:1px solid #D6ECF2";
    num.textContent = arDigits(i + 1);
    num.setAttribute("aria-label", (isEnUi() ? "Lesson " : "الدرس ") + arDigits(i + 1));
    const st = document.createElement("span");
    st.className = "ls-state";
    const locked = card.dataset.locked === "1";
    const stMap = pDone
      ? { t: isEnUi() ? "Done" : "خلصت", bg: "#E8F7EE", fg: "#12784A", bd: "#CDEBDA" }
      : (locked ? { t: isEnUi() ? "Locked" : "مقفول", bg: "#F1F4F7", fg: "#6B7C8C", bd: "#E1E8EE" }
                 : { t: isEnUi() ? "Open" : "مفتوح", bg: "#EAF7FA", fg: "#0A7C8C", bd: "#CFE9F0" });
    st.style.cssText = "font-size:.64rem;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap;background:" + stMap.bg + ";color:" + stMap.fg + ";border:1px solid " + stMap.bd;
    st.textContent = stMap.t;
    open.append(icon, col, num, st);
    card.appendChild(open);
    const body = document.createElement("div"); body.className = "ls-body"; body.hidden = true;
    const ul = document.createElement("ul"); ul.className = "ls-parts";
    const li = lsPlayer(s, p);
    const headRow = li.querySelector(".ls-row"); if (headRow) headRow.remove();
    ul.appendChild(li); body.appendChild(ul); card.appendChild(body);
    card.__lsOpen = function () { lsOpenPart(s, p, li.__fill); };
    open.addEventListener("click", function (e) {
      if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
      e.preventDefault();
      card.__lsOpen();
    });
    grid.appendChild(card);
  });
  /* ملاحظة «مفيش داعي تفتح تليجرام» اتشالت: كريم مش عايز أي ذكر لتليجرام في
     صفحة الاستماع — المقاطع كلها بتشتغل جوه المنصة أصلاً. */
  wrap.appendChild(grid);
  setTimeout(lsTryOpenFromUrl, 200);
  return wrap;
}

/* أدوات الطالب: البطاقات اللي كانت بتترص فوق الكورس (امتحن مستواك، تقرير ولي الأمر،
   شرح صوتي، كلمة اليوم...) بقت في تاب «أدواتي»، وكل بطاقة ليها تاب صغير جوه التاب ده
   عشان الصفحة تفضل نضيفة. البطاقات نفسها بتتنقل زي ما هي، مفيش حاجة بتتبني من جديد. */
const TOOL_LABELS = [
  ['dgl-card','امتحن مستواك'],['ppv-card','تقرير ولي الأمر'],['aex-card','شرح صوتي'],
  ['dw-card','كلمة اليوم'],['rvq-card','مراجعة الأخطاء'],['stq-card','أقل من 10 دقايق'],
  ['rvl-card','المراجعة النهائية'],['ws-card','قصة الأسبوع'],['wl-card','الكتابة'],['gl-card','جرامر']
];
function toolLabel(id, card){
  const hit = TOOL_LABELS.find(function (t) { return t[0] === id; });
  if (hit) return hit[1];
  const b = card.querySelector('b,strong,h2,h3,h4');
  return b ? b.textContent.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '').trim().slice(0, 22) : 'أداة';
}
function showTool(id){
  const pane = PANES.tools; if (!pane) return;
  const box = pane.dyn.querySelector('.tool-box');
  const bar = pane.dyn.querySelector('.tool-tabs');
  if (!box || !bar) return;
  Array.prototype.forEach.call(box.children, function (c) { c.hidden = c.id !== id; });
  Array.prototype.forEach.call(bar.querySelectorAll('.ctab'), function (b) {
    b.setAttribute('aria-selected', String(b.dataset.tool === id));
  });
  try { sessionStorage.setItem('tooltab', id); } catch (e) {}
}
function hasSession(){
  try {
    const s = JSON.parse(localStorage.getItem('sb-muylazfwejossqxfxgis-auth-token') || 'null');
    return !!(s && s.access_token);
  } catch (e) { return false; }
}
function dockTools(){
  const pane = PANES.tools;
  const app = document.getElementById('app');
  if (!app) return;
  const loose = Array.prototype.filter.call(app.children, function (n) {
    return n.classList && n.classList.contains('card') && n.id && !n.closest('.cpane') &&
      TOOL_LABELS.some(function (t) { return t[0] === n.id; });
  });
  /* A visitor has no أدواتي pane, so these cards used to stay stacked above the
     grade title and push the units thousands of pixels down. Hide them instead. */
  if (!hasSession()) { loose.forEach(function (card) { card.hidden = true; }); return; }
  /* Cards hidden before sign-in must become visible when the session appears
     without requiring a full page reload. */
  loose.forEach(function (card) { card.hidden = false; });
  if (!pane || !pane.dyn) return;
  let bar = pane.dyn.querySelector('.tool-tabs');
  let box = pane.dyn.querySelector('.tool-box');
  if (!bar || !box) {
    bar = document.createElement('div');
    bar.className = 'ctabs tidy tool-tabs';
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'أدواتي');
    box = document.createElement('div');
    box.className = 'tool-box';
    pane.dyn.replaceChildren(bar, box);
  }
  /* كارت واحد لكل id في الصندوق: القايمة ممكن تحتوي على نسخ اتشالت من
     الصفحة أصلاً، وكانت بترجع تتحط في الصندوق بعد ما تتشال. */
  const docked = {};
  loose.forEach(function (card) {
    if (!card.isConnected) return;
    if (docked[card.id]) return;
    docked[card.id] = 1;
    if (card.parentNode === box) return;
    /* شبكة أمان: كارت واحد بس لكل id، مهما كان اللوب اللي عمل الزيادة.
       بنشيل أي نسخة تانية بنفس الـ id قبل ما نحط الكارت في الصندوق. */
    try {
      Array.prototype.slice.call(document.querySelectorAll('[id="' + CSS.escape(card.id) + '"]')).forEach(function (dup) {
        if (dup !== card) dup.remove();
      });
    } catch (e) {}
    if (!bar.querySelector('[data-tool="' + card.id + '"]')) {
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'ctab'; chip.dataset.tool = card.id;
      chip.setAttribute('role', 'tab'); chip.setAttribute('aria-selected', 'false');
      chip.textContent = toolLabel(card.id, card);
      chip.addEventListener('click', function () { showTool(card.id); });
      bar.appendChild(chip);
    }
    box.appendChild(card);
  });
  /* شبكة أمان أخيرة: لو الصندوق فيه أكتر من كارت بنفس الـ id من قبل،
     بيفضل واحد بس. */
  (function () {
    const seen = {};
    Array.prototype.slice.call(box.children).forEach(function (c) {
      if (!c.id) return;
      if (seen[c.id]) { c.remove(); return; }
      seen[c.id] = 1;
    });
  })();
  if (!box.children.length) return;
  if (!box.dataset.picked) {
    box.dataset.picked = '1';
    let first = box.children[0].id;
    try { const saved = sessionStorage.getItem('tooltab'); if (saved && box.querySelector('#' + CSS.escape(saved))) first = saved; } catch (e) {}
    showTool(first);
  } else {
    const sel = bar.querySelector('.ctab[aria-selected="true"]');
    showTool(sel ? sel.dataset.tool : box.children[0].id);
  }
}
if (window.engOnChange) window.engOnChange(dockTools); else dockTools();

/* فيه بلوكات بتكتب «جارٍ التحميل...» وبتمسحها لما البيانات توصل. لو البيانات
   مجتش خالص (خطأ شبكة، صف مش معروف، جدول فاضي) السطر بيفضل يدور للأبد.
   بعد ما الصفحة تستقر بنستبدله بسطر صريح — أي بلوك بيوصل بعده بيمسحه ويكتب
   بياناته عادي، فمفيش خطر إنه يغطي على حاجة حقيقية. */
function settlePlaceholders(){
  var nodes = document.querySelectorAll('.exam-muted, .pane-empty, #app, main p, section p, div p');
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    if (n.children.length) continue;
    var t = (n.textContent || '').trim();
    if (t !== 'جارٍ التحميل...' && t !== 'جاري التحميل…' && t !== 'جارٍ التحميل…' && t !== 'جاري التحميل...') continue;
    if (n.closest('[hidden]')) continue;
    n.textContent = 'بنجهّز الدروس… استنى لحظة، ولو فضلت كده اعمل تحديث للصفحة.';
  }
}
setTimeout(settlePlaceholders, 15000);
setTimeout(settlePlaceholders, 35000);
setTimeout(dockTools, 300);

/* مهارات اللغة ← استماع: مقاطع القناة بتظهر جوه صفحة المهارة نفسها. */
function showListening(){
  const mount = document.createElement('div');
  show(
    h('a',{class:'back',href:'#skills'},'مهارات اللغة'),
    h('h1',{},'الاستماع'),
    h('p',{class:'sub'},'60 مقطع قصير، من الأسهل للأصعب زي ما اتنشروا.'),
    mount
  );
  /* بيانات الدروس ملف لوحده، بيتحمّل هنا أول مرة بس. لو اتفتحت تاني خلاص في الميموري. */
  const note = h('p',{class:'ls-lead'},'بنحمّل الدروس…');
  mount.appendChild(note);
  /* v1022 (كريم ٣٠ ديسمبر — نت ضعيف): الصفحة كانت تفضل فاضية لحد ما البيانات توصل.
     بنرسم سكيلتون فورًا، ولو فيه آخر نسخة محفوظة من القايمة بنعرضها قبل ما النت يرد. */
  const skel = document.createElement('div'); skel.className = 'ls-skel';
  for (let si = 0; si < 6; si++) { const sc = document.createElement('div'); sc.className = 'ls-skel-card'; skel.appendChild(sc); }
  mount.appendChild(skel);
  try {
    const savedCards = localStorage.getItem('lsListCache');
    if (savedCards && window.DOMParser) {
      const parsed = new DOMParser().parseFromString('<div id="lsc">' + savedCards + '</div>', 'text/html');
      const box = parsed.getElementById('lsc');
      if (box && box.children.length) {
        note.textContent = 'بنحدّث الدروس…';
        const old = document.importNode(box, true);
        mount.replaceChildren(note, old);
      }
    }
  } catch (e) {}
  lsLoadData().then(function () {
    if (!mount.isConnected) return;
    const cards = listeningCards();
    mount.replaceChildren(cards);
    try {
      const wrap = document.createElement('div');
      wrap.appendChild(cards.cloneNode(true));
      const html = wrap.innerHTML;
      if (html && html.length < 120000) localStorage.setItem('lsListCache', html);
    } catch (e) {}
  }).catch(function () {
    if (!mount.isConnected) return;
    /* الطلب اتأخر عن السقف بس وصل بعدها: البيانات موجودة، بنرسم على طول بدل رسالة خطأ. */
    if (lsUseData()) { mount.replaceChildren(listeningCards()); return; }
    const p = h('p',{class:'ls-lead'},'الدروس مش راضية تتحمّل. اتأكد من النت وجرّب تاني.');
    const b = h('button',{type:'button',class:'btn'},'جرّب تاني');
    b.addEventListener('click', function () {
      p.textContent = 'بنحمّل الدروس…';
      lsLoadData().then(function () { if (mount.isConnected) mount.replaceChildren(listeningCards()); })
        .catch(function () { p.textContent = 'مش شغالة. جرّب تحديث الصفحة.'; });
    });
    mount.replaceChildren(p, b);
  });
}


/* ---- مهارات اللغة ← كلمات وتعبيرات ----
   شورتس أ/ كريم على يوتيوب: إيديومز ونطق واختصارات وكلمات بتتقال كل يوم،
   متجمّعة على ثيمات مش على تاريخ النشر. المقطع بيفتح جوه المنصة في مشغّل 9:16
   (youtube-nocookie) فوق الصفحة، من غير ما الطالب يسيب المنصة.
   مفيش أقفال ولا امتحانات ولا تسلسل: المقاطع مفتوحة لكل الصفوف من غير اشتراك.
   العنصر الرابع في أي مقطع اختياري: 'ar' لما العنوان الأساسي عربي. */
/* التعبيرات بقت في js/idioms.js — بيانات بس، وإضافة تعبير جديد سطر واحد هناك. */
/* التعبيرات بتوصل مع الباندل المتأخر (js/idioms.js)، والملف ده بيشتغل قبلها،
   فلو خدنا نسخة وقت التحميل العدد بيفضل صفر والكارت بيبان من غير رقم.
   بنخلي المصفوفة واحدة وبنعبّيها أول ما التعبيرات توصل. */
const IDIOMS = [];
function syncIdioms(){
  var g = window.ENG_IDIOMS || [];
  if (!g.length) return false;
  IDIOMS.length = 0;
  for (var i = 0; i < g.length; i++) IDIOMS.push(g[i]);
  return true;
}
syncIdioms();
function idiomCount(){ return IDIOMS.reduce(function (n, g) { return n + (g.rows ? g.rows.length : 0); }, 0); }
/* v1078 — كل تعبير صفحة لوحده (كريم ٣٠ ديسمبر): ?idiom=<التعبير>.
   الكارت بقى لينك لصفحة فيها الفيديو والمعنى والسؤال والجملة الناقصة،
   زي صفحة الجزء: لينك حقيقي، والرجوع بيرجّع القايمة زي ما كانت. */
function idiomKeyOf(r){ return String(r[1] || '').trim(); }
function idiomFind(key){
  var k = String(key || '').trim().toLowerCase();
  if (!k) return null;
  for (var i = 0; i < IDIOMS.length; i++) {
    var rows = (IDIOMS[i] && IDIOMS[i].rows) || [];
    for (var j = 0; j < rows.length; j++) {
      if (String(rows[j][1] || '').trim().toLowerCase() === k) return rows[j];
    }
  }
  return null;
}
function openIdiomPage(r){
  if (!r) return null;
  var base = location.href.split('#')[0].replace(/([?&])idiom=[^&]*&?/, '$1').replace(/[?&]$/, '') + (location.hash || '');
  try { history.replaceState(null, '', '?idiom=' + encodeURIComponent(idiomKeyOf(r)) + (location.hash || '')); } catch (e) {}
  document.querySelectorAll('.ls-partpage').forEach(function (e) { try { e.remove(); } catch (x) {} });
  var ov = lsPartPage(idiomKeyOf(r), function (body) {
    var card = idiomCard(r);
    card.style.cssText += ';max-width:520px;width:100%;margin:0 auto;display:block';
    var th = card.querySelector('.id-thumb');
    if (th) { th.style.height = '200px'; th.style.minHeight = '0'; th.style.maxHeight = '200px'; }
    var thImg = card.querySelector('.id-thumb img');
    if (thImg) { thImg.style.width = '100%'; thImg.style.height = '100%'; thImg.style.objectFit = 'cover'; }
    body.appendChild(card);
  }, function () { try { history.replaceState(null, '', base); } catch (e) {} });
  var bar = ov.querySelector('.ls-ppbar');
  if (bar) {
    bar.style.cssText = 'align-items:center;gap:10px;padding:12px 14px;position:sticky;top:0;background:var(--surface,#fff);z-index:2;border-bottom:1px solid var(--line,#e3ebf1)';
    try { bar.style.setProperty('display', 'flex', 'important'); } catch (e) { bar.style.display = 'flex'; }
  }
  var lvc = ov.querySelector('.lp-lvl');
  if (lvc) lvc.style.display = 'none';
  return ov;
}
function tryOpenIdiomFromUrl(n){
  n = (n == null) ? 40 : n;
  var k = null;
  try { k = new URLSearchParams(location.search).get('idiom'); } catch (e) { return; }
  if (!k) return;
  syncIdioms();
  var r = idiomFind(k);
  if (r) { openIdiomPage(r); return; }
  if (n > 0) setTimeout(function () { tryOpenIdiomFromUrl(n - 1); }, 300);
}
document.addEventListener('eng-idioms-ready', function () {
  if (!syncIdioms()) return;
  try { var h = location.hash.slice(1); if (h.indexOf('level-') === 0 || h.indexOf('accent-') === 0 || h === 'idioms') route(); } catch (e) {}
});
/* مشغّل الشورت: طبقة فوق الصفحة بمقاس 9:16، بيتقفل بـ Esc أو بالضغط برّه.
   المقطع بيتشال من الصفحة عند القفل، فالصوت بيقف على طول. */
let idModalEl = null, idModalReturn = null;
function idModal(){
  if (idModalEl) return idModalEl;
  const ov = document.createElement('div');
  ov.className = 'id-modal'; ov.id = 'id-modal'; ov.hidden = true;
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  const box = document.createElement('div'); box.className = 'id-modal-in';
  const top = document.createElement('div'); top.className = 'id-modal-top';
  const ttl = document.createElement('b'); ttl.className = 'id-modal-title';
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'id-close';
  close.setAttribute('aria-label', 'اقفل الفيديو'); close.textContent = '✕';
  top.append(ttl, close);
  const fr = document.createElement('div'); fr.className = 'id-modal-frame';
  const yt = document.createElement('a');
  yt.className = 'id-yt2'; yt.target = '_blank'; yt.rel = 'noopener noreferrer';
  yt.textContent = 'افتحه على يوتيوب ↗';
  box.append(top, fr, yt); ov.appendChild(box); document.body.appendChild(ov);
  ov.addEventListener('click', function (e) { if (e.target === ov || e.target === close) closeIdVideo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) closeIdVideo(); });
  idModalEl = { ov: ov, frame: fr, title: ttl, yt: yt, close: close };
  return idModalEl;
}
function closeIdVideo(){
  if (!idModalEl || idModalEl.ov.hidden) return;
  idModalEl.ov.hidden = true;
  idModalEl.frame.replaceChildren();
  document.documentElement.classList.remove('id-modal-open');
  if (idModalReturn && idModalReturn.focus) { try { idModalReturn.focus(); } catch (e) {} }
  idModalReturn = null;
}
function openIdVideo(id, title, from){
  const m = idModal();
  m.title.textContent = title;
  m.yt.href = 'https://www.youtube.com/shorts/' + id;
  const f = document.createElement('iframe');
  f.className = 'id-frame';
  f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0&playsinline=1&autoplay=1';
  f.title = title;
  f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
  f.setAttribute('allowfullscreen', '');
  m.frame.replaceChildren(f);
  m.ov.hidden = false;
  document.documentElement.classList.add('id-modal-open');
  idModalReturn = from || null;
  try { m.close.focus(); } catch (e) {}
}
function idiomCard(r){
  const id = r[0], main = r[1], sub = r[2], isAr = r[3] === 'ar';
  const card = document.createElement('article'); card.className = 'id-card';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'id-thumb';
  /* تعبير من غير فيديو (اتضاف من كلمات الدروس): مفيش صورة تشغيل، الكارت بيعرض الدرس بس. */
  if (!id) btn.style.display = 'none';
  btn.setAttribute('aria-label', 'شغّل المقطع: ' + main);
  const img = document.createElement('img');
  img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
  /* مش كل مقطع عنده oardefault: فيه مقاطع oar2 بس. بننزل في السلسلة لحد ما صورة تفتح. */
  const SHOTS = ['oar2', 'oardefault', 'hqdefault'];
  let shot = 0;
  img.addEventListener('error', function () {
    shot += 1;
    if (shot < SHOTS.length) img.src = 'https://i.ytimg.com/vi/' + id + '/' + SHOTS[shot] + '.jpg';
  });
  if (id) img.src = 'https://i.ytimg.com/vi/' + id + '/' + SHOTS[0] + '.jpg';
  const play = document.createElement('span');
  play.className = 'id-play'; play.setAttribute('aria-hidden', 'true'); play.textContent = '▶';
  btn.append(img, play);
  const meta = document.createElement('div'); meta.className = 'id-meta';
  const b = document.createElement('b');
  b.lang = isAr ? 'ar' : 'en'; b.dir = isAr ? 'rtl' : 'ltr'; b.textContent = main;
  const sp = document.createElement('span');
  sp.dir = 'auto'; sp.textContent = sub;
  /* v1078 — عنوان التعبير لينك لصفحته (?idiom=...)، والضغط العادي بيفتحها في
     نفس الصفحة من غير إعادة تحميل؛ ctrl/cmd بيفتحوها في تاب جديد. */
  const head = document.createElement('a');
  head.className = 'id-open';
  head.href = '?idiom=' + encodeURIComponent(String(main || ''));
  head.style.cssText = 'display:block;text-decoration:none;color:inherit';
  head.appendChild(b);
  head.addEventListener('click', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button === 1) return;
    ev.preventDefault();
    openIdiomPage(r);
  });
  meta.append(head, sp);
  btn.addEventListener('click', function () {
    /* الزائر بيشوف العناوين والصور، والتشغيل بعد تسجيل الدخول — زي الاستماع. */
    if (lsGuest) {
      if (!meta.querySelector('.id-lock')) {
        const a = document.createElement('a');
        a.className = 'id-lock'; a.href = 'login.html';
        a.textContent = '🔒 سجّل دخول عشان تشغّل المقطع';
        meta.appendChild(a);
      }
      return;
    }
    if (id) openIdVideo(id, main, btn);
  });
  /* الدرس نفسه: معنى بالإنجليزي، سؤال اختيار، وجملة ناقصة — كله جوه الكارت. */
  let les = null;
  if (r[4]) {
    les = document.createElement('div');
    les.style.cssText = 'display:grid;gap:8px;padding:10px 12px 12px;border-top:1px solid var(--line);text-align:right;grid-template-columns:minmax(0,1fr);min-width:0';
    const mean = document.createElement('p');
    mean.dir = 'ltr'; mean.lang = 'en';
    mean.style.cssText = 'margin:0;font-size:.86rem;line-height:1.6;color:var(--text);text-align:left;width:100%;max-width:100%;overflow-wrap:anywhere';
    mean.textContent = r[4];
    les.appendChild(mean);
    const qs = document.createElement('p');
    qs.dir = 'ltr'; qs.lang = 'en';
    qs.style.cssText = 'margin:0;font-size:.86rem;font-weight:700;line-height:1.55;color:var(--text);text-align:left;width:100%;max-width:100%;overflow-wrap:anywhere';
    qs.textContent = r[5];
    les.appendChild(qs);
    const opts = document.createElement('div');
    opts.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;min-width:0';
    const note = document.createElement('span');
    note.style.cssText = 'font-size:.78rem;font-weight:700;min-height:1em';
    (r[6] || []).forEach(function (o, oi) {
      const ob = document.createElement('button');
      ob.type = 'button';
      ob.dir = 'ltr'; ob.lang = 'en';
      ob.style.cssText = 'padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--text);font:inherit;font-size:.82rem;cursor:pointer';
      ob.textContent = o;
      ob.addEventListener('click', function () {
        const right = oi === r[7];
        note.textContent = right ? '✓ صح' : '✗ جرّب تاني';
        note.style.color = right ? '#0A93A6' : '#C0392B';
        ob.style.borderColor = right ? '#0A93A6' : '#C0392B';
      });
      opts.appendChild(ob);
    });
    les.appendChild(opts);
    const gap = document.createElement('div');
    gap.style.cssText = 'display:flex;gap:6px;align-items:center;min-width:0';
    const gi = document.createElement('input');
    gi.type = 'text'; gi.dir = 'ltr'; gi.lang = 'en';
    gi.placeholder = 'اكتب التعبير هنا';
    gi.setAttribute('aria-label', 'كمّل الجملة الناقصة');
    gi.style.cssText = 'flex:1;min-width:0;padding:7px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);font:inherit;font-size:.84rem';
    const gb = document.createElement('button');
    gb.type = 'button'; gb.textContent = 'تحقّق';
    gb.style.cssText = 'padding:7px 12px;border:0;border-radius:10px;background:var(--accent);color:#fff;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer';
    const gn = document.createElement('span');
    gn.style.cssText = 'font-size:.78rem;font-weight:700';
    /* الحالة بتتفضّى أول ما الطالب يعدّل الإجابة، ومفيش علامة سايبة من غير كلام. */
    gi.addEventListener('input', function () { gn.textContent = ''; });
    gb.addEventListener('click', function () {
      const ok = String(gi.value || '').trim().toLowerCase().replace(/\s+/g, ' ') === String(r[9] || '').toLowerCase();
      gn.textContent = ok ? '✓ صح' : '✗ غلط، جرّب تاني';
      gn.style.color = ok ? '#0A93A6' : '#C0392B';
    });
    gap.append(gi, gb, gn);
    const gt = document.createElement('p');
    gt.dir = 'ltr'; gt.lang = 'en';
    gt.style.cssText = 'margin:0;font-size:.8rem;color:var(--muted);text-align:left;width:100%;max-width:100%;overflow-wrap:anywhere';
    gt.textContent = r[8];
    les.append(gt, gap, note);
  }
  /* الصورة والعنوان فوق، والدرس تحته — مش العكس. */
  card.append(btn, meta);
  if (les) card.appendChild(les);
  return card;
}
/* كلمات وتعبيرات: كل الإيديومز في مكان واحد، ببحث وفلتر مستوى وترتيب
   (بالموضوع أو أبجدي). الكارت فيه المقطع والمعنى، والضغط بيشغّل الفيديو هنا. */
function showIdioms(){
  const wrap = document.createElement('div'); wrap.className = 'id-wrap';
  const st = { q: '' };

  const lead = document.createElement('p'); lead.className = 'id-lead';
  wrap.appendChild(lead);

  /* شريط الأدوات: بحث بس — التعبيرات متجمعة بمجموعات موضوع، من غير فلتر مستويات. */
  const tools = document.createElement('div'); tools.className = 'id-tools';
  const box = document.createElement('div'); box.className = 'id-search';
  const inp = document.createElement('input');
  inp.type = 'search'; inp.placeholder = 'دوّر على إيديوم أو معناه…';
  inp.setAttribute('aria-label', 'بحث في كلمات وتعبيرات');
  box.appendChild(inp);
  tools.appendChild(box);

  wrap.appendChild(tools);

  const body = document.createElement('div');
  wrap.appendChild(body);

  function matches(r) {
    if (!st.q) return true;
    const q = st.q.toLowerCase();
    return (String(r[1]).toLowerCase().indexOf(q) >= 0) || (String(r[2]).toLowerCase().indexOf(q) >= 0);
  }

  function draw() {
    body.textContent = '';
    const open = { frame: null };
    let shown = 0;

    /* تجميع الصفوف المطابقة: كل موضوع في قسم واحد بعنوانه. */
    const groups = [];
    IDIOMS.forEach(function (g) {
      const rows = g.rows.filter(matches);
      if (rows.length) groups.push({ t: g.t, rows: rows });
    });

    groups.forEach(function (g, gi) {
      shown += g.rows.length;
      const sec = document.createElement('section');
      sec.className = 'id-sec'; sec.id = 'idiom-' + gi;
      const hd = document.createElement('h3'); hd.className = 'id-sech';
      const bb = document.createElement('b'); bb.textContent = g.t;
      const sm = document.createElement('small'); sm.textContent = exprWord(g.rows.length);
      hd.append(bb, sm); sec.appendChild(hd);
      const grid = document.createElement('div'); grid.className = 'id-grid';
      g.rows.forEach(function (r) { grid.appendChild(idiomCard(r, open)); });
      sec.appendChild(grid);
      body.appendChild(sec);
    });

    if (!shown) {
      const p2 = document.createElement('p'); p2.className = 'pane-empty';
      p2.textContent = st.q ? 'مفيش تعبير مطابق لـ«' + st.q + '».' : 'مفيش تعبيرات في المستوى ده.';
      body.appendChild(p2);
    }
    lead.textContent = arDigits(shown) + ' من ' + arDigits(idiomCount()) + ' تعبير، كلهم مقاطع قصيرة بتشتغل هنا على طول.';
  }

  let t = null;
  inp.addEventListener('input', function () {
    st.q = inp.value.trim();
    clearTimeout(t);
    t = setTimeout(draw, 120);
  });
  draw();
  const note = document.createElement('p'); note.className = 'id-note';
  note.textContent = 'المقاطع شغالة جوه المنصة، مفيش داعي تفتح يوتيوب. وكلها مفتوحة لكل الصفوف من غير اشتراك.';
  wrap.appendChild(note);
  tryOpenIdiomFromUrl();
  show(
    h('a',{class:'back',href:'#skills'},'مهارات اللغة'),
    h('h1',{},'كلمات وتعبيرات'),
    h('p',{class:'sub'},'كل الإيديومز والتعبيرات في مكان واحد — دوّر بالكلمة أو بالمعنى، وفلتر بالمستوى.'),
    wrap
  );
}
/* امتحانات صفك في صفحة الكورس: البلوك جاي من HTML مخفي، واللي بيملاه كان
   في portal.js اللي مابيتحمّلش على course.html — فالطالب مكانش بيشوف امتحانات
   صفه خالص (كريم 26 ديسمبر). بنملاها هنا بنفس بيانات المنصة، واللينك بيفتح
   مشغّل الامتحان الموجود (login.html?exam=<id>). */
function loadStudentExamsBlock(){
  const sec = document.getElementById('student-exams');
  const list = document.getElementById('exam-list');
  if (!sec || !list) return;
  /* الصف: من البروفايل، وإلا من الكاش المحفوظ، وإلا من الداتابيز — عشان البلوك
     مايفضلش مخفي لو البروفايل اتأخر أو الرسم جه من مسار تاني. */
  let grade = (profile && profile.grade) || '';
  if (!grade) { try { grade = (readBoot() || {}).grade || ''; } catch (e) {} }
  if (!grade) return;
  if (list.getAttribute('data-eng-loaded') === '1') { sec.hidden = false; return; }
  list.setAttribute('data-eng-loaded', '1');
  /* الامتحان بيظهر بس لو وحدته فيها دروس منشورة. تالتة ثانوي عندها ٦ امتحانات
     و٠ دروس، وأولى ثانوي درس واحد و٦ امتحانات — الطالب كان بيدخل يمتحن في منهج
     مفيهوش ولا درس (28 ديسمبر). */
  db.from('courses').select('id').eq('grade', grade).then(function (cr) {
    const cids = (cr && !cr.error && cr.data) ? cr.data.map(function (c) { return c.id; }) : [];
    if (!cids.length) return { data: [], error: null };
    return db.from('lessons').select('unit').in('course_id', cids).eq('published', true);
  }).then(function (lr) {
    const units = {};
    ((lr && lr.data) || []).forEach(function (x) { if (x.unit != null) units[x.unit] = 1; });
    return db.from('exams').select('id,title,duration_minutes,opens_at,closes_at,bank_unit')
      .eq('published', true).eq('grade', grade).order('position')
      .then(function (r) { return { rows: (r && !r.error && Array.isArray(r.data)) ? r.data : [], units: units }; });
  })
    .then(function (res) {
      const rows = res.rows.filter(function (e) { return e.bank_unit == null || res.units[e.bank_unit]; });
      const now = Date.now();
      list.textContent = '';
      rows.forEach(function (e) {
        const opens = e.opens_at ? Date.parse(e.opens_at) : 0;
        const closes = e.closes_at ? Date.parse(e.closes_at) : 0;
        if (opens && opens > now) return;          /* لسه مفتحش */
        if (closes && closes < now) return;        /* اتقفل */
        const mins = Number(e.duration_minutes) || 30;
        const a = h('a',{class:'exam-row', href:'login.html?exam=' + encodeURIComponent(e.id)},
          h('b',{}, e.title || 'امتحان'),
          h('span',{}, mins + ' دقيقة'));
        list.appendChild(a);
      });
      if (!list.children.length) {
        list.appendChild(h('p',{class:'exam-muted'},'مفيش امتحانات متاحة لصفك دلوقتي — الامتحانات بتفتح مع دروس وحدتها.'));
      }
      sec.hidden = false;
    });
}
/* مراقب بسيط: أي صفحة كورس بتفتح، بنملأ بلوك الامتحانات أول ما يبقى فيه صف
   معروف — مهما كان مسار الرسم. بيتوقف أول ما ينجح. */
(function watchExamsBlock(n) {
  setTimeout(function () {
    let done = false;
    try { loadStudentExamsBlock(); } catch (e) {}
    const l = document.getElementById('exam-list');
    done = !!(l && l.getAttribute('data-eng-loaded') === '1');
    if (!done && n < 40) watchExamsBlock(n + 1);
  }, 300);
})(0);
function putIn(key, node){ if (node) PANES[key].sec.insertBefore(node, PANES[key].note); }
putIn('exams', HUB['student-exams']);
putIn('assign', HUB['assign-card']);
/* v1105 — كارت الحصة اللايف فوق الوحدات في أول تاب (كريم ٣١ ديسمبر): كان
   بيتحط في تاب الواجبات وفاضي، فالطالب مكانش بيشوف الحصص خالص. */
/* فوق الـhub نفسه: تابات الـhub بتتعاد رسمها، فالكارت جوه تاب كان بيتمسح. */
(function mountLiveCard() {
  const card = HUB['live-card'];
  if (!card) return;
  /* بره #hub-host: ده كان hidden فالكارت يطلع ارتفاعه صفر. وبياخد شكل الكارت
     بنفسه لأنه مش جوه .cpane (اللي فيه ستايل .ach-card). */
  card.style.cssText = 'display:none;background:var(--surface,#fff);border:1px solid var(--line,#E3EBF1);border-radius:16px;padding:14px 16px;margin:0 0 14px';
  card.removeAttribute('hidden');
  const host = document.getElementById('hub-host');
  const app = document.getElementById('app') || document.body;
  if (host && host.parentElement) host.parentElement.insertBefore(card, host);
  else app.insertBefore(card, app.firstChild);
})();

/* كارت الحصص اللايف عند الطالب: العنوان والميعاد والأماكن، حجز/إلغاء، رابط
   الحصة بعد الحجز، وتسجيل الحصة والدرس بعد ما المستر يعملهم. */
function engLiveSessions(){
  const card = document.getElementById('live-card');
  const body = document.getElementById('live-body');
  const cd = document.getElementById('live-countdown');
  const sb = window.__sb;
  if (!card || !body || !sb) return;
  /* نداء واحد في المرة: النداء المتكرر كان بيرسم الحصة مرتين، ومرة منهم
     بترجع فاضية فتخفي الكارت بعد ما اترسم صح. */
  if (window.__liveRunning) return;
  window.__liveRunning = 1;
  const mk = function (tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  sb.from('live_sessions').select('id,title,description,starts_at,duration_minutes,capacity,recording_url,lesson_id')
    .gte('starts_at', new Date(Date.now() - 86400000).toISOString()).order('starts_at').limit(5)
    .then(function (r) {
      /* علامة «اتحمّل» بتتحط بس لما نلاقي حصص: نتيجة فاضية مؤقتة (كاش/شبكة)
         كانت بتسيب الكارت مخفي للأبد. */
      /* صفوف سليمة بس: حصل إن الرد رجع صفوف مش بتاعة الجدول (مفيش عنوان ولا
         ميعاد) فالكارت كان يرسم «Invalid Date». بنعيد المحاولة بدل ما نعرضه. */
      const rows = (r.data || []).filter(function (x) {
        return x && x.title && x.starts_at && !isNaN(new Date(x.starts_at).getTime());
      });
      if (r.error || !rows.length) {
        window.__liveRunning = 0;
        window.__liveTry = (window.__liveTry || 0) + 1;
        if (window.__liveTry <= 3) { setTimeout(engLiveSessions, 700); return; }
        if (!body.children.length) card.style.display = 'none';
        return;
      }
      card.setAttribute('data-eng-live', '1');
      card.style.display = 'block';
      body.textContent = '';
      sb.from('live_bookings').select('session_id').then(function (b) {
        const mine = {};
        ((b && b.data) || []).forEach(function (x) { mine[x.session_id] = 1; });
        rows.forEach(function (s) {
          const item = mk('div', 'assign-item');
          item.appendChild(mk('strong', '', s.title));
          const when = new Date(s.starts_at).toLocaleString('ar-EG-u-nu-latn');
          item.appendChild(mk('p', 'exam-muted', when + (s.duration_minutes ? ' — ' + s.duration_minutes + ' دقيقة' : '')));
          if (s.description) item.appendChild(mk('p', 'exam-muted', s.description));
          const booked = !!mine[s.id];
          /* سطر أزرار منفصل بمسافات: الزرار واللينكات كانت بتلزق في بعض. */
          const acts = mk('div');
          acts.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px';
          item.appendChild(acts);
          const chip = function (a) { a.style.cssText = 'font-size:.8rem;font-weight:800;color:#0A7C8C;text-decoration:none;border:1px solid rgba(18,200,220,.5);background:rgba(18,200,220,.10);padding:5px 11px;border-radius:999px;white-space:nowrap'; return a; };
          const btn = mk('button', 'ls-go', booked ? 'محجوز ليك ✓' : 'احجز مكانك');
          btn.type = 'button';
          btn.style.cssText = 'font:inherit;font-size:.8rem;font-weight:800;color:#0A7C8C;border:1px solid rgba(18,200,220,.5);background:rgba(18,200,220,.10);padding:5px 12px;border-radius:999px;cursor:pointer';
          if (booked) {
            btn.addEventListener('click', function () {
              btn.disabled = true;
              sb.from('live_bookings').delete().eq('session_id', s.id).then(function () { engLiveSessions(); });
            });
          } else if (new Date(s.starts_at).getTime() > Date.now()) {
            btn.addEventListener('click', function () {
              btn.disabled = true;
              sb.from('live_bookings').insert({ session_id: s.id }).then(function (br) {
                /* لو الحجز موجود بالفعل (23505) يبقى الطالب محجوز خلاص — منعرضهوش
                   كأنه فشل. ولو نجح بنقلب الزرار فورًا بدل ما نستنى قراءة تانية. */
                const dup = br.error && (br.error.code === '23505' || /duplicate key/i.test(br.error.message || ''));
                if (br.error && !dup) { btn.disabled = false; btn.textContent = 'تعذر الحجز'; return; }
                btn.disabled = false;
                btn.textContent = 'محجوز ليك ✓';
                engLiveSessions();
              });
            });
          } else {
            /* الحصة اللي بتبدأ ومبتخلصش لسه متبقاش «انتهت» (كريم، ١ يناير):
               كانت بتظهر «انتهت» مع زرار الدخول جنبها وهي شغالة. */
            const _end = new Date(s.starts_at).getTime() + (Number(s.duration_minutes) || 60) * 60000;
            btn.disabled = true;
            btn.textContent = Date.now() > _end ? 'انتهت' : 'شغالة دلوقتي';
          }
          acts.appendChild(btn);
          /* الحصة المباشرة (كريم، ١ يناير): زرار الدخول بيفتح من ١٠ دقايق قبل
             البداية لحد نهاية الحصة. اللينك بييجي من السيرفر
             (live_session_meeting_url) بعد التحقق من الكورس والوقت، مش من الجدول. */
          const sStart = new Date(s.starts_at).getTime();
          const sEnd = sStart + (Number(s.duration_minutes) || 60) * 60000;
          const sOpen = sStart - 10 * 60000;
          if (Date.now() >= sOpen && Date.now() <= sEnd) {
            const jb = mk('button', 'ls-go', 'ادخل الحصة');
            jb.type = 'button';
            jb.style.cssText = 'font:inherit;font-size:.8rem;font-weight:800;color:#fff;border:1px solid #0A7C8C;background:#0A7C8C;padding:5px 12px;border-radius:999px;cursor:pointer';
            jb.addEventListener('click', function () {
              jb.disabled = true;
              sb.rpc('live_session_meeting_url', { p_session_id: s.id }).then(function (jr) {
                jb.disabled = false;
                if (jr && jr.data) window.open(jr.data, '_blank', 'noopener');
                else alert('اللينك مش متاح دلوقتي — كلّم المستر.');
              });
            });
            acts.appendChild(jb);
          }
          if (booked) {
            sb.rpc('live_session_meeting_url', { p_session_id: s.id }).then(function (mr) {
              if (mr && mr.data) { const a = chip(mk('a', '', 'رابط الحصة')); a.href = mr.data; a.target = '_blank'; a.rel = 'noopener'; acts.appendChild(a); }
            });
          }
          if (s.recording_url) { const ra = chip(mk('a', '', 'شوف التسجيل')); ra.href = s.recording_url; ra.target = '_blank'; ra.rel = 'noopener'; acts.appendChild(ra); }
          if (s.lesson_id) { const la = chip(mk('a', '', 'الدرس')); la.href = '#l-' + s.lesson_id; acts.appendChild(la); }
          body.appendChild(item);
        });
        const next = rows.map(function (s) { return s.starts_at; }).filter(function (d) { return new Date(d).getTime() > Date.now(); }).sort()[0];
        if (cd && next) {
          if (window.__liveCdTimer) clearInterval(window.__liveCdTimer);
          window.__liveCdTimer = setInterval(function () {
            const diff = new Date(next).getTime() - Date.now();
            if (diff <= 0) { cd.textContent = 'الحصة بدأت!'; clearInterval(window.__liveCdTimer); return; }
            cd.textContent = 'الحصة الجاية بعد: ' + Math.floor(diff / 3600000) + ' ساعة ' + Math.floor(diff % 3600000 / 60000) + ' دقيقة ' + Math.floor(diff % 60000 / 1000) + ' ثانية';
          }, 1000);
        }
        window.__liveRunning = 0;
      });
    });
}
(function watchLiveCard(n) {
  setTimeout(function () {
    const c = document.getElementById('live-card');
    if (c && c.getAttribute('data-eng-live') === '1') return;
    try { engLiveSessions(); } catch (e) {}
    if (n < 40) watchLiveCard(n + 1);
  }, 500);
})(0);
const ROUTES = [
  ['assign', ['إعلانات','تنبيهات الدروس','تصحيح الواجبات','جدولة نشر درس أو واجب']],
  ['exams', ['سنين سابقة','بنك أسئلة','امتحان تجريبي','غلطاتي في الامتحانات','تحدي الأسبوع','تحليل صعوبة الأسئلة']],
  ['lessons', ['بحث في الدروس','المفضلة','مراجعة الوحدة','الأخطاء الشائعة','مذاكرة بدون نت','تقييمات الدروس','ملخص نصي تحت الفيديو','ربط سؤال بدرس المراجعة']],
  ['words', ['مفردات','بطاقات','قاموس','تدريب سمع','اقرأ النص','صور المفردات']],
  ['plan', ['مراجعة الأسبوع','خطة مذاكرتي','تقويمي','الكتابة','غرفة المذاكرة','الدرس اللي بعده','مراقبة غرفة المذاكرة','تصحيح غرفة الكتابة','مشروع الكتابة الأسبوعي','موضوع الكتابة الأسبوعي']],
  ['ach', ['نقاطك','ملفي الشخصي','شاراتي','مستواي','تطوري','تحليلات','متصدرين','تقرير ولي الأمر','روابط أولياء الأمور','ادعُ','شهادات الوحدات','طلاب مستواهم نازل','تقرير شهري لطالب']],
  ['tools', ['ورقة عمل للطباعة']],
  ['more', ['كود تفعيل','أكواد تفعيل','الاقتراحات','تذاكر الدعم','تذاكر الطلاب','آراء الطلاب','استيراد CSV','مساعدون والصلاحيات','تصحيحات المساعدين','سجل التغييرات','إجابات جاهزة','نسخة احتياطية']]
];
function routeWidgets(){
  ['extras-box','extras2-box','extras3-box','extras4-box','extras5-box','extras6-box'].forEach(id => {
    const box = document.getElementById(id);
    if (!box || !(box.getAttribute('data-mode') || '').startsWith('student')) return;
    [...box.children].forEach(w => {
      const head = w.querySelector('h2,h3,h4,h5,b,strong');
      const title = ((head && head.textContent) || w.textContent || '').trim().slice(0, 60);
      let key = 'more';
      for (const r of ROUTES) { if (r[1].some(s => title.includes(s))) { key = r[0]; break; } }
      /* التابات الملغية مخفية: أي ودجت بيتوجّه لتاب مش ظاهر بيتحط في
         التاب اللي بيستقبل محتواه، وإلا يفضل مستخبي ومحدش يشوفه. */
      /* كريم شالهم نهائيًا (24 ديسمبر): تطويري على مدار الشهور، متصدري الشهر،
         استبدل نقاطك. */
      if (/تطويري|متصدري|متصدرين|استبدل نقاطك|نقاط الاستبدال/.test(title)) { try { w.remove(); } catch (e) {} return; }
      if (key === 'lessons') { putIn('extra', w); }
      else if (key === 'more') { putIn('tools', w); }
      else putIn(key, w);
    });
  });
  TABS.forEach(t => { const p = PANES[t[0]]; p.note.hidden = [...p.sec.children].some(e => e !== p.note && !e.hidden && e.offsetHeight > 0); });
}
if (window.engOnChange) window.engOnChange(routeWidgets); else routeWidgets();
let profile = null;
let isAdmin = false;
let lsGuest = false;
let doneSet = new Set();
let doneOK = false;
async function loadDone(){
  const r = await db.from('lesson_progress').select('lesson_id');
  doneOK = !r.error;
  doneSet = new Set(r.error ? [] : r.data.map(x => x.lesson_id));
}

const PASS_PCT = 60;
const SUPPORT_WA = (window.engWa ? window.engWa('أهلاً أ/ كريم، محتاج مساعدة في الكورس') : 'https://wa.me/201558582141?text=' + encodeURIComponent('أهلاً أ/ كريم، محتاج مساعدة في الكورس'));
function helpRow(){
  return h('div',{class:'gr-help'}, h('span',{},'محتاج مساعدة؟ كلّمنا على واتساب.'), h('a',{class:'btn',href:SUPPORT_WA,target:'_blank',rel:'noopener noreferrer'},'واتساب'));
}
async function loadMyGrades(){
  const dyn = PANES.grades.dyn;
  /* درجاتي بتترسم من آخر نسخة محفوظة، والقراءة الجديدة بتحل مكانها لو اتغيرت. */
  paneSnapRestore('grades', dyn);
  const [an, rk] = await Promise.all([db.rpc('student_exam_analytics'), db.rpc('my_grade_rank')]);
  let hist = (!an.error && an.data && Array.isArray(an.data.history)) ? an.data.history : [];
  if (!hist.length) {
    /* The grades tab used to say "you have not submitted an exam" while the exams tab
       showed a graded exam, because the analytics function came back empty. Read the
       student's own rows straight from exam_results so the two tabs cannot disagree. */
    try {
      const fb = await db.from('exam_results').select('exam_id, score, total, created_at').order('created_at', { ascending: false }).limit(12);
      if (!fb.error && fb.data && fb.data.length) {
        const ids = [...new Set(fb.data.map(r => r.exam_id).filter(Boolean))];
        const titleById = {};
        if (ids.length) {
          const ex = await db.from('exams').select('id, title').in('id', ids);
          if (!ex.error) (ex.data || []).forEach(e => { titleById[e.id] = e.title; });
        }
        hist = fb.data.map(r => ({
          title: titleById[r.exam_id] || 'امتحان',
          score: r.score,
          total: r.total,
          percent: Number(r.total) ? Math.round(1000 * Number(r.score) / Number(r.total)) / 10 : 0,
          created_at: r.created_at
        }));
      }
    } catch (e) {}
  }
  const kids = [];
  if (!hist.length) {
    kids.push(h('p',{class:'pane-empty'},'ما سلّمتش امتحان. أول ما تسلّم هتلاقي درجاتك هنا.'));
  } else {
    const pcts = hist.map(r => Number(r.percent) || 0);
    const avg = Math.round(pcts.reduce((a,b)=>a+b,0) / pcts.length);
    const passed = pcts.filter(p => p >= PASS_PCT).length;
    kids.push(h('div',{class:'gr-stats'},
      h('div',{class:'gr-stat'}, h('b',{}, String(hist.length)), h('span',{},'امتحان')),
      h('div',{class:'gr-stat'}, h('b',{}, avg + '%'), h('span',{},'متوسطك')),
      h('div',{class:'gr-stat'}, h('b',{}, passed + '/' + hist.length), h('span',{},'نجحت فيها'))));
  }
  const r0 = (!rk.error && Array.isArray(rk.data)) ? rk.data[0] : null;
  if (r0 && r0.hidden) kids.push(h('div',{class:'gr-rank'}, 'اسمك مخفي من الترتيب بناءً على اختيارك. تقدر ترجّعه من تبويب إنجازاتي.'));
  else if (r0 && r0.rnk) kids.push(h('div',{class:'gr-rank'}, 'ترتيبك في صفك: ', h('b',{}, String(r0.rnk)), ' من ' + r0.of_total + ' طالب'));
  hist.forEach(r => {
    const pct = Number(r.percent) || 0, ok = pct >= PASS_PCT;
    kids.push(h('div',{class:'gr-row'},
      h('div',{}, h('b',{}, r.title), h('small',{}, new Date(r.created_at).toLocaleDateString('ar-EG-u-nu-latn'))),
      h('div',{}, h('b',{}, r.score + '/' + r.total + ' · ' + Math.round(pct) + '%'), ' ', h('span',{class:'gr-chip ' + (ok ? 'ok' : 'no')}, ok ? 'ناجح' : 'محتاج مراجعة'))));
  });
  kids.push(helpRow());
  dyn.replaceChildren(...kids);
  paneSnapSave('grades', dyn);
}
const GRADES = { grade9: 'تالتة إعدادي', grade10: 'أولى ثانوي', grade11: 'تانية ثانوي', grade12: 'تالتة ثانوي', azhar3: 'ثالثة ثانوي أزهر', business: 'Business English' };

function h(tag, props, ...kids){
  const e = document.createElement(tag);
  for (const k in (props||{})) {
    if (k === 'class') e.className = props[k];
    else e.setAttribute(k, props[k]);
  }
  kids.flat().forEach(k => e.append(k));
  return e;
}
let __renderHash = null;
function show(...nodes){
  if (ytTimer) { clearInterval(ytTimer); ytTimer = null; }
  /* إعادة رسم على نفس المسار (بيانات وصلت بعدين) مالهاش حق ترمي المستخدم لفوق:
     بنحفظ مكان السكرول ونرجّعه بعد الرسم. التنقل لمسار جديد بيرجع لأول الصفحة. */
  const sameRoute = (location.hash === __renderHash);
  const keepY = window.scrollY || window.pageYOffset || 0;
  app.replaceChildren(...nodes);
  if (sameRoute && keepY > 0) window.scrollTo(0, keepY); else window.scrollTo(0,0);
  __renderHash = location.hash;
  /* خطافات الرسم: أي حاجة بتتحط جوه #app وبتتمسح مع كل رسم (شريط الأيام،
     كارت تجميد السلسلة) بترجع تتحط هنا في نفس اللحظة — قبل ما المتصفح يرسم
     الفريم — فمفيش ظهور متأخر ولا اختفاء ولا قفزة في المحتوى. */
  var hooks = window.__engAfterRender;
  if (hooks) for (var hi = 0; hi < hooks.length; hi++) { try { hooks[hi](); } catch (e) {} }
}
function msg(text, link){
  const box = h('div',{class:'msg'}, h('p',{style:'margin:0 0 '+(link?'12px':'0')}, text));
  if (link) box.append(h('a',{href:link.href}, link.label));
  show(box);
}
/* زائر بيحاول يفتح كورس أو درس من اللينك: «مش متاح ليك» بتوقف الطريق. بنقول
   له إيه اللي بيفتح بعد الدخول، ونديله اختيارين: حساب، أو دروس مجانية. */
/* طالب مسجّل بس مش مشترك: يقولوله بوضوح إن المحتوى بعد الاشتراك وإزاي يفعّل،
   بدل ما الصفحة تبان فاضية أو مكسورة. */
function subscriberGate(title){
  const phone = (window.engWa ? window.engWa('عايز أفعّل اشتراكي في كورس تالتة ثانوي') : 'https://wa.me/201558582141?text=' + encodeURIComponent('عايز أفعّل اشتراكي في كورس تالتة ثانوي'));
  show(
    h('a',{class:'back',href:'index.html'},'الرئيسية'),
    h('h1',{}, title),
    h('div',{class:'msg'},
      h('p',{style:'margin:0 0 6px'},'المحتوى ده بعد الاشتراك 🔒'),
      h('p',{style:'margin:0 0 12px'},'حسابك شغال، بس الكورس ده مش مفعّل عليه. أول ما الاشتراك يتفعّل، الدروس والملفات والامتحانات هتفتح على طول.'),
      h('a',{class:'btn',href:phone,target:'_blank',rel:'noopener noreferrer'},'فعّل الاشتراك على واتساب')),
    h('a',{class:'row',href:'free.html',style:'margin-top:14px'}, h('span',{class:'t'},'جرّب دروس مجانية بدون تسجيل')),
    h('p',{class:'sub',style:'margin-top:12px'},'لو الاشتراك مفعّل عندك بالفعل، كلّم أ/ كريم على واتساب.')
  );
}
function visitorGate(title){
  show(
    h('a',{class:'back',href:'index.html'},'الرئيسية'),
    h('h1',{}, title),
    h('div',{class:'msg'},
      h('p',{style:'margin:0 0 12px'},'الدروس والفيديوهات والامتحانات والملفات بتفتح بعد تسجيل الدخول — الحساب دقيقة واحدة.'),
      h('a',{href:'login.html'},'تسجيل الدخول / حساب جديد')),
    h('a',{class:'row',href:'free.html',style:'margin-top:14px'}, h('span',{class:'t'},'جرّب دروس مجانية بدون تسجيل')),
    h('p',{class:'sub',style:'margin-top:12px'},'لو عندك حساب ومش فاتح معاك، كلّم أ/ كريم على واتساب.')
  );
}
function ytId(u){
  try{
    const x = new URL(u); let id = null;
    if (x.hostname === 'youtu.be') id = x.pathname.slice(1);
    else if (x.hostname.endsWith('youtube.com')){
      if (x.pathname === '/watch') id = x.searchParams.get('v');
      else { const m = x.pathname.match(/^\/(embed|shorts|live)\/([\w-]{11})/); if (m) id = m[2]; }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  }catch(e){ return null; }
}

// Spaced review: anything you got wrong in a lesson quiz or an exam comes back
// until it sticks. Right once = back tomorrow, twice = in 3 days, three in a
// row = mastered. Wrong = back in 10 minutes.
function reviewSession(box, items){
  let i = 0, right = 0, wrong = 0;
  function next(){
    box.textContent = '';
    if (i >= items.length){
      box.append(
        h('h2',{},'خلصت مراجعة النهاردة ✅'),
        h('p',{},'صح: ' + right + ' من ' + (right + wrong) + (right === items.length ? ' — تحفة، كمّل كده 👏' : ' — اللي غلطت فيه هيرجع لك تاني بعد شوية.')),
        h('p',{class:'rev-note'},'اللي جاوبته صح هيرجع بعد يوم، وبعدها بعد 3 أيام، وبعد تالت مرة صح مش هيرجع تاني.'));
      return;
    }
    const m = items[i];
    const opts = Array.isArray(m.options) ? m.options : [];
    box.append(h('p',{class:'rev-prog'},(i + 1) + ' / ' + items.length));
    box.append(h('p',{class:'rev-q'}, m.question));
    let done = false;
    const btns = opts.map((opt, idx) => {
      const b = h('button',{class:'rev-opt',type:'button'}, String(opt));
      b.addEventListener('click', async () => {
        if (done) return; done = true;
        btns.forEach(x => { x.disabled = true; });
        let res = null;
        try { const r = await db.rpc('review_answer', { p_id: m.id, p_choice: idx }); if (!r.error) res = r.data; } catch (e) {}
        if (!res) {
          done = false;
          btns.forEach(x => { x.disabled = false; });
          box.append(h('p',{class:'rev-note'},'التصحيح مش متاح دلوقتي. جرّب اختيارك مرة تانية بعد لحظة.'));
          return;
        }
        const ok = !!res.correct;
        if (ok) { right++; b.classList.add('ok'); } else { wrong++; b.classList.add('bad'); }
        box.append(h('p',{class:'best'}, ok ? 'صح 👏' : 'إجابتك مش صحيحة.'));
        if (res.mastered) box.append(h('p',{class:'rev-note'},'السؤال ده ثبت خلاص 🎯'));
        const n = h('button',{class:'rev-next',type:'button'}, i + 1 >= items.length ? 'خلصنا' : 'اللي بعده');
        n.addEventListener('click', () => { i++; next(); });
        box.append(n);
      });
      return b;
    });
    btns.forEach(b => box.append(b));
  }
  next();
}

async function renderMistakes(){
  /* review_sync = قراءة تقيلة + كتابة: بتجمع غلطات الطالب من mistake_notebook و
     exam_attempt_answers وتعمل upsert في review_items، وبعدها count. مش محتاجة
     تشتغل على كل فتحة صفحة: مرة كل 30 دقيقة على الجهاز كفاية، والكارت بيقرا
     الطابور زي ما هو. لو النداء فشل مش بنحط الختم، فبتحاول تاني في الفتحة الجاية. */
  try {
    var RS_KEY = 'eg:review-sync-at';
    var rsLast = 0;
    try { rsLast = Number(localStorage.getItem(RS_KEY) || 0); } catch (e) {}
    if (!rsLast || Date.now() - rsLast > 30 * 60000) {
      await db.rpc('review_sync');
      try { localStorage.setItem(RS_KEY, String(Date.now())); } catch (e) {}
    }
  } catch (e) {}
  let items = [];
  try {
    const r = await db.from('review_items').select('id,question,options,streak,due_at')
      .lte('due_at', new Date().toISOString()).lt('streak', 3).order('due_at').limit(12);
    items = (!r.error && Array.isArray(r.data)) ? r.data.filter(x => Array.isArray(x.options) && x.options.length > 1) : [];
  } catch (e) { items = []; }
  if (!items.length) return '';
  const sec = h('section',{class:'mistakes review-card'}, h('h2',{},'مراجعة النهاردة 🔁'));
  sec.append(h('p',{class:'rev-note'},
    'عندك ', h('span',{class:'rev-count'}, String(items.length)),
    (items.length === 1 ? ' سؤال' : ' أسئلة') + ' غلطت فيها قبل كده. المراجعة بتعيدهم عليك على فترات لحد ما يثبتوا في دماغك، مش مرة وتخلص.'));
  const start = h('button',{class:'rev-start',type:'button'},'ابدأ المراجعة');
  start.addEventListener('click', () => { start.remove(); reviewSession(sec, items); });
  sec.append(start);
  return sec;
}

/* كاش شاشة تاب: آخر نسخة معروضة بترسم فورًا، والقراءة بتحل مكانها لو اتغيرت. */
function paneSnapRestore(key, dyn){
  try {
    const c = window.EngVC && window.EngVC.get('pane:' + key);
    if (c && c.d && c.d.html && dyn) { dyn.innerHTML = c.d.html; return true; }
  } catch (e) {}
  return false;
}
function paneSnapSave(key, dyn){
  try { if (window.EngVC && dyn && dyn.innerHTML && dyn.innerHTML.length > 60) window.EngVC.set('pane:' + key, { html: dyn.innerHTML }); } catch (e) {}
}

const VIEW_CACHE = 'eg:view-cache:v2';   /* v2: الدروس بقت فيها مجموعة (grp) — الكاش القديم ميفضلش يمنعها */
function readViewCache(){ try { return JSON.parse(localStorage.getItem(VIEW_CACHE) || '{}') || {}; } catch (e) { return {}; } }
function writeViewCache(key, val){ try { const c = readViewCache(); c[key] = val; try { const s = window.engStoredSession && window.engStoredSession(); if (s && s.user && s.user.id) c.__uid = s.user.id; } catch (e) {} localStorage.setItem(VIEW_CACHE, JSON.stringify(c)); } catch (e) {} }
/* هيكل التحميل بنفس شكل كارت الشهر النهائي (غلاف + سطور + شريط + زرار شبح)
   عشان الصفحة تقرا كشكل واحد من أول رسم لحد الكروت الحقيقية. */
function skeletonList(n){
  const box = h('div',{class:'cc-grid cc-skel is-skeleton','aria-busy':'true','aria-label':'جارٍ التحميل'});
  for (let i = 0; i < (n || 3); i++) {
    box.append(h('div',{class:'cc-skel-card'},
      h('div',{class:'cc-skel-cover'}),
      h('div',{class:'cc-skel-body'},
        h('div',{class:'cc-skel-line w60'}),
        h('div',{class:'cc-skel-line w40'}),
        h('div',{class:'cc-skel-bar'}),
        h('div',{class:'cc-skel-btn'}))));
  }
  return box;
}

/* قايمة الكورسات/الشهور الخام: بتتولد مخفية (cc-pending) لحد ما الكروت تترسم،
   عشان مفيش شكل قديم يظهر لحظة قبل الجديد. */
function courseRowsNode(rows, admG){
  const list = h('div',{class:'course-list cc-pending'});
  rows.forEach(c => {
    /* كروت الشهور: كل شهر بيودي على صفحة الشهر بتاعته. */
    if (c.month) {
      list.append(h('a',{class:'row','data-month':String(c.month),'data-course':c.id,'data-title':c.title,'data-grade':c.grade||'',
        href:'month.html?grade=' + encodeURIComponent(c.grade||'') + '&month=' + c.month},
        h('span',{},
          h('span',{class:'t'}, c.title),
          h('span',{class:'d'}, c.description || ''))));
      return;
    }
    list.append(h('a',{class:'row',href:'#c-'+c.id,'data-title':c.title,'data-grade':c.grade||'', ...(c.mine?{'data-mine':'1'}:{})},
    h('span',{},
      h('span',{class:'t'}, isAdmin && !admG && GRADES[c.grade] && GRADES[c.grade] !== c.title ? c.title + ' (' + GRADES[c.grade] + ')' : c.title),
      c.description ? h('span',{class:'d'}, c.description) : '')));
  });
  return list;
}

async function showCourses(){
  try { document.body.classList.add('on-courses'); } catch (e) {}
  const gq = new URLSearchParams(location.search).get('grade');
  const admG = isAdmin && GRADES[gq] ? gq : null;
  const viewKey = 'courses:' + (admG || (isAdmin ? 'all' : (profile && profile.grade) || 'none'));
  const cached = readViewCache()[viewKey] || (window.__offlineBoot ? firstCachedView() : null);
  /* كل اللي مش كورس (ملاحظات، أخطاء، تنبيه دروس جديدة) مكانه تاب «إضافات»
     الجديد، مش تحت كروت كورساتي — الصفحة تفضل كورسات بس. */
  const extra = h('div',{class:'courses-extra'});
  /* الصف لازم يبان للطالب في كورساتي: بادج جنب الترحيب، وبانر لو صفه مش محدد. */
  const myGradeName = (!isAdmin && profile && GRADES[profile.grade]) ? GRADES[profile.grade] : '';
  const head = h('h1',{}, admG ? GRADES[admG] : 'كورساتي');
  /* تحت «كورساتي» على طول: «تالتة ثانوي — الترم الأول». */
  const sub = isAdmin
    ? h('p',{class:'sub'}, profile.full_name ? 'أهلاً يا ' + profile.full_name : 'اختار كورس وكمّل مذاكرتك')
    : gradeSubLine(profile.grade);
  const noGradeBar = (!isAdmin && !myGradeName) ? h('div',{class:'cc-nograde',role:'status'},
    h('b',{},'صفك مش محدد'),
    h('span',{},'— كلّم مستر كريم يظبط صفك، وبعدها كورسات صفّك هتظهر هنا.'),
    h('a',{href:SUPPORT_WA,target:'_blank',rel:'noopener'},'كلّم مستر كريم')) : '';
  /* شريط روابط الصفوف اتشال من «كورساتي» (كريم 25 ديسمبر): الصفحة بتعرض
     كورسات صفّك بس، والصفوف تتفرج عليها من الرئيسية وصفحة المرحلة. */
  const gradeBar = '';
  let currentList = null;
  function rowsFor(rows){ return courseRowsNode(rows, admG); }
  /* حلقة الهدف اليومي والسلسلة تحت سطر الصف مباشرة (js/daily-goal.js).
     بتتحط كمان في المسار اللي بيرسم من الكاش من غير إعادة رسم. */
  function placeGoal(){
    if (typeof window.EngDailyGoal !== 'function' || isAdmin) return;
    try {
      if (document.querySelector('.dg-strip')) return;
      const strip = window.EngDailyGoal();
      if (!strip) return;
      /* المسار اللي بيرسم من الكاش مبينشئش sub، فبنلزقها بعد سطر الصف الموجود
         في الصفحة، ولو مفيش، في أول #app. */
      const anchorEl = (sub && sub.isConnected) ? sub
        : (document.querySelector('#app .sub') || document.querySelector('#app h1'));
      if (anchorEl && anchorEl.insertAdjacentElement) anchorEl.insertAdjacentElement('afterend', strip);
      else {
        const app = document.getElementById('app');
        if (app) app.insertBefore(strip, app.firstChild);
      }
    } catch (e) {}
  }
  function paint(rows){
    /* تاب «كورساتي» كروت الصفوف بس: مفيش بانرات ولا إحصائيات ولا بحث حواليهم.
       الحاجات الزيادة مكانها جوه صفحة الكورس نفسها. */
    let body;
    if (!isAdmin && !myGradeName) { body = h('p',{class:'empty'},'مستنيين مستر كريم يحدد صفك، وبعدها هتلاقي شهور صفّك هنا.'); currentList = null; }
    else if (!rows) { body = skeletonList(3); currentList = null; }
    else if (!rows.length) {
      /* صف فاضي: رسالة واحدة واضحة + طريق للتواصل، مش صفحة فاضية. */
      body = h('div',{class:'cc-nograde',role:'status'},
        h('b',{}, isAdmin ? 'مفيش كورسات منشورة في الصف ده ' : 'كورسات صفّك بتنزل'),
        h('span',{}, isAdmin ? '— أول ما تنزل هتلاقيها هنا.' : '— أول ما دروس صفّك تظهر هتلاقيها هنا. لو محتاج تعرف الميعاد، كلّم مستر كريم.'),
        h('a',{href:SUPPORT_WA,target:'_blank',rel:'noopener'},'كلّم مستر كريم'));
      currentList = null;
    }
    else {
      /* «كورساتي» بتعرض صفّ الطالب الأول ومميز، وباقي الصفوف والكورسات تحته —
         مفيش حاجة مخفية (كريم 26 ديسمبر). */
      const trackRows = rows.filter(r => r.track);
      const mineRows = rows.filter(r => !r.rest);
      const restRows = rows.filter(r => r.rest && !r.track);
      const own = rowsFor(mineRows);
      currentList = own;
      if (trackRows.length || restRows.length) {
        body = h('div',{},
          trackRows.length ? h('h2',{class:'cc-sec-h'},'مسارات مستقلة — متاحة لكل الطلبة') : '',
          trackRows.length ? rowsFor(trackRows) : '',
          (!isAdmin && myGradeName) ? h('h2',{class:'cc-sec-h'},
            h('span',{class:'cc-sec-badge'},'صفّك'), ' ' + myGradeName) : '',
          own,
          restRows.length ? h('h2',{class:'cc-sec-h'}, isAdmin ? 'باقي الصفوف والكورسات' : 'باقي الصفوف') : '',
          restRows.length ? rowsFor(restRows) : '');
      } else body = own;
    }
    show(head, sub, gradeBar, noGradeBar, body);
    placeGoal();
  }

  // A student with one course never sees this list: hand straight over to the course,
  // replacing this history entry so the browser back button skips it.
  /* تاب كورساتي بيعرض الكروت دايمًا، حتى لو الطالب عنده كورس واحد:
     بنسجّل الكورس في __myCourses وبنسيب الصفحة زي ما هي بدل ما نحوله على الكورس. */
  const skipIfSingle = (list) => {
    if (!Array.isArray(list) || list.length !== 1) return false;
    window.__myCourses = list;
    return false;
  };
  if (!isAdmin && cached && Array.isArray(cached.rows) && skipIfSingle(cached.rows)) return;

  // Paint immediately: the cached list on a repeat visit, a skeleton on the first one.
  /* لو الرسم المبكر (قبل أي انتظار شبكة) طابق نفس الصفوف اللي على الشاشة،
     مانعيدش الرسم: إعادة الرسم بتشيل الكروت وتحط مكانها قايمة مستخبية لحظة،
     وده كان الفراغ اللي بيبان تحت «كورساتي» والكروت بترجع بعده. */
  const earlySame = !!(window.__earlyCoursesSig && cached && Array.isArray(cached.rows)
    && (cached.sig || JSON.stringify(cached.rows)) === window.__earlyCoursesSig
    && document.querySelector('.cc-card'));
  if (earlySame) { window.__earlyCoursesSig = null; }
  else if (cached && Array.isArray(cached.rows)) paint(cached.rows);
  else paint(null);
  placeGoal();

  let q;
  if (window.__coursesPrefetch) { q = window.__coursesPrefetch; window.__coursesPrefetch = null; }
  else q = db.from('courses').select('id,title,description,position,grade').eq('published', true).order('grade').order('position');
  const { data, error } = await q;
  if (error) {
    /* لو السيرفر وقع، منرميش الطالب على رسالة خطأ وهو عنده آخر نسخة شافها:
       بنعرض الكورسات المحفوظة من آخر مرة مع تنبيه هادي. */
    if (cached && Array.isArray(cached.rows) && cached.rows.length) {
      paint(cached.rows);
      extra.append(h('p',{class:'resume-note',role:'status',style:'margin:0 0 12px'},
        'بنعرض آخر نسخة من كورساتك محفوظة على الجهاز، وممكن تكون مش محدّثة. جرّب تحديث الصفحة بعد شوية.'));
      return;
    }
    return msg('حصلت مشكلة في تحميل الكورسات. جرّب تعمل تحديث للصفحة.');
  }
  let rows = (data || []).map(c => ({ id: c.id, title: c.title, description: c.description || '', grade: c.grade }));
  /* كل الكورسات المنشورة بتظهر ككروت، وحالة كل صف (مفعّل/مش مشترك) على الكارت */
  if (admG) rows = rows.filter(c => c.grade === admG);
  /* المدير: صفّه الأول والباقي تحته، وشارة «صفّك» على كارت صفّه. */
  if (isAdmin && !admG && profile && profile.grade) {
    const mineGrade = profile.grade;
    rows = rows.map(c => ({ ...c, mine: c.grade === mineGrade ? 1 : 0 }));
    rows.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0));
  }
  /* تاب كورساتي للطالب = كروت الشهور (3 شهور، وحدتين لكل شهر) بدل كارت الصف. */
  if (!isAdmin) {
    /* مفيش صف محدد؟ مانعرضش شهور صف مش صفه — البانر فوق بيقول له يعمل إيه. */
    const mine = profile.grade ? (rows.filter(c => c.grade === profile.grade)[0] || null) : null;
    if (mine) {
      const MN = ['الأول','الثاني','الثالث'];
      const months = [1,2,3].map(m => ({
        id: mine.id, grade: mine.grade, month: m,
        title: 'الشهر ' + MN[m-1],
        description: 'الوحدتان ' + (m*2-1) + ' و ' + (m*2)
      }));
      /* باقي الصفوف تظهر تحت كروت شهور صفّه، مش مخفية. قايمة الكورسات المنشورة
         بيانات عامة (نفس اللي في الرئيسية وصفحة المرحلة)، فبنجيبها بمفتاح
         الموقع العام — صلاحيات الداتابيز زي ما هي، وRLS بيمنع الطالب يشوف غير
         كورس صفّه. */
      let cat = [];
      try {
        const PUB = 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp';
        const r = await fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/courses?select=id,title,description,grade&published=eq.true&order=grade,position',
          { headers: { apikey: PUB, Authorization: 'Bearer ' + PUB } });
        cat = r.ok ? await r.json() : [];
      } catch (e) { cat = []; }
      /* المسارات المستقلة (مهارات اللغة وBusiness English) بتظهر لكل الطلبة
         فوق كروت صفّهم — قرار كريم ٣٠ ديسمبر. كورسات الصفوف التانية ماتظهرش
         خالص عشان ماتتسرّبش لطالب مش في صفها. */
      const TRACKS = { skills: 1, business: 1 };
      const rest = (Array.isArray(cat) ? cat : []).filter(c => c.grade && TRACKS[c.grade] && c.grade !== profile.grade).map(c => ({
        id: c.id, grade: c.grade, title: c.title, description: c.description || '', rest: 1, track: 1
      }));
      rows = rest.concat(months);
    } else rows = [];
  }
  if (!isAdmin) window.__myCourses = rows;
  if (skipIfSingle(rows)) return;
  const sig = JSON.stringify(rows);
  if (window.__earlyCoursesSig && window.__earlyCoursesSig === sig && document.querySelector('.cc-card')) {
    /* الرسم المبكر من الكاش طابق اللي جاي من السيرفر: مفيش داعي نعيد الرسم. */
    window.__earlyCoursesSig = null;
    /* صفحة كورساتي كورسات بس — الإضافات مكانها صفحة «إضافات» من الشريط. */
    return;
  }
  if (!cached || cached.sig !== sig) { paint(rows); writeViewCache(viewKey, { rows: rows, sig: sig }); }

  // Slow extras stay off the first paint: they fill in when they arrive.
  try {
    const seenAll = Number(localStorage.getItem('seenCoursesAt') || 0);
    const week = Date.now() - 7 * 86400000;
    if (seenAll && rows.length) {
      const ids = rows.map(c => c.id);
      const r = await db.from('lessons').select('id,title,course_id,created_at').eq('published', true).in('course_id', ids).order('created_at', {ascending:false}).limit(10);
      const fresh = (r.data || []).filter(x => { const ts = Date.parse(x.created_at || ''); return ts && ts > Math.max(seenAll, week); });
      window.__coursesExtra = extra;
      if (fresh.length) extra.append(h('div',{class:'resume-note',role:'status'},
        h('b',{}, fresh.length === 1 ? 'نزل درس جديد: ' : 'نزل ' + fresh.length + ' دروس جديدة: '),
        fresh.slice(0, 3).map((x, i) => h('a',{href:'#l-'+x.id,style:'color:var(--accent)'}, (i ? '، ' : '') + x.title))));
    }
    localStorage.setItem('seenCoursesAt', String(Date.now()));
  } catch (e) {}
  window.__coursesExtra = extra;
  renderMistakes().then(box => { if (box) extra.append(box); }).catch(() => {});
}

/* تاب «الترتيب» في الشريط السفلي بيفتح #tab-rank — كان بيفتح الصفحة عند
   الوحدات ويسيب الترتيب على بعد ٣٠٠٠px تحت. بننزل من خطاف «بعد الرسم» بتاع
   الصفحة نفسها (__engAfterRender)، يعني بعد ما التخطيط يستقر، مش بمؤقت ثابت. */
(function () {
  function jump() {
    if (!/#tab-rank\b/.test(location.hash)) return;
    var el = document.getElementById('sec-rank');
    if (!el) return;
    if (Math.abs(el.getBoundingClientRect().top - 84) <= 40) return;
    try { el.scrollIntoView({ block: 'start' }); } catch (e) { window.scrollTo(0, el.offsetTop - 84); }
  }
  function afterRender() {
    if (!/#tab-rank\b/.test(location.hash)) return;
    [0, 350, 900, 1800, 3000].forEach(function (ms) { setTimeout(jump, ms); });
  }
  (window.__engAfterRender = window.__engAfterRender || []).push(afterRender);
  window.addEventListener('hashchange', afterRender);
  window.addEventListener('load', afterRender);
})();

const SKILLS = [['listening','استماع','🎧','افهم الإنجليزي وهو بيتقال'],['reading','قراءة','📖','نصوص وأسئلة فهم'],['writing','كتابة','✍️','اكتب جُمل وفقرات صح'],['speaking','محادثة','🎤','انطق وتكلم بثقة'],['idioms','كلمات وتعبيرات','💬','إيديومز ونطق واختصارات من فيديوهات أ/ كريم'],['accent-us','الأكسنت الأمريكي','US','نطق أمريكي'],['accent-uk','الأكسنت البريطاني','GB','نطق بريطاني']];
/* ---- مهارات اللغة: مسارين للأكسنت (أمريكي/بريطاني)، وكل مسار فيه نفس المهارات
   مقسومة على مستويات CEFR من A1 لـ C2. المحتوى نفسه في المسارين: الاستماع من
   بيانات الدروس المسجّلة، والإيديومز من فيديوهات القناة، وكل واحد على مستواه.
   الاختيار بين المسارين صريح من فوق الصفحة، مش قايمة مكررة من غير سبب. ---- */
/* ---- المسارين: أمريكي وبريطاني. كل مسار بياخد نفس المهارات على ست مستويات. ---- */
const ACCENTS = {
  'accent-us': { get title(){ return TXT('skills.track.us.title','الأكسنت الأمريكي'); }, code:'US' },
  'accent-uk': { get title(){ return TXT('skills.track.uk.title','الأكسنت البريطاني'); }, code:'GB' }
};
/* صورة كارت المسار (أمريكي/بريطاني): كريم بيرفعها من «المراحل والصفوف» في اللوحة،
   وبتتحفظ في site_images بمفتاح text.gradepage.accent-us.img / accent-uk.img.
   لو مفيش صورة، الكارت بيفضل شكله القديم زي ما هو. */
let TRACK_IMGS = null;
function trackImgs(){
  if (TRACK_IMGS) return Promise.resolve(TRACK_IMGS);
  const K = 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp';
  return fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images?select=key,url&key=like.text.gradepage.accent-*&order=key',
    { cache:'no-store', headers:{ apikey:K, Authorization:'Bearer ' + K } })
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      const map = {};
      (Array.isArray(rows) ? rows : []).forEach(function (x) {
        const k = String(x && x.key || '');
        /* صورتين لكل مسار: صورة كارت المسار نفسه، وصورة لكل مستوى جواه
           (text.gradepage.accent-us-a1.img … accent-uk-c2.img). */
        if (/^text\.gradepage\.idioms\.img$/i.test(k)) { if (x.url) map.idioms = x.url; return; }
        const m = /^text\.gradepage\.(accent-(?:us|uk))(?:-(a1|a2|b1|b2|c1|c2))?\.img$/i.exec(k);
        if (!m || !x.url) return;
        map[m[1] + (m[2] ? ':' + m[2].toUpperCase() : '')] = x.url;
      });
      TRACK_IMGS = map;
      return map;
    })
    .catch(function () { return {}; });
}
/* المسار البريطاني فتح: بقى فيه محتوى بريطاني حقيقي من قناة كريم
   (British) Listening with Mr.Kareem Farrag — 36 مقطع British Council بأكسنت
   بريطاني على A1 وA2 وB1، وكل مقطع معاه ورقة عمل PDF. المسار الأمريكي زي ما هو
   بالستين مقطع بتوعه، فمفيش حاجة بتتعرض تحت أكسنت مش بتاعها. */
/* المسار البريطاني مفتوح افتراضيًا، وكريم يقدر يخفي/يظهره من البانل:
   الإعداد محفوظ في app_settings بمفتاح flags.accent_uk. */
let ACCENT_UK_LIVE = true;
(function accentFlag(){
  try {
    fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images?select=url&key=eq.flag.accent_uk',
      { headers: { apikey: 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp', Authorization: 'Bearer sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp' } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        var v = rows[0].url;
        var next = ACCENT_UK_LIVE;
        if (typeof v === 'boolean') next = v;
        else if (typeof v === 'string') next = v !== 'false';
        if (next === ACCENT_UK_LIVE) return;
        ACCENT_UK_LIVE = next;
        /* الصفحة بتكون اترسمت قبل ما الإعداد يوصل: بنعيد الرسم لو احنا على
           صفحة المهارات أو على مسار أكسنت. */
        try {
          if (/^#(skills|accent-)/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (e) {}
      })
      .catch(function () {});
  } catch (e) {}
})();
function trackLive(k){ return k === 'accent-uk' ? ACCENT_UK_LIVE : true; }
function liveTracks(){ return ['accent-us','accent-uk'].filter(trackLive); }
const CEFR_CODES = ['A1','A2','B1','B2','C1','C2'];
/* أسماء المستويات من «نصوص الموقع» (level.a1 … level.c2) — مش مكتوبة في الكود. */
const LV_FALLBACK = {A1:'مبتدئ',A2:'أساسي',B1:'متوسط',B2:'فوق المتوسط',C1:'متقدم',C2:'إتقان'};
function lvName(code){ try { const v = window.engText && window.engText('level.' + String(code).toLowerCase()); return v || LV_FALLBACK[code] || code; } catch (e) { return LV_FALLBACK[code] || code; } }
const CEFR_LEVELS = CEFR_CODES.map(function(c){ return [c, lvName(c)]; });
function skillsHead(extra){
  const one = liveTracks().length < 2;
  return [h('a',{class:'back',href:backToCourses().href},backToCourses().label),
    h('h1',{},TXT('skills.title','مهارات اللغة')),
    h('p',{class:'sub'}, extra || (one
      ? TXT('skills.sub.one','مسار الأكسنت الأمريكي، وفيه المهارات كلها مقسومة على مستويات من A1 لفوق.')
      : TXT('skills.sub.two','مسارين للأكسنت: الأمريكي فيه 60 مقطع استماع، والبريطاني فيه مقاطع British Council على A1 وA2 وB1.')))];
}
async function showSkills(){
  show(...skillsHead(), skeletonList(2));
  const live = liveTracks();
  const trackCards = [];
  const tracks = live.map(function (k) {
    const a = ACCENTS[k];
    /* كارت المسار بقى تايل صورة: الصورة نفسها فيها اسم المسار ووصفه، فمفيش
       نص HTML بيتكرر فوقها (ده اللي كان بيعمل تراكب على الموبايل). */
    const defImg = 'assets/skill-levels/track-' + (k === 'accent-uk' ? 'uk' : 'us') + '-v5.jpg';
    const card = h('a',{class:'trk-tile',href:'#'+k,'data-track':k,
      'aria-label': a.title + ' — ' + (k === 'accent-uk'
        ? 'مقاطع بأكسنت بريطاني على A1 وA2 وB1'
        : 'استماع وقراءة وكتابة ومحادثة على ست مستويات من A1 لـ C2')},
      h('img',{class:'trk-tile-img',src:defImg,alt:'',loading:'lazy',decoding:'async'}),
      /* سطر المهارات مرة واحدة تحت الصورة (مش فوقها) — الصورة فيها الاسم والمستويات بس. */
      h('span',{class:'trk-tile-foot'},
        h('small',{class:'trk-tile-line'}, k === 'accent-uk'
          ? 'استماع · محادثة · قراءة · كتابة — على A1 وA2 وB1'
          : 'استماع · محادثة · قراءة · كتابة · تعبيرات اصطلاحية — على ٦ مستويات'),
        h('span',{class:'trk-tile-go'},'افتح المسار')));
    trackCards.push(card);
    return card;
  });
  /* صورة المسار اللي رفعها كريم بتحل مكان الافتراضية على طول. */
  trackImgs().then(function (map) {
    trackCards.forEach(function (card) {
      const k = card.getAttribute('data-track');
      const src = map && map[k];
      const img = card.querySelector('.trk-tile-img');
      if (src && img && img.getAttribute('src') !== src) img.src = src;
    });
  });
  /* كلام «الدروس نفسها في المسارين» مالوش معنى ومسار واحد ظاهر، فبيظهر بس
     لما يبقى فيه مسارين مفتوحين فعلًا. */
  const note = live.length > 1
    ? h('p',{class:'id-note'},TXT('skills.note','اختار مسارك وابدأ من مستواك.'))
    : null;
  /* صفحة المهارات: كروت المسارين بس. «كلمات وتعبيرات» اتشالت من هنا —
     التعبيرات بقت جوه كل مستوى (تاب في صفحة المستوى). */
  show(...skillsHead(), ...[note].filter(Boolean), h('div',{class:'trk-grid' + (tracks.length < 2 ? ' is-one' : '')}, tracks));
  /* مفيش قسم «قراءة» مستقل هنا: كتب القراءة بقت جوه كل مستوى (levelBooks)،
     فالكارت اللي كان تحته اتشال خلاص. */
}

/* مستوى الدرس جاي من بيانات الدرس نفسه (LSLESS[file].level)، مش من ترتيبه. */
/* توزيع دروس الاستماع على المستويات (قرار كريم): الستين درس اتقسموا حسب الصعوبة
   (مستوى النص الأصلي + طول السكريبت + عدد الأجزاء) على ٦ مستويات، ١٠ دروس لكل
   مستوى من A1 لـC2. مفيش درس في أكتر من مستوى، والترتيب جوه المستوى من الأسهل
   للأصعب (LS_RANK). الملف الأصلي للدروس ما اتغيّرش. */
/* توزيع دروس الاستماع: بترتيبهم الأصلي (تصاعدي بالرقم) وعلى التوالي — أول ١٠
   لـ A1، اللي بعدهم A2، وهكذا لحد C2. مفيش أي ترتيب حسب الصعوبة. */
const LS_CODES = ['A1','A2','B1','B2','C1','C2'];
let LS_LEVEL_MAP = {};
/* توزيع المستويات المعتمد (كريم ٣٠ ديسمبر): ١٠ دروس لكل مستوى، أجزاء السلسلة
   مع بعض، وصعوبة مقاسة من نص الدرس — مش ترتيب أرقام. */
const LS_LEVEL_FIXED = {6:'A1', 8:'A1', 10:'A1', 12:'B2', 14:'B2', 16:'A1', 18:'A1', 20:'A2', 22:'A1', 24:'B1', 26:'B2', 28:'B1', 30:'B1', 32:'A2', 34:'B1', 38:'A2', 40:'A2', 42:'A2', 44:'C1', 46:'C1', 48:'C2', 51:'C2', 53:'C2', 55:'C1', 57:'C1', 60:'C1', 63:'B1', 65:'B2', 67:'B2', 69:'A1', 71:'B1', 73:'C1', 75:'C2', 77:'C1', 79:'C1', 81:'B1', 83:'A1', 85:'A2', 87:'B1', 89:'C2', 91:'C2', 93:'C2', 95:'C2', 97:'A2', 99:'C1', 103:'A2', 106:'A2', 108:'B2', 110:'B1', 112:'B2', 114:'B2', 116:'B1', 118:'A1', 120:'B2', 122:'A2', 124:'C1', 126:'A1', 128:'B2', 130:'C2', 132:'C2'};
function buildLsLevels(){
  if (Object.keys(LS_LEVEL_FIXED).length) { LS_LEVEL_MAP = Object.assign({}, LS_LEVEL_FIXED); return; }
  const ids = Object.keys(LSF || {}).map(Number).filter(function (n) { return !isNaN(n); }).sort(function (a, b) { return a - b; });
  const per = Math.max(1, Math.ceil(ids.length / LS_CODES.length));
  LS_LEVEL_MAP = {};
  ids.forEach(function (id, i) { LS_LEVEL_MAP[id] = LS_CODES[Math.min(LS_CODES.length - 1, Math.floor(i / per))]; });
}
buildLsLevels();
const LS_RANK = {6:8,8:10,10:1,12:41,14:45,16:7,18:9,20:13,22:2,24:44,26:55,28:40,30:36,32:37,34:28,38:16,40:32,42:29,44:17,46:43,48:52,51:58,53:59,55:31,57:26,60:49,63:20,65:33,67:19,69:6,71:14,73:24,75:57,77:50,79:15,81:25,83:4,85:48,87:38,89:60,91:53,93:27,95:56,97:22,99:54,103:21,106:39,108:18,110:30,112:23,114:51,116:12,118:5,120:46,122:11,124:34,126:3,128:35,130:47,132:42};
function lsLevelOf(row){
  const f = LSF[row[0]]; if (!f) return null;
  /* الخريطة بتتبني من مفاتيح LSF؛ لو الصفحة نادت قبل التحميل بنبنيها هنا. */
  if (!Object.keys(LS_LEVEL_MAP).length) { try { buildLsLevels(); } catch (e) {} }
  return LS_LEVEL_MAP[row[0]] || 'A1';
}
function levelCounts(code, track){
  /* المسار البريطاني بيعدّ مقاطعه هو بس (مفيش إيديومز فيه)؛ الأمريكي زي الأول. */
  if (track === 'accent-uk') {
    return { listen: UK_LISTEN.filter(function (x) { return x.lv === code; }).length, themes: [], idioms: 0 };
  }
  const listen = LISTEN.filter(function (r) { return lsLevelOf(r) === code; }).length;
  const themes = IDIOMS.filter(function (g) { return g.level === code; });
  const idioms = themes.reduce(function (n, g) { return n + g.rows.length; }, 0);
  return { listen: listen, themes: themes, idioms: idioms };
}
function trkKey(k){ return k === 'accent-uk' ? 'uk' : 'us'; }
function trkOfKey(k){ return k === 'uk' ? 'accent-uk' : 'accent-us'; }
function levelChips(track, code){
  /* المسارين بقوا كورسين مستقلين: مفيش سويتش بين الأمريكي والبريطاني من جوه
     الكورس، ولا من صفحات المستوى. */
  return null;
}
/* الصفحة بترسم على طول. بيانات الاستماع لو وصلت بعدين (نت بطيء) بنعيد الرسم
   مكانها. بنسأل لحد 30 ثانية، وبنقف لو المستخدم ساب الصفحة. */
function refreshWhenReady(hash, paint){
  let n = 0;
  /* لازم نطلب الملف الأول؛ المراقبة لوحدها مش بتحمّل حاجة. */
  lsLoadData().then(function () { if (location.hash === hash) paint(); }).catch(function () {});
  const t = setInterval(function () {
    n++;
    if (location.hash !== hash) { clearInterval(t); return; }
    if (window.LS_DATA) {
      try { lsUseData(); } catch (e) {}
      if (LISTEN.length || (window.__LS_DB && window.__LS_DB.ok)) { clearInterval(t); paint(); return; }
    }
    if (n > 60) clearInterval(t);
  }, 1000);
}
/* ---- مهارات المستوى: كل مستوى كارت واحد شامل، وجواه المهارات الأربع.
   الاستماع والمحادثة والقراءة والكتابة، وكمان كلمات وتعبيرات لما يكون فيها
   محتوى. المحتوى بيتقسم على المستويات من غير تكرار: كل مقطع استماع وكل كتاب
   قراءة وكل مجموعة تعبيرات بيظهروا تحت مستوى واحد بس. ---- */
const SKILL_LABEL = { listen:'الاستماع', speak:'المحادثة', read:'القراءة', write:'الكتابة', grammar:'الجرامر', words:'كلمات وتعبيرات' };
const SKILL_LABEL_EN = { listen:'Listening', speak:'Speaking', read:'Reading', write:'Writing', grammar:'Grammar', words:'Words and expressions' };
const SKILL_UNIT_EN = { listen:'clips', speak:'lessons', read:'clips', write:'model papers', grammar:'topics', words:'expressions' };
/* كتب القراءة: طلب واحد للصفحة كلها، وكل كتاب بيتحسب على مستوى واحد بس (أول
   مستوى مكتوب في عمود level)، فمفيش كتاب بيتكرر في أكتر من مستوى. الكتب اللي
   من غير مستوى معروف مكانها مكتبة القراءة (read.html) وبس. */
const LV_BOOKS = { buckets:null, promise:null };
function normLv(v){
  const m = String(v == null ? '' : v).toUpperCase().match(/A1|A2|B1|B2|C1|C2/);
  return m ? m[0] : '';
}
function loadBooks(){
  if (LV_BOOKS.promise) return LV_BOOKS.promise;
  let q;
  try { q = db.from('reading_books').select('id,title,level,author,position,published').order('position'); }
  catch (e) { q = { data:[], error:e }; }
  LV_BOOKS.promise = Promise.resolve(q).then(function (r) {
    const rows = ((r && r.data) || []).filter(function (b) { return b && b.title && b.published !== false; });
    const seen = {}, buckets = {};
    rows.forEach(function (b) {
      const id = String(b.id || b.title);
      if (seen[id]) return;
      seen[id] = 1;
      const lv = normLv(b.level);
      (buckets[lv] = buckets[lv] || []).push(b);
    });
    LV_BOOKS.buckets = buckets;
    return buckets;
  }).catch(function () { LV_BOOKS.promise = null; return {}; });
  return LV_BOOKS.promise;
}
function booksOf(level){ return (LV_BOOKS.buckets || {})[level] || []; }
/* كتب المستوى نفسه جوه تاب القراءة. لو مفيش كتب، سطر قصير ولينك المكتبة. */
function levelBooks(level, mount){
  if (!mount) return;
  const draw = function () {
    const books = booksOf(level);
    mount.textContent = '';
    if (!books.length) {
      mount.appendChild(h('p',{class:'pane-empty'},'مفيش كتب قراءة في مستوى ' + level + ' لحد دلوقتي.'));
      mount.appendChild(h('p',{class:'lvl-hint'},'كل الكتب المنشورة في ',
        h('a',{class:'acc-note-link',href:'read.html'},'مكتبة القراءة'),'.'));
      return;
    }
    const grid = h('div',{class:'id-grid'});
    books.forEach(function (b) {
      grid.appendChild(h('a',{class:'read-card',href:'read.html?level=' + encodeURIComponent(level)},
        h('span',{class:'read-code',dir:'ltr'}, level),
        h('span',{class:'read-body'}, h('b',{}, b.title), h('small',{}, b.author || 'كتاب قراءة بمستواك')),
        h('span',{class:'read-go'},'افتح')));
    });
    mount.appendChild(grid);
  };
  if (LV_BOOKS.buckets) { draw(); return; }
  mount.appendChild(h('p',{class:'pane-empty'},'جاري تحميل كتب المستوى…'));
  loadBooks().then(draw);
}
/* أرقام مهارات مستوى واحد: استماع وكلمات وتعبيرات من بيانات الصفحة، وقراءة من
   جدول الكتب، ومحادثة وكتابة مفيش لهم محتوى. */
/* «كلمات وتعبيرات» مش جوه المستوى: ليها كارت واحد تحت كروت المستويات، والفلتر
   بالمستوى جواها بيوصّل الطالب لمستواه من غير تكرار. */
function levelSkills(track, code){
  const c = levelCounts(code, track);
  const sh = (typeof SHADOW !== 'undefined' && SHADOW.rows) ? SHADOW.rows : [];
  const wr = (typeof WRITING !== 'undefined' && WRITING.rows) ? WRITING.rows : [];
  const shLv = sh.filter(function (r) { return String(r.level || '').toUpperCase() === code; });
  const wrLv = wr.filter(function (r) { return String(r.level || '').toUpperCase() === code; });
  return { listen:c.listen, speak:shLv.length, read: booksOf(code).length + readingCountOf(code),
           write:wrLv.length, grammar: grCountOf(code), words: c.idioms };
}
/* الجرامر موزّع على المستويات حسب صعوبة القاعدة (قرار كريم). المفتاح هو slug
   القاعدة من جدول grammar_ref، فأي قاعدة جديدة بتتضاف من غير ما نلمس الكود:
   اللي مش في الخريطة بينزل على B1. */
const GR_LEVEL = {
  'present-simple':'A1','articles':'A1','prepositions-time':'A1','comparatives':'A1',
  'present-continuous':'A2','past-simple':'A2','quantifiers':'A2','future':'A2',
  'present-perfect':'B1','modals':'B1','used-to':'B1','too-enough':'B1',
  'past-continuous':'B2','conditionals':'B2','passive':'B2',
  'past-perfect':'C1','relative-clauses':'C1','gerund-infinitive':'C1',
  'reported-speech':'C2','question-tags':'C2'
};
function grLevelOf(slug) { return GR_LEVEL[slug] || 'B1'; }
function grCountOf(code) { return (GRAMMAR.rows || []).filter(function (r) { return grLevelOf(r.slug) === code; }).length; }
/* كارت مستوى واحد: العنوان + المهارات الأربع جواه + زرار الفتح. */
function levelCard(track, lv, i){
  const code = lv[0], name = lv[1];
  const s = levelSkills(track, code);
  const total = s.listen + s.read + s.speak + s.write + s.grammar + s.words;
  /* لو الكارت عليه صورة، الصورة نفسها بتقول المستوى، فبنشيل شارة الكود من فوق
     عشان الكارت مايبقاش مكرر. */
  const top = h('div',{class:'acc-top'},
    (TRACK_IMGS && TRACK_IMGS[track + ':' + code]) || 'assets/skill-levels/lv-' + code.toLowerCase() + '-v6.jpg' ? '' : h('span',{class:'acc-code',dir:'ltr'}, code),
    h('span',{class:'acc-name'}, name),
    (i === 0 && total) ? h('span',{class:'acc-start'},'ابدأ من هنا') : '');
  const sks = h('div',{class:'acc-sks'});
  /* ست خانات زي جوه المستوى: استماع · محادثة · قراءة · كتابة · جرامر · تعبيرات.
     الخانة الفاضية بتفضل ظاهرة من غير أي كلمة بديلة. */
  /* الخانة اللي مفيهاش رقم مابتتعرضش خالص (كريم ٣٠ ديسمبر: مفيش خانة فاضية
     في النص). المهارة اللي ليها عدد بتظهر بالرقم على طول من نفس بيانات الصفحة. */
  [['listen',s.listen],['speak',s.speak],['read',s.read],['write',s.write],['grammar',s.grammar],['words',s.words]].forEach(function (r) {
    if (!r[1]) return;
    sks.appendChild(h('span',{class:'acc-sk has'},
      h('b',{},SKILL_LABEL[r[0]]),
      h('small',{}, arDigits(r[1]))));
  });
  const body = h('div',{class:'acc-body'},
    h('span',{class:'acc-counts'}, total ? 'المهارات جوه المستوى' : 'المستوى ده بيتجهّز'),
    h('span',{class:'acc-go'}, total ? 'افتح المستوى →' : 'قريب'));
  /* صورة المستوى (لو كريم رفعها من اللوحة) بتبقى بانر فوق الكارت. من غير صورة
     الكارت بيفضل شكله العادي. */
  const img = (TRACK_IMGS || {})[track + ':' + code] || 'assets/skill-levels/lv-' + code.toLowerCase() + '-v6.jpg';
  const kids = [];
  if (img) kids.push(h('img',{class:'acc-thumb',src:img,alt:'',loading:'lazy',decoding:'async'}));
  kids.push(top, sks, body);
  if (!total) return h('div',{class:'acc-level is-empty' + (img ? ' has-img' : '')}, kids);
  return h('a',{class:'acc-level' + (i === 0 ? ' is-start' : '') + (img ? ' has-img' : ''),
    href:'#level-' + trkKey(track) + '-' + code, 'aria-label': code + ' ' + name}, kids);
}
/* سعر المسار في الهيدر: نفس أرقام صفحة الأسعار (public_pricing). لو مفيش سعر
   منشور، السطر بيختفي بدل ما يعرض رقم من دماغه. */
let TK_PRICES = null;
function fillTrackPrice(){
  const nodes = document.querySelectorAll('[data-tk-price]');
  if (!nodes.length) return;
  const apply = function (prices) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tk-price]'), function (n) {
      const v = prices && prices.month1;
      if (!v) { n.style.display = 'none'; return; }
      n.textContent = 'الاشتراك من ' + v + ' للشهر';
      n.style.display = '';
    });
  };
  if (TK_PRICES) { apply(TK_PRICES); return; }
  const K = 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp';
  fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/rpc/public_pricing', {
    method:'POST', cache:'no-store',
    headers:{ apikey:K, Authorization:'Bearer ' + K, 'Content-Type':'application/json' },
    body:'{}'
  }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rows) {
      if (typeof rows === 'string') { try { rows = JSON.parse(rows); } catch (e) { rows = null; } }
      const prices = {};
      (Array.isArray(rows) ? rows : []).forEach(function (x) { if (x && x.slug && x.price_text) prices[x.slug] = x.price_text; });
      TK_PRICES = prices;
      apply(prices);
    })
    .catch(function () { apply(null); });
}
/* كارت «كلمات وتعبيرات» المستقل تحت كروت المستويات: كل التعبيرات في مكان واحد،
   والفلتر بالمستوى جوه الصفحة. لو كريم رفع صورة للكارت من اللوحة بتبقى بانر. */
function idiomsCard(){
  const img = (TRACK_IMGS || {}).idioms || 'assets/skill-levels/idioms.jpg';
  const kids = [];
  if (img) kids.push(h('img',{class:'words-thumb',src:img,alt:'',loading:'lazy',decoding:'async'}));
  kids.push(h('span',{class:'read-code',dir:'ltr'},arDigits(idiomCount())));
  kids.push(h('span',{class:'read-body'},
    h('b',{},TXT('skills.words.title','كلمات وتعبيرات')),
    h('small',{},TXT('skills.words.sub','إيديومز ونطق واختصارات وكلمات بتتقال كل يوم — مقاطع قصيرة بتشتغل جوه المنصة.'))));
  kids.push(h('span',{class:'read-go'},'افتح'));
  return h('section',{class:'read-block'},
    h('h2',{class:'read-h'},TXT('skills.words.h','كلمات وتعبيرات')),
    h('a',{class:'words-card' + (img ? ' has-img' : ''),href:'#idioms'}, kids));
}
/* آخر تاب مفتوح في صفحة المستوى: الرسم بيتكرر لما بيانات الاستماع توصل،
   فبنرجع لنفس التاب بدل ما نرجّعه لأول واحد. */
let LVL_TAB = '';
/* تعبيرات المستوى: نفس مجموعات «كلمات وتعبيرات» بس كل مستوى بيشوف تعبيراته هو،
   من غير تكرار ولا فلتر — التجميع بالموضوع زي ما هو. */
function readingWord(n){ if (isEnUi()) { n = Number(n) || 0; return n === 1 ? '1 clip' : n + ' clips'; } return arDigits(n) + ' ' + (n === 1 ? 'قطعة' : n === 2 ? 'قطعتين' : 'قطع'); }
function levelIdiomGroups(code){
  return IDIOMS.filter(function (g) { return g.level === code && g.rows.length; });
}
function levelIdiomCount(code){
  return levelIdiomGroups(code).reduce(function (n, g) { return n + g.rows.length; }, 0);
}
/* دروس القراءة (js/reading.js): قطعة + سؤالين + كلمات، والعدد بيتقرا من البيانات. */
function readingRowsOf(code){
  return (window.ENG_READING_ALL || []).filter(function (r) { return r.level === code; });
}
/* ملف دروس القراءة (js/reading.js) بيتحمّل أول ما الطالب يفتح تاب القراءة،
   والأعداد بتظهر من js/reading-counts.js قبل كده عشان الكارت يفضل فيه رقم. */
var readingReq = null, readingTried = false;
function loadReading(){
  if (window.ENG_READING_ALL || readingTried) return readingReq || Promise.resolve();
  readingTried = true;
  readingReq = new Promise(function(res){
    var s = document.createElement('script');
    s.src = 'js/reading.js?v=725';
    s.async = true;
    s.onload = function(){ res(); };
    s.onerror = function(){ readingTried = false; res(); };
    document.head.appendChild(s);
    setTimeout(res, 8000);
  });
  return readingReq;
}
/* الشرح العربي للكلمات (js/ls-ar-defs.js) بيتحمّل أول ما درس استماع يفتح. */
function loadArDefs(){
  if (window.LS_AR_DEFS) return Promise.resolve();
  if (window.__arDefsReq) return window.__arDefsReq;
  window.__arDefsReq = new Promise(function(res){
    var s = document.createElement('script');
    s.src = 'js/ls-ar-defs.js?v=725';
    s.async = true;
    s.onload = function(){ res(); };
    s.onerror = function(){ window.__arDefsReq = null; res(); };
    document.head.appendChild(s);
    setTimeout(res, 8000);
  });
  return window.__arDefsReq;
}
function readingCountOf(code){
  const rows = readingRowsOf(code);
  if (rows.length) return rows.length;
  const c = window.ENG_READING_COUNTS || {};
  return c[code] || 0;
}
/* v1102 — كارت المستوى الموحّد (كريم ٣١ ديسمبر): كل تابات المستوى (قراءة، جرامر،
   كتابة، محادثة) بقت بنفس شكل كارت الاستماع بالحرف — أيقونة المهارة، رقم العنصر
   في دايرة، الاسم، شرائح وصف صغيرة، وحالة بلون (مفتوح / مقفول / خلصت). */
function lvlNumBadge(n){
  const num = document.createElement('span');
  num.className = 'ls-num-badge';
  num.style.cssText = 'width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:.7rem;flex:0 0 auto;background:#EAF7FA;color:#0A7C8C;border:1px solid #D6ECF2';
  num.textContent = arDigits(n);
  return num;
}
function lvlStateChip(done, locked){
  const st = document.createElement('span');
  st.className = 'ls-state';
  const map = done
    ? { t: isEnUi() ? 'Done' : 'خلصت', bg: '#E8F7EE', fg: '#12784A', bd: '#CDEBDA' }
    : (locked ? { t: isEnUi() ? 'Locked' : 'مقفول', bg: '#F1F4F7', fg: '#6B7C8C', bd: '#E1E8EE' }
              : { t: isEnUi() ? 'Open' : 'مفتوح', bg: '#EAF7FA', fg: '#0A7C8C', bd: '#CFE9F0' });
  st.style.cssText = 'font-size:.64rem;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap;background:' + map.bg + ';color:' + map.fg + ';border:1px solid ' + map.bd;
  st.textContent = map.t;
  return st;
}
function lvlMarkDone(card){
  const st = card && card.querySelector('.ls-state');
  if (!st) return;
  st.style.background = '#E8F7EE'; st.style.color = '#12784A'; st.style.borderColor = '#CDEBDA';
  st.textContent = isEnUi() ? 'Done' : 'خلصت';
}
function lvlLocalDone(key, val){
  try {
    const a = JSON.parse(localStorage.getItem(key) || '[]') || [];
    if (a.indexOf(val) < 0) { a.push(val); localStorage.setItem(key, JSON.stringify(a.slice(-300))); }
  } catch (e) {}
}
function lvlRowCard(o){
  o = o || {};
  const card = document.createElement('article');
  card.className = 'ls-card lvl-card';
  card.style.cssText = 'margin:6px 0;padding:0;border:0;background:transparent';
  const open = document.createElement(o.tag === 'button' ? 'button' : 'a');
  open.className = 'ls-open lvl-card-open';
  if (o.tag === 'button') { open.type = 'button'; }
  else { open.href = o.href || 'javascript:void(0)'; }
  open.style.cssText = 'display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:8px;padding:8px 10px;border-radius:14px;background:var(--surface,#fff);border:1px solid var(--line,#E3EBF1);text-decoration:none;color:inherit;text-align:start;cursor:pointer;font:inherit;width:100%';
  const ico = document.createElement('span');
  ico.setAttribute('aria-hidden', 'true');
  ico.style.cssText = 'width:28px;height:28px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;background:#F1F9FB;color:#0A7C8C;flex:0 0 auto;font-size:.9rem';
  ico.textContent = o.icon || '\u2728';
  const col = document.createElement('span');
  col.style.cssText = 'display:flex;flex-direction:column;gap:1px;min-width:0';
  const name = document.createElement('b');
  name.style.cssText = 'font-size:.9rem;font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  name.textContent = o.title || '';
  if (o.titleDir) { name.dir = o.titleDir; if (o.titleLang) name.lang = o.titleLang; }
  col.appendChild(name);
  if (o.sub) {
    const sb = document.createElement('span');
    sb.style.cssText = 'font-size:.64rem;color:#7A8FA1;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    if (o.subDir) { sb.dir = o.subDir; sb.lang = 'en'; }
    sb.textContent = o.sub;
    col.appendChild(sb);
  }
  if (o.chips && o.chips.length) {
    const row = document.createElement('span');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-top:2px';
    o.chips.forEach(function (t) {
      const ch = document.createElement('span');
      ch.style.cssText = 'font-size:.62rem;font-weight:700;color:#41586B;background:#F1F7FA;border:1px solid #E4EEF4;border-radius:999px;padding:1px 7px;line-height:1.45';
      ch.textContent = t;
      row.appendChild(ch);
    });
    col.appendChild(row);
  }
  open.append(ico, col, lvlNumBadge(o.num || 1), lvlStateChip(!!o.done, !!o.locked));
  card.appendChild(open);
  if (o.onOpen) open.addEventListener('click', function (e) {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;
    e.preventDefault();
    o.onOpen(open, card);
  });
  return card;
}
function readingCard(r, idx){
  /* v1102 — القطعة بقت كارت مستوى عادي (رقم + عنوان + شرائح + حالة)، والنص
     والأسئلة بتتفتح جواه لما الطالب يدوس على الكارت. */
  const qN = (r.qs || []).length;
  const doneKey = 'lvl-read-done';
  let wasDone = false;
  try { wasDone = (JSON.parse(localStorage.getItem(doneKey) || '[]') || []).indexOf(r.title) >= 0; } catch (e) {}
  const qChip = !qN ? '' : (isEnUi()
    ? (qN === 1 ? '1 question' : qN + ' questions')
    : (qN === 1 ? 'سؤال فهم' : (qN === 2 ? 'سؤالين فهم' : arDigits(qN) + ' أسئلة فهم')));
  const card = lvlRowCard({ tag:'button', icon:'\u{1F4D6}', num: idx || 1, title: r.title,
    titleDir:'ltr', titleLang:'en', chips:[qChip].filter(Boolean), done: wasDone,
    onOpen: function (op) {
      const open = body.style.display === 'none';
      body.style.display = open ? 'grid' : 'none';
      body.hidden = !open;
      op.setAttribute('aria-expanded', String(open));
    } });
  let answered = 0;
  const body = h('div');
  body.hidden = true;
  /* v1103 — display:none صريح: خاصية hidden لوحدها بتخسر قدام display:grid،
     فالنص كان بيفضل مفتوح على طول والتاب يبقى طويل. */
  body.style.cssText = 'display:none;gap:10px;padding:10px 12px 12px;margin-top:4px;border:1px solid var(--line,#E3EBF1);border-radius:14px;background:var(--surface,#fff)';
  const pass = h('p',{dir:'ltr',lang:'en'}, r.passage);
  pass.style.cssText = 'margin:0;font-size:.86rem;line-height:1.75;color:var(--text)';
  body.appendChild(pass);
  r.qs.forEach(function (q) {
    const qp = h('p',{dir:'ltr',lang:'en'}, q.stem);
    qp.style.cssText = 'margin:4px 0 0;font-size:.85rem;font-weight:700;color:var(--text)';
    const row = h('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
    const note = h('span');
    note.style.cssText = 'font-size:.78rem;font-weight:700;min-height:1em';
    q.opts.forEach(function (o, i) {
      const b = h('button',{type:'button',dir:'ltr',lang:'en'}, o);
      b.style.cssText = 'padding:6px 10px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--text);font:inherit;font-size:.8rem;cursor:pointer';
      b.addEventListener('click', function () {
        const right = i === q.ans;
        note.textContent = right ? '✓' : '✗';
        note.style.color = right ? '#0A93A6' : '#C0392B';
        b.style.borderColor = right ? '#0A93A6' : '#C0392B';
        if (!q.__a) { q.__a = 1; answered += 1; }
        if (qN && answered >= qN) { lvlLocalDone(doneKey, r.title); lvlMarkDone(card); }
      });
      row.appendChild(b);
    });
    body.append(qp, row, note);
  });
  if (r.vocab && r.vocab.length) {
    const v = h('div');
    v.style.cssText = 'display:grid;gap:4px;border-top:1px dashed var(--line);padding-top:8px';
    r.vocab.forEach(function (x) {
      v.appendChild(h('small',{dir:'ltr',lang:'en'}, x[0] + ' — ' + x[1]));
    });
    v.style.fontSize = '.8rem';
    body.appendChild(v);
  }
  card.appendChild(body);
  return card;
}
/* مرجع الجرامر: نفس جدول grammar.html (public.grammar_ref). الكارت في شبكة
   المهارات بياخد عدد المواضيع الحقيقي من الداتا، والمواضيع نفسها بتفتح من جوه
   الكارت على القاعدة في grammar.html. */
const GRAMMAR = { rows:null, promise:null };
function loadGrammar(){
  if (GRAMMAR.promise) return GRAMMAR.promise;
  const sb = window.__sb;
  if (!sb || typeof sb.from !== 'function') { GRAMMAR.rows = []; return Promise.resolve([]); }
  GRAMMAR.promise = sb.from('grammar_ref').select('slug,title,summary,position')
    .eq('published', true).order('position')
    .then(function (r) { GRAMMAR.rows = (r && r.data) ? r.data : []; return GRAMMAR.rows; })
    .catch(function () { GRAMMAR.rows = []; return GRAMMAR.rows; });
  return GRAMMAR.promise;
}
function topicWord(n){
  n = Number(n) || 0;
  if (isEnUi()) return n === 1 ? '1 topic' : n + ' topics';
  if (n === 1) return 'موضوع واحد';
  if (n === 2) return 'موضوعين';
  if (n >= 3 && n <= 10) return arDigits(n) + ' مواضيع';
  return arDigits(n) + ' موضوع';
}
/* نماذج الكتابة: نفس جدول writing.html (public.writing_models). الكارت بياخد
   العدد الحقيقي من الداتا، والقايمة بتفتح النموذج نفسه في writing.html. */
const WRITING = { rows:null, promise:null };
function loadWriting(){
  if (WRITING.promise) return WRITING.promise;
  const sb = window.__sb;
  if (!sb || typeof sb.from !== 'function') { WRITING.rows = []; return Promise.resolve([]); }
  WRITING.promise = sb.from('writing_models').select('slug,title,kind,words,position,level')
    .eq('published', true).order('position')
    .then(function (r) { WRITING.rows = (r && r.data) ? r.data : []; return WRITING.rows; })
    .catch(function () { WRITING.rows = []; return WRITING.rows; });
  return WRITING.promise;
}
/* دروس الشادوينج: نفس جدول shadow.html (public.shadowing_lessons). */
const SHADOW = { rows:null, promise:null };
function loadShadow(){
  if (SHADOW.promise) return SHADOW.promise;
  const sb = window.__sb;
  if (!sb || typeof sb.from !== 'function') { SHADOW.rows = []; return Promise.resolve([]); }
  SHADOW.promise = sb.from('shadowing_lessons').select('id,level,title,subtitle,position,published').order('position')
    .then(function (r) {
      SHADOW.rows = ((r && r.data) || []).filter(function (l) { return l.published !== false; });
      return SHADOW.rows;
    })
    .catch(function () { SHADOW.rows = []; return SHADOW.rows; });
  return SHADOW.promise;
}
function lessonWord(n){
  n = Number(n) || 0;
  if (isEnUi()) return n === 1 ? '1 lesson' : n + ' lessons';
  if (n === 1) return 'درس واحد';
  if (n === 2) return 'درسين';
  if (n >= 3 && n <= 10) return arDigits(n) + ' دروس';
  return arDigits(n) + ' درس';
}
function modelWord(n){
  n = Number(n) || 0;
  if (isEnUi()) return n === 1 ? '1 model paper' : n + ' model papers';
  if (n === 1) return 'نموذج واحد';
  if (n === 2) return 'نموذجين';
  if (n >= 3 && n <= 10) return arDigits(n) + ' نماذج';
  return arDigits(n) + ' نموذج';
}
const WRITE_KIND = { email:'إيميل', paragraph:'فقرة', essay:'مقال', story:'قصة' };
/* v1088 — هيكل المستوى يظهر فورًا (كريم ٣٠ ديسمبر). أول رسم لصفحة المستوى كان
   مستني bootstrap الجلسة والبروفايل (٣.٥ ثانية أو أكتر على الشبكة الضعيفة)،
   فالطالب يشوف صفحة فاضية. بنحط الست كروت فورًا بأرقام محفوظة من آخر زيارة،
   والرندر الحقيقي بيشيل الهيكل ده أول ما يشتغل. */
function showLevel(track, code, wantTab){
  const myHash = location.hash;
  paint();
  refreshWhenReady(myHash, paint);
  function paint(){
  const lv = CEFR_LEVELS.filter(function (x) { return x[0] === code; })[0] || CEFR_LEVELS[0];
  const a = ACCENTS[track] || ACCENTS['accent-us'];
  const s = levelSkills(track, lv[0]);
  /* الجرامر بيتحمّل مع رسم المستوى؛ أول ما يوصل بنعيد الرسم عشان الكارت يطلع
     بعدده الحقيقي بدل ما يطلع صفر أو «» كدب. */
  const again = function () { if (location.hash === myHash) paint(); };
  if (!GRAMMAR.rows) loadGrammar().then(again);
  /* الكتابة والمحادثة بيجيبوا عددهم الحقيقي من الداتا؛ الكارت بيفضل «»
     لو الجدول فاضي، مش بيعرض رقم من دماغه. */
  if (!WRITING.rows) loadWriting().then(again);
  if (!SHADOW.rows) loadShadow().then(again);
  /* مقاطع الاستماع بتيجي متأخرة على النت البطيء؛ من غير السطر ده الصفحة كانت
     تفضل «المستوى فيه ٠ درس» والاستماع من غير رقم رغم إن الداتا وصلت. */
  const open = { frame: null };
  /* التابات: الأربع مهارات بالترتيب، وكلمات وتعبيرات في الآخر لما يكون فيها
     محتوى للمستوى ده. التاب الفاضي بيفتح على سطر واحد بيقول الحقيقة. */
  const idiomGroups = levelIdiomGroups(lv[0]);
  const idiomN = levelIdiomCount(lv[0]);
  /* نماذج الكتابة موزّعة على المستويات (writing_models.level) — كل مستوى يشوف نماذجه. */
  const wRows = (WRITING.rows || []).filter(function (r) {
    return String(r.level || '').toUpperCase() === lv[0];
  });
  /* المحادثة بتتعرض لمستوى الطالب بس (قرار كريم ٢٦ ديسمبر): كل مستوى له دروسه. */
  const shRows = (SHADOW.rows || []).filter(function (l) {
    return String(l.level || '').toUpperCase() === lv[0];
  });
  const gRowsAll = GRAMMAR.rows || [];
  const gRows = gRowsAll.filter(function (r) { return grLevelOf(r.slug) === lv[0]; });
  /* الست خانات بتظهر كلها في كل مستوى: استماع · محادثة · كتابة · قراءة · جرامر ·
     تعبيرات. اللي مفيهوش محتوى بيفضل ظاهر من غير رقم ومن غير أي كلمة بديلة. */
  /* الأرقام بتتحفظ بعد كل رسم ناجح، فالزيارة اللي بعدها بتعرضها فورًا. */
  const __ck = 'lvl-nums:' + track + ':' + code;
  let __c = {}; try { __c = JSON.parse(localStorage.getItem(__ck) || '{}') || {}; } catch (e) { __c = {}; }
  const __n = function (real, key) { return (real === 0 || real) ? real : (__c[key] || 0); };
  const tabs = [
    { id:'listen', n:__n(s.listen,'listen'), sub: (!s.listen && track === 'accent-uk') ? (isEnUi()?'Soon':'قريبًا') : null },
    { id:'speak', n:__n(shRows.length,'speak'), sub:shRows.length ? lessonWord(shRows.length) : null },
    { id:'read', n:__n(s.read,'read'), sub: readingCountOf(lv[0]) ? readingWord(readingCountOf(lv[0])) : null },
    { id:'write', n:__n(wRows.length,'write'), sub:wRows.length ? modelWord(wRows.length) : null },
    { id:'grammar', n:__n(gRows.length,'grammar'), sub:gRows.length ? topicWord(gRows.length) : null },
    { id:'words', n:__n(idiomN,'words'), sub:idiomN ? exprWord(idiomN) : null }
  ];
  try { if (s.listen || shRows.length || wRows.length || gRows.length || idiomN) localStorage.setItem(__ck, JSON.stringify({listen: s.listen, speak: shRows.length, read: s.read, write: wRows.length, grammar: gRows.length, words: idiomN})); } catch (e) {}
  const has = tabs.filter(function (t) { return t.n; }).map(function (t) { return t.id; });
  const wanted = wantTab || LVL_TAB;
  let active = has.indexOf(wanted) >= 0 ? wanted : (has[0] || 'listen');
  if (!has.length) active = 'listen';
  const SKILL_ICO = { listen:'\u{1F3A7}', speak:'\u{1F3A4}', read:'\u{1F4D6}', write:'\u270D\uFE0F', grammar:'\u{1F4D8}', words:'\u{1F4AC}' };
  const SKILL_UNIT = { listen:'مقطع', speak:'تمرين', read:'كتاب', write:'تدريب', words:'تعبير' };
  /* دروس المستوى: عددها هو اللي عليه شريط التقدّم في الهيدر. */
  const lvlLessons = (track === 'accent-uk'
    ? UK_LISTEN.filter(function (x) { return x.lv === lv[0]; }).map(function (x) { return { id: x.u }; })
    : LISTEN.filter(function (row) {
        const f = LSF[row[0]];
        return f && lsLevelOf(row) === lv[0];
      }).map(function (row) { return { id: row[0] }; }));
  const doneN = lvlLessons.filter(function (x) { return doneSet.has(x.id); }).length;
  const pct = lvlLessons.length ? Math.round(doneN * 100 / lvlLessons.length) : 0;
  const heroEl = h('section',{class:'lvl-hero'},
    h('span',{class:'lvl-eyebrow'}, a.title),
    h('h1',{}, h('span',{class:'lvl-code'}, a.code), lv[0] + ' \u00B7 ' + lv[1]),
    h('p',{class:'lvl-line'}, 'مستوى ' + lv[0] + ' من مسار ' + a.title + ' \u2014 المهارات كلها في مكان واحد.'),
    h('div',{class:'lvl-prog'},
      h('div',{class:'lvl-prog-top'},
        h('span',{}, doneOK
          ? 'خلّصت ' + arDigits(doneN) + ' من ' + arDigits(lvlLessons.length) + ' درس'
          : 'المستوى فيه ' + arDigits(lvlLessons.length) + ' درس'),
        h('b',{}, arDigits(pct) + '%')),
      h('div',{class:'lvl-prog-bar'}, h('div',{class:'lvl-prog-fill',style:'width:'+pct+'%'}))));
  const strip = h('div',{class:'lvl-tabs is-cards','role':'tablist'});
  const pane = h('div',{class:'lvl-pane'});
  const buttons = {};
  const paintPane = function () {
    Object.keys(buttons).forEach(function (k) {
      buttons[k].classList.toggle('on', k === active);
      buttons[k].setAttribute('aria-selected', k === active ? 'true' : 'false');
    });
    pane.textContent = '';
    if (active === 'listen') {
      if (!s.listen) { pane.appendChild(h('p',{class:'pane-empty'},'مفيش مقاطع استماع في مستوى ' + lv[0] + ' لحد دلوقتي.')); return; }
      pane.appendChild(track === 'accent-uk' ? ukCards(lv[0]) : listeningCards(lv[0]));
      return;
    }
    if (active === 'read') {
      if (!window.ENG_READING_ALL) loadReading().then(function () { if (active === 'read') paintPane(); });
      const rows = readingRowsOf(lv[0]);
      if (rows.length) {
        const sec = h('section',{class:'id-sec'});
        sec.appendChild(h('h3',{class:'id-sech'},
          h('b',{},'قطع القراءة'),
          h('small',{}, readingWord(rows.length))));
        const grid = h('div',{class:'id-grid'});
        rows.forEach(function (r, i) { grid.appendChild(readingCard(r, i + 1)); });
        sec.appendChild(grid);
        pane.appendChild(sec);
      }
      const m = h('div',{class:'id-grid','data-read-level':lv[0]});
      pane.appendChild(m);
      levelBooks(lv[0], m);
      return;
    }
    if (active === 'words') {
      /* كل موضوع في قسم بعنوانه، والكروت بنفس شكل صفحة «كلمات وتعبيرات». */
      idiomGroups.forEach(function (g) {
        const sec = h('section',{class:'id-sec'});
        sec.appendChild(h('h3',{class:'id-sech'},
          h('b',{}, g.t),
          h('small',{}, exprWord(g.rows.length))));
        const grid = h('div',{class:'id-grid'});
        g.rows.forEach(function (r) { grid.appendChild(idiomCard(r)); });
        sec.appendChild(grid);
        pane.appendChild(sec);
      });
      return;
    }
    if (active === 'grammar') {
      const sec = h('section',{class:'gr-sec'});
      sec.appendChild(h('h3',{class:'id-sech'},
        h('b',{},'جرامر'),
        h('small',{}, topicWord(gRows.length))));
      const grid = h('div',{class:'gr-grid'});
      gRows.forEach(function (r, i) {
        grid.appendChild(lvlRowCard({ href:'grammar.html#' + r.slug, icon:'\u{1F4D8}', num:i + 1,
          title: r.title || '', sub: r.summary || '' }));
      });
      sec.appendChild(grid);
      pane.appendChild(sec);
      return;
    }
    if (active === 'speak') {
      /* المحادثة = تدريب الشادوينج: اسمع، ركّب، قول. الدروس المفلترة على مستوى
         الصفحة بس؛ المستويات التانية ليها دروسها. */
      if (!shRows.length) { pane.appendChild(h('p',{class:'pane-empty'},'تدريب المحادثة لمستوى ' + lv[0] + ' مش منزّل. أول ما ينزل هتلاقيه هنا.')); return; }
      const sec = h('section',{class:'gr-sec'});
      sec.appendChild(h('h3',{class:'id-sech'},
        h('b',{},'تدريب المحادثة'),
        h('small',{}, lessonWord(shRows.length))));
      const grid = h('div',{class:'gr-grid'});
      shRows.forEach(function (l, i) {
        grid.appendChild(lvlRowCard({ href:'shadow.html#l-' + l.id, icon:'\u{1F3A4}', num:i + 1,
          title: l.title || '', sub: l.subtitle || '' }));
      });
      sec.appendChild(grid);
      pane.appendChild(sec);
      return;
    }
    if (active === 'write') {
      /* الكتابة = نماذج إجابات كاملة من writing_models، وكل واحد بيفتح النموذج
         نفسه في writing.html. */
      if (!wRows.length) { pane.appendChild(h('p',{class:'pane-empty'},'نماذج الكتابة لمستوى ' + lv[0] + ' مش منزّلة. أول ما تنزل هتلقاها هنا.')); return; }
      const sec = h('section',{class:'gr-sec'});
      sec.appendChild(h('h3',{class:'id-sech'},
        h('b',{},'نماذج الكتابة'),
        h('small',{}, modelWord(wRows.length))));
      const grid = h('div',{class:'gr-grid'});
      wRows.forEach(function (r, i) {
        grid.appendChild(lvlRowCard({ href:'writing.html#' + r.slug, icon:'\u270D\uFE0F', num:i + 1,
          title: r.title || '',
          chips: [WRITE_KIND[r.kind] || r.kind || '', r.words ? arDigits(r.words) + ' كلمة' : ''].filter(Boolean) }));
      });
      sec.appendChild(grid);
      pane.appendChild(sec);
      return;
    }
    pane.appendChild(h('p',{class:'pane-empty'},'الكتابة في مستوى ' + lv[0] + ' مش منزّلة. أول ما تنزل هتلاقيها هنا.'));
  };
  /* المهارة الفاضية بتفضل ظاهرة زي أي كارت، بس من غير كلمة «». */
  tabs.forEach(function (t) {
    const b = h('button',{class:'lvl-tab','type':'button','role':'tab','data-tab':t.id},
      h('span',{class:'lvl-ico','aria-hidden':'true'}, SKILL_ICO[t.id] || '\u2728'),
      h('b',{},(isEnUi()?SKILL_LABEL_EN:SKILL_LABEL)[t.id]),
      h('small',{}, t.sub != null ? t.sub : (t.n ? (isEnUi()? String(t.n) : arDigits(t.n)) + ' ' + (isEnUi()?SKILL_UNIT_EN:SKILL_UNIT)[t.id] : '')));
    b.addEventListener('click', function () { active = t.id; LVL_TAB = t.id; paintPane(); });
    buttons[t.id] = b;
    strip.appendChild(b);
  });
  paintPane();
  show(
    h('a',{class:'back',href:'#'+track},a.title),
    heroEl,
    strip,
    pane);
  }
}
function showAccent(key){
  if (!trackLive(key)) key = liveTracks()[0];
  const a = ACCENTS[key] || ACCENTS['accent-us'];
  const myHash = location.hash;
  paint();
  refreshWhenReady(myHash, paint);
  function paint(){
  const ladder = h('div',{class:'acc-ladder'});
  const fill = function () {
    ladder.textContent = '';
    CEFR_LEVELS.forEach(function (lv, i) { ladder.appendChild(levelCard(key, lv, i)); });
  };
  fill();
  /* هيدر المسار: صورة + اسم + أرقام كبيرة + «إيه اللي هتاخده» + معاينة مجانية
     + السعر وزرار الاشتراك (السعر بيتجاب من نفس أرقام صفحة الأسعار). */
  const uk = key === 'accent-uk';
  const listenN = uk ? UK_LISTEN.length : LISTEN.length;
  const booksN = Object.keys(LV_BOOKS.buckets || {}).reduce(function (n, k) { return n + booksOf(k).length; }, 0);
  /* عدّاد الاستماع ميتعرضش صفر قبل ما البيانات توصل: بنحط شرطة لحد ما تتحمّل. */
  const lsReady = !!window.LS_DATA || !!(window.__LS_DB && window.__LS_DB.ok);
  const listenTxt = (uk || lsReady) ? arDigits(listenN) : '—';
  const stats = [[arDigits(CEFR_CODES.length), 'مستويات'], [listenTxt, 'مقطع استماع']];
  if (!uk) stats.push([arDigits(idiomCount()), 'تعبير وكلمة']);
  if (booksN) stats.push([arDigits(booksN), 'كتاب قراءة']);
  const firstLevel = CEFR_CODES.filter(function (code) {
    const s2 = levelSkills(key, code);
    return s2.listen || s2.read;
  })[0] || 'A1';
  const bullets = uk ? [
    'مقاطع British Council بأكسنت بريطاني، وورقة عمل PDF مع كل مقطع.',
    'مستويات A1 وA2 وB1، وكل مستوى فيه المهارات الأربع.',
    'كل حاجة بتتفتح جوه المنصة، من غير تحميل.',
    'تختار مستواك وتبدأ من غير ترتيب معقد.'
  ] : [
    arDigits(listenN) + ' مقطع استماع قصير بأكسنت أمريكي.',
    'كل مستوى فيه تابات: استماع ومحادثة وقراءة وكتابة.',
    'كتب قراءة مقسّمة على المستويات، وكل كتاب مرة واحدة في مكانه.',
    'كل تعبير بمقطعه ومعناه ومثاله.'
  ];
  /* خلفية الهيدر تدرّج بهوية المنصة (مش صورة الكارت، عشان الكلام مايتكررش). */
  const hero = h('section',{class:'tk-hero'},
    h('div',{class:'tk-hero-in'},
      h('h1',{}, a.title),
      h('div',{class:'tk-stats'}, stats.map(function (st) {
        return h('div',{class:'tk-stat'}, h('b',{}, st[0]), h('span',{}, st[1]));
      })),
      h('div',{class:'tk-cta'},
        h('a',{class:'btn',href:'https://wa.me/201558582141',target:'_blank',rel:'noopener'},'اشترك وابدأ'))));
  fillTrackPrice();
  show(
    h('a',{class:'back',href:'#skills'},'مهارات اللغة'),
    hero,
    ladder);
  /* الكتب وصور المستويات بيوصلوا بعد الرسم، فبنكمّل بيهم من غير ما نرجّع الصفحة لفوق. */
  Promise.all([loadBooks(), trackImgs()]).then(function () {
    if (location.hash === myHash) fill();
  });
  }
}

const PAIRS = [
  { units: [1, 2], label: 'الوحدتين 1 و 2', cover: 'Units 1 & 2' },
  { units: [3, 4], label: 'الوحدتين 3 و 4', cover: 'Units 3 & 4' },
  { units: [5, 6], label: 'الوحدتين 5 و 6', cover: 'Units 5 & 6' }
];
/* Business English كورس بالمستويات: كل مستوى وحدتين، وبيتعرض بنفس شكل بطاقات
   الشهور في صفحة الاستكشاف بس باسم المستوى بدل اسم الشهر. المستويات B2 وC1
   متسجلة في الداتابيز بس مش منشورة، فمش بتظهر هنا. */
const BUSINESS_PAIRS = [
  { units: [1, 2], code: 'A1', title: 'المستوى A1 — أساسيات الشغل', img: 'assets/business-cover.jpg' },
  { units: [3, 4], code: 'A2', title: 'المستوى A2 — التواصل اليومي', img: 'assets/business-cover.jpg' },
  { units: [5, 6], code: 'B1', title: 'المستوى B1 — الاجتماعات والإيميلات', img: 'assets/business-cover.jpg' }
];

const UNIT_NAMES = {
  grade10: ["Egypt's Heritage","Hands Help, Hearts Care","Truth Vs. Lies","Save and Shine","Using Technology at Schools","Job Hunting"],
  grade11: ["Egypt - Africa Cooperation","Startups & Young Entrepreneurs","Sustainable Development Goals (SDGs)","Natural Disasters","Media Manipulation","Soft Skills Vs. Hard Skills"],
  grade12: ["Inside the World of Care","The Power of Machines","Protect Nature, Protect Future","Marine Life","From Muscles to Mindset","Let's Hang Out"]
};
/* كروت الشهور (js/courses-cards.js) بتستخدم نفس الأسماء عشان تعرض وحدات
   الشهر اللي مفيهوش دروس بدل «0 درس». */
window.engUnitNames = unitNamesFor;
function unitNamesFor(g){
  /* أسماء الوحدات بقت تيجي من جدول unit_titles (بيعدّلها مستر كريم بنفسه)،
     ولو الجدول ما وصلش بنرجع للأسماء المكتوبة تحت. */
  try { if (g) window.__unitNamesGrade = g; } catch (e) {}
  var o = window.__unitNames && window.__unitNames[g];
  return (o && o.length) ? o : (UNIT_NAMES[g] || []);
}



/* ---- session unlock: lessons open one after another; per-course switch, off by default ---- */
const PASS_MARK = 0.6;
let lockMap = new Map();
async function courseMeta(id){
  let r = await db.from('courses').select('title,grade,gate_lessons,access_days').eq('id', id).maybeSingle();
  if (r.error) r = await db.from('courses').select('title,grade').eq('id', id).maybeSingle();
  return r;
}
// Any read that fails leaves that part unlocked, so a student is never stuck by a technical problem.
async function computeGate(grade, lessons){
  const info = { on:false, locks:new Map(), blocker:null };
  if (isAdmin || !lessons.length) return info;
  info.on = true;
  const ids = lessons.map(x => x.id);
  const [qq, qr, vw, vr] = await Promise.all([
    db.from('lesson_quiz_questions').select('lesson_id').in('lesson_id', ids),
    db.from('lesson_quiz_results').select('lesson_id,score,total').in('lesson_id', ids),
    db.from('vocab_words').select('unit').eq('grade', grade),
    db.from('vocab_test_results').select('unit,score,total').eq('grade', grade)
  ]);
  const hasQuiz = new Set((!qq.error && qq.data || []).map(x => x.lesson_id));
  const quizOK = new Set((!qr.error && qr.data || []).filter(x => x.total > 0 && x.score / x.total >= PASS_MARK).map(x => x.lesson_id));
  const words = {};
  (!vw.error && vw.data || []).forEach(x => { if (x.unit) words[x.unit] = (words[x.unit] || 0) + 1; });
  const vocabOK = new Set((!vr.error && vr.data || []).filter(x => x.total > 0 && x.score / x.total >= PASS_MARK).map(x => x.unit));
  const needVocab = u => !vr.error && !vw.error && (words[u] || 0) >= 4 && !vocabOK.has(u);
  const seq = lessons.slice().sort((a, b) => (a.unit || 99) - (b.unit || 99) || (a.position || 0) - (b.position || 0));
  const passed = l => hasQuiz.has(l.id) ? quizOK.has(l.id) : doneSet.has(l.id);
  let blocker = null, prevUnit = null;
  seq.forEach(l => {
    const first = l.unit && l.unit !== prevUnit;
    prevUnit = l.unit;
    if (!blocker && first && needVocab(l.unit)) blocker = { type:'vocab', unit:l.unit, text:'اعمل اختبار كلمات الوحدة ' + l.unit + ' الأول' };
    if (blocker) { info.locks.set(l.id, blocker); return; }
    if (!passed(l)) blocker = { type:'lesson', id:l.id, text:'خلّص «' + l.title + '»' + (hasQuiz.has(l.id) ? ' وانجح في تدريبه' : '') + ' الأول' };
  });
  info.blocker = blocker;
  return info;
}
async function gateFor(courseId, grade, lessons){
  try { return await computeGate(grade, lessons); } catch (e) { return { on:false, locks:new Map(), blocker:null }; }
}
function vocabTest(grade, unit, mount, onPass){
  mount.replaceChildren(h('p',{class:'best'},'جاري تجهيز الأسئلة…'));
  db.from('vocab_words').select('id,word,meaning').eq('grade', grade).eq('unit', unit).then(r => {
    const all = (!r.error && r.data) || [];
    if (all.length < 4) { mount.replaceChildren(h('p',{class:'best'},'الاختبار مش جاهز.')); return; }
    const shuffle = a => a.slice().sort(() => Math.random() - .5);
    const picked = shuffle(all).slice(0, 10);
    const form = h('form',{});
    picked.forEach((w, i) => {
      const others = shuffle(all.filter(x => x.id !== w.id && x.meaning !== w.meaning)).slice(0, 3).map(x => x.meaning);
      const opts = shuffle([w.meaning, ...others]);
      const box = h('fieldset',{class:'vt-q'}, h('legend',{lang:'en'}, (i + 1) + '. ' + w.word));
      opts.forEach(o => box.append(h('label',{}, h('input',{type:'radio',name:'vt-'+i,value:o}), h('span',{}, o))));
      form.append(box);
    });
    const out = h('p',{class:'vt-out',role:'status'});
    const go = h('button',{class:'gate-btn',type:'submit'},'سلّم الاختبار');
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      let score = 0, miss = false;
      picked.forEach((w, i) => { const s = form.querySelector('input[name="vt-'+i+'"]:checked'); if (!s) miss = true; else if (s.value === w.meaning) score++; });
      if (miss) { out.textContent = 'جاوب على كل الأسئلة الأول.'; return; }
      go.disabled = true;
      const ok = score / picked.length >= PASS_MARK;
      const rec = await db.rpc('record_vocab_test', { p_unit: unit, p_score: score, p_total: picked.length });
      if (rec.error) { out.textContent = 'ماتحفظش، جرّب تاني.'; go.disabled = false; return; }
      if (ok) { out.textContent = 'نجحت: ' + score + ' من ' + picked.length + '. دروس الوحدة اتفتحت 🎉'; setTimeout(onPass, 1200); }
      else { out.textContent = 'جبت ' + score + ' من ' + picked.length + '. محتاج ' + Math.ceil(picked.length * PASS_MARK) + ' عشان تعدّي. راجع الكلمات وجرّب تاني.'; go.disabled = false; }
    });
    form.append(go, out);
    mount.replaceChildren(h('h3',{},'اختبار كلمات الوحدة ' + unit), form);
  });
}
function gatePanel(info, courseId, grade, reload){
  if (!info.on) return '';
  const b = info.blocker;
  if (!b) return h('div',{class:'gate ok'}, h('p',{}, 'كل دروس الكورس مفتوحة ليك ✓'));
  const box = h('div',{class:'gate'});
  if (b.type === 'vocab') {
    const mount = h('div',{});
    box.append(h('h3',{},'الخطوة الجاية: اختبار الكلمات 🔑'), h('p',{},'عشان تفتح دروس الوحدة ' + b.unit + '، اعمل اختبار كلمات قصير (10 أسئلة) وانجح فيه بـ 60% أو أكتر.'));
    const btn = h('button',{class:'gate-btn',type:'button'},'ابدأ اختبار الكلمات');
    btn.addEventListener('click', () => { btn.hidden = true; vocabTest(grade, b.unit, mount, reload); });
    box.append(btn, mount);
  } else {
    box.append(h('h3',{},'الخطوة الجاية 🔑'), h('p',{}, b.text + ' عشان باقي الدروس تتفتح.'), h('a',{class:'gate-btn',href:'#l-' + b.id},'روح للدرس'));
  }
  return box;
}

function pairCard(label, cover, lessons, names, isNew){
  return h('article',{class:'pair-card'},
    h('div',{class:'pair-cover'},
      h('span',{class:'pair-ribbon'},'مجاني'),
      h('span',{class:'pair-units'}, cover)),
    h('div',{class:'pair-body'},
      h('div',{class:'pair-title'}, label),
      names && names.length ? h('ul',{class:'pair-names',lang:'en',dir:'ltr'}, names.map(n => h('li',{}, h('b',{}, String(n.num)), h('span',{}, n.name)))) : '',
      lessons.length ? h('div',{class:'pair-meta'}, lessons.length + ' درس') : '',
      lessons.length
        ? h('div',{class:'pair-list'}, lessons.map((x,i) => h('a',{class:'row'+(lockMap.has(x.id)?' locked':''),href:'#l-'+x.id,'data-title':x.title,'data-done':String(doneSet.has(x.id)),'data-new':String(!!(isNew && isNew(x))),title:lockMap.has(x.id)?lockMap.get(x.id).text:''}, h('span',{class:'n'}, String(i+1)), h('span',{class:'t'}, x.title), isNew && isNew(x) ? h('span',{class:'new-badge'},'جديد') : '', lockMap.has(x.id) ? h('span',{class:'lock','aria-label':'مقفول'},'🔒') : '', doneSet.has(x.id) ? h('span',{class:'tick','aria-label':'خلصت'},'✓') : '')))
        : ''));
}

function progressBar(lessons){
  if (!doneOK || !lessons.length) return '';
  const n = lessons.filter(x => doneSet.has(x.id)).length;
  const pct = Math.round(n * 100 / lessons.length);
  const fill = h('div',{class:'prog-fill',style:'width:'+pct+'%'});
  return h('div',{class:'prog',role:'progressbar','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(pct)},
    h('div',{class:'prog-top'}, h('span',{}, n === lessons.length ? 'خلّصت الكورس كله، برافو عليك 🎉' : 'خلّصت ' + n + ' من ' + lessons.length + ' درس'), h('b',{}, pct + '%')),
    h('div',{class:'prog-bar'}, fill));
}

async function renderVocab(grade, mount){
  const r = await db.from('vocab_words').select('id,unit,word,meaning,example,position').eq('grade', grade).order('unit').order('position');
  const words = (!r.error && r.data) || [];
  if (!words.length) return;
  let known = {};
  try { known = JSON.parse(localStorage.getItem('vocabKnown') || '{}'); } catch (e) {}
  const units = [...new Set(words.map(w => w.unit).filter(Boolean))].sort();
  const grid = h('div',{class:'vocab-grid'});
  const counter = h('p',{class:'best'});
  function paint(){
    const unit = grid.dataset.unit || '';
    grid.textContent = '';
    const shown = words.filter(w => !unit || String(w.unit) === unit);
    counter.textContent = 'عارف ' + words.filter(w => known[w.id]).length + ' من ' + words.length + ' كلمة';
    shown.forEach(w => {
      const card = h('div',{class:'fcard' + (known[w.id] ? ' known' : '')});
      card.append(h('div',{class:'in'},
        h('div',{class:'face',lang:'en',dir:'ltr'}, w.word),
        h('div',{class:'face back'}, h('span',{}, w.meaning), w.example ? h('span',{class:'ex',lang:'en',dir:'ltr'}, w.example) : '')));
      card.addEventListener('click', ev => { if (ev.target.closest('.know-btn')) return; card.classList.toggle('flip'); });
      const kb = h('button',{class:'know-btn',type:'button'}, known[w.id] ? '✓ عارفها' : 'عارفها');
      kb.addEventListener('click', () => {
        if (known[w.id]) delete known[w.id]; else known[w.id] = 1;
        try { localStorage.setItem('vocabKnown', JSON.stringify(known)); } catch (e) {}
        paint();
      });
      grid.append(h('div',{}, card, h('div',{style:'text-align:center'}, kb)));
    });
  }
  const filters = h('div',{class:'vocab-filters'});
  const smartBtn = h('button',{class:'chip',type:'button'},'مراجعة ذكية 🧠');
  const smartBox = h('div',{class:'smart-box', hidden:''});
  const allBtn = h('button',{class:'chip on',type:'button'},'الكل');
  allBtn.addEventListener('click', () => { grid.dataset.unit=''; filters.querySelectorAll('.chip').forEach(c=>c.classList.remove('on')); allBtn.classList.add('on'); paint(); });
  filters.append(allBtn);
  units.forEach(u => {
    const b = h('button',{class:'chip',type:'button'},'وحدة ' + u);
    b.addEventListener('click', () => { grid.dataset.unit=String(u); filters.querySelectorAll('.chip').forEach(c=>c.classList.remove('on')); b.classList.add('on'); paint(); });
    filters.append(b);
  });
  mount.append(h('div',{class:'vocab'}, h('details',{}, h('summary',{},'بنك الكلمات (' + words.length + ' كلمة)'), filters, counter, grid, smartBtn, smartBox)));
  smartBtn.addEventListener('click', () => { smartBox.hidden = false; runSmartReview(words, smartBox); });
  paint();
}

async function runSmartReview(words, box){
  box.textContent = '';
  box.append(h('p',{class:'best'},'جارٍ تجهيز المراجعة...'));
  const pr = await db.from('vocab_progress').select('word_id,right_count,wrong_count,streak,next_due');
  const prog = {};
  ((!pr.error && pr.data) || []).forEach(p => { prog[p.word_id] = p; });
  const today = new Date().toISOString().slice(0, 10);
  const due = words.filter(w => { const p = prog[w.id]; return !p || p.next_due <= today; })
    .sort((a, b) => ((prog[b.id] || {}).wrong_count || 0) - ((prog[a.id] || {}).wrong_count || 0))
    .slice(0, 10);
  box.textContent = '';
  if (!due.length) { box.append(h('p',{class:'best'},'مفيش كلمات مستحقة النهاردة، شاطر 🎉')); return; }
  let i = 0, right = 0;
  function step(){
    box.textContent = '';
    if (i >= due.length) {
      box.append(h('p',{class:'best'}, 'خلصت المراجعة: ' + right + ' من ' + due.length + ' صح 💪'));
      return;
    }
    const w = due[i];
    const others = words.filter(x => x.id !== w.id).sort(() => Math.random() - .5).slice(0, 3);
    const opts = [w].concat(others).sort(() => Math.random() - .5);
    box.append(
      h('p',{class:'best'}, 'كلمة ' + (i + 1) + ' من ' + due.length + ' — اختار المعنى الصح:'),
      h('p',{lang:'en', dir:'ltr', style:'font-weight:700;font-size:1.2rem;margin:4px 0 10px'}, w.word)
    );
    const note = h('p',{class:'best', role:'status'});
    opts.forEach(o => {
      const b = h('button',{class:'chip smart-opt', type:'button'}, o.meaning);
      b.addEventListener('click', async () => {
        box.querySelectorAll('.smart-opt').forEach(x => { x.disabled = true; });
        const ok = o.id === w.id;
        if (ok) right++;
        note.textContent = ok ? 'صح ✓' : 'غلط — الصح: ' + w.meaning;
        const p = prog[w.id] || { right_count: 0, wrong_count: 0, streak: 0 };
        const streak = ok ? (p.streak || 0) + 1 : 0;
        const days = [1, 3, 7, 14, 30][Math.min(streak, 4)];
        const dueDate = new Date(Date.now() + (ok ? days : 0) * 86400000).toISOString().slice(0, 10);
        await db.from('vocab_progress').upsert({
          word_id: w.id,
          right_count: (p.right_count || 0) + (ok ? 1 : 0),
          wrong_count: (p.wrong_count || 0) + (ok ? 0 : 1),
          streak: streak,
          next_due: dueDate,
          updated_at: new Date().toISOString()
        });
        i++;
        setTimeout(step, 900);
      });
      box.append(b);
    });
    box.append(note);
  }
  step();
}

/* مراجعة كاملة بعد تسليم الكويز: كل سؤال، إجابته هو، الإجابة الصح، وسطر شرح قصير.
   الإجابات الصح والشرح بييجوا من get_lesson_quiz_review اللي بترفض ترد قبل التسليم. */
async function renderQuizReview(mount, lessonId, questions, answers){
  mount.textContent = '';
  const head = h('h3',{},'مراجعة إجاباتك');
  const loading = h('p',{class:'best'},'بنجهّز المراجعة…');
  mount.append(head, loading);
  const r = await db.rpc('get_lesson_quiz_review', { p_lesson_id: lessonId });
  loading.remove();
  const rows = (!r.error && Array.isArray(r.data)) ? r.data : [];
  if (!rows.length) return;
  const byId = {};
  rows.forEach(x => { byId[x.question_id] = x; });
  let right = 0, wrong = 0;
  questions.forEach((q, i) => {
    const x = byId[q.id] || {};
    const opts = Array.isArray(q.options) ? q.options : [];
    const mine = answers[q.id];
    const ci = x.correct_index;
    const ok = mine != null && ci != null && Number(mine) === Number(ci);
    if (ok) right++; else wrong++;
    const card = h('div',{class:'qr-item ' + (ok ? 'ok' : 'bad')});
    card.append(h('p',{class:'qr-q'}, h('b',{}, (i + 1) + '.'), ' ', h('span',{lang:'en',dir:'ltr'}, q.question)));
    card.append(h('p',{class:'qr-line'}, h('b',{},'إجابتك: '), h('span',{lang:'en',dir:'ltr'}, (mine != null && opts[mine] != null) ? opts[mine] : 'مش جاوبت')));
    if (!ok) card.append(h('p',{class:'qr-line'}, h('b',{},'الإجابة الصح: '), h('span',{lang:'en',dir:'ltr'}, (ci != null && opts[ci] != null) ? opts[ci] : '—')));
    if (x.explanation) card.append(h('p',{class:'qr-why'}, x.explanation));
    mount.append(card);
  });
  mount.insertBefore(h('p',{class:'qr-sum'}, 'صح ' + right + ' · غلط ' + wrong + (wrong ? ' — تحت كل غلطة الإجابة الصح وسببها.' : ' — كله صح 🎉')), head.nextSibling);
}

/* تمرين الكلمات: بيتولّد من كلمات الدرس نفسها (اختيار المعنى الصح).
   كل سؤال ٤ اختيارات مبعترة، والتصحيح فوري مع تكرار الكلمة الغلط في الآخر. */
function wordsPractice(items){
  const box = h('div',{class:'ls-practice'});
  if (!Array.isArray(items) || items.length < 2) return box;
  const head = h('h4',{class:'ls-practice-h'},'تمرين سريع على كلمات الدرس');
  const note = h('p',{class:'ls-hint'},'اختار المعنى الصح لكل كلمة. النتيجة بتظهر آخر التمرين.');
  const start = h('button',{class:'done-btn',type:'button'},'ابدأ التمرين');
  box.append(head, note, start);
  start.addEventListener('click', () => {
    start.remove(); note.remove();
    const pool = items.slice().sort(() => Math.random() - .5);
    const wrong = [];
    let right = 0, i = 0;
    const stage = h('div',{});
    box.append(stage);
    function step(){
      stage.textContent = '';
      if (i >= pool.length) {
        const msg = h('p',{class:'best'}, 'خلصت التمرين: ' + right + ' من ' + pool.length + ' صح' + (wrong.length ? ' — راجع: ' + wrong.join(' · ') : ' 🎉'));
        stage.append(msg);
        const again = h('button',{class:'done-btn',type:'button'},'جرّب تاني');
        again.addEventListener('click', () => { right = 0; i = 0; wrong.length = 0; step(); });
        stage.append(again);
        return;
      }
      const it = pool[i];
      const others = items.filter(x => x !== it && x.ar !== it.ar).sort(() => Math.random() - .5).slice(0, 3);
      const opts = [it].concat(others).sort(() => Math.random() - .5);
      stage.append(h('p',{class:'best'}, 'كلمة ' + (i + 1) + ' من ' + pool.length + ' — اختار المعنى الصح:'));
      stage.append(h('p',{class:'en',dir:'ltr',style:'font-weight:700;font-size:1.1rem;margin:2px 0 10px'}, it.en));
      const fb = h('p',{class:'best',role:'status'});
      opts.forEach(o => {
        const b = h('button',{class:'chip smart-opt',type:'button'}, o.ar);
        b.addEventListener('click', () => {
          stage.querySelectorAll('.smart-opt').forEach(x => { x.disabled = true; });
          const ok = o === it;
          if (ok) right++; else wrong.push(it.en);
          fb.textContent = ok ? 'صح ✓' : ('غلط — الصح: ' + it.ar);
          i++;
          setTimeout(step, 850);
        });
        stage.append(b);
      });
      stage.append(fb);
    }
    step();
  });
  return box;
}

async function renderQuiz(lessonId, target){
  const qr = await db.from('lesson_quiz_questions').select('id,question,options,position,qtype').eq('lesson_id', lessonId).order('position');
  const questions = (!qr.error && qr.data) || [];
  if (!questions.length) return;
  const sec = h('section',{class:'quiz'}, h('h2',{},'تدريب سريع على الدرس'));
  const best = await db.from('lesson_quiz_results').select('score,total').eq('lesson_id', lessonId).maybeSingle();
  const bestLine = h('p',{class:'best'});
  if (best.data) bestLine.textContent = 'أفضل نتيجة ليك: ' + best.data.score + ' من ' + best.data.total;
  if (best.data) sec.append(bestLine);
  const form = h('form',{});
  questions.forEach((q, i) => {
    const box = h('fieldset',{class:'q'});
    box.append(h('legend',{}, h('b',{dir:'ltr',class:'q-num'}, (i+1) + '.'), ' ', h('span',{dir:'auto',class:'q-txt'}, q.question)));
    const qt = q.qtype || 'mcq';
    if (qt === 'short') {
      /* «أكمل»: إجابة قصيرة، والتصحيح بمطابقة مرنة على السيرفر. */
      box.append(h('input',{type:'text',class:'q-short',name:'q-'+q.id,dir:'auto',autocomplete:'off',placeholder:'اكتب الإجابة…'}));
    } else {
      const list = (qt === 'tf' && (!Array.isArray(q.options) || q.options.length < 2))
        ? ['صح', 'غلط'] : (Array.isArray(q.options) ? q.options : []);
      list.forEach((opt, oi) => {
        box.append(h('label',{}, h('input',{type:'radio',name:'q-'+q.id,value:String(oi)}), h('span',{dir:'auto',class:'q-opt'}, String(opt))));
      });
    }
    form.append(box);
  });
  const submit = h('button',{class:'done-btn',type:'submit'},'سلّم الإجابات');
  const out = h('p',{class:'result',role:'status'});
  const review = h('div',{class:'quiz-review'});
  /* مراجعة آخر تسليم بتفضل ظاهرة: كانت بتضيع لو القسم اترسم تاني (تنقّل بين
     الخلايا أو رجوع للدرس)، والطالب كان لازم يسلّم تاني عشان يشوفها. */
  const REVIEW_KEY = 'quiz-review:' + lessonId;
  function savedReview(){
    try { const raw = sessionStorage.getItem(REVIEW_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function applyReview(data){
    if (!data || !data.answers) return false;
    questions.forEach(q => {
      const idx = data.answers[q.id];
      if (idx == null) return;
      const inp = form.querySelector('input[name="q-' + q.id + '"][value="' + idx + '"]');
      if (inp) { inp.checked = true; inp.disabled = true; }
    });
    submit.hidden = true;
    if (review.parentNode !== form) form.append(review);
    renderQuizReview(review, lessonId, questions, data.answers);
    out.textContent = 'نتيجتك: ' + data.score + ' من ' + data.total + ' — بص على المراجعة تحت، كل غلطة فيها شرح.';
    const again2 = h('button',{class:'done-btn',type:'button'},'حاول تاني');
    again2.addEventListener('click', function () {
      try { sessionStorage.removeItem(REVIEW_KEY); } catch (e) {}
      submitting = false;
      form.querySelectorAll('input').forEach(x => { x.disabled = false; x.checked = false; });
      out.textContent = ''; review.textContent = '';
      again2.remove(); submit.hidden = false; submit.disabled = false;
    });
    form.append(again2);
    return true;
  }
  let submitting = false;
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    /* زرار التسليم بيتقفل من أول ضغطة: الضغط المتكرر مكانش بيعمل تاب جديد،
       لكنه كان بيبعت التسليم أكتر من مرة ويلخبط النتيجة. */
    if (submitting) return;
    const answers = {};
    let missing = false;
    const hasTyped = questions.some(q => (q.qtype || 'mcq') !== 'mcq');
    questions.forEach(q => {
      if ((q.qtype || 'mcq') === 'short') {
        const box = form.querySelector('input[name="q-'+q.id+'"]');
        const val = box ? String(box.value || '').trim() : '';
        if (!val) missing = true; else answers[q.id] = val;
        return;
      }
      const sel = form.querySelector('input[name="q-'+q.id+'"]:checked');
      if (!sel) missing = true; else answers[q.id] = Number(sel.value);
    });
    if (missing) { out.textContent = 'جاوب على كل الأسئلة الأول.'; return; }
    submitting = true;
    submit.disabled = true;
    const r = await db.rpc(hasTyped ? 'submit_lesson_quiz_mixed' : 'submit_lesson_quiz', { p_lesson_id: lessonId, p_answers: answers });
    if (r.error || !r.data) { submitting = false; submit.disabled = false; out.textContent = 'ماتحفظش، جرّب تاني.'; return; }
    /* «أفضل نتيجة ليك» جنب نتيجة المحاولة (كريم 26 ديسمبر): الجدول بيحفظ أعلى درجة،
       فاللي بيتعرض هو الأفضل بعد المحاولة دي — لو المحاولة دي أحسن من اللي قبلها
       الرقم بيطلع هو نفسه، ولو أقل الطالب بيشوف الفرق على طول. */
    try { sessionStorage.setItem(REVIEW_KEY, JSON.stringify({ answers: answers, score: r.data.score, total: r.data.total })); } catch (e) {}
    const bestNow = Math.max(r.data.score, best.data ? best.data.score : 0);
    out.textContent = 'نتيجتك: ' + r.data.score + ' من ' + r.data.total + (r.data.score === r.data.total ? ' — برافو عليك! 🎉' : ' — بص على المراجعة تحت، كل غلطة ليها شرح.') +
      ' · أفضل نتيجة ليك: ' + bestNow + ' من ' + r.data.total;
    if (bestLine) bestLine.textContent = 'أفضل نتيجة ليك: ' + bestNow + ' من ' + r.data.total;
    form.querySelectorAll('input').forEach(x => x.disabled = true);
    submit.hidden = true;
    form.append(review);
    renderQuizReview(review, lessonId, questions, answers);
    const again = h('button',{class:'done-btn',type:'button'},'حاول تاني');
    again.addEventListener('click', () => {
      try { sessionStorage.removeItem(REVIEW_KEY); } catch (e) {}
      submitting = false;
      form.querySelectorAll('input').forEach(x => { x.disabled = false; x.checked = false; });
      out.textContent = '';
      review.textContent = '';
      again.remove();
      submit.hidden = false;
      submit.disabled = false;
    });
    form.append(again);
  });
  form.append(submit, out);
  applyReview(savedReview());
  sec.append(form);
  (target || app).append(sec);
}

async function renderSummary(lessonId, target){
  const r = await db.from('video_summaries').select('body').eq('lesson_id', lessonId).maybeSingle();
  if (r.error || !r.data || !r.data.body) return;
  (target || app).append(h('section',{class:'qa'}, h('h2',{},'ملخص الدرس'), h('p',{class:'sumtext'}, r.data.body)));
}
async function renderNotes(lessonId, target){
  const sec = h('section',{class:'qa'}, h('h2',{},'ملاحظاتي الخاصة'));
  const ta = h('textarea',{maxlength:'4000',placeholder:'اكتب ملاحظاتك على الدرس، محدش غيرك يشوفها'});
  const save = h('button',{class:'done-btn',type:'button'},'احفظ الملاحظة');
  const note = h('p',{class:'best',role:'status'});
  const r = await db.from('lesson_notes').select('note').eq('lesson_id', lessonId).maybeSingle();
  if (!r.error && r.data) ta.value = r.data.note;
  save.addEventListener('click', async () => {
    const text = ta.value.trim();
    save.disabled = true;
    let e;
    if (!text) { e = (await db.from('lesson_notes').delete().eq('lesson_id', lessonId)).error; }
    else {
      const u = (await db.auth.getUser()).data.user;
      e = (await db.from('lesson_notes').upsert({ user_id: u.id, lesson_id: lessonId, note: text, updated_at: new Date().toISOString() }, { onConflict: 'user_id,lesson_id' })).error;
    }
    save.disabled = false;
    note.textContent = e ? 'ماتحفظتش، جرّب تاني.' : 'اتحفظت ✓';
  });
  sec.append(ta, save, note);
  (target || app).append(sec);
}
async function renderRating(lessonId, mount){
  const wrap = h('div',{class:'qa'});
  const t = h('b',{}); t.textContent = 'قيّم الدرس:';
  const row = h('div',{}); row.style.fontSize='1.6rem';
  const note = h('small',{}); note.style.display='block';
  wrap.appendChild(t); wrap.appendChild(row); wrap.appendChild(note);
  mount.appendChild(wrap);
  let cur = 0;
  const r = await db.from('lesson_ratings').select('stars').eq('lesson_id', lessonId).maybeSingle();
  if (r.data) cur = r.data.stars;
  const paint = () => { row.textContent=''; for (let i=1;i<=5;i++){ const b=h('button',{type:'button'}); b.textContent = i<=cur?'★':'☆'; b.style.cssText='background:none;border:0;cursor:pointer;color:var(--brand-500);font-size:inherit'; b.addEventListener('click', async()=>{ const u=(await db.auth.getUser()).data.user; const e=(await db.from('lesson_ratings').upsert({user_id:u.id,lesson_id:lessonId,stars:i},{onConflict:'user_id,lesson_id'})).error; if(e){note.textContent='تعذر الحفظ';return;} cur=i; note.textContent='شكراً لتقييمك'; paint(); }); row.appendChild(b);} };
  paint();
}
async function renderFavorite(lessonId, mount){
  const btn = h('button',{class:'done-btn',type:'button'});
  let on = false;
  const r = await db.from('favorites').select('id').eq('kind','lesson').eq('ref_id', lessonId).maybeSingle();
  on = !r.error && !!r.data;
  const paint = () => { btn.textContent = on ? '★ في المفضلة (اضغط للإزالة)' : '☆ أضف للمفضلة'; };
  paint();
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    let e;
    if (on) e = (await db.from('favorites').delete().eq('kind','lesson').eq('ref_id', lessonId)).error;
    else { const u = (await db.auth.getUser()).data.user; e = (await db.from('favorites').insert({ user_id: u.id, kind:'lesson', ref_id: lessonId })).error; }
    btn.disabled = false;
    if (!e) { on = !on; paint(); }
  });
  mount.append(btn);
}
async function renderQA(lessonId, target){
  const sec = h('section',{class:'qa'}, h('h2',{},'أسئلة على الدرس'));
  const list = h('div',{class:'qa-list'});
  const ta = h('textarea',{maxlength:'1200',placeholder:'اكتب سؤالك هنا وهرد عليك…'});
  const send = h('button',{class:'done-btn',type:'button'},'ابعت سؤالك');
  const note = h('p',{class:'best',role:'status'});
  async function loadList(){
    const r = await db.from('lesson_questions').select('id,question,answer,answered_at,created_at').eq('lesson_id', lessonId).order('created_at', {ascending:false});
    list.textContent = '';
    const rows = (!r.error && r.data) || [];
    if (!rows.length) { list.append(h('p',{class:'best'},'مفيش أسئلة منك على الدرس ده.')); return; }
    rows.forEach(q => {
      list.append(h('div',{class:'qa-item'},
        h('p',{class:'qtext'}, q.question),
        q.answer ? h('p',{class:'ans'}, 'رد أ/ كريم: ' + q.answer) : h('p',{class:'waiting'}, 'مفيش رد.')));
    });
  }
  send.addEventListener('click', async () => {
    const text = ta.value.trim();
    if (!text) return;
    send.disabled = true;
    const r = await db.from('lesson_questions').insert({ lesson_id: lessonId, question: text });
    send.disabled = false;
    if (r.error) { note.textContent = 'ماتبعتش، جرّب تاني.'; return; }
    ta.value = ''; note.textContent = 'وصل سؤالك ✓';
    loadList();
  });
  sec.append(ta, send, note, list);
  (target || app).append(sec);
  loadList();
}

/* التدريب الصوتي: الطالب بيقرا الأسئلة، بيتكلم، وبيسجّل إجابته مرة واحدة
   ويسمعها. الميكروفون بيتطلب لحظة الضغط بس، ولو مرفوض بيقول له بالعربي
   يعمل إيه — بدل ما الزر يفضل ساكت من غير أي تفسير. */
function speakPractice(qs, prompt){
  const box = h('div',{class:'ls-practice ls-speakrec'});
  if (prompt) box.appendChild(h('p',{class:'ls-hint'}, prompt));
  if (Array.isArray(qs) && qs.length) {
    box.appendChild(h('ol',{class:'ls-speak'}, qs.map(function (q) {
      return h('li',{}, h('span',{class:'en',dir:'ltr'}, q.en), q.ar ? h('small',{}, ' — ' + q.ar) : '');
    })));
  }
  const rec = h('button',{class:'sp-rec',type:'button'}, '\uD83C\uDF99 \u0627\u0628\u062F\u0623 \u0627\u0644\u062A\u0633\u062C\u064A\u0644');
  const status = h('p',{class:'sp-status',hidden:''}, '');
  const play = h('div',{class:'sp-play',hidden:''});
  const au = h('audio',{controls:'',preload:'auto',dir:'ltr'});
  const again = h('button',{class:'sp-again',type:'button'}, '\u0633\u062C\u0651\u0644 \u062A\u0627\u0646\u064A');
  play.append(au, again);
  const tip = h('p',{class:'sp-tip'}, '\u0645\u0634 \u0644\u0627\u0632\u0645 \u062A\u0633\u062C\u0644 \u0643\u0644 \u062D\u0627\u062C\u0629 \u2014 \u0627\u062A\u0643\u0644\u0645 \u0661\u0665\u2013\u0662\u0660 \u062B\u0627\u0646\u064A\u0629 \u0639\u0644\u0649 \u0643\u0644 \u0633\u0624\u0627\u0644.');
  box.append(rec, status, play, tip);

  let mr = null, chunks = [], url = null, tick = null, t0 = 0;
  function setRec(on) {
    rec.classList.toggle('is-on', on);
    rec.textContent = on ? '\u23F9 \u0648\u0642\u0651\u0641 \u0627\u0644\u062A\u0633\u062C\u064A\u0644' : '\uD83C\uDF99 \u0627\u0628\u062F\u0623 \u0627\u0644\u062A\u0633\u062C\u064A\u0644';
  }
  function stop() {
    clearInterval(tick);
    if (mr && mr.state === 'recording') { try { mr.stop(); } catch (e) {} }
  }
  rec.addEventListener('click', function () {
    if (mr && mr.state === 'recording') { stop(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      status.hidden = false;
      status.textContent = '\u0627\u0644\u0645\u062A\u0635\u0641\u062D \u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u0639\u0645 \u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u2014 \u0627\u0641\u062A\u062D \u0627\u0644\u0635\u0641\u062D\u0629 \u0645\u0646 \u0643\u0631\u0648\u0645 \u0623\u0648 \u0633\u0641\u0627\u0631\u064A.';
      return;
    }
    status.hidden = false; status.textContent = '\u0628\u0646\u062C\u0647\u0651\u0632 \u0627\u0644\u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646\u2026';
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = [];
      mr = new MediaRecorder(stream);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        clearInterval(tick); mr = null; setRec(false);
        if (!chunks.length) { status.textContent = '\u0645\u0641\u064A\u0634 \u0635\u0648\u062A \u0627\u062A\u0633\u062C\u0644 \u2014 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A.'; return; }
        if (url) { try { URL.revokeObjectURL(url); } catch (e) {} }
        url = URL.createObjectURL(new Blob(chunks, { type: 'audio/webm' }));
        au.src = url; play.hidden = false;
        status.textContent = '\u062A\u0645\u0627\u0645 \u2014 \u0627\u0633\u0645\u0639 \u0646\u0641\u0633\u0643\u060C \u0648\u0644\u0648 \u0639\u0627\u064A\u0632 \u062A\u0633\u062C\u0644 \u062A\u0627\u0646\u064A \u062F\u0648\u0633 \u00AB\u0633\u062C\u0651\u0644 \u062A\u0627\u0646\u064A\u00BB.';
      };
      mr.start();
      setRec(true); play.hidden = true;
      t0 = Date.now();
      status.textContent = '\u0628\u0646\u0633\u062C\u0651\u0644\u2026 \u0627\u062A\u0643\u0644\u0645 \u0628\u0635\u0648\u062A \u0648\u0627\u0636\u062D.';
      clearInterval(tick);
      tick = setInterval(function () {
        const sec = Math.round((Date.now() - t0) / 1000);
        status.textContent = '\u0628\u0646\u0633\u062C\u0651\u0644\u2026 ' + arDigits(sec) + ' \u062B\u0627\u0646\u064A\u0629';
        if (sec >= 90) stop();
      }, 500);
    }).catch(function (err) {
      const n = (err && err.name) || '';
      status.hidden = false;
      status.textContent = (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError')
        ? '\u0645\u062D\u062A\u0627\u062C \u062A\u0633\u0645\u062D \u0644\u0644\u0645\u062A\u0635\u0641\u062D \u0628\u0627\u0644\u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646: \u062F\u0648\u0633 \u0639\u0644\u0649 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0642\u0641\u0644 \u062C\u0646\u0628 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0635\u0641\u062D\u0629 \u2190 \u0627\u0644\u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646 \u2190 \u0633\u0645\u0627\u062D\u060C \u0648\u0628\u0639\u062F\u0647\u0627 \u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A.'
        : (n === 'NotFoundError' || n === 'DevicesNotFoundError')
          ? '\u0645\u0641\u064A\u0634 \u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646 \u0645\u062A\u0627\u062D \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u2014 \u0648\u0635\u0651\u0644 \u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646 \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A.'
          : '\u0627\u0644\u0645\u064A\u0643\u0631\u0648\u0641\u0648\u0646 \u0645\u0634 \u0631\u0627\u0636\u064A \u064A\u0641\u062A\u062D \u2014 \u0627\u0642\u0641\u0644 \u0623\u064A \u0628\u0631\u0646\u0627\u0645\u062C \u062A\u0627\u0646\u064A \u0634\u063A\u0627\u0644 \u0628\u064A\u0647 \u0648\u062C\u0631\u0651\u0628 \u062A\u0627\u0646\u064A.';
    });
  });
  again.addEventListener('click', function () { if (mr && mr.state === 'recording') { stop(); return; } rec.click(); });
  return box;
}

function esc(s){ return String(s || '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function openCertificate(info){
  const name = esc(info.student_name || (profile && profile.full_name) || 'طالب Englirise');
  const title = esc(info.course_title || 'الكورس');
  const serial = esc(info.serial || '');
  const date = new Date(info.issued_at || Date.now()).toLocaleDateString('ar-EG-u-nu-latn', {year:'numeric', month:'long', day:'numeric'});
  const verify = 'https://englirise.github.io/verify.html?serial=' + encodeURIComponent(info.serial || '');
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(
    '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>شهادة إتمام - ' + title + '</title>' +
    '<style>@page{size:A4 landscape;margin:0}body{margin:0;font-family:Tahoma,Arial,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f5f8fa}' +
    '.cert{position:relative;width:26cm;min-height:17cm;background:#fff;border:10px solid var(--navy-900);outline:3px solid var(--brand-500);outline-offset:-20px;text-align:center;padding:60px 40px;box-sizing:border-box}' +
    '.logo{font-size:2rem;font-weight:700;color:var(--navy-900)}.logo span{color:var(--brand-500)}' +
    'h1{font-size:2.4rem;color:var(--navy-900);margin:30px 0 10px}.name{font-size:2rem;font-weight:700;color:var(--brand-600);margin:20px 0}' +
    '.line{font-size:1.2rem;color:#333;margin:8px 0}.course{font-weight:700}.date{color:#666;margin-top:26px}' +
    '.foot{position:absolute;bottom:26px;left:40px;right:40px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;font-size:.78rem;color:#777;gap:6px 20px}' +
    '.foot .sn{white-space:nowrap}.foot b{color:var(--navy-900);letter-spacing:1px;unicode-bidi:isolate;direction:ltr;display:inline-block}' +
    '.foot .v{text-align:left;direction:ltr;word-break:break-all;max-width:100%;flex:1 1 10cm;min-width:0}' +
    '@media(max-width:640px){.cert{width:100%;min-height:auto;padding:34px 18px 140px}h1{font-size:1.6rem;margin:18px 0 8px}.name{font-size:1.45rem;margin:14px 0}.line{font-size:1rem}.foot{left:18px;right:18px;flex-direction:column;align-items:flex-start;gap:4px}.foot .v{flex:0 0 auto;width:100%;max-width:100%}}' +
    '@media print{body{background:#fff}}</style></head><body>' +
    '<div class="cert"><div class="logo">Engli<span>rise</span></div>' +
    '<h1>شهادة إتمام كورس</h1>' +
    '<p class="line">نشهد بأن الطالب</p>' +
    '<p class="name">' + name + '</p>' +
    '<p class="line">أتمّ بنجاح جميع دروس كورس <span class="course">' + title + '</span> على منصة Englirise</p>' +
    '<p class="date">' + date + '</p>' +
    '<p class="line" style="margin-top:34px">أ/ كريم فراج — Englirise</p>' +
    '<div class="foot"><div class="sn">رقم الشهادة <b>' + serial + '</b></div><div class="v">' + verify + '</div></div>' +
    '</div>' +
    '<scr' + 'ipt>window.onload=function(){setTimeout(function(){window.print();},400);}</scr' + 'ipt>' +
    '</body></html>'
  );
  w.document.close();
}
function certificateButton(courseId, courseTitle, lessons){
  if (!doneOK || !lessons.length) return '';
  const done = lessons.filter(x => doneSet.has(x.id)).length;
  const left = lessons.length - done;
  const btn = h('button',{class:'cert-btn',type:'button'},
    left > 0 ? 'فاضلك ' + (left === 1 ? 'درس واحد' : left === 2 ? 'درسين' : left <= 10 ? left + ' دروس' : left + ' درسًا') + ' وتاخد شهادتك 🎓' : 'شهادتك جاهزة 🎓');
  if (left > 0) { btn.disabled = true; return btn; }
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'بنصدر الشهادة…';
    let info = null;
    try { const r = await db.rpc('issue_certificate', { p_course_id: courseId }); if (!r.error) info = r.data; } catch (e) {}
    if (!info || !info.ok) {
      btn.textContent = 'حصلت مشكلة في إصدار الشهادة، جرّب تاني';
      setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 2500);
      return;
    }
    btn.textContent = 'شهادتك ' + info.serial + ' 🎓';
    openCertificate(info);
  });
  return btn;
}

let lessonRouteToken = 0;
/* أسماء الوحدات بتيجي من الداتابيز بعد ما الصفحة بترسم، فلو وصلت متأخرة
   بنعيد رسم قايمة الدروس مرة واحدة عشان الأسماء تظهر صح. */
document.addEventListener('unitnames', function () {
  /* الصفحة بترسم قبل ما الأسماء توصل، فبنحدّث عناوين الوحدات في مكانها
     (بيشتغل للزائر وللطالب على السواء) من غير إعادة تحميل. */
  var map = (window.__unitNames || {});
  var g = null;
  try { g = new URLSearchParams(location.search).get('grade'); } catch (e) {}
  var names = (g && map[g]) || (window.__unitNamesGrade && map[window.__unitNamesGrade]);
  if (!names) return;
  /* كروت الطالب */
  Array.prototype.forEach.call(document.querySelectorAll('[data-cu-unit]'), function (card) {
    var u = Number(card.getAttribute('data-cu-unit'));
    if (!u || !names[u - 1]) return;
    var nm = card.querySelector('.cu-uname');
    if (nm) { nm.textContent = names[u - 1]; return; }
    var tb = card.querySelector('.cu-utitle');
    if (tb) {
      var sp = document.createElement('span');
      sp.className = 'cu-uname'; sp.lang = 'en'; sp.dir = 'ltr'; sp.textContent = names[u - 1];
      tb.appendChild(sp);
    }
  });
  /* صفحات الزائر بترسم الأسماء كنص عادي — بنستبدل القديم بالجديد في مكانه */
  var old = UNIT_NAMES[g] || [];
  for (var i = 0; i < old.length; i++) {
    var was = old[i], now = names[i];
    if (!was || !now || was === now) continue;
    Array.prototype.forEach.call(document.querySelectorAll('span'), function (sp) {
      if (sp.children.length === 0 && (sp.textContent || '').trim() === was) sp.textContent = now;
    });
  }
});
async function showLessons(courseId, routeToken){
  try { document.body.classList.remove('on-courses'); } catch (e) {}
  window.__lastCourseId = courseId;
  routeToken = routeToken || lessonRouteToken;
  /* الرسم بيتلغي بس لو المستخدم راح لمكان تاني فعلًا. إعادة نداء route() على نفس
     اللينك (بتحصل بعد ما البروفايل يوصل) كانت بتلغي الرسم وتسيب الصفحة على
     «جارٍ التحميل» للأبد. */
  const myHash = location.hash;
  const isStaleRoute = () => routeToken !== lessonRouteToken && location.hash !== myHash;
  // Show the frame at once, fill it when the data lands.
  show(h('a',{class:'back',href:backToCourses().href},backToCourses().label), h('h1',{},'الدروس'), h('p',{class:'sub'},'جارٍ التحميل…'), skeletonList(2));
  // Course metadata, the lesson list and completed lessons are independent reads.
  // Wait for all three before rendering progress, locks or the next lesson.
  const [c, l] = await Promise.all([
    courseMeta(courseId),
    db.from('lessons').select('id,title,position,unit,created_at,has_video,grp').eq('course_id', courseId).eq('published', true).order('position'),
    loadDone()
  ]);
  if (isStaleRoute()) return;
  if (c.error || l.error || !c.data) {
    if (!hasSession()) return visitorGate('الدروس');
    /* الأدمن (صاحب المنصة) بيتخطى قفل الاشتراك بالكامل. */
    if (isAdmin) { /* بيكمّل عادي */ }
    else return subscriberGate('الدروس');
  }
  /* كل الطلبات المستقلة بتتبعت مع بعض بدل ما كل واحد يستنى اللي قبله: صفحة
     الكورس كانت بتاخد ~7 ثواني عشان 9 طلبات متسلسلة. */
  const idsEarly = ((l && l.data) || []).map(function (x) { return x.id; });
  const pOutline = (hasSession() && c.data && c.data.grade)
    ? db.rpc('course_outline', { p_grade: c.data.grade }) : Promise.resolve(null);
  const pAccessRow = (c.data && c.data.access_days)
    ? db.from('course_access').select('granted_at').eq('course_id', courseId).maybeSingle() : Promise.resolve(null);
  const pG12 = (c.data && c.data.grade === 'grade12') ? Promise.all([
    db.from('app_settings').select('key,value').in('key', ['recitation_pass_pct', 'recitation_gate']),
    idsEarly.length > 1 ? db.from('lesson_dictation_results').select('lesson_id,pct').in('lesson_id', idsEarly) : Promise.resolve(null),
    idsEarly.length > 1 ? db.from('lesson_recitation_words').select('lesson_id').in('lesson_id', idsEarly) : Promise.resolve(null)
  ]) : Promise.resolve(null);

  /* الطالب المسجّل من غير اشتراك: بيشوف عناوين كل دروس الكورس وعددها زي الزائر،
     والمقفول منها بيتقفل برسالة وزرار اشتراك. المحتوى نفسه محمي في الداتابيز. */
  if (hasSession() && c.data && c.data.grade) {
    try {
      const outline = await pOutline;
      if (isStaleRoute()) return;
      const rows = (outline && !outline.error && outline.data && outline.data.lessons) || [];
      if (rows.length) {
        const have = new Set((l.data || []).map(x => x.id));
        rows.forEach(function (x) {
          if (have.has(x.id)) return;
          l.data.push({ id: x.id, title: x.title, position: x.position, unit: x.unit,
            created_at: x.created_at || null, has_video: x.has_video, grp: x.grp || null, outline_locked: true });
        });
      }
    } catch (e) {}
  }
  let accessBanner = '';
  if (c.data.access_days) {
    const ar = await pAccessRow;
    if (isStaleRoute()) return;
    if (ar.data && ar.data.granted_at) {
      const left = Math.ceil((new Date(ar.data.granted_at).getTime() + c.data.access_days * 864e5 - Date.now()) / 864e5);
      accessBanner = h('div',{class:'gr-help'}, h('span',{}, left > 0 ? 'اشتراكك في الكورس ده بيخلص بعد ' + left + ' يوم.' : 'مدة اشتراكك خلصت. كلّم الأستاذ على واتساب عشان تجددها.'), h('a',{class:'btn',href:SUPPORT_WA,target:'_blank',rel:'noopener noreferrer'},'واتساب'));
    }
  }
  /* صف دروس فاضي لطالب مسجّل = الكورس مش مفعّل عليه، مش كورس فاضي:
     بنقول له صريح إن المحتوى بعد الاشتراك وإزاي يفعّله. */
  if ((l.data || []).length === 0 && hasSession() && !isAdmin) {
    let hasAcc = false;
    try {
      const acc = await db.from('course_access').select('user_id').eq('course_id', courseId).maybeSingle();
      hasAcc = !!(acc && acc.data);
    } catch (e) {}
    if (!hasAcc) { subscriberGate('الدروس'); return; }
  }
  /* حالة الكورسات العامة: «مفتوح للكل» بتشيل كل الأقفال، و«مقفول للكل» بتقفل
     المحتوى حتى لو الطالب مشترك. الافتراضي «حسب الاشتراك» = السلوك القديم. */
  try { if (window.engAccessReady) await window.engAccessReady; } catch (e) {}
  const gate = c.data.gate_lessons ? await gateFor(courseId, c.data.grade, l.data || []) : { on:false, locks:new Map(), blocker:null };
  if (isStaleRoute()) return;
  lockMap = isAdmin ? new Map() : gate.locks;
  /* حالة فتح كل شهر على حدة: الشهر اللي متفتح للكل أقفاله بتتشال، والشهر
     المقفول للكل أقفاله بتتحط على كل دروسه — من غير ما نلمس منطق الاشتراك. */
  try {
    var _unitsById = {};
    (l.data || []).forEach(function (x) { _unitsById[x.id] = Number(x.unit) || 0; });
    var _monthMode = {};
    Object.keys(_unitsById).forEach(function (id) {
      var u = _unitsById[id]; if (!u) return;
      var m = Math.ceil(u / 2);
      if (!(m in _monthMode)) _monthMode[m] = window.engAccessMonth ? window.engAccessMonth(courseId, m) : 'sub';
      var mode = _monthMode[m];
      if (mode === 'all') lockMap.delete(id);
      else if (mode === 'off' && !lockMap.has(id) && !isAdmin) lockMap.set(id, { text: 'الشهر ده مقفول دلوقتي — كلّم أ/ كريم' });
    });
  } catch (e) {}
  /* بوابة التسميع (تالتة ثانوي بس): الدرس اللي بعده مقفول لحد ما يجيب النسبة
     المطلوبة في تسميع كلمات الدرس. النسبة والتفعيل من app_settings، ومفيش قفل نهائي:
     الصف المقفول بيفتح الدرس السابق عشان يراجع ويعيد التسميع. */
  if (c.data.grade === 'grade12') {
    try {
      const g12 = await pG12;
      const cfg = g12 ? g12[0] : null;
      const cfgMap = {};
      ((cfg && cfg.data) || []).forEach(function (r) { cfgMap[r.key] = r.value; });
      const gateVal = String(cfgMap.recitation_gate === undefined ? 'grade12' : cfgMap.recitation_gate).replace(/"/g, '');
      const passPct = Number(cfgMap.recitation_pass_pct || 70) || 70;
      if (gateVal === 'grade12' || gateVal === 'on' || gateVal === 'true') {
        const seq = (l.data || []).slice().sort(function (a, b) {
          return ((a.unit || 0) - (b.unit || 0)) || ((a.position || 0) - (b.position || 0));
        });
        const ids = seq.map(function (x) { return x.id; });
        if (ids.length > 1) {
          const rs = g12 ? g12[1] : null;
          const best = {};
          ((rs && rs.data) || []).forEach(function (r) {
            best[r.lesson_id] = Math.max(best[r.lesson_id] || 0, Number(r.pct) || 0);
          });
          const ws = g12 ? g12[2] : null;
          const hasWords = {};
          ((ws && ws.data) || []).forEach(function (r) { hasWords[r.lesson_id] = 1; });
          for (let i = 1; i < seq.length; i++) {
            const prev = seq[i - 1], cur = seq[i];
            if (!hasWords[prev.id]) continue;
            if ((best[prev.id] || 0) >= passPct) continue;
            if (lockMap.has(cur.id)) continue;
            lockMap.set(cur.id, {
              text: 'راجع كلمات الدرس السابق — محتاج ' + passPct + '٪ في التسميع (اضغط لمراجعة الكلمات وإعادة التسميع)',
              recitation: prev.id
            });
          }
        }
      }
    } catch (e) {}
  }
  /* الدروس اللي جاية من الـ outline (من غير اشتراك) مقفولة برسالة واضحة. */
  (l.data || []).forEach(function (x) {
    if (x.outline_locked && !isAdmin) lockMap.set(x.id, { text: TXT('course.month.lockedLesson', 'اشترك عشان تفتح الدرس ده') });
  });
  let seenCourse = 0;
  try { seenCourse = Number(localStorage.getItem('seenCourse-' + courseId) || 0); } catch (e) {}
  const week = Date.now() - 7 * 86400000;
  const newSet = new Set((l.data || []).filter(x => {
    const ts = Date.parse(x.created_at || '');
    return ts && ts > Math.max(seenCourse, week);
  }).map(x => x.id));
  const isNew = x => newSet.has(x.id);
  try { localStorage.setItem('seenCourse-' + courseId, String(Date.now())); } catch (e) {}
  const assigned = new Set();
  const isSkills = c.data.grade === 'skills';
  try { window.__courseGrade = c.data.grade; } catch (e) {}
  const cards = (isSkills ? [] : PAIRS).map(p => {
    const ls = l.data.filter(x => p.units.includes(x.unit));
    ls.forEach(x => assigned.add(x.id));
    const gn = unitNamesFor(c.data.grade);
    const names = gn.length ? p.units.map(u => ({ num: u, name: gn[u-1] })) : [];
    return pairCard(p.label, p.cover, ls, names, isNew);
  });
  const rest = l.data.filter(x => !assigned.has(x.id));
  if (rest.length) cards.push(pairCard(isSkills ? 'الدروس' : 'دروس أخرى', isSkills ? c.data.title : 'More', rest, null, isNew));
  const vocabBox = h('div',{hidden:''});
  const mistakesBox = await renderMistakes();
  if (isStaleRoute()) return;
  const next = l.data.find(x => !doneSet.has(x.id) && !lockMap.has(x.id));
  const lessonSearch = h('input',{type:'search',class:'course-search',placeholder:'ابحث في الدروس', 'aria-label':'ابحث في الدروس'});
  const lessonFilter = h('select',{class:'course-filter','aria-label':'فلترة الدروس'},
    h('option',{value:'all'},'كل الدروس'),h('option',{value:'todo'},'غير المكتملة'),h('option',{value:'done'},'المكتملة'),h('option',{value:'new'},'الدروس الجديدة'));
  const lessonTools = h('div',{class:'lesson-filters'},lessonSearch,lessonFilter);
  const unitsV4 = !!(window.EngCourseUnits && window.EngCourseUnits.enabled());
  const lessonsV2 = !unitsV4 && !!(window.EngLessonsV2 && window.EngLessonsV2.enabled());
  const pairGrid = unitsV4
    ? window.EngCourseUnits.build({ lessons: l.data, doneSet, lockMap, isNew, units: unitNamesFor(c.data.grade), grade: c.data.grade, courseId,
        gotoTab: function (k) { const i = TABS.findIndex(function (t) { return t[0] === k; }); const b = document.querySelectorAll('.ctab')[i]; if (b) b.click(); } })
    : lessonsV2
      ? window.EngLessonsV2.build({ lessons: l.data, doneSet, lockMap, isNew, units: unitNamesFor(c.data.grade) })
      : h('div',{class:'pair-cards'}, cards);
  function filterLessons(){
    const term = lessonSearch.value.trim().toLocaleLowerCase(), mode = lessonFilter.value;
    if (unitsV4) { window.EngCourseUnits.filter(pairGrid, term, mode); return; }
    pairGrid.querySelectorAll('.pair-card').forEach(card => {
      let shown = 0;
      card.querySelectorAll('.pair-list .row').forEach(row => {
        const matches = row.dataset.title.toLocaleLowerCase().includes(term) &&
          (mode === 'all' || (mode === 'done' && row.dataset.done === 'true') || (mode === 'todo' && row.dataset.done !== 'true') || (mode === 'new' && row.dataset.new === 'true'));
        row.hidden = !matches; if (matches) shown++;
      });
      if (card.querySelector('.pair-list')) card.hidden = shown === 0;
    });
  }
  lessonSearch.addEventListener('input',filterLessons); lessonFilter.addEventListener('change',filterLessons);
  /* With the units view the page is the units list and nothing else: no tab bar,
     no search/filter row. Everything else opens from inside a unit. */
  if (unitsV4) lessonTools.hidden = true;
  PANES.lessons.dyn.replaceChildren(accessBanner || '', gatePanel(gate, courseId, c.data.grade, () => showLessons(courseId)) || '', certificateButton(courseId, c.data.title, l.data) || '', lessonTools, pairGrid);
  /* التثبيت: كارت بيتولّد من غلطات الطالب نفسه، فوق قايمة الدروس. */
  try {
    if (window.EngConsolidation && PANES.lessons.dyn) {
      PANES.lessons.dyn.insertBefore(window.EngConsolidation.card(courseId, {}), PANES.lessons.dyn.firstChild);
    }
  } catch (e) {}
  /* تدريب الوحدة بقى في تاب «تدريب وإضافات»، وتاب الوحدات للوحدات بس. */
  const placePractice = () => { if (GRADES[c.data.grade] && window.EngPractice && PANES.extra && !PANES.extra.dyn.querySelector('#ux-practice')) PANES.extra.dyn.append(window.EngPractice(c.data.grade)); };
  if (window.EngPractice) placePractice(); else document.addEventListener('DOMContentLoaded', placePractice, {once:true});
  PANES.words.dyn.replaceChildren(vocabBox, mistakesBox || '');
  /* ---- شريط التابات اتشال (كريم، 25 ديسمبر) ----
     الصفحة بقت أقسام ظاهرة بالترتيب: الإحصائيات (فوق) → «كمّل من هنا» →
     الوحدات والدروس → الامتحانات → واجبات → صف أزرار.
     الأقسام الشخصية (خطتي · إنجازاتي · الكلمات والنصوص · مجموعاتي · تدريب
     وإضافات · أدواتي) مكانها ملف الطالب؛ لحد ما تتنقل هناك بتتعرض في بلوك
     «أقسامك» مقفول تحت، عشان مفيش محتوى يضيع. */
  function secTitle(k){ const t = TABS.find(x => x[0] === k); return t ? t[1] : ''; }
  function secHead(k){ return h('h2',{class:'course-sec-h',id:'sec-' + k}, secTitle(k)); }
  ['lessons','exams','assign'].forEach(function (k) {
    if (PANES[k]) { PANES[k].sec.hidden = false; PANES[k].sec.setAttribute('data-course-section', k); }
  });
  /* pick() فضلت عشان أي لينك قديم (#tab-x / ctab-want) يفضل يشتغل: بتفتح البلوك
     المناسب وتنزّل عليه بدل ما تخفي الأقسام التانية. */
  function pick(k){
    const target = PANES[k] && PANES[k].sec;
    if (!target) return;
    const host = target.closest('details');
    if (host) host.open = true;
    try { target.scrollIntoView({block:'start', behavior:'smooth'}); } catch (e) {}
    try { sessionStorage.removeItem('ctab-want'); } catch (e) {}
  }
  const btns = {};
  show(
    h('a',{class:'back',href:backToCourses().href},backToCourses().label),
    h('h1',{}, c.data.title),
    h('p',{class:'sub'}, l.data.length ? l.data.length + ' درس' : 'الدروس هتنزل قريب'),
    progressBar(l.data),
    next ? h('a',{class:'cont-btn',href:'#l-'+next.id}, h('span',{},'كمّل من هنا: ' + next.title), h('span',{},'◀')) : '',
    secHead('lessons'), PANES.lessons.sec,
    secHead('exams'), PANES.exams.sec,
    secHead('assign'), PANES.assign.sec,
    /* الترتيب مالوش بلوك في الصفحة؛ بيظهر كقسم لوحده لما الشريط السفلي
       يفتح #tab-rank، عشان التاب يفضل شغال من غير ما يزحم الصفحة. */
    /* الترتيب: قسم عادي في الصفحة (الشريط السفلي بيفتحه بالهاش #tab-rank).
       قبل كده كان بلوك مقفول فاضي، فاتشال. */
    secHead('rank'), (PANES.rank.sec.hidden = false, PANES.rank.sec)
  );
  /* نفس الصفحة بهاش مختلف مابتعملش reload، فبنعيد الرسم لما حد يفتح الترتيب. */
  if (!window.__courseRankHash) {
    window.__courseRankHash = true;
    window.addEventListener('hashchange', function () {
      if (!/#tab-rank\b/.test(location.hash)) return;
      if (document.getElementById('sec-rank')) return;
      try { route(); } catch (e) {}
    });
  }
  try { wrapCourseHero(); } catch (e) {}
  /* ---- أول شاشة زي مور إنجليش: أرقام + تابات، والكروت الجانبية جوه التابات ----
     الكروت (نماذج امتحانات، مجموعات دراسة، أخطاء شائعة، مهارات، خطة اليوم) كانت
     واقفة فوق الدرس وبتزحم أول شاشة، وكل واحد منها بيقرأ من الداتابيز قبل ما
     الطالب يشوف دروسه. بننقلها جوه التاب اللي بتخصها. */
  function tidyFirstScreen(){
    var app = document.getElementById('app'); if (!app) return;
    var panes = Array.prototype.slice.call(app.querySelectorAll(':scope > section.cpane'));
    /* ترتيب التابات: lessons, plan, exams, grades, assign, ach, tools, words, rank, groups, extra, more */
    var paneOf = function (i) { return panes[i] || null; };
    var cards = Array.prototype.slice.call(app.querySelectorAll(':scope > section.card'));
    cards.forEach(function (card) {
      var t = (card.innerText || '');
      var target = null;
      if (/صفر تراكم/.test(t)) target = paneOf(1);        /* خطتي */
      else if (/نماذج امتحانات/.test(t)) target = paneOf(2); /* الامتحانات */
      else if (/مجموعات دراسة/.test(t)) target = paneOf(9);  /* مجموعاتي */
      else if (/أخطاء/.test(t)) target = paneOf(6);          /* أدواتي */
      else if (/مهارات/.test(t)) target = paneOf(7);         /* الكلمات والنصوص */
      if (target) target.appendChild(card);
    });
    /* خمس تابات، وكل حاجة ليها مكان طبيعي — مفيش «المزيد» كقايمة تجميع.
       التابات الملغية بيتنقل محتواها جوه التاب اللي الطالب هيدور فيه:
         إنجازاتي + الترتيب        → درجاتي   (كلها عن نتيجته ومكانه)
         أدواتي + الكلمات + مجموعاتي → أدواتي   (أدوات مذاكرة)
         تدريب وإضافات             → الامتحانات (تدريب على نفس الشكل)
       وعناصر صغيرة (تثبيت التطبيق، تسجيل الخروج) بتقعد في آخر «أدواتي». */
    var bar = app.querySelector('.ctabs');
    if (bar) {
      /* قرار كريم ٢١ ديسمبر: تاب الوحدات اتشال من الشريط (الدروس بتتفتح من
         «كورساتي» أو من «كمّل من هنا»)، ومكانه خده «إنجازاتي».
         محتوى الوحدات بيتنقل في آخر «أدواتي» فمفيش حاجة بتضيع.
         المطابقة بمفتاح التاب (tab-ach …) مش بنص الزرار: نصوص الأزرار بتتغير
         من «نصوص الموقع»، وأول ما النص يتغيّر مطابقة الاسم بتفشل والشريط
         القديم بيفضل ظاهر — ده اللي حصل على الصفحة الحقيقية. */
      var PRIMARY_KEYS = ['ach', 'exams', 'grades', 'assign', 'tools'];
      var MOVE = {
        lessons: 'tools',
        rank: 'grades',
        words: 'tools',
        groups: 'tools',
        extra: 'exams',
        more: 'tools'
      };
      var paneOf = function (key) { return document.getElementById('pane-' + key); };
      var keyOf = function (btn) { return (btn && btn.id || '').replace(/^tab-/, ''); };
      Array.prototype.forEach.call(bar.querySelectorAll('.ctab'), function (btn) {
        var srcKey = keyOf(btn);
        if (PRIMARY_KEYS.indexOf(srcKey) > -1) return;
        var destKey = MOVE[srcKey] || 'tools';
        var src = srcKey ? paneOf(srcKey) : null;
        var dest = paneOf(destKey);
        /* إخفاء التاب بـ!important: قاعدة #app .ctabs .ctab في design-system.css
           فيها display:flex!important، وده بيغلب أي style.display='none' عادي —
           فكانت التابات كلها بتفضل ظاهرة في شبكة والشريط الجديد مايبانش أبدًا. */
        btn.style.setProperty('display', 'none', 'important');
        btn.setAttribute('data-eng-hidden', '1');
        btn.setAttribute('aria-hidden', 'true');
        btn.tabIndex = -1;
        if (!src || !dest || src === dest) return;
        var destBody = dest.querySelector('.pane-dyn') || dest;
        var srcBody = src.querySelector('.pane-dyn') || src;
        /* لو الجسم اتنقل قبل كده (تغيير كورس بيعيد الرسم) منعملش قسم تاني */
        if (srcBody.parentNode && srcBody.parentNode !== src) { src.hidden = true; return; }
        /* بننقل جسم التاب نفسه مش أولاده: الصفحة بترسم تاني (تغيير كورس،
           تحميل بيانات)، ولو الجسم فضل جوه التاب المخفي الرسم بيروح مكان
           محدش شايفه. الجسم الفاضي بيفضل مكانه لحد ما حاجة ترسم فيه. */
        var sub = document.createElement('section');
        sub.className = 'sub-sec';
        var head = document.createElement('h5');
        head.className = 'sub-sec-t';
        head.textContent = (btn.textContent || '').trim() || srcKey;
        sub.appendChild(head);
        if (srcBody === src) { while (srcBody.firstChild) sub.appendChild(srcBody.firstChild); }
        else sub.appendChild(srcBody);
        destBody.appendChild(sub);
        src.hidden = true;
      });
      /* ترتيب الشريط زي ما كريم طلبه بالحرف: إنجازاتي الأول وبعده الامتحانات.
         الترتيب في الـDOM هو ترتيب TABS، فبنعيد ترتيب الأزرار الظاهرة. */
      PRIMARY_KEYS.forEach(function (k) {
        var b = document.getElementById('tab-' + k);
        if (b) bar.appendChild(b);
      });

      /* أسماء قصيرة تفضل في سطر واحد على ٣٦٠px («واجبات ولايف» كانت بتخرج
         من خانتها وتركب على اللي جنبها). بنعيد تثبيتها بعد أي تحديث نصوص. */
      var SHORT = { 'tab-ach': 'إنجازاتي', 'tab-exams': 'الامتحانات', 'tab-grades': 'درجاتي', 'tab-assign': 'واجبات', 'tab-tools': 'أدواتي' };
      var fixLabels = function () {
        Object.keys(SHORT).forEach(function (id) {
          var b = document.getElementById(id);
          if (b && b.textContent.trim() !== SHORT[id]) b.textContent = SHORT[id];
        });
      };
      [0, 700, 2000, 4200].forEach(function (d) { setTimeout(fixLabels, d); });

      /* التاب المفتوح افتراضيًا كان «الوحدات» — بقى أول تاب ظاهر */
      var openVisible = function () {
        var sel = bar.querySelector('.ctab[aria-selected="true"]');
        if (sel && sel.style.display !== 'none') return;
        var first = [].filter.call(bar.querySelectorAll('.ctab'), function (b) { return b.style.display !== 'none'; })[0];
        if (first) first.click();
      };
      [0, 900, 2200].forEach(function (d) { setTimeout(openVisible, d); });

      /* عنوان قسم من غير محتوى تحتيه ميظهرش (زي «الترتيب» اللي محتواه بقى
         في درجاتي). بنراقب أجسام التابات لأن الرسم بيوصل متأخر. */
      var hideEmptySubs = function () {
        Array.prototype.forEach.call(app.querySelectorAll('.sub-sec'), function (s) {
          var body = s.querySelector('.pane-dyn') || s;
          var kids = [].filter.call(body.children, function (e) { return !e.hidden; });
          var empty = kids.length === 0;
          if (s.hidden !== empty) s.hidden = empty;
        });
      };
      try {
        var subObs = new MutationObserver(hideEmptySubs);
        Array.prototype.forEach.call(app.querySelectorAll('.cpane .pane-dyn'), function (d) {
          subObs.observe(d, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
        });
      } catch (e) {}
      [0, 900, 2200, 4000].forEach(function (d) { setTimeout(hideEmptySubs, d); });

      /* آخر «أدواتي»: صفين صغيرين واضحين */
      var toolsPane = paneOf('tools');
      if (toolsPane && !toolsPane.querySelector('.more-list')) {
        var list = document.createElement('div');
        list.className = 'more-list sub-foot';
        var instRow = document.createElement('button');
        instRow.type = 'button'; instRow.className = 'more-row'; instRow.id = 'more-install';
        instRow.textContent = 'ثبّت التطبيق على موبايلك';
        instRow.addEventListener('click', function () {
          if (window.engShowInstallTip) window.engShowInstallTip();
          else location.href = 'index.html';
        });
        list.appendChild(instRow);
        var outRow = document.createElement('button');
        outRow.type = 'button'; outRow.className = 'more-row'; outRow.id = 'more-signout';
        outRow.textContent = 'تسجيل الخروج';
        outRow.addEventListener('click', function () {
          var b = document.getElementById('signout-button');
          if (b) return b.click();
          try { db.auth.signOut(); } catch (e) {}
          location.href = 'index.html';
        });
        list.appendChild(outRow);
        (toolsPane.querySelector('.pane-dyn') || toolsPane).appendChild(list);
      }
    }
    /* شريط الأرقام: بناخده من ملخص الشهور اللي الصفحة بتحسبه أصلًا */
    var hero = app.querySelector(':scope > .c-hero');
    if (hero) {
      var sum = app.querySelector('.cu-sum-nums');
      var nums = [];
      if (sum) {
        var LABELS = ['دروس', 'ملفات', 'تدريبات', 'امتحانات'];
        Array.prototype.forEach.call(sum.querySelectorAll('b'), function (b, i) {
          nums.push([b.textContent, LABELS[i] || '']);
        });
      }
      /* الأرقام بتتحدّث بعد ما الملفات والامتحانات توصل، فبنعيد رسم الشريط
         كل مرة تتغير — وإلا الهيرو بيفضل على الأرقام القديمة وتاب الوحدات بيختلف. */
      var sig = nums.map(function (n) { return n[0] + n[1]; }).join('|');
      if (sig && window.__statStripSig === sig) return;
      window.__statStripSig = sig;
      var stripEl = hero.querySelector('.stat-strip');
      if (!nums.length) { if (stripEl) stripEl.hidden = true; }
      if (nums.length) {
        var strip = stripEl;
        if (!strip) { strip = document.createElement('div'); strip.className = 'stat-strip'; }
        strip.hidden = false;
        strip.innerHTML = '';
        nums.slice(0, 4).forEach(function (n) {
          var cell = document.createElement('div'); cell.className = 'st';
          var b = document.createElement('b'); b.textContent = n[0];
          var sp = document.createElement('span'); sp.textContent = n[1];
          cell.appendChild(b); cell.appendChild(sp); strip.appendChild(cell);
        });
        if (!strip.parentNode) {
          var side = hero.querySelector('.c-hero-side');
          if (side) side.appendChild(strip); else hero.appendChild(strip);
        }
        /* «18 درس» تحت العنوان بقت مكررة مع شريط الأرقام، فبنخفيها */
        var sub = hero.querySelector(':scope > p.sub');
        if (sub && /^\s*\d+\s*درس/.test(sub.textContent || '')) sub.style.display = 'none';
      }
    }
  }
  try { tidyFirstScreen(); } catch (e) {}
  try {
    var mo = new MutationObserver(function () { try { tidyFirstScreen(); } catch (e) {} });
    /* subtree عشان الشريط يلحق الأرقام لما تتغير جوه cu-sum-nums نفسها */
    mo.observe(document.getElementById('app') || document.body, { childList: true, subtree: true, characterData: true });
    /* الأرقام بتوصل بعد قراءات الداتابيز، فبنفضل نحدّث الشريط دقيقة */
    setTimeout(function () { mo.disconnect(); }, 60000);
  } catch (e) {}
  let k = 'lessons';
  if (window.EngCourseUnits && window.EngCourseUnits.enabled()) {
    k = 'lessons'; /* opening a grade lands on the units */
  } else {
    try { const s = sessionStorage.getItem('ctab'); if (s && btns[s]) k = s; } catch (e) {}
  }
  pick(k);
  /* طلب فتح تاب معين من صفحة تانية (زي «اختبار نهاية الوحدة» من المراجعة). */
  try {
    const want = sessionStorage.getItem('ctab-want');
    if (want) { sessionStorage.removeItem('ctab-want'); pick(want); }
  } catch (e) {}
  try { renderExtraPane(c.data.grade); } catch (e) {}
  loadMyGrades();
  renderVocab(c.data.grade, vocabBox).then(() => { if (vocabBox.childNodes.length) vocabBox.hidden = false; });
}

let ytApiPromise = null;
let ytTimer = null;
function loadYtApi(){
  /* لو الـAPI محمّل خلاص (التنقل بين الدروس من غير ريفريش) الحدث
     onYouTubeIframeAPIReady مش بيتنادى تاني، والوعد القديم كان بيفضل معلّق
     للأبد — فالمشغّل مايتعملش وأزرار السرعة تبقى ميتة. */
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!ytApiPromise) ytApiPromise = new Promise(function(res){
    let done = false;
    const fin = function(){ if (done) return; done = true; res(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function(){ if (prev) prev(); fin(); };
    document.head.appendChild(s);
    /* احتياطي: لو السكربت اتمنع (وضع توفير البيانات) أو اتأخر، منعلّقش الوعد */
    const iv = setInterval(function(){ if (window.YT && window.YT.Player) { clearInterval(iv); fin(); } }, 400);
    setTimeout(function(){ clearInterval(iv); fin(); }, 12000);
  });
  return ytApiPromise;
}
/* السرعة المطلوبة بتتحفظ هنا لحد ما المشغّل يجهز، وبعدها بتتطبق عليه. */
window.__ytRate = window.__ytRate || null;
function applyRate(r){
  window.__ytRate = r;
  const p = window.__ytp;
  if (p && p.setPlaybackRate) { try { p.setPlaybackRate(r); return true; } catch (e) {} }
  let n = 0;
  const iv = setInterval(function(){
    try { if (window.__ytp && window.__ytp.setPlaybackRate) { window.__ytp.setPlaybackRate(r); clearInterval(iv); } } catch (e) {}
    if (++n > 20) clearInterval(iv);
  }, 500);
  return false;
}
function attachResume(frame, lessonId){
  const key = 'ytpos-' + lessonId;
  loadYtApi().then(function(){
    if (!window.YT || !window.YT.Player || !frame) return;
    const player = new YT.Player(frame, { events: {
      onReady: function(e){
        window.__ytp = e.target;
        if (window.__ytRate) { try { e.target.setPlaybackRate(window.__ytRate); } catch (_) {} }
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) {}
        if (saved && saved.t > 15 && (!saved.d || saved.t < saved.d - 30)) {
          e.target.seekTo(saved.t, true);
          const note = document.getElementById('resume-note');
          if (note) note.hidden = false;
        }
      },
      onStateChange: function(e){
        if (e.data === YT.PlayerState.PLAYING) {
          if (ytTimer) clearInterval(ytTimer);
          ytTimer = setInterval(function(){
            try {
              const t = player.getCurrentTime(), d = player.getDuration();
              if (d > 0 && t > d - 30) localStorage.removeItem(key);
              else localStorage.setItem(key, JSON.stringify({ t: Math.floor(t), d: Math.floor(d) }));
            } catch (_) {}
          }, 5000);
        } else if (ytTimer) { clearInterval(ytTimer); ytTimer = null; }
      }
    }});
  }).catch(function(){});
}
async function renderVoice(lessonId, target){
  if (!navigator.mediaDevices || !window.MediaRecorder) return;
  if (window.__engliriseVoiceCleanup) window.__engliriseVoiceCleanup();
  const sec = h('section',{class:'voice'}, h('h2',{},'تدريب محادثة 🎙'));
  sec.append(h('p',{class:'best'},'اسمع السؤال بالإنجليزية، جاوب بصوتك، واسمع تسجيلك قبل إرساله للأستاذ.'));
  const question = 'What did you learn in this lesson? Give one example.';
  const promptCard = h('div',{class:'voice-prompt'});
  promptCard.append(h('span',{class:'voice-prompt-label'},'سؤال المحادثة'), h('p',{class:'voice-prompt-question',lang:'en',dir:'ltr'},question),
    h('p',{class:'voice-prompt-meaning'},'معنى السؤال: إيه اللي اتعلمته في الدرس؟ اذكر مثال واحد.'),
    h('p',{class:'voice-prompt-starter'},'ممكن تبدأ بـ: “I learned that...” أو “For example...”'));
  const promptActions = h('div',{class:'voice-prompt-actions'});
  const listenQuestion = h('button',{class:'voice-prompt-listen',type:'button'},'🔊 اسمع السؤال');
  const promptStatus = h('span',{class:'voice-prompt-status',role:'status','aria-live':'polite'});
  listenQuestion.addEventListener('click',function(){
    if (recorder && recorder.state === 'recording') { promptStatus.textContent = 'أوقف التسجيل الأول عشان تسمع السؤال.'; return; }
    if (!window.speechSynthesis || typeof window.speechSynthesis.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined') { promptStatus.textContent = 'الصوت مش متاح في المتصفح؛ اقرأ السؤال المكتوب.'; return; }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(question); utterance.lang = 'en-US'; utterance.rate = 0.82;
      utterance.onstart = function(){ promptStatus.textContent = 'اسمع السؤال...'; };
      utterance.onend = function(){ promptStatus.textContent = ''; };
      utterance.onerror = function(){ promptStatus.textContent = 'تعذر تشغيل الصوت؛ اقرأ السؤال المكتوب.'; };
      window.speechSynthesis.speak(utterance);
    } catch(e) { promptStatus.textContent = 'تعذر تشغيل الصوت؛ اقرأ السؤال المكتوب.'; }
  });
  promptActions.append(listenQuestion,promptStatus); promptCard.append(promptActions);
  const recBtn = h('button',{class:'rec-btn',type:'button'},'ابدأ التسجيل');
  const retryBtn = h('button',{class:'rec-btn',type:'button'},'إعادة التسجيل'); retryBtn.hidden = true;
  const sendBtn = h('button',{class:'rec-btn',type:'button'},'إرسال للأستاذ'); sendBtn.hidden = true;
  const actions = h('div',{class:'voice-actions'}); actions.append(recBtn, retryBtn, sendBtn);
  const privacy = h('p',{class:'voice-privacy'},'اسمع تسجيلك أو أعده قبل الإرسال. لن يُرفع صوتك إلى المنصة إلا بعد الضغط على «إرسال للأستاذ».');
  const previewAudio = h('audio',{class:'voice-preview-audio',controls:''}); previewAudio.hidden = true;
  const status = h('p',{class:'best', role:'status','aria-live':'polite'});
  const list = h('div',{});
  let recorder = null, chunks = [], activeStream = null, recordingTimer = null;
  let pendingBlob = null, previewUrl = null, sending = false;
  function setRecorderIdle(){ recBtn.classList.remove('stop'); recBtn.textContent = 'ابدأ التسجيل'; }
  function clearPreview(){
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null; pendingBlob = null;
    previewAudio.pause(); previewAudio.removeAttribute('src'); previewAudio.load(); previewAudio.hidden = true;
    retryBtn.hidden = true; sendBtn.hidden = true;
  }
  function stopStream(){
    if (activeStream) activeStream.getTracks().forEach(function(track){ track.stop(); });
    activeStream = null;
  }
  function cleanupVoice(){
    window.removeEventListener('pagehide', cleanupVoice);
    if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') window.speechSynthesis.cancel();
    if (recordingTimer) clearTimeout(recordingTimer);
    recordingTimer = null;
    if (recorder) { const current = recorder; recorder = null; current.onstop = null; try { if (current.state === 'recording') current.stop(); } catch(e) {} }
    stopStream(); clearPreview();
    if (window.__engliriseVoiceCleanup === cleanupVoice) window.__engliriseVoiceCleanup = null;
  }
  window.__engliriseVoiceCleanup = cleanupVoice;
  window.addEventListener('pagehide', cleanupVoice);
  async function startRecording(){
    clearPreview(); recBtn.disabled = true; status.textContent = 'بنجهز المايك...';
    try {
      if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') window.speechSynthesis.cancel();
      activeStream = await navigator.mediaDevices.getUserMedia({audio: true});
      chunks = [];
      const current = new MediaRecorder(activeStream);
      recorder = current;
      current.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      current.onstop = () => {
        if (recordingTimer) clearTimeout(recordingTimer);
        recordingTimer = null;
        stopStream(); setRecorderIdle();
        const mimeType = current.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
        const blob = new Blob(chunks, {type: mimeType});
        recorder = null;
        chunks = [];
        if (blob.size < 1000) { status.textContent = 'التسجيل قصير أوي، جرّب تاني.'; return; }
        pendingBlob = blob; previewUrl = URL.createObjectURL(blob);
        previewAudio.src = previewUrl; previewAudio.hidden = false;
        retryBtn.hidden = false; sendBtn.hidden = false;
        status.textContent = 'اسمع التسجيل قبل الإرسال. تقدر تعيده، وما اترفعش.';
      };
      current.start(); recBtn.disabled = false;
      recBtn.classList.add('stop'); recBtn.textContent = 'وقف التسجيل';
      status.textContent = 'بتسجل... اضغط وقف لما تخلص (حد أقصى دقيقة).';
      recordingTimer = setTimeout(() => { if (recorder === current && current.state === 'recording') current.stop(); }, 60000);
    } catch (e) { stopStream(); recorder = null; recBtn.disabled = false; setRecorderIdle(); status.textContent = 'محتاج إذن المايك عشان تسجّل.'; }
  }
  recBtn.addEventListener('click', async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    await startRecording();
  });
  retryBtn.addEventListener('click', async () => { await startRecording(); });
  sendBtn.addEventListener('click', async () => {
    if (!pendingBlob || sending) return;
    sending = true; sendBtn.disabled = true; retryBtn.disabled = true; recBtn.disabled = true;
    status.textContent = 'جارٍ إرسال التسجيل للأستاذ...';
    try {
      const sess = await (window.engSessionReady ? window.engSessionReady() : db.auth.getSession().then(function(r){ return r && r.data && r.data.session; }, function(){ return null; }));
      const uid = sess && sess.user && sess.user.id;
      if (!uid) { status.textContent = 'سجّل دخولك أولًا؛ تسجيلك ما زال محفوظًا في هذه الصفحة.'; return; }
      const ext = /mp4/i.test(pendingBlob.type) ? 'm4a' : /ogg/i.test(pendingBlob.type) ? 'ogg' : 'webm';
      const path = uid + '/' + lessonId + '-' + Date.now() + '.' + ext;
      const up = await db.storage.from('voice-recordings').upload(path, pendingBlob, {contentType: pendingBlob.type || 'audio/webm'});
      if (up.error) { status.textContent = 'تعذر رفع التسجيل. تسجيلك ما زال هنا؛ جرّب الإرسال مرة أخرى.'; return; }
      const ins = await db.from('voice_recordings').insert({lesson_id: lessonId, storage_path: path});
      if (ins.error) {
        try { await db.storage.from('voice-recordings').remove([path]); } catch(e) {}
        status.textContent = 'تعذر تسجيل طلب التقييم. التسجيل ما زال في المعاينة؛ جرّب مرة أخرى.'; return;
      }
      clearPreview(); status.textContent = 'وصل تسجيلك للأستاذ ✓ هيتقيّم قريب.'; loadList();
    } catch (e) {
      status.textContent = 'حصلت مشكلة أثناء الإرسال. تسجيلك ما زال في المعاينة؛ جرّب مرة أخرى.';
    } finally {
      sending = false; sendBtn.disabled = !pendingBlob; retryBtn.disabled = !pendingBlob; recBtn.disabled = false;
    }
  });
  async function loadList(){
    const r = await db.from('voice_recordings').select('id,storage_path,feedback,created_at').eq('lesson_id', lessonId).order('created_at', {ascending:false}).limit(5);
    list.textContent = '';
    const rows = (!r.error && r.data) || [];
    rows.forEach(async v => {
      const item = h('div',{class:'voice-item'},
        h('span',{class:'best'}, new Date(v.created_at).toLocaleDateString('ar-EG-u-nu-latn')),
        v.feedback ? h('p',{class:'fb'}, 'تقييم أ/ كريم: ' + v.feedback) : h('p',{class:'waiting'}, 'ماتقيّمش.'));
      const sr = await db.storage.from('voice-recordings').createSignedUrl(v.storage_path, 3600);
      if (!sr.error && sr.data) { const a = h('audio',{controls:''}); a.src = sr.data.signedUrl; item.append(a); }
      list.append(item);
    });
  }
  sec.append(promptCard, privacy, actions, previewAudio, status, list);
  (target || app).append(sec);
  loadList();
}



function renderTools(d, hasVid){
  const box = document.getElementById('vtools'); if (!box) return;
  const row = h('div',{class:'vt-row'});
  if (hasVid) {
    row.append(h('span',{class:'vt-l'},'السرعة:'));
    /* نفس السرعات المسموحة في يوتيوب */
    const rates = [0.25,0.5,0.75,1,1.25,1.5,1.75,2];
    const btns = [];
    const paintRate = function(){
      let cur = null;
      try { cur = window.__ytp && window.__ytp.getPlaybackRate ? window.__ytp.getPlaybackRate() : window.__ytRate; } catch (e) { cur = window.__ytRate; }
      btns.forEach(function(b){
        const on = cur != null && Math.abs(Number(b.dataset.rate) - Number(cur)) < 0.01;
        b.classList.toggle('vt-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    rates.forEach(function(r){
      const b = h('button',{type:'button',class:'vt-b'}, r + 'x');
      b.dataset.rate = String(r);
      b.setAttribute('aria-pressed','false');
      b.addEventListener('click', function(){ applyRate(r); paintRate(); setTimeout(paintRate, 400); });
      btns.push(b);
      row.append(b);
    });
    window.__paintRate = paintRate;
    setTimeout(paintRate, 800);
    /* الحالة تتحدّث كمان لو الطالب غيّر السرعة من مشغّل يوتيوب نفسه */
    if (window.__vtRateTimer) clearInterval(window.__vtRateTimer);
    window.__vtRateTimer = setInterval(paintRate, 2000);
  }
  if (row.childElementCount) box.append(row);
  const lines = String(d.content || '').split('\n');
  const ch = [];
  lines.forEach(function(ln){
    const m = ln.match(/^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.{1,80})$/);
    if (m) ch.push({ t: (m[1] ? +m[1] * 3600 : 0) + (+m[2]) * 60 + (+m[3]), label: (m[1] ? m[1] + ':' : '') + m[2] + ':' + m[3] + ' ' + m[4] });
  });
  if (hasVid && ch.length) {
    const cw = h('div',{class:'vt-ch'}, h('div',{class:'vt-l'},'فصول الفيديو:'));
    ch.forEach(function(c){
      const b = h('button',{type:'button',class:'vt-b'}, c.label);
      b.addEventListener('click', function(){ try { if (window.__ytp) { window.__ytp.seekTo(c.t, true); window.__ytp.playVideo(); } } catch(e){} });
      cw.append(b);
    });
    box.append(cw);
  }
}
window.addEventListener('hashchange', function(){ document.body.classList.remove('quiet'); });
/* كويز الدرس السابق يعتبر نجاح لو نتيجته أفضل من نسبة النجاح. الدالة بتقرا
   من lesson_quiz_results بصلاحية الطالب نفسه، لأن القفل على السيرفر مش شايف
   نتايج الكويزات (27 ديسمبر): الطالب ينجح والدرس يفضل مقفول. القفل بوابة عرض
   مش حاجز أمني، فالتحقق في العميل مقبول. */
async function quizPassFallback(d){
  try {
    const pr = await db.from('lessons').select('id')
      .eq('course_id', d.course_id).eq('published', true)
      .lt('position', d.position).order('position', {ascending:false}).limit(1).maybeSingle();
    if (pr.error) return false;
    if (!pr.data) return true; // أول درس في الكورس مش مقفول أبدًا
    const r = await db.from('lesson_quiz_results').select('score,total').eq('lesson_id', pr.data.id).maybeSingle();
    if (r.error || !r.data || !r.data.total) return false;
    return (r.data.score * 100 / r.data.total) >= 50;
  } catch (e) { return false; }
}
async function showLessonLocked(d, isStaleRoute){
  let prev = null;
  try {
    const pr = await db.from('lessons').select('id,title,position')
      .eq('course_id', d.course_id).eq('published', true)
      .lt('position', d.position).order('position', {ascending:false}).limit(1).maybeSingle();
    prev = pr.data || null;
  } catch (e) {}
  if (isStaleRoute && isStaleRoute()) return;
  const note = h('div',{class:'lpr-note'});
  const btn = h('button',{class:'lpr-btn',type:'button'},'اطلب من المدرس يفتح الحصة');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    note.textContent = 'بنبعت طلبك…';
    const t = await db.from('tickets').insert({ subject: 'فتح حصة: ' + d.title }).select('id').maybeSingle();
    if (t.error || !t.data) { btn.disabled = false; note.textContent = 'الطلب مابعتش. جرّب تاني.'; return; }
    const m = await db.from('ticket_messages').insert({ ticket_id: t.data.id, sender: 'student',
      body: 'الحصة «' + d.title + '» مقفولة عندي ومش عارف أعدي الكويز اللي قبلها. ممكن تفتحهالي؟\n#L:' + d.id });
    if (m.error) { btn.disabled = false; note.textContent = 'الطلب مابعتش. جرّب تاني.'; return; }
    note.textContent = 'وصل طلبك للمدرس. هتلاقي الرد في التذاكر.';
    btn.textContent = 'اتبعت ✓';
  });
  show(
    h('a',{class:'back',href:'#c-'+d.course_id},'رجوع للدروس'),
    h('h1',{}, d.title),
    h('div',{class:'gate'}, h('h3',{},'الدرس ده مقفول 🔒'),
      h('p',{}, prev
        ? 'الحصة دي بتفتح بعد ما تخلص الحصة اللي قبلها: «' + prev.title + '» — كويزها وتسميع كلماتها.'
        : 'الحصة دي بتفتح بعد ما تخلص الحصة اللي قبلها: كويزها وتسميع كلماتها.'),
      btn, note)
  );
}
async function showLesson(id, routeToken){
  routeToken = routeToken || lessonRouteToken;
  const isStaleRoute = () => routeToken !== lessonRouteToken;
  await loadDone();
  if (isStaleRoute()) return;
  let l, f;
  [l, f] = await Promise.all([
    db.from('lessons').select('id,course_id,title,content,position,requires_quiz_pass').eq('id', id).maybeSingle(),
    db.from('lesson_files').select('id,title,url,position').eq('lesson_id', id).order('position')
  ]);
  if (isStaleRoute()) return;
  /* نفس الملف ممكن يكون متسجّل مرتين (رابط قديم من غير بادئة + رابط مطبّع).
     بنطبّع الرابط ونشيل التكرار قبل أي عدّ أو عرض، فكارت الملزمة وقايمة الملفات
     وسطر «ملف واحد / ملفات» كلهم بيقولوا نفس الرقم. قراءة بس — مفيش كتابة. */
  if (f && Array.isArray(f.data) && f.data.length) {
    const _seen = {}; const _rows = [];
    f.data.forEach(function (row) {
      let u = String((row && row.url) || '').trim();
      if (!u) return;
      if (!/^(storage:|https?:)/i.test(u)) u = /^lesson-files\//.test(u) ? 'storage:' + u : 'storage:lesson-files/' + u.replace(/^\/+/, '');
      if (_seen[u]) return;
      _seen[u] = 1;
      _rows.push(Object.assign({}, row, { url: u }));
    });
    f = Object.assign({}, f, { data: _rows });
  }
  /* الصفحة بترسم قبل ما الجلسة تتقري، فأول قراءة للدرس بترجع فاضية وبنطلع
     للطالب المشترك رسالة «الدرس ده بعد الاشتراك» وهو مشترك. بنستنى الجلسة
     ونجرب القراءة تاني قبل أي حكم على الاشتراك. */
  if ((l.error || !l.data) && !isAdmin) {
    /* أول قراءة للدرس بتحصل قبل ما التوكن يتركّب على العميل أو قبل ما الشبكة
       تستقر، فبترجع فاضية أو بخطأ — والطالب المشترك كان بيشوف رسالة اشتراك.
       بنعيد المحاولة شوية قبل أي حكم: بنقف على طول لو القراءة نجحت وفاضية
       (يعني القفل حقيقي)، وبنسيب الطلب اللي بيفشل لحد ٤ محاولات. */
    const readLesson = function () {
      return db.from('lessons').select('id,course_id,title,content,position,requires_quiz_pass').eq('id', id).maybeSingle();
    };
    let hasStored = false;
    try { hasStored = !!localStorage.getItem('sb-muylazfwejossqxfxgis-auth-token'); } catch (e) {}
    if (hasStored) show(h('div',{class:'gate'}, h('p',{}, 'بنجهّز الدرس…')));
    /* خطأ شبكة بيعدي لوحده، فبنعيد المحاولة لحد ٩ ثواني؛ وأول ما القراءة ترجع
       سليمة (بصف أو من غير صف) بنقف ونحكم على طول. */
    for (let i = 0; i < 10 && (!l || !l.data); i++) {
      await new Promise(function (r) { setTimeout(r, i ? 900 : 400); });
      if (isStaleRoute()) return;
      const again = await readLesson();
      if (again && again.data) { l = again; break; }
      if (again && !again.error) { l = again; break; } /* قراءة سليمة وفاضية = مقفول فعلاً */
      if (again && again.error && !/fetch|network|load failed|timeout/i.test(String(again.error.message||again.error))) { l = again; break; }
    }
    if (isStaleRoute()) return;
  }
  /* طلب فشل (شبكة/سيرفر) مش معناه إن الطالب مش مشترك: بنقول له جرّب تحديث
     بدل ما نطلب منه يشترك وهو مشترك. القفل بيتقال بس لما القراءة تنجح وفاضية. */
  if (l.error && !isAdmin && hasSession()) {
    return show(
      h('a',{class:'back',href:backToCourses().href},backToCourses().label),
      h('h1',{}, 'الدرس مش راضي يتحمّل'),
      h('div',{class:'gate'},
        h('p',{title: String((l.error && (l.error.message || l.error)) || '')}, 'النت فصل أو السيرفر مش راضي يرد. جرّب تحديث الصفحة.'),
        h('a',{class:'gate-btn',href:location.href},'حدّث الصفحة')
      )
    );
  }
  if ((l.error || !l.data) && !isAdmin) {
    if (!hasSession()) return visitorGate('الدروس');
    /* الصف مش متاح = محتوى مدفوع والطالب مش مشترك: رسالة واضحة وزرار اشتراك،
       بدل «الدرس ده مش متاح ليك» اللي مابتفهمش الطالب يعمل إيه. */
    const waLink = (window.engWa ? window.engWa('عايز أشترك عشان أفتح دروس الكورس') : 'https://wa.me/201558582141?text=' + encodeURIComponent('عايز أشترك عشان أفتح دروس الكورس'));
    return show(
      h('a',{class:'back',href:backToCourses().href},backToCourses().label),
      h('h1',{}, TXT('course.month.lockedLessonTitle','الدرس ده بعد الاشتراك 🔒')),
      h('div',{class:'gate'},
        h('p',{}, TXT('course.month.locked','اشتراكك في الشهر ده مش مفعّل — كلّم مستر كريم للتفعيل')),
        h('a',{class:'gate-btn',href:waLink,target:'_blank',rel:'noopener noreferrer'}, TXT('course.month.subscribe','اشترك الآن')),
        h('p',{class:'sub'},'لو الاشتراك مفعّل عندك بالفعل، حدّث الصفحة وجرّب تاني.')
      )
    );
  }
  const d = l.data;
  window.__lastCourseId = d.course_id;
  // The video link is no longer in the row: the server hands it over only when this
  // lesson is open for this student (public.lesson_video + my_lesson_state).
  if (!isAdmin) {
    const st = await db.rpc('my_lesson_state', { p_lesson: d.id });
    if (isStaleRoute()) return;
    if (!st.error && st.data === 'locked' && !(await quizPassFallback(d))) {
      if (isStaleRoute()) return;
      return showLessonLocked(d, isStaleRoute);
    }
  }
  const vres = await db.rpc('lesson_video', { p_lesson: d.id });
  if (isStaleRoute()) return;
  const vid = (!vres.error && vres.data) ? ytId(vres.data) : null;
  if (!isAdmin) {
    const cm = await courseMeta(d.course_id);
    if (isStaleRoute()) return;
    if (cm.data && cm.data.gate_lessons) {
      const ll = await db.from('lessons').select('id,title,position,unit').eq('course_id', d.course_id).eq('published', true);
      if (isStaleRoute()) return;
      const g = await gateFor(d.course_id, cm.data.grade, (!ll.error && ll.data) || []);
      if (isStaleRoute()) return;
      const lk = g.locks.get(d.id);
      if (lk) {
        return show(h('a',{class:'back',href:'#c-'+d.course_id},'رجوع للدروس'), h('h1',{}, d.title),
          h('div',{class:'gate'}, h('h3',{},'الدرس ده مقفول 🔒'), h('p',{}, lk.text + '. خطوة صغيرة وهيتفتح.'),
            h('a',{class:'gate-btn',href: lk.type === 'lesson' ? '#l-' + lk.id : '#c-' + d.course_id}, lk.type === 'lesson' ? 'روح للدرس' : 'روح لاختبار الكلمات')));
      }
    }
  }
  const paras = (d.content || '').split(/\n\s*\n/).filter(Boolean).map(p => h('p',{}, p.trim()));
  const files = (f.data || []).filter(x => /^https?:\/\//i.test(x.url) || /^storage:lesson-files\//.test(x.url));
  /* عناوين الدروس بتيجي «الوحدة 1 — Inside the World of Care»: العربي واللاتيني في
   سطر واحد، فلما السطر يتقسم على الموبايل الكلمات اللاتينية بتتبعت بعضها في
   اتجاهين وتبان مقلوبة. بنفصل الجزئين بسطرين: عربي RTL وتحته لاتيني LTR. */
function titleNodes(title){
  const parts = String(title || '').split(/\s+—\s+/);
  if (parts.length === 2 && /[A-Za-z]/.test(parts[1]) && /[\u0600-\u06FF]/.test(parts[0])) {
    return [h('span',{class:'ls-t-ar'}, parts[0]), h('br'), h('span',{class:'ls-t-en'}, parts[1])];
  }
  return title;
}
const fileLink = x => { if (!/^storage:/.test(x.url)) return h('a',{class:'file',href:x.url,target:'_blank',rel:'noopener noreferrer'}, x.title); const a = h('a',{class:'file',href:'#',role:'button'}, '📄 ' + x.title); a.addEventListener('click', async e => { e.preventDefault(); const w = window.open('', '_blank'); const r = await db.storage.from('lesson-files').createSignedUrl(x.url.replace('storage:lesson-files/',''), 300); if (r.error || !r.data) { if (w) w.close(); alert('الملف مش متاح دلوقتي، جرّب بعد شوية.'); } else if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl; }); return a; };
  const btn = h('button',{class:'done-btn',type:'button'});
  const paint = () => { const on = doneSet.has(d.id); btn.classList.toggle('on', on); btn.textContent = on ? '✓ خلصت الدرس (اضغط للتراجع)' : 'خلصت الدرس ✓'; };
  paint();
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const had = doneSet.has(d.id);
    const q = db.from('lesson_progress');
    const { error } = had ? await q.delete().eq('lesson_id', d.id) : await q.insert({ lesson_id: d.id });
    btn.disabled = false;
    if (error) { btn.textContent = 'ماتحفظش، جرّب تاني'; return; }
    if (had) doneSet.delete(d.id); else { doneSet.add(d.id); try { localStorage.removeItem('ytpos-' + d.id); } catch (e) {} }
    paint();
    /* شاشة نهاية الدرس (js/lesson-end.js): دقة · كلمات جديدة · XP · «كمّل». */
    const oldEnd = document.getElementById('ls-end');
    if (had) { if (oldEnd) oldEnd.remove(); }
    else if (typeof window.EngLessonEnd === 'function') {
      try {
        const card = window.EngLessonEnd({
          lessonId: d.id,
          grade: window.__bizGrade || (profile && profile.grade) || '',
          unit: d.unit,
          courseId: d.course_id
        });
        const hero = document.querySelector('.ls-hero');
        if (card && hero && hero.parentNode && !oldEnd) {
          hero.parentNode.insertBefore(card, hero.nextSibling);
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (e) {}
    }
    /* خلّص الدرس؟ يبقى وقته يقيّمه.؟ الكارت يرجع يستخبى. */
    const rateCard = document.getElementById('ls-rate');
    if (rateCard) {
      rateCard.hidden = !doneSet.has(d.id);
      if (!rateCard.hidden) rateCard.scrollIntoView({behavior:'smooth', block:'center'});
    }
  });
  /* الفيديو مش بيتحمّل غير لما الطالب يدوس: الغلاف من صورة يوتيوب نفسها + زرار تشغيل،
     والمشغّل (ومعه سكربتات يوتيوب) بييجوا بعد الدوس — توفير نت على الموبايل
     والفيديو مايبدأش لوحده (كريم ٢٩ ديسمبر). */
  let vidFrame = null;
  const vidBox = h('div',{class:'ls-vid-box'});
  if (vid) {
    var startVideo = function(){
      if (vidFrame) return;
      vidFrame = h('iframe',{class:'video',src:'https://www.youtube-nocookie.com/embed/'+vid+'?rel=0&enablejsapi=1&autoplay=1&playsinline=1',title:d.title,allowfullscreen:'',allow:'accelerometer; encrypted-media; picture-in-picture; autoplay'});
      if (facade && facade.parentNode) facade.parentNode.replaceChild(vidFrame, facade);
      else vidBox.appendChild(vidFrame);
      attachResume(vidFrame, d.id);
    };
    var poster = h('img',{class:'ls-vid-poster',src:'https://i.ytimg.com/vi/'+vid+'/maxresdefault.jpg',alt:'',loading:'lazy',decoding:'async'});
    poster.addEventListener('error', function(){
      if (poster.dataset.fb) return;
      poster.dataset.fb = '1';
      poster.src = 'https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg';
    });
    var facade = h('button',{class:'ls-vid-facade',type:'button','aria-label':'شغّل فيديو الدرس'},
      poster,
      h('span',{class:'ls-vid-play','aria-hidden':'true'}, h('span',{class:'ls-vid-ico'},'\u25B6'), h('span',{class:'ls-vid-txt'},'شغّل الفيديو')));
    facade.addEventListener('click', startVideo);
    vidBox.appendChild(h('style',{}, ".ls-vid-facade{position:relative;display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:10px;overflow:hidden;background:#04141C;padding:0;margin:0 0 12px;cursor:pointer}.ls-vid-poster{width:100%;height:100%;object-fit:cover;display:block}.ls-vid-play{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:inline-flex;align-items:center;justify-content:center;gap:9px;height:52px;padding:0 20px;border-radius:999px;background:rgba(220,0,0,.94);color:#fff;font-size:.98rem;font-weight:800;line-height:1;box-shadow:0 8px 24px rgba(0,0,0,.45)}.ls-vid-ico{font-size:1.05rem;line-height:1}.ls-vid-txt{white-space:nowrap}.vt-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.vt-row .vt-l{white-space:nowrap}@media(max-width:620px){.ls-vid-play{height:46px;padding:0 15px;font-size:.88rem}}"));
    vidBox.appendChild(facade);
  }
  /* الدرس كله في بلوك واحد: فيديو ← ملزمة ← تمرين ← تسميع ← ملاحظات.
     كل خطوة كارت برقمها، والشرايط فوق بتوديك عليها من غير ما تسيب الدرس. */
  const stepHead = (num, title, sub) => h('div',{class:'ls-step-h'},
    h('span',{class:'ls-num'}, num),
    h('h2',{}, title),
    sub ? h('span',{class:'ls-sub'}, sub) : '');
  const chip = (num, label, target) => {
    const b = h('button',{class:'ls-chip',type:'button','data-t':target}, h('b',{}, num), label);
    b.addEventListener('click', () => {
      const t = document.getElementById(target);
      if (t) t.scrollIntoView({behavior:'smooth', block:'start'});
    });
    return b;
  };
  /* سطر تحميل جوه الخطوة بدل كارت فاضي وهي بتجيب الأسئلة. */
  const quizMount = h('div',{}, h('p',{class:'ls-empty ls-loading'},'بنجهّز أسئلة الدرس…'));
  const recitMount = h('div',{}, h('p',{class:'ls-empty ls-loading'},'بنجهّز كلمات التسميع…'));
  const toolsMount = h('div',{class:'ls-tools-grid'});
  const favMount = h('div',{id:'fav-mount'});
  const nextMount = h('div',{class:'ls-next-body'}, h('p',{class:'ls-empty ls-loading'},'بندوّر على الدرس اللي بعده…'));
  /* درس مالوش فيديو: منعرضش خطوة الفيديو ولا بنرقّمها، والخطوات بتترقّم من أول وجديد. */
  const hasVid = !!vid;
  /* واجب البيت بقى خطوة لوحده في الدرس (فيديو ← ملزمة ← واجب ← تمرين ← تسميع)
     زي ما نير طلب: كل حاجة تخص الدرس في شاشة واحدة. */
  /* موديول الواجب (lesson-homework.js) بيتحمّل بعد فتح الكورس، وممكن الدرس يرسم
     قبله فيختفي تاب «واجب» من غير سبب. بنستنى الموديول نفسه (مش المحتوى) قبل
     ما نقرر إن الدرس مالوش واجب. */
  if (!window.EngLessonHW) {
    for (let _i = 0; _i < 30 && !window.EngLessonHW; _i++) {
      await new Promise((_r) => setTimeout(_r, 100));
    }
  }
  /* درجة كورس الدرس: بنجيبها قبل بناء الواجب عشان الواجب مايظهرش لدرس من كورس تاني
     حتى لو الموضع والوحدة اتطابقوا. مخزّنة لكل كورس على حدة، مش متغير عام واحد. */
  window.__cgCache = window.__cgCache || {};
  if (d.course_id && window.__cgCache[d.course_id] === undefined) {
    try {
      const _cg = await db.from('courses').select('grade').eq('id', d.course_id).maybeSingle();
      window.__cgCache[d.course_id] = (_cg && _cg.data && _cg.data.grade) || '';
    } catch (e) { window.__cgCache[d.course_id] = ''; }
  }
  if (d.course_id) window.__bizGrade = window.__cgCache[d.course_id] || '';
  const hwEl = (window.EngLessonHW ? window.EngLessonHW.build(Object.assign({}, d, { course_grade: window.__bizGrade || '' })) : null) || null;
  /* درجة الكورس: الصفحة مش دايمًا بتبقى محمّلة الكورس لما الدرس يتفتح من لينك
     مباشر، فبنسأل الداتابيز قبل ما نرسم شكل الدرس. */
  if (!window.__bizGrade && d.course_id) {
    try {
      const cg = await db.from('courses').select('grade').eq('id', d.course_id).maybeSingle();
      window.__bizGrade = (cg && cg.data && cg.data.grade) || '';
    } catch (e) { window.__bizGrade = ''; }
  }
  const hasHW = !!hwEl;
  /* Business English: دروس الكورس من غير محتوى، فبنعرض الست خانات (فيديو،
     كلمات، استماع، تدريب صوتي، ملزمة، كويز) بدل خطوات فاضية مكررة. أول ما ينزل
     فيديو أو ملف أو ملزمة، الخطوات بترجع تظهر عادي زي باقي الكورسات. */
  const isBiz = String(window.__bizGrade || '') === 'business';
  /* كورس Business English بيتعرض كست خانات: فيديو، كلمات، استماع، تدريب صوتي،
     ملزمة، كويز. المحتوى بييجي من جدول lesson_slots + أسئلة الدرس، وأي خانة فاضية بتفضل ظاهرة بـ«لم يُضف بعد» بدل ما تختفي. */
  const bizBox = h('div',{class:'ls-slots-body'}, h('p',{class:'ls-empty ls-loading'},'بنجهّز محتوى الدرس…'));
  const bizSlots = h('section',{class:'ls-step ls-slots',id:'ls-slots'},
    stepHead('1','محتويات الدرس','كل خانة بتتفتح لما محتواها ينزل'),
    bizBox);
  let _n = hasVid ? 2 : 1;
  const hasFiles = !!(files && files.length);
  const hasText = !!(paras && paras.length);
  const nSheet = hasFiles ? String(_n++) : '';
  const nText = hasText ? String(_n++) : '';
  const nQuiz = String(_n++);
  const nVoice = String(_n++);
  const nHw = hasHW ? String(_n) : '';   /* واجب البيت آخر خطوة (طلب كريم 20 ديسمبر) */
  const quizStep = h('section',{class:'ls-step',id:'ls-quiz'},
    stepHead(nQuiz,'تمرين على الدرس','حل الأسئلة وسلّم عشان تشوف نتيجتك ومراجعة كل سؤال'), quizMount);
  /* بوابة «التسميع بيفتح الدرس اللي بعده» مفعّلة على تالتة ثانوي بس
     (recitation_gate)، فالنص القديم كان بيوعد الطالب بحاجة مش موجودة في باقي
     الصفوف. النص دلوقتي بيتكتب حسب الصف. */
  const _lgrade = (function () {
    try {
      const list = Array.isArray(window.__myCourses) ? window.__myCourses : [];
      const hit = list.filter(function (c) { return c && c.id === d.course_id; })[0];
      return (hit && hit.grade) || d.grade || '';
    } catch (e) { return d.grade || ''; }
  })();
  const voiceNote = (_lgrade === 'grade12')
    ? 'كلمات الوحدة · لازم تعدّي نسبة النجاح عشان تفتح الدرس اللي بعده'
    : 'كلمات الوحدة · اختبر نفسك في معاني الكلمات ونطقها';
  const voiceStep = h('section',{class:'ls-step',id:'ls-voice'},
    stepHead(nVoice,'التسميع',voiceNote), recitMount);
  const focusBar = h('div',{class:'ls-focus-bar'},
    h('a',{href:'#c-'+d.course_id},'→ رجوع للدروس'),
    h('span',{class:'ls-focus-title'}, d.title || ''));
  /* الشادوينج أداة درس مش زرار واقف لوحده: بيظهر كخطوة جوّه الدرس،
     وبس لو الدرس فيه فيديو أو صوت. */
  function mkShadowSection(){
    return h('section',{class:'ls-step',id:'ls-shadow'},
      stepHead('🎧','تدريب شادوينج','كرر بعد المتحدث جملة جملة'),
      h('p',{class:'ls-hint'},'بتسمع الجملة، بتكررها، وبيتحسب لك في تقدمك.'),
      h('a',{class:'btn',href:'shadow.html',style:'display:inline-block'},'ابدأ تدريب الشادوينج'));
  }
  const shadowStep = mkShadowSection();
  const hasSheet = !!(hasFiles || hasText);
  show(
    focusBar,
    h('div',{class:'ls-hero'},
      h('div',{class:'ls-hero-top'}, h('h1',{}, titleNodes(d.title)), doneOK ? btn : ''),
      h('nav',{class:'ls-chips','aria-label':'محتويات الدرس'},
        isBiz ? '' : (hasVid ? chip('1','فيديو','ls-video') : ''),
        isBiz || !hasFiles ? '' : chip(nSheet,'ملزمة','ls-sheet'), isBiz || !hasText ? '' : chip(nText,'نص الدرس','ls-text'), isBiz ? '' : chip(nQuiz,'تمرين','ls-quiz'), isBiz ? '' : chip(nVoice,'تسميع','ls-voice'),
        isBiz ? '' : (hasHW ? chip(nHw,'واجب','ls-hw') : ''))),
    isBiz ? bizSlots : '',
    (hasVid && !isBiz) ? h('section',{class:'ls-step',id:'ls-video'},
      stepHead('1','فيديو الدرس',''),
      vidBox,
      h('p',{class:'resume-note',id:'resume-note',hidden:''},'كمّلنا الفيديو من آخر مكان وقفت عنده ⏯'),
      h('div',{id:'vtools',class:'vtools'})) : '',
    /* الشادوينج تدريب مش خطوة مرقّمة: مكانه بعد الفيديو اللي بيتدرّب عليه، مش قبله */
    shadowStep,
    isBiz || !hasFiles ? '' : h('section',{class:'ls-step',id:'ls-sheet'},
      stepHead(nSheet,'ملزمة الدرس', files.length === 1 ? 'ملف واحد' : files.length + ' ملفات'),
      files.length ? h('div',{class:'files'}, files.map(fileLink)) : '',
      ),
    /* نص الدرس تاب لوحده جنب الملزمة (كريم 29 ديسمبر): الطالب يلاقيه من غير ما يفتح الملف.
       السطور اللي بتبدأ بـ# بتبقى عنوان، والباقي فقرات محاذية لليمين — مش متوسّطة. */
    isBiz || !hasText ? '' : h('section',{class:'ls-step',id:'ls-text'},
      stepHead(nText,'نص الدرس','نسخة مكتوبة من شرح الفيديو'),
      h('style',{}, '#ls-text .body p{text-align:start;line-height:1.95;margin:0 0 12px}#ls-text .ls-text-h{text-align:center;font-weight:800;font-size:1.06rem;margin:20px 0 10px}#ls-text .body{text-align:start}'),
      h('div',{class:'body'}, paras.map(function (pp) {
        var s = String((pp && pp.textContent) || '').trim();
        if (s.charAt(0) === '#') return h('h3',{class:'ls-text-h'}, s.slice(1).trim());
        return pp;
      }))),
    isBiz ? '' : quizStep,
    isBiz ? '' : voiceStep,
    (hasHW && !isBiz) ? h('section',{class:'ls-step',id:'ls-hw'},
      stepHead(nHw,'واجب البيت','اكتبه، سلّمه، وبعدها شوف الإجابة النموذجية'), hwEl) : '',
    /* التقييم مش مركون تحت مع كل حاجة: بيظهر لما الطالب يخلّص الدرس بس. */
    h('section',{class:'ls-rate',id:'ls-rate',hidden: doneSet.has(d.id) ? null : ''},
      stepHead('✓','رأيك في الدرس','دقيقة من وقتك تساعدنا نحسّن الدرس'),
      favMount),
    /* الباقي (ملاحظات، ملخص، أسئلة) في قسم مقفول — موجود لو احتاجه ومش مزحوم
       في وش الصفحة. */
    h('details',{class:'ls-step ls-more',id:'ls-more'},
      h('summary',{}, 'أدوات الدرس: ملاحظاتي، ملخص، أسئلة'),
      h('div',{class:'ls-more-body'}, toolsMount)),
    /* آخر حاجة في الدرس: الخطوة اللي بعدها. قبل كده الطالب كان بيخلص الواجب
       ومفيش أي حاجة تقوله يعمل إيه — لازم يرجع لفوق يدوّر على الدرس التالي. */
    h('section',{class:'ls-step ls-next',id:'ls-next'},
      stepHead('→','الدرس اللي بعده','كمّل من غير ما ترجع لقايمة الدروس'),
      nextMount)
  );
  /* ست خانات الدرس: بنجيب محتواها مرة واحدة، وأي خانة ناقصة بتفضل ظاهرة
     «لم يُضف بعد» (الفيديو مثلًا لحد ما مستر كريم يسجله). */
  if (isBiz) (function renderBizSlots(){
    const DEFS = [['video','🎬','فيديو','Video'],['words','🔤','كلمات وتعبيرات','Words & Expressions'],['listening','🎧','استماع','Listening'],['speaking','🎙️','تدريب صوتي','Speaking Practice'],['handout','📄','ملزمة PDF','PDF Handout'],['quiz','✅','كويز','Quiz']];
    db.from('lesson_slots').select('kind,title,body,url,position').eq('lesson_id', d.id).eq('published', true)
      .then(function (r) {
        const rows = (!r.error && r.data) || [];
        const by = {};
        rows.forEach(function (x) { by[x.kind] = x; });
        const grid = h('div',{class:'ls-slot-grid'});
        const body = h('div',{class:'ls-slot-sections'});
        DEFS.forEach(function (def) {
          const kind = def[0], row = by[kind] || null;
          let content = null, note = '';
          if (kind === 'video') {
            if (hasVid) content = h('div',{class:'ls-video-box'}, vidBox);
            note = hasVid ? 'الفيديو جاهز' : 'مستني تسجيل الفيديو';
          } else if (kind === 'words') {
            const items = (row && row.body && row.body.items) || [];
            if (items.length) content = h('div',{},
              h('table',{class:'ls-words'},
                h('thead',{}, h('tr',{}, h('th',{},'Expression'), h('th',{},'المعنى'))),
                h('tbody',{}, items.map(function (it) {
                  return h('tr',{}, h('td',{class:'en',dir:'ltr'}, it.en), h('td',{}, it.ar));
                }))),
              /* تمرين مرتبط بالكلمات نفسها: بعد ما يقراها بيختبر نفسه عليها
                 على طول، والنتيجة بتظهر له سطر بسطر. المحتوى هو نفسه الكلمات،
                 فمفيش حاجة إضافية الأستاذ بيكتبها. */
              wordsPractice(items));
            note = items.length ? exprWord(items.length) : '';
          } else if (kind === 'listening') {
            if (row && row.url) {
              const lines = (row.body && row.body.lines) || [];
              content = h('div',{},
                h('audio',{class:'ls-audio',controls:'',preload:'none',src:row.url}),
                lines.length ? h('details',{class:'ls-script'}, h('summary',{},'نص الحوار'),
                  h('div',{class:'ls-script-body'}, lines.map(function (l) {
                    return h('p',{class:'ls-line'}, h('b',{}, l.who + ': '), h('span',{class:'en',dir:'ltr'}, l.text));
                  }))) : '');
              /* اسم المتحدثين من الحوار نفسه، مش مكتوب في الكود — كل درس
                 له شخصياته (مقابلة عمل، زميلين…). */
              note = lines.length
                ? ('حوار ' + lines[0].who + (lines[1] ? ' + ' + lines[1].who : ''))
                : 'حوار';
            }
          } else if (kind === 'speaking') {
            const qs = (row && row.body && row.body.questions) || [];
            if (qs.length) content = speakPractice(qs, (row.body && row.body.prompt) || '');
            note = qs.length ? (qs.length + ' أسئلة') : '';
          } else if (kind === 'handout') {
            if (row && row.url) content = h('a',{class:'ls-handout',href:row.url,target:'_blank',rel:'noopener'}, 'افتح الملزمة PDF');
            note = (row && row.body && row.body.note) || '';
          } else if (kind === 'quiz') {
            content = quizMount;
            note = 'أسئلة بتصحيح فوري';
          }
          const ready = !!content;
          const card = h('div',{class:'ls-slot' + (ready ? ' is-on' : '')},
            h('span',{class:'ls-slot-ico'},def[1]),
            h('b',{},def[2]),
            h('span',{class:'ls-slot-en'},def[3]),
            h('span',{class:'ls-slot-soon'}, note || 'متاح'));
          if (ready) {
            const sid = 'ls-slot-' + kind;
            card.addEventListener('click', function () {
              const t = document.getElementById(sid);
              if (t) t.scrollIntoView({behavior:'smooth', block:'start'});
            });
            body.appendChild(h('section',{class:'ls-slot-sec',id:sid},
              h('h3',{class:'ls-slot-h'}, def[1] + ' ' + def[2]), content));
          }
          grid.appendChild(card);
        });
        /* الشادوينج خانة جوّه «محتويات الدرس»، وبس لو فيه فيديو أو صوت. */
        if (hasVid || (by.listening && by.listening.url)) {
          const shSec = mkShadowSection();
          body.appendChild(shSec);
          const shCard = h('div',{class:'ls-slot is-on'},
            h('span',{class:'ls-slot-ico'},'🎧'),
            h('b',{},'تدريب شادوينج'),
            h('span',{class:'ls-slot-en'},'Shadowing'),
            h('span',{class:'ls-slot-soon'},'كرر بعد المتحدث'));
          shCard.addEventListener('click', function () {
            try { shSec.scrollIntoView({behavior:'smooth', block:'start'}); } catch (e) {}
          });
          grid.appendChild(shCard);
        }
        bizBox.replaceChildren(grid, body);
      }, function () { bizBox.textContent = ''; });
  })();
  /* الدرس اللي بعده: بنجيب دروس الكورس مرة واحدة (الكاش بيلمّ النداء لو اتكرر)
     وبنعرض الخطوة الجاية. لو الدرس الجاي مقفول بنقول السبب ونوديه للمراجعة. */
  (function fillNextLesson(){
    db.from('lessons').select('id,title,unit,position').eq('course_id', d.course_id).eq('published', true)
      .order('unit', { ascending: true }).order('position', { ascending: true })
      .then(function (r) {
        const list = (!r.error && r.data) || [];
        const i = list.findIndex(function (x) { return x.id === d.id; });
        const nx = i >= 0 ? list[i + 1] : null;
        nextMount.textContent = '';
        if (!nx) {
          nextMount.appendChild(h('p',{class:'ls-empty'}, list.length ? 'ده آخر درس في الكورس — تمام! جرّب امتحان الوحدة من تاب «الامتحانات».' : 'مفيش دروس تانية في الكورس ده.'));
          return;
        }
        const lk = lockMap && lockMap.get(nx.id);
        if (lk) {
          nextMount.appendChild(h('p',{class:'ls-next-lock'},
            'الدرس اللي بعده («' + nx.title + '») مقفول: ' + (lk.text || 'كمّل خطوة الأول') + '. ',
            h('a',{href: lk.type === 'lesson' ? '#l-' + lk.id : '#c-' + d.course_id}, 'روح للخطوة المطلوبة')));
          return;
        }
        nextMount.appendChild(h('a',{class:'ls-next-btn',href:'#l-' + nx.id},
          h('span',{}, nx.title), h('b',{}, 'يلا 👈')));
        nextMount.appendChild(h('a',{class:'ls-next-quiet',href:'#c-' + d.course_id},'رجوع لقايمة الدروس'));
      }, function () { nextMount.textContent = ''; });
  })();
  /* سكريبتات تانية (ملزمة PDF، إملاء، أدوات) بتحقن كروتها في أول #app، فبتتكدس
     فوق الدرس. بنلمّها هنا وبنحطها في مكانها جوه البلوك: الملزمة في خطوة الملزمة،
     الإملاء في خطوة التسميع، والباقي جوه «أدوات الدرس» المقفولة. */
  const ADOPT_IN = { 'lpdf-card':'ls-sheet' };
  const ADOPT_TOOLS = ['pb-card','sg-card','pp-card','mb-card','cx-card','sa-card','sp30-card'];
  const adoptCards = () => {
    /* الإملاء القديم بقى هو نفسه خطوة التسميع الجديدة، فبنشيل كرته القديم. */
    const oldDict = document.getElementById('ld-card');
    if (oldDict && oldDict.parentNode) oldDict.parentNode.removeChild(oldDict);
    Object.keys(ADOPT_IN).forEach(id => {
      const c = document.getElementById(id), t = document.getElementById(ADOPT_IN[id]);
      if (!c) return;
      if (t) { if (!t.contains(c)) t.appendChild(c); return; }
      if (document.querySelector('.ls-chips')) { try { c.remove(); } catch (e) {} }
    });
    /* كارت الملزمة بيعرض نفس ملفات الـ PDF، فبنشيل اللينكات المكررة بتاعتنا. */
    if (document.getElementById('lpdf-card')) {
      const filesBox = document.querySelector('#ls-sheet .files');
      if (filesBox) {
        Array.prototype.slice.call(filesBox.querySelectorAll('a.file')).forEach(a => {
          const t = (a.getAttribute('href') || '') + ' ' + (a.textContent || '');
          if (/\.pdf(\?|$)|PDF/i.test(t)) a.remove();
        });
        if (!filesBox.querySelector('a.file')) filesBox.remove();
      }
    }
    const tools = document.querySelector('#ls-more .ls-more-body');
    if (tools) ADOPT_TOOLS.forEach(id => {
      const c = document.getElementById(id);
      if (c && !tools.contains(c)) tools.appendChild(c);
    });
  };
  if (window.__lsAdoptObs) { try { window.__lsAdoptObs.disconnect(); } catch (e) {} }
  adoptCards();
  try {
    window.__lsAdoptObs = new MutationObserver(adoptCards);
    window.__lsAdoptObs.observe(app, { childList: true });
  } catch (e) {}

  /* الخطوة اللي ملهاش محتوى (درس مفيهوش تمرين أو المتصفح مش بيسجّل) بتتشال
     هي وشرطها، عشان الصفحة تفضل بلوك واحد من غير كروت فاضية. */
  const dropIfEmpty = (mount, step, chipTarget) => {
    const load = mount.querySelector('.ls-loading');
    if (load) load.remove();
    if (mount.children.length) return;
    if (step && step.parentNode) step.remove();
    const c = document.querySelector('.ls-chip[data-t="' + chipTarget + '"]');
    if (c) c.remove();
  };
  renderFavorite(d.id, favMount);
  renderRating(d.id, favMount);
  renderSummary(d.id, toolsMount);
  renderNotes(d.id, toolsMount);
  renderTools(d, !!vid);
  Promise.resolve(renderQuiz(d.id, quizMount)).then(() => dropIfEmpty(quizMount, quizStep, 'ls-quiz')).catch(() => {});
  renderQA(d.id, toolsMount);
  renderVoice(d.id, toolsMount);
  /* التسميع: مهمة كلمات بوقت ودرجة. لو الوحدة مفيهاش كلمات كفاية الخطوة بتتشال. */
  if (window.EngRecitation) {
    Promise.resolve(window.EngRecitation.mount(recitMount, d.id))
      .then((ok) => { if (!ok) dropIfEmpty(recitMount, voiceStep, 'ls-voice'); })
      .catch(() => {});
  } else {
    dropIfEmpty(recitMount, voiceStep, 'ls-voice');
  }
}

/* A student with a single course has nothing to choose on the كورساتي list, so that
   page is never a stop: it hands over to the course itself, and every "back to كورساتي"
   link goes home instead. */
function oneCourseStudent(){
  return !isAdmin && Array.isArray(window.__myCourses) && window.__myCourses.length === 1;
}
function backToCourses(){
  /* the nav already says الرئيسية, so the back link says رجوع instead of repeating it */
  if (!hasSession()) return {href:'index.html', label:'رجوع'};
  return {href:'#', label:'رجوع لكورساتي'};
}

/* مراجعة الوحدة: صفحة قراءة واحدة لكل وحدة، مكتوبة من دروس الوحدة ومن امتحان
   نهايتها (js/unit-reviews.js). قراءة بس: مفيش أي كتابة على السيرفر. */
async function reviewCourse(){
  const list = Array.isArray(window.__myCourses) ? window.__myCourses : [];
  const hit = list.filter(c => c && c.grade === 'grade12')[0];
  if (hit) return hit;
  try {
    const r = await db.from('courses').select('id,grade,title').eq('grade','grade12').eq('published', true).limit(1);
    return ((r.data || [])[0]) || null;
  } catch (e) { return null; }
}
async function showUnitReview(unit){
  if (!hasSession()) return visitorGate('المراجعة');
  if (!window.EngUnitReview) return msg('المراجعة مش محمّلة دلوقتي. حدّث الصفحة وجرّب تاني.');
  if (!unit || !window.EngUnitReview.has('grade12', unit)) return msg('مراجعة الوحدة دي مش جاهزة.', {href:'#', label:'رجوع لكورساتي'});
  const course = await reviewCourse();
  const backHref = course ? '#c-' + course.id : 'index.html';
  const node = window.EngUnitReview.build('grade12', unit, {
    backLink: backHref,
    examLink: course ? function(){ try { sessionStorage.setItem('ctab-want','exams'); } catch (e) {} location.hash = '#c-' + course.id; } : null
  });
  show(h('a',{class:'back',href:backHref},'رجوع للدروس'), node);
}

/* لينك مباشر لتاب جوه الكورس: بيستخدمه شريط التابات اللي تحت
   (course.html#tab-rank، #tab-ach). بيفتح كورس الطالب وبيختار التاب المطلوب
   من نفس المسار اللي «اختبار نهاية الوحدة» بيستخدمه (ctab-want)، ولو مفيش
   كورس بيرجع لقائمة كورساتي زي العادي. */
async function openTabDeep(key, routeToken){
  const wanted = TABS.some(t => t[0] === key) ? key : 'lessons';
  try { sessionStorage.setItem('ctab-want', wanted); } catch (e) {}
  let list = Array.isArray(window.__myCourses) ? window.__myCourses : null;
  if (!list) {
    const r = await db.from('courses').select('id,title,description,position,grade').eq('published', true).order('grade').order('position');
    if (routeToken !== lessonRouteToken) return;
    list = (r.error ? [] : (r.data || [])).map(c => ({ id: c.id, title: c.title, description: c.description || '', grade: c.grade }));
    if (!isAdmin) list = list.filter(c => c.grade === profile.grade);
    window.__myCourses = list;
  }
  if (!list.length) return showCourses();
  return showLessons(list[0].id, routeToken);
}

function route(){
  const routeToken = ++lessonRouteToken;
  /* لينك الدرس المباشر من صفحة الشهر: course.html?l=<id>. الراوتر مابيقراش
     الكويري، فالطالب كان بيدوس الدرس ويوصل لصفحة الكورسات العامة (٣١ ديسمبر). */
  if (!location.hash) {
    var ql = null;
    try { ql = new URLSearchParams(location.search).get('l'); } catch (e) {}
    if (ql) { try { history.replaceState(null, '', location.pathname + '#l-' + ql); } catch (e) {} return route(); }
  }
  const hash = location.hash.slice(1);
  /* وضع الدرس المستقل: الدرس بيتفتح كصفحة كاملة (هيدر الموقع مخفي + شريط رجوع
     لاصق) بدل ما يبان جوه هيكل الكورس. أي مسار تاني بيرجّع الوضع العادي. */
  document.body.classList.toggle('ls-focus', hash.indexOf('l-') === 0);
  if (hash.indexOf('tab-') === 0) return openTabDeep(hash.slice(4), routeToken);
  if (hash.startsWith('c-')) return showLessons(hash.slice(2), routeToken);
  /* صفحة الدرس بتبعت «حل تمارين الدرس» على #lesson-<id>، والراوتر كان
     بيعرفهاش فبيرجع لصفحة الكورسات (٣١ ديسمبر). #l-<id> و#lesson-<id> واحد. */
  if (hash.startsWith('lesson-')) return showLesson(hash.slice(7), routeToken);
  if (hash.startsWith('l-')) return showLesson(hash.slice(2), routeToken);
  if (hash.startsWith('rv-')) return showUnitReview(Number(hash.slice(3)));
  if (hash === 'skills') return showSkills();
  /* لينك قديم لمسار مقفول (أو مستوى جواه) بيتحوّل للمسار المفتوح بدل ما يدي
     صفحة فاضية: #accent-uk → #accent-us، و#level-uk-A1 → #level-us-A1. */
  if (ACCENTS[hash]) {
    if (!trackLive(hash)) { location.replace('#' + liveTracks()[0]); return; }
    return showAccent(hash);
  }
  if (hash === 'listen') return showListening();
  if (hash === 'idioms') return showIdioms();
  if (hash.indexOf('level-') === 0) {
    const parts = hash.split('-');
    const code = String(parts[2] || 'a1').toUpperCase();
    const trk = trkOfKey(parts[1]);
    if (!trackLive(trk)) { location.replace('#level-' + trkKey(liveTracks()[0]) + '-' + code); return; }
    /* #level-us-A1-read بيفتح المستوى على تاب القراءة على طول. */
    return showLevel(trk, code, String(parts[3] || '').toLowerCase());
  }
  return showCourses();
}

/* الشريط السفلي بيفتح #tab-rank من أي مكان. الهاندلر اللي جوه showLessons مش
   مسجّل أصلًا لو الطالب واقف على «كورساتي» (قائمة الكورسات)، فالضغط على
   «الترتيب» كان بيغيّر الهاش وبس ومفيش حاجة بتفتح (٣٠ ديسمبر). بنسجّل هنا مرة
   واحدة، وبنستخدم توكن الراوت عشان ما يحصلش رسم مكرر لما الهاندلر الداخلي
   يكون موجود. */
if (!window.__courseTabHashOnce) {
  window.__courseTabHashOnce = true;
  window.addEventListener('hashchange', function () {
    if (!/#tab-/.test(location.hash)) return;
    var token = lessonRouteToken;
    setTimeout(function () {
      if (lessonRouteToken !== token) return;
      if (document.getElementById('sec-rank')) return;
      try { route(); } catch (e) {}
    }, 80);
  });
}

/* ---- اللي الزائر (أو الطالب اللي مش مشترك في الصف) بيشوفه قبل ما يشترك:
   أرقام وأسماء دروس حقيقية من الداتابيز عن طريق public_curriculum. الزائر مالوش
   قراءة على الجداول (anon مش عنده SELECT)، فالوظيفة دي هي الباب الوحيد، وبترجع
   أسماء الدروس المنشورة وأرقام الوحدات بس — مفيش ids ولا لينكات ولا محتوى. عشان
   الأسماء ماتبقاش قديمة، مفيش أي قائمة دروس مكتوبة هنا. ---- */
const PREVIEW_EMPTY = { units: 0, dbUnits: 0, lessons: 0, questions: 0, files: 0, perUnit: {}, lessonsByUnit: {}, ok: false };
const WHATSAPP_JOIN = (window.engWa ? window.engWa('').replace(/\?text=$/,'?text=') : 'https://wa.me/201558582141?text=');
async function publicPreviewData(grade, syllabusUnits){
  try {
    const r = await db.rpc('public_curriculum', { p_grade: grade });
    if (r.error) throw r.error;
    const d = r.data || {};
    const byUnit = {}, perUnit = {};
    (d.units || []).forEach(function (u) {
      const n = Number(u.u) || 0;
      if (!n) return;
      byUnit[String(n)] = Array.isArray(u.lessons) ? u.lessons : [];
      perUnit[n] = byUnit[String(n)].length;
    });
    const dbUnits = Object.keys(byUnit).length;
    return { units: Math.max(dbUnits, Number(syllabusUnits) || 0), dbUnits: dbUnits,
             lessons: Number(d.lessons) || 0, questions: Number(d.questions) || 0,
             files: Number(d.files) || 0, perUnit: perUnit, lessonsByUnit: byUnit,
             first: d.first || null, ok: true };
  } catch (e) {
    /* النداء فشل: الصفحة بتقول إننا مش قادرين نجيب المنهج دلوقتي، ومش بتعرض
       أرقام أو أسماء قديمة ممكن تكون غلط. */
    return Object.assign({}, PREVIEW_EMPTY, { units: Number(syllabusUnits) || 0 });
  }
}
/* نص قابل للتعديل من لوحة التحكم (site-text) مع رجوع للنص الأصلي */
function TXT(key, fallback){
  try { const v = window.engText && window.engText(key); return v || fallback; } catch (e) { return fallback; }
}
/* الأسعار بتيجي من الباقات في الداتابيز (نفس أرقام صفحة الأسعار)؛ الأرقام اللي تحت احتياطي بس. */
var PRICE_VALS = null, PRICE_CBS = [];
/* مفيش أسعار مكتوبة في الكود: الأرقام بتيجي من الباقات اللي في اللوحة.
   لو النداء فشل، بنسيب الخانة فاضية بدل ما نعرض سعر قديم. */
var PRICE_FALLBACK = { month1: '', twoMonths: '', threeMonths: '', term1: '', year: '' };
function withPrices(cb){
  if (PRICE_VALS) return cb(PRICE_VALS);
  PRICE_CBS.push(cb);
  if (PRICE_CBS.length > 1) return;
  var K = 'sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp';
  fetch('https://muylazfwejossqxfxgis.supabase.co/rest/v1/rpc/public_pricing', {
    method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' },
    body: '{}', cache: 'no-store'
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
    var m = {};
    if (Array.isArray(rows)) rows.forEach(function (r) { if (r && r.slug && r.price_text) m[r.slug] = r.price_text; });
    PRICE_VALS = m;
    PRICE_CBS.splice(0).forEach(function (f) { f(m); });
  }).catch(function () { PRICE_VALS = {}; PRICE_CBS.splice(0).forEach(function (f) { f({}); }); });
}
function fillPrices(root){
  withPrices(function (vals) {
    var m = Object.assign({}, PRICE_FALLBACK, vals);
    root.querySelectorAll('[data-price-tpl]').forEach(function (n) {
      n.textContent = String(n.getAttribute('data-price-tpl')).replace(/\{([a-z0-9_]+)\}/gi, function (_, s) { return m[s] || ''; });
    });
  });
}
function publicPrice(signedIn){
  /* الزائر بيعمل حساب، والطالب المسجّل بيشترك على واتساب بنفس طريقة تاب الشهور. */
  const cta = signedIn
    ? h('a',{class:'vp-cta',href:WHATSAPP_JOIN + encodeURIComponent(TXT('course.cta.member.msg','أهلاً، عايز أشترك — عايز أعرف تفاصيل الاشتراك')),target:'_blank',rel:'noopener'},TXT('course.cta.member','اشترك على واتساب'))
    : h('a',{class:'vp-cta',href:'login.html'},TXT('course.cta.guest','اعمل حسابك وابدأ'));
  const box = h('div',{class:'vp-price'},
    h('div',{class:'vp-row'}, h('b',{'data-price-tpl':TXT('course.price.month.b','{month1}')}), h('span',{'data-price-tpl':TXT('course.price.month.s','الشهر — وحدتين، و{twoMonths} للشهرين، و{term1} للترم')})),
    h('div',{class:'vp-row'}, h('b',{'data-price-tpl':TXT('course.price.year.b','{year}')}), h('span',{'data-price-tpl':TXT('course.price.year.s','العام كامل، بيساوي أكتر من 9 شهور')})),
    h('div',{class:'vp-row'}, h('b',{},TXT('course.price.free.b','مجانًا')), h('span',{},TXT('course.price.free.s','أسبوع تجربة'))),
    cta);
  fillPrices(box);
  return box;
}
/* عربي سليم: 1 مفرد، 2 مثنى، 3-10 جمع، 11-99 مفرد منصوب */
function arNoun(n, one, two, few, many){
  n = Math.abs(Number(n) || 0);
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return few;
  return many;
}
function pairSummary(d, units){
  const parts = units.map(u => ({ u: u, n: (d.perUnit && d.perUnit[u]) || 0 })).filter(x => x.n);
  if (!parts.length) return 'الدروس بتترفع في الصف ده';
  return parts.map(x => x.n + ' دروس في الوحدة ' + x.u).join(' · ');
}
/* ===== تاب «تدريب وإضافات»: كويز 5 دقايق + تدريب على الوحدة =====
   الأسئلة بتيجي من تدريبات الدروس نفسها (lesson_quiz_questions). التصحيح محتاج
   دالة على السيرفر ترجّع الإجابة الصح، فلو الدالة مش موجودة بنقول للطالب كده
   بدل ما نخمّن. مفيش جدول جديد ولا صلاحية جديدة هنا. */
const EGQ = { timer:null, running:false };
function egqClear(){ if (EGQ.timer) { clearInterval(EGQ.timer); EGQ.timer = null; } EGQ.running = false; }
function egqCtx(){
  let url = '', key = '', tok = '';
  try { url = db.supabaseUrl || ''; key = db.supabaseKey || ''; } catch (e) {}
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.indexOf('-auth-token') >= 0) { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.access_token) tok = v.access_token; break; }
    }
  } catch (e) {}
  return { url: url, key: key, tok: tok };
}
async function egqRest(path){
  const c = egqCtx();
  if (!c.url || !c.key) return [];
  try {
    const r = await fetch(c.url + '/rest/v1/' + path, { headers: { apikey: c.key, Authorization: 'Bearer ' + (c.tok || c.key) } });
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j) ? j : [];
  } catch (e) { return []; }
}
async function egqLoad(grade){
  const cs = await egqRest('courses?select=id&grade=eq.' + encodeURIComponent(grade));
  const ids = cs.map(c => c.id);
  if (!ids.length) return [];
  const ls = await egqRest('lessons?select=id,unit,title&course_id=in.(' + ids.join(',') + ')&published=is.true');
  const lessons = ls;
  if (!lessons.length) return [];
  const qs = await egqRest('lesson_quiz_questions?select=id,lesson_id,question,options,position&lesson_id=in.(' + lessons.map(l => l.id).join(',') + ')');
  const byLesson = {};
  lessons.forEach(l => { byLesson[l.id] = l; });
  const out = [];
  qs.forEach(x => { const l = byLesson[x.lesson_id]; if (l && l.unit) out.push({ id:x.id, unit:l.unit, lesson:l.title, q:x.question, options:x.options || [] }); });
  return out;
}
function egqShuffle(a){ const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = r[i]; r[i] = r[j]; r[j] = t; } return r; }
function egqScore(pool, answers){
  const c = egqCtx();
  if (!c.url || !c.key) return Promise.resolve(null);
  return fetch(c.url + '/rest/v1/rpc/eg_quiz_check', {
    method: 'POST',
    headers: { apikey: c.key, Authorization: 'Bearer ' + (c.tok || c.key), 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_questions: pool.map(x => x.id), p_answers: answers })
  }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
}
function egqRunner(mount, pool, timed){
  egqClear();
  const qs = egqShuffle(pool).slice(0, timed ? 5 : 10);
  const answers = {};
  let i = 0;
  const head = h('div',{class:'egq-head'});
  const body = h('div',{class:'egq-body'});
  const out = h('p',{class:'result',role:'status'});
  const left = h('b',{}, timed ? '5:00' : 'تدريب');
  head.append(h('span',{}, timed ? 'كويز 5 دقايق' : 'تدريب من غير وقت'), left);
  function paintQ(){
    body.replaceChildren();
    const it = qs[i];
    body.append(h('p',{class:'egq-n'}, 'سؤال ' + (i + 1) + ' من ' + qs.length));
    body.append(h('p',{class:'egq-q'}, it.q));
    it.options.forEach(function (opt, oi) {
      const b = h('button',{class:'egq-opt',type:'button'}, String(opt));
      if (answers[it.id] === oi) b.classList.add('sel');
      b.addEventListener('click', function () {
        answers[it.id] = oi;
        body.querySelectorAll('.egq-opt').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        if (i < qs.length - 1) { i++; paintQ(); }
      });
      body.append(b);
    });
    const nav = h('div',{class:'egq-nav'});
    if (i > 0) { const p = h('button',{class:'egq-btn',type:'button'},'السابق'); p.addEventListener('click', function(){ i--; paintQ(); }); nav.append(p); }
    if (i < qs.length - 1) { const n = h('button',{class:'egq-btn',type:'button'},'التالي'); n.addEventListener('click', function(){ i++; paintQ(); }); nav.append(n); }
    const go = h('button',{class:'egq-btn go',type:'button'}, timed ? 'سلّم' : 'خلاص');
    go.addEventListener('click', function () {
      egqClear();
      const unanswered = qs.filter(function (x) { return answers[x.id] === undefined; }).length;
      if (unanswered) { out.textContent = 'فاضل ' + unanswered + ' سؤال من غير إجابة.'; return; }
      out.textContent = 'بنصحح…';
      egqScore(qs, answers).then(function (res) {
        if (!res) { out.textContent = 'التصحيح الذاتي مش متاح على السيرفر، فمش هنقدر نقولك نتيجتك هنا. إجاباتك مش محفوظة.'; return; }
        const rows = (res.rows || res || []);
        let right = 0;
        rows.forEach(function (r) { if (r && r.chosen === r.correct_index) right++; });
        out.textContent = 'نتيجتك: ' + right + ' من ' + qs.length;
        body.replaceChildren();
        qs.forEach(function (it, k) {
          const r = rows.find ? rows.find(function (x) { return x.question_id === it.id; }) : null;
          const ok = r && r.chosen === r.correct_index;
          body.append(h('div',{class:'egq-rev ' + (ok ? 'ok' : 'bad')},
            h('b',{}, (k + 1) + '. ' + (ok ? 'صح' : 'غلط')),
            h('span',{}, it.q),
            r ? h('small',{}, 'الصح: ' + String(it.options[r.correct_index])) : ''));
        });
      });
    });
    nav.append(go);
    body.append(nav);
  }
  if (timed) {
    let t = 300;
    EGQ.running = true;
    EGQ.timer = setInterval(function () {
      t--;
      const m = Math.floor(t / 60), sec = t % 60;
      left.textContent = m + ':' + (sec < 10 ? '0' + sec : sec);
      if (t <= 0) { egqClear(); const go = body.querySelector('.egq-btn.go'); if (go) go.click(); }
    }, 1000);
  }
  paintQ();
  mount.replaceChildren(head, body, out);
}
async function renderExtraPane(grade){
  const pane = PANES.extra;
  if (!pane || !pane.dyn) return;
  const mount = h('div',{class:'egq'});
  pane.dyn.insertBefore(mount, pane.dyn.firstChild || null);
  /* أسئلة التدريبات ~34 كيلو لكل فتح صفحة، والتاب ده مش مفتوح أصلًا في أول
     شاشة. بنستنى لحد ما الطالب يفتح التاب (أو يقرب منه) وبعدها بنحمّل. */
  const waitNote = h('p',{class:'egq-note'},'بنجهّز الأسئلة…');
  mount.append(waitNote);
  /* بنستنى لحد ما التاب يتفتح فعلاً (ياخد مساحة على الشاشة)، وبعدها بنحمّل.
     لو الطالب مفتحش التاب خالص مفيش أي طلب بيتبعت. */
  await new Promise(function (res) {
    var tries = 0;
    (function tick() {
      var r = mount.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) { res(); return; }
      if (++tries > 240) { res(); return; }
      setTimeout(tick, 500);
    })();
  });
  if (!mount.isConnected) return;
  let pool = [];
  try { pool = await egqLoad(grade); } catch (e) { mount.replaceChildren(h('p',{class:'egq-note'},'مش قادرين نحمّل الأسئلة دلوقتي. جرّب تحديث الصفحة.')); return; }
  if (!pool.length) {
    mount.replaceChildren(h('p',{class:'egq-note'},'مفيش أسئلة على الصف ده. أول ما تتنزّل هتلاقيها هنا.'));
    return;
  }
  const units = [...new Set(pool.map(x => x.unit))].sort((a, b) => a - b);
  let unit = units[0];
  const picker = h('div',{class:'egq-units'});
  const stage = h('div',{});
  const info = h('p',{class:'egq-note'});
  function paintUnits(){
    picker.replaceChildren();
    units.forEach(function (u) {
      const n = pool.filter(function (x) { return x.unit === u; }).length;
      const b = h('button',{class:'egq-unit' + (u === unit ? ' on' : ''),type:'button'}, 'الوحدة ' + u + ' · ' + n + ' سؤال');
      b.addEventListener('click', function () { unit = u; paintUnits(); });
      picker.append(b);
    });
    const sub = pool.filter(function (x) { return x.unit === unit; });
    info.textContent = sub.length + ' سؤال على الوحدة ' + unit + ' من تدريبات دروسها.';
    stage.replaceChildren();
    const b1 = h('button',{class:'egq-start',type:'button'},'ابدأ كويز 5 دقايق');
    b1.addEventListener('click', function () { egqRunner(stage, sub, true); });
    const b2 = h('button',{class:'egq-start alt',type:'button'},'تدريب من غير وقت');
    b2.addEventListener('click', function () { egqRunner(stage, sub, false); });
    stage.append(h('div',{class:'egq-actions'}, b1, b2), info);
  }
  paintUnits();
  mount.replaceChildren(h('h2',{class:'egq-h'},'كويز وتدريب'), h('p',{class:'egq-note'},'اختار الوحدة، وبعدها كويز 5 دقايق أو تدريب من غير وقت.'), picker, stage);
}

/* بوابة الصف: الزائر مش بيشوف أي حاجة قبل الدخول — لا أسماء وحدات، ولا أسعار،
   ولا أرقام. الصفحة بتطلب تسجيل الدخول أو حساب جديد، وبعد الدخول الطالب
   بيرجع على نفس الصف (login.html بتاخد ?grade= وبتودّيه على course.html). */
function gradeGate(g, opts){
  opts = opts || {};
  const to = 'login.html?grade=' + encodeURIComponent(g);
  /* الرسالة بتفرق: «سجّل دخولك» لغير المسجّل بس. المسجّل اللي بيفتح صف تاني
     كان بيشوف نفس رسالة الزائر، فيتهيأله إنه مش مسجّل. */
  if (opts.signedIn) {
    /* المسجّل مايشوفش «سجّل دخولك» أبدًا. لو ملف عرض المنهج ماجاش لأي سبب،
       بنقول الحقيقة بهدوء بدل ما نطلب منه تسجيل دخول تاني. */
    show(
      h('a',{class:'back',href:'index.html'},'الرئيسية'),
      h('h1',{}, GRADES[g]),
      h('div',{class:'msg'},
        h('p',{style:'margin:0 0 14px'}, 'بنجهّز عرض منهج «' + GRADES[g] + '»… لو مظهرش، اعمل تحديث للصفحة.'),
        h('a',{class:'gate-cta',href:'course.html'},'روح لكورساتي'),
        h('a',{class:'gate-cta ghost',href:'index.html'},'الرئيسية')
      )
    );
    return;
  }
  show(
    h('a',{class:'back',href:'index.html'},'الرئيسية'),
    h('h1',{}, GRADES[g]),
    h('div',{class:'msg'},
      h('p',{style:'margin:0 0 14px'},'الكورس ده للطلاب المسجّلين. سجّل دخولك أو اعمل حساب جديد، وهتفتح على صفك على طول.'),
      h('a',{class:'gate-cta',href:to},'تسجيل الدخول'),
      h('a',{class:'gate-cta ghost',href:to+'&signup=1'},'حساب جديد')
    )
  );
}
/* الزائر اللي جاي من «استكشف المنهج»: بيشوف وحدات المنهج وأسماء الدروس والسعر،
   ويختار الشهر اللي عايزه من البطاقات. المحتوى نفسه (فيديو/ملفات/امتحانات) مقفول. لو الموديول مش محمّل لأي سبب بنرجع للبوابة القديمة. */
async function showPublic(opts){
  opts = opts || {};
  const q = new URLSearchParams(location.search);
  const g = q.get('grade');
  if (!g || !GRADES[g]) { location.replace('index.html'); return; }
  /* الأدمن بيفتح أي صف من غير أي بوابة. */
  if (isAdmin) { return showCourses(); }
  /* صفحة الاستكشاف في ملف بيتحمّل عند الحاجة؛ لو ماجاش بنجيبه بدل ما نرجع
     لبوابة «سجّل دخولك» — دي كانت بتطلع لطالب مسجّل بس مش متحمّل عنده الملف. */
  if (!window.EngExplore) {
    await new Promise(function (res) {
      var have = document.getElementById('curriculum-explore-js');
      if (have) { res(); return; }
      var sc = document.createElement('script');
      sc.id = 'curriculum-explore-js';
      sc.src = 'js/curriculum-explore.js?v=723';
      sc.async = false;
      sc.onload = res; sc.onerror = res;
      document.head.appendChild(sc);
      setTimeout(res, 4000);
    });
  }
  if (window.EngExplore) {
    /* الوحدات وأسماء الدروس من الداتابيز. عدد وحدات المنهج معروف من UNIT_NAMES
       حتى لو مفيش دروس منشورة، عشان الصف الفاضي يبان «6 وحدات ومفيش دروس منشورة»
       مش «صفر وحدة». */
    /* أسماء الوحدات بتيجي من unit_titles بشكل غير متزامن، فبنستنى تحميلها
       (بحد أقصى 1.2 ثانية) وبنقراها بعد ما بيانات الكورس توصل — غير كده
       البطاقات بتترسم بالـfallback القديم. */
    const syllabusUnits = (UNIT_NAMES[g] || []).length;
    /* ملف أسماء الوحدات بيتحمّل مع سكربتات الكورس بس، وصفحة الاستكشاف مش دايمًا
       بتفتح كورس — فبنجيبه هنا لو ماجاش عشان الوحدات تبان باسمها مش برقمها. */
    if (!window.__unitNamesLoaded) {
      await new Promise(function (res) {
        var sc = document.createElement('script');
        sc.src = 'js/unit-names.js?v=723'; sc.async = false;
        sc.onload = res; sc.onerror = res;
        document.head.appendChild(sc);
        setTimeout(res, 2500);
      });
    }
    if (window.__unitNamesReady) {
      try { await Promise.race([window.__unitNamesReady, new Promise(function (r) { setTimeout(r, 1200); })]); } catch (e) {}
    }
    const data = await publicPreviewData(g, syllabusUnits);
    const names = unitNamesFor(g);
    show(window.EngExplore.render({
      grade: g,
      gradeName: GRADES[g],
      pairs: (g === 'business' ? BUSINESS_PAIRS : PAIRS),
      unitNames: names,
      data: data,
      priceNode: (g === 'business')
        ? h('div',{class:'vp-price'},
            h('div',{class:'vp-row'},
              h('span',{},'الكورس بيتجهز — الاشتراك هيتفتح لما أول مستوى ينزل. حسابك مجاني من دلوقتي.')))
        : publicPrice(!!opts.signedIn),
      selectedMonth: Number(q.get('month')) || 1,
      signedIn: !!opts.signedIn,
      joinHref: WHATSAPP_JOIN,
      loginHref: 'login.html?grade=' + encodeURIComponent(g),
      freeHref: 'free.html'
    }));
    return;
  }
  gradeGate(g, { signedIn: !!opts.signedIn });
}
/* بيانات العرض اللي بنحفظها عشان الصفحة تفتح لو السيرفر وقع.
   الصف والاسم بس — مفيش isAdmin ولا approved هنا، والحاجات دي مابتتقريش
   من الكاش أبدًا: أي حد بيعدّل الـ localStorage بتاعه بيلاقي نفسه طالب عادي. */
const BOOT_CACHE = 'eg:boot:v1';
function readBoot(){ try { return JSON.parse(localStorage.getItem(BOOT_CACHE) || 'null') || {}; } catch (e) { return {}; } }
function writeBoot(p){ try { localStorage.setItem(BOOT_CACHE, JSON.stringify({ grade: (p && p.grade) || null, name: (p && p.full_name) || '' })); } catch (e) {} }
/* رسم «كورساتي» من آخر نسخة محفوظة، قبل أي انتظار شبكة (البروفايل والكورسات).
   الكروت بتتحوّل من السطور في courses-cards.js فورًا، والشاشة مابتقفش على هيكل. */
/* سطر الصف تحت «كورساتي»: «تالتة ثانوي — الترم الأول». ملف site-text بيوصل
   متأخر، فبنكتب الصف على طول وبنزوّد الترم أول ما يجهز. */
function gradeSubLine(grade){
  const gname = GRADES[grade] || '';
  const p = h('p',{class:'sub'}, gname || 'صفك مش محدد');
  if (!gname) return p;
  const paint = () => {
    /* الترم اللي شهور الصف بتقع فيه: الترم الأول/التاني، أو الاتنين لو مقسومين. */
    let tl = '';
    try {
      if (window.engTerm) {
        const seen = {};
        [1, 2, 3].forEach(m => { const t = window.engTerm.monthTerm(grade, m); if (t) seen[t] = 1; });
        const ks = Object.keys(seen).map(Number).sort();
        if (ks.length === 1) tl = window.engTerm.termName(ks[0]);
        else if (ks.length > 1) tl = ks.map(k => window.engTerm.termName(k)).join(' و ');
      }
    } catch (e) { tl = ''; }
    p.textContent = gname + (tl ? ' — ' + tl : '');
  };
  paint();
  document.addEventListener('termready', paint, { once: true });
  [600, 1600, 3200, 6000].forEach(t => setTimeout(paint, t));
  return p;
}
function paintCoursesEarly(){
  try {
    if (isAdmin || profile) return false;
    if (location.hash && location.hash !== '#') return false;
    const b = readBoot() || {};
    if (!b.grade) return false;
    /* هاتف مشترك: كاش العرض بتاع طالب تاني مايتعرضش ولا للحظة. الرسم بقى أسرع
       من تأكيد الجلسة، فبنقارن صاحب الكاش بصاحب الجلسة المتخزنة قبل ما نرسم. */
    const vc = readViewCache();
    try {
      const me = (window.engStoredSession && window.engStoredSession()) || {};
      const myId = (me.user && me.user.id) || '';
      if (vc.__uid && vc.__uid !== myId) return false;
      /* أول مرة بعد التحديث: بنختم الكاش بصاحبه، عشان أي حساب تاني على نفس
         الموبايل يتحجب من أول زيارة مش من تاني زيارة. */
      if (!vc.__uid && myId) { try { vc.__uid = myId; localStorage.setItem(VIEW_CACHE, JSON.stringify(vc)); } catch (e) {} }
    } catch (e) {}
    const c = vc['courses:' + b.grade];
    if (!c || !Array.isArray(c.rows) || !c.rows.length) return false;
    show(h('h1',{},'كورساتي'),
         gradeSubLine(b.grade),
         courseRowsNode(c.rows, null));
    window.__earlyCoursesSig = c.sig || JSON.stringify(c.rows);
    return true;
  } catch (e) { return false; }
}
function firstCachedView(){ const c = readViewCache(); for (const k in c) { if (c[k] && Array.isArray(c[k].rows) && c[k].rows.length) return c[k]; } return null; }

/* بوابات الفتح (الموافقة، الصف، لينك صف تاني) في مكان واحد، عشان مسار الفتح
   العادي ومسار «السيرفر اتأخر» يمشوا على نفس القواعد بالظبط. بترجّع true لو
   وقفت الصفحة على رسالة. */
function bootGate(){
  if (!profile) profile = { full_name: '', grade: null };
  if (!isAdmin && profile.approved === false) { msg('حسابك اتسجّل وفي انتظار موافقة الأستاذ. أول ما يفعّله هتقدر تفتح الدروس. لو اتأخر كلّم أ/ كريم على واتساب أو تليجرام.'); return true; }
  /* طالب صفه مش محدد: بيفتح تاب كورساتي عادي ومعاه بانر «صفك مش محدد» — بدل
     ما الصفحة كلها تقف على رسالة. أي مسار تاني (درس/كورس بلينك صف) بيفضل واقف. */
  if (!isAdmin && !profile.grade) {
    const askedG = new URLSearchParams(location.search).get('grade');
    if (!askedG && (!location.hash || location.hash === '#')) { showCourses(); return true; }
    msg('ماتحددش صفّك الدراسي. كلّم أ/ كريم عشان يفعّل حسابك.'); return true;
  }
  const asked = new URLSearchParams(location.search).get('grade');
  if (!isAdmin && asked && GRADES[asked] && asked !== profile.grade) {
    /* صف تاني غير صفّه: صفحة الاستكشاف بدل بوابة «الكورسات دي لطلاب…».
       الطالب بيشوف الوحدات وأسماء الدروس وسعر الشهر وبيشترك من غير ما يسيب حسابه. */
    showPublic({ signedIn: true });
    return true;
  }
  return false;
}

/* ملاحظة هادية تحت العنوان لما الصفحة تفتح ببيانات محفوظة والطلب الحقيقي في الطريق. جوه #app عشان أي رسم جديد يشيلها لوحده. */
function slowBootNote(){
  const box = document.getElementById('app');
  if (!box || document.getElementById('slow-boot-note')) return;
  const n = document.createElement('p');
  n.id = 'slow-boot-note';
  n.setAttribute('role', 'status');
  n.className = 'resume-note';
  n.style.cssText = 'margin:0 0 12px;font-size:.85rem;color:var(--muted)';
  n.textContent = 'بنعرض آخر بيانات محفوظة على جهازك، وبنجيب الأحدث. هيتحدّث لوحده أول ما يوصل.';
  box.insertBefore(n, box.firstChild);
}
function clearSlowBootNote(){ const n = document.getElementById('slow-boot-note'); if (n && n.parentNode) n.parentNode.removeChild(n); }

(async function init(){
  /* مرحلة الفتح: القراءات بتتشارك، وأي POST (ومعظم الـ rpc هنا قراءة) مابيمسحش
     الكاش. المرحلة بتخلص أول ما الطالب يلمس الصفحة، أو بعد 90 ثانية كسقف.
     الوقت وحده مش مقياس كويس: فتح الصفحة على نت بطيء بيعدّي أي رقم ثابت. */
  window.__bootPhase = true;
  const endBootPhase = function () { window.__bootPhase = false; };
  window.addEventListener('pointerdown', endBootPhase, { once: true, passive: true });
  window.addEventListener('keydown', endBootPhase, { once: true });
  setTimeout(endBootPhase, 90000);
  /* engSessionReady بترجع الجلسة المتخزنة فوراً بدل ما تستنى getSession،
     وبحد زمني لو مفيش جلسة متخزنة. */
  const session = await (window.engSessionReady ? window.engSessionReady() : db.auth.getSession().then(function(r){ return r && r.data && r.data.session; }, function(){ return null; }));
  if (!session) {
    /* مهارات اللغة والاستماع محتوى مفتوح: الزائر بيوصلهم من كارت الرئيسية،
       فبنحترم الرابط بدل ما نرميه على صفحة «اختار صفّك». */
    const h0 = location.hash.slice(1);
    if (h0 === 'skills' || h0 === 'listen' || h0 === 'idioms' || h0.indexOf('level-') === 0 || ACCENTS[h0]) { lsGuest = true; window.addEventListener('hashchange', route); return route(); }
    return showPublic();
  }
  /* قبل ما نستنى البروفايل: آخر نسخة محفوظة من كورساتي تترسم على طول. */
  paintCoursesEarly();
  // Start the courses query now so it runs alongside the profile/admin lookups
  // instead of after them. showCourses() picks it up.
  try { window.__coursesPrefetch = db.from('courses').select('id,title,description,position,grade').eq('published', true).order('grade').order('position'); } catch (e) {}
  /* كل حاجة كروت الشهور محتاجاها بتيجي في نداء واحد (student_month_board)،
     بيشتغل بصلاحيات الطالب نفسه فالـRLS شغّال زي ما هو. الفتح البارد كان بيمشي
     ٣ رحلات شبكة ورا بعض (بروفايل ← كورسات ← صلاحية)؛ دلوقتي رحلة واحدة
     بالتوازي مع البروفايل. */
  try { window.__ccBoard = db.rpc('student_month_board'); } catch (e) {}
  let bootFailed = false;
  let bootAdminRpc = false;
  let p = { data: null }, adm = { data: null, error: true };
  let slowBoot = false;
  let boot = null;
  /* سقف للانتظار: السيرفر لو اتأخر أكتر من كده الصفحة مابتقفش عليه. بنفتحها
     بآخر بيانات محفوظة وبنكمل نجيب الحقيقي في الخلفية. */
  const BOOT_CEILING_MS = 5000;
  try {
    /* الصلاحيات مش مستنية البروفايل: بنطلبها في نفس اللحظة. load() بتخزّن
       نتيجتها، فالنداء اللي تحت (await window.EnglirisePerm.load) بيلاقيها
       جاهزة وبيرجع فورًا، فبنشيل رحلة كاملة (~0.8 ثانية) من مسار الفتح. */
    const permP = window.EnglirisePerm
      ? window.EnglirisePerm.load(session.user).catch(() => null)
      : Promise.resolve(null);
    boot = Promise.all([
      db.from('profiles').select('full_name,grade,approved').eq('id', session.user.id).maybeSingle(),
      db.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle(),
      permP,
      /* تأكيد تاني للصلاحية من الدالة المحمية: لو قراءة صف الأدمن نفسها فشلت
         لأي سبب، الحساب مايتعاملش كطالب ويتحطّ في فلتر صف واحد. */
      db.rpc('am_i_admin').then(function (r) { return !r.error && r.data === true; }, function () { return false; })
    ]);
    boot.catch(function () {});   // لو رفضت بعد ما سبنا الانتظار، مفيش رفض من غير معالج
    const r = await Promise.race([
      boot,
      new Promise(function (res) { setTimeout(function () { res(null); }, BOOT_CEILING_MS); })
    ]);
    if (r) {
      p = r[0]; adm = r[1]; bootAdminRpc = r[3] === true;
      if (p.error) bootFailed = true;   // السيرفر رد بخطأ: مفيش بروفايل نتكأ عليه
    } else {
      slowBoot = true;
    }
  } catch (e) { bootFailed = true; }
  if (bootFailed) {
    /* السيرفر مش راد: بنفتح الصفحة بآخر بيانات عرض محفوظة، وبنعتبر المستخدم
       طالب عادي مهما كان — لوحة الإدارة وموانع الموافقة مابيفتحوش من الكاش. */
    const b = readBoot();
    profile = { full_name: b.name || '', grade: b.grade || null };
    isAdmin = false;
    window.__offlineBoot = true;
    window.addEventListener('hashchange', route);
    return route();
  }
  if (slowBoot) {
    /* السيرفر اتأخر: فتحنا بالكاش، وقلناها للطالب بهدوء. الطلبات شغالة؛
       أول ما ترد بنحدّث البروفايل ونرسم تاني — بس لو فيه حاجة اتغيرت فعلًا،
       عشان مايحصلش رفة زيادة. الصلاحيات بتتطبق لوحدها لما load() ترد. */
    const b = readBoot();
    profile = { full_name: b.name || '', grade: b.grade || null };
    isAdmin = false;
    window.__offlineBoot = true;
    window.addEventListener('hashchange', route);
    /* لينك مباشر لصفحة مهارات أو استماع بيتحترم هنا كمان، حتى لو البروفايل
       في الطريق: الزائر بيشوف الصفحة دي على طول، والطالب المسجّل المفروض
       يشوفها هي كمان مش شاشة «بنحمّل كورساتك». */
    const hSlow = location.hash.slice(1);
    if (hSlow === 'skills' || hSlow === 'listen' || hSlow === 'idioms' || hSlow.indexOf('level-') === 0 || ACCENTS[hSlow] || profile.grade || firstCachedView()) { route(); slowBootNote(); }
    else show(h('h1',{},'كورساتي'), h('p',{class:'sub'},'بنحمّل كورساتك…'));
    boot.then(function (r) {
      if (!r || !r[0] || r[0].error) return;   // مفيش بروفايل حقيقي: نسيب الكاش زي ما هو
      const real = r[0].data || { full_name: '', grade: null };
      const realAdmin = !!(r[1] && r[1].data && !r[1].error) || r[3] === true;
      const changed = realAdmin !== isAdmin ||
        (real.grade || null) !== (profile.grade || null) ||
        (real.full_name || '') !== (profile.full_name || '') ||
        (real.approved === false) !== (profile.approved === false);
      profile = real;
      isAdmin = realAdmin;
      writeBoot(profile);
      window.__offlineBoot = false;
      if (bootGate()) return;                  // موافقة/صف/رابط صف تاني: نفس قواعد الفتح العادي
      if (changed) route(); else clearSlowBootNote();
    }).catch(function () {});
    return;
  }
  profile = p.data;
  isAdmin = !!(adm.data && !adm.error) || (bootAdminRpc === true);
  try { window.__isAdmin = isAdmin; } catch (e) {}

  writeBoot(profile);
  /* الصلاحيات بتحمّل في الخلفية: مش شرط ترسم الشاشة. كانت بتأخّر أول رسم
     رحلة شبكة كاملة بعد البروفايل. */
  try { if (window.EnglirisePerm) window.EnglirisePerm.load(session.user).catch(function () {}); } catch (e) {}
  if (bootGate()) return;
  window.addEventListener('hashchange', route);
  route();
  /* لينك مباشر لصفحة الاستماع أو مهارات اللغة: مسار الزائر بيروح للصفحة على
     طول، ومسار المسجّل بيمر على البروفايل والصلاحيات الأول. بنتأكد مرة واحدة
     بعد ما الفتح يستقر إن اللي ظاهر هو اللي في اللينك، وإلا بنعيد الرسم. */
  const wantHash = location.hash.slice(1);
  if (wantHash === 'listen' || wantHash === 'skills' || wantHash === 'idioms' || wantHash.indexOf('level-') === 0 || ACCENTS[wantHash]) {
    setTimeout(function () {
      if (location.hash.slice(1) !== wantHash) return;
      const shown = wantHash === 'listen'
        ? !!document.querySelector('.ls-wrap, .ls-lead')
        : wantHash === 'idioms'
          ? !!document.querySelector('.id-wrap, .id-lead')
          : wantHash.indexOf('level-') === 0
            ? !!document.querySelector('.lvl-tabs, .lvl-pane')
          : ACCENTS[wantHash]
            ? !!document.querySelector('.acc-ladder')
            : /مهارات اللغة/.test(((document.querySelector('#app h1') || {}).textContent) || '');
      if (!shown) route();
    }, 1500);
  }
})();

;
/* v997 — «متابعة» في تمارين الاستماع (كريم 30 ديسمبر 2026)
   زر .lsm-go كان بيترسم من غير أي معالج كليك خالص، فمفيش حاجة بتحصل عند الضغط.
   الهاندلر هنا (واحد لكل صفحة) بينقل للتمرين اللي بعده في نفس الكارت،
   ولو ده آخر تمرين بيمشي للخطوة اللي بعد الدرس. */
(function () {
  if (window.__lsmGoNext) return;
  window.__lsmGoNext = 1;
  function goNext(btn) {
    var wrap = btn.closest ? btn.closest('.lsm') : null;
    var all = Array.prototype.slice.call(document.querySelectorAll('.lsm'));
    if (wrap) {
      var i = all.indexOf(wrap);
      for (var k = i + 1; k < all.length; k++) {
        var nxt = all[k];
        if (!nxt || nxt === wrap || nxt.classList.contains('is-min')) continue;
        try { nxt.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { nxt.scrollIntoView(); }
        var f = nxt.querySelector('.lsm-chip, .lsm-card, .lsm-opt, .lsm-slot') || nxt.querySelector('.lsm-check, .lsm-play') || nxt.querySelector('button:not(.lsm-x)');
        if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 420);
        return true;
      }
    }
    var nx = document.querySelector('.lp-stepper .lp-next:not([disabled])') ||
             document.querySelector('#ls-next .ls-next-btn') ||
             document.querySelector('.ls-next-btn');
    if (nx) {
      var href = nx.getAttribute && nx.getAttribute('href');
      if (nx.tagName === 'A' && href) { location.hash = href.replace(/^#/, '#'); }
      else if (nx.click) { nx.click(); }
      return true;
    }
    var end = document.getElementById('ls-next') || document.querySelector('.lp-end');
    if (end) { try { end.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} return true; }
    try { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); } catch (e) {}
    return false;
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var b = t && t.closest ? t.closest('.lsm-go') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    goNext(b);
  }, true);
})();
