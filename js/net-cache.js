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
        if (!tname || rpcPath.indexOf("/rest/v1/rpc/") !== -1) cache.clear();
        else cache.forEach(function (v, k) { if (k.indexOf("/rest/v1/" + tname + "?") === 0) cache.delete(k); });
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
        if (!tname || rpcPath.indexOf("/rest/v1/rpc/") !== -1) cache.clear();
        else cache.forEach(function (v, k) { if (k.indexOf("/rest/v1/" + tname + "?") === 0) cache.delete(k); });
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
    var saved = loadRead(pk);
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
        if (!VOLATILE_RE.test(url)) saveRead(pk, snap, ask);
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
