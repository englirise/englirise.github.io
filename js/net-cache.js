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
  window.__engNoSession = false;
  window.__engReady = false;
  var gates = [];
  var bound = false;
  function bindAuth(c) {
    if (bound || !c || !c.auth || !c.auth.onAuthStateChange) return;
    bound = true;
    try {
      c.auth.onAuthStateChange(function (event, session) {
        if (!(session && session.user)) return;
        window.__engNoSession = false;
        window.__engReady = true;
        if (window.__engHadSession) return;
        window.__engHadSession = true;
        gates.forEach(function (cb) { try { cb(true); } catch (e) {} });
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
    }
    var waited = 0;
    var tick = setInterval(function () {
      waited += 50;
      var c = window.__sb;
      if (c && c.auth && c.auth.getSession) {
        clearInterval(tick);
        try {
          bindAuth(c);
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

  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (!origFetch || typeof Response !== "function") return;

  var TTL = 30000;          // a read stays shared for 30s
  var AUTH_TTL = 10000;     // the signed-in identity stays shared for 10s
  var MAX = 400;            // hard cap on cached reads

  /* Boot opens ~180 reads at once. Chrome then holds dozens of sockets to the
     project, and when the proxy drops an idle one the tab can stop reaching
     Supabase entirely while a fresh tab is fine. So reads go through a small
     queue, and a read that never answers is abandoned and retried once instead
     of leaving a card spinning forever. */
  var MAX_CONCURRENT = 8;
  var READ_TIMEOUT = 20000;
  var active = 0;
  var waiting = [];

  function acquire() {
    if (active < MAX_CONCURRENT) { active++; return Promise.resolve(); }
    return new Promise(function (res) { waiting.push(res); });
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

  function unreachable() {
    return { body: JSON.stringify({ message: "unreachable", code: "ENGLIRISE_UNREACHABLE" }),
             status: 503, statusText: "Service Unavailable",
             headers: new Headers({ "Content-Type": "application/json" }) };
  }

  function queuedRead(fn, key) {
    return acquire().then(function () {
      var done = false;
      function finish() { if (!done) { done = true; release(); } }
      return timed(fn).catch(function () {
        /* one more try: a request stuck on a dead socket usually succeeds on a
           fresh connection. */
        return timed(fn);
      }).then(function (r) { finish(); return r; }, function (e) {
        finish();
        if (key && lastGood.has(key)) {
          try { console.warn("englirise: using the last saved copy of " + key.split("?")[0].split("/").pop()); } catch (x) {}
          return rebuild(lastGood.get(key));
        }
        try { console.warn("englirise: could not reach the server for " + String((key || "").split("?")[0].split("/").pop())); } catch (x) {}
        return rebuild(unreachable());
      });
    });
  }
  var cache = new Map();    // key -> {t: timestamp, p: Promise<Response>}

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

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var isRest = url.indexOf("/rest/v1/") !== -1;
    var isAuthUser = url.indexOf("/auth/v1/user") !== -1;
    if (!isRest && !isAuthUser) return origFetch(input, init);

    /* قراءات الطالب فقط: لا نمنع أي GET عام ولا أي POST/كتابة. */
    var requestMethod = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    var privateRead = isRest && (
      (requestMethod === "GET" && privateTableReadRe.test(url)) ||
      (requestMethod === "POST" && privateRpcReadRe.test(url))
    );
    if (privateRead) {
      return getSessionDecision().then(function (signedIn) {
        return signedIn ? origFetch(input, init) : emptyPrivateRead();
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

    if (methodOf(init) !== "GET") {
      /* During a boot this page makes ~20 read-only rpc calls (my_permissions,
         current_story, my_bonus, weekly_challenge_board...). Each POST used to
         wipe the whole shared read cache, so nothing was ever reused: 180
         requests went out where 75 would have. Writes only happen after the
         student acts, i.e. after the boot window. */
      var booting = (typeof window !== "undefined" && window.__bootPhase === true);
      if (!(booting && url.indexOf("/rest/v1/rpc/") !== -1)) cache.clear();
      return origFetch(input, init);
    }

    var key = normalize(url) + "|" + authOf(init);
    var now = Date.now();
    var hit = cache.get(key);
    if (hit && now - hit.t < TTL) return hit.p.then(function (r) { return r.clone(); });

    var p = queuedRead(function () { return origFetch(input, init); }, key).then(snapshot).then(function (snap) {
      if (snap.status >= 200 && snap.status < 300) lastGood.set(key, snap);
      return rebuild(snap);
    });
    cache.set(key, { t: now, p: p });
    p.catch(function () { cache.delete(key); });
    if (cache.size > MAX) {
      var oldest = null;
      cache.forEach(function (v, k) { if (!oldest || v.t < oldest.t) oldest = { k: k, t: v.t }; });
      if (oldest) cache.delete(oldest.k);
    }
    return p.then(function (r) { return r.clone(); });
  };
})();
