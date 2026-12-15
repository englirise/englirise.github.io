// Englirise service worker - v414
// The app shell is same-origin static files. Supabase REST and auth are never touched here, so
// js/net-cache.js keeps owning duplicate reads and the signed-in session gate exactly as before.
// Public storage objects are the only cross-origin thing handled below (see MEDIA policy).
var CACHE = "englirise-v454";
/* MEDIA CACHE POLICY - public files only.

   A file served through a signed URL is private: the token is the only proof of
   access, and access can be taken away (an expired link, a student whose
   course access was removed, a shared laptop in a school lab). Answering such a
   request from a saved copy would hand the file over without the server ever
   checking the current right to it, so signed and private storage objects are
   never stored and never served from here: those requests go to the network
   every time, exactly as before this cache existed.

   Only objects in a PUBLIC bucket (URL path /storage/v1/object/public/...) are
   kept, because those are readable by anyone holding the URL and carry no
   per-student access. Anything this file is unsure about is treated as private
   and left alone. Media on the site's own origin (GitHub Pages) is handled by
   the app-shell branch below and is not affected. */
var MEDIA = "englirise-media-v3";
var MEDIA_PUBLIC = "/__media/public/";
var MEDIA_MAX = 80;
var MEDIA_BYTES = 90 * 1024 * 1024;
var MEDIA_ONE = 16 * 1024 * 1024;
function trimMedia(c) {
  return c.keys().then(function (keys) {
    if (!keys.length) return;
    var excess = Math.max(0, keys.length - MEDIA_MAX);
    var drop = keys.slice(0, excess);
    return Promise.all(keys.map(function (k) {
      return c.match(k).then(function (r) {
        return { k: k, size: r ? Number(r.headers.get("content-length") || 0) : 0 };
      });
    })).then(function (rows) {
      var total = rows.reduce(function (s, r) { return s + r.size; }, 0);
      var i = 0;
      while (total > MEDIA_BYTES && i < rows.length) { total -= rows[i].size; drop.push(rows[i].k); i++; }
      var seen = {};
      return Promise.all(drop.filter(function (k) {
        if (seen[k.url]) return false;
        seen[k.url] = 1;
        return true;
      }).map(function (k) { return c.delete(k).catch(function () {}); }));
    });
  });
}
var SHELL = [
  "./", "./index.html", "./course.html", "./profile.html", "./stats.html", "./free.html", "./js/free-lessons.js",
  "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js",
  "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js",
  "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js",
  "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/grade-bundle.js", "./js/student-profile.js", "./js/exam-written.js", "./js/exam-marking.js",
  "./js/lesson-prereq.js", "./js/ux2.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/monthly-access.js",
  "./js/admin-polish.js", "./js/lesson-studio.js", "./js/lesson-qr.js", "./js/exam-print.js",
  "./js/missed-alerts.js", "./js/live-exam-monitor.js", "./js/teacher-report.js", "./js/lesson-dictation.js",
  "./js/notify-center.js", "./js/data-saver.js", "./js/grades-export.js", "./js/xlsx-lite.js",
  "./js/bank-admin.js", "./js/quick-quiz.js", "./js/past-papers.js", "./js/skill-analysis.js", "./js/study-plan-30.js",
  "./js/study-groups.js", "./js/practice-exam.js", "./js/us-lessons.js", "./js/bank-browse.js",
  "./js/sb-wrap.js", "./lesson-layout-v2.js", "./js/course-cards-v3.js", "./js/unit-reviews.js",
  "./js/lesson-homework.js", "./lesson-layout-v2.css", "./verify.html", "./manifest.json",
  "./vendor/supabase.min.js", "./icon-192.png", "./icon-512.png", "./offline.html", "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./js/intro.js",
  "./js/bottom-nav.js",
  "./js/curriculum-map.js", "./js/personal-best.js", "./js/curriculum-countdown.js",
  "./js/question-coverage.js", "./js/content-gaps.js", "./js/streak-freeze.js", "./js/exam-pdf-student.js",
  "./js/lesson-pdf.js",
  "./js/live-attendance-card.js",
  "./js/quiz-teaser.js",
  "./js/listening-data.js",
  "./js/accounts-book.js",
  "./js/correction-queue.js",
  "./js/assistant-board.js",
  "./js/voice-reply.js",
  "./js/class-mission.js",
  "./js/cosmetics.js",
  "./js/points-level.js",
  "./js/lesson-transcript.js",
  "./js/mistakes-bank.js",
  "./js/grammar-link.js",
  "./js/writing-link.js",
  "./js/weekly-story.js",
  "./js/revision-link.js",
  "./js/short-task.js",
  "./js/review-queue.js",
  "./js/daily-word.js",
  "./js/audio-explain.js",
  "./js/parent-preview.js",
  "./js/diagnostic-link.js",
  "./js/points-store.js",
  "./js/student-notes.js",
  "./js/missed-exams.js",
  "./js/class-average.js",
  "./banner.webp", "./hero-photo.webp", "./icon-192.webp",
];

self.addEventListener("install", function (e) {
  // Fresh copies (bypassing the HTTP cache) so a new version is complete before it takes over.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      var url = new URL(u, self.location.href);
      return fetch(new Request(url.href, { cache: "reload" }))
        .then(function (r) { if (r && r.ok) return c.put(url.origin + url.pathname, r); })
        .catch(function () {});
    }));
  }).catch(function () {}));
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    /* Other cache names go; the app shell and the public-media cache stay. Old
       media caches (englirise-media-v1/v2) held private lesson files, so they
       are deleted whole here. */
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== MEDIA; }).map(function (k) { return caches.delete(k); }));
    }).then(function () {
      /* And inside the current cache, drop anything that is not a public object,
         so a copy saved by an older version cannot survive the update. */
      return caches.open(MEDIA).then(function (c) {
        return c.keys().then(function (keys) {
          return Promise.all(keys.filter(function (k) { return k.url.indexOf(MEDIA_PUBLIC) === -1; }).map(function (k) { return c.delete(k); }));
        });
      });
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (e) {
  if (e.data === "skip-waiting" && self.skipWaiting) self.skipWaiting();
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = event.notification.data && event.notification.data.url
    ? new URL(event.notification.data.url, self.registration.scope).href
    : self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      var client = clientList.length ? clientList[0] : null;
      if (client && "focus" in client) return client.focus();
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});

/* One PUBLIC media file, kept by bucket + path. The player may ask for a byte
   range; the whole file is what gets kept, so the range header is dropped and
   the full answer is stored. Files over 16 MB are passed through uncached. */
function fetchMedia(c, mkey, req) {
  return fetch(req.url, { method: "GET", mode: "cors", credentials: "omit", cache: "no-store" })
    .then(function (res) {
      if (!res || res.status !== 200) return res;
      /* Saved before the answer goes back, so a second request for the same
         file a moment later is already a cache hit. */
      return storeMedia(c, mkey, res.clone()).then(function () { return res; });
    });
}
function storeMedia(c, mkey, res) {
  var len = Number(res.headers.get("content-length") || 0);
  if (len && len > MEDIA_ONE) return Promise.resolve();
  if (res.type === "opaque") return Promise.resolve();
  return c.put(mkey, res).then(function () { return trimMedia(c); }).catch(function () {});
}
/* A saved copy is served at once; this asks the storage server whether the file
   changed. An unchanged file answers 304 and costs no bytes, so a replaced
   video still reaches students the next time they open it. */
function revalidateMedia(c, mkey, req, hit) {
  var etag = hit.headers.get("etag");
  if (!etag) return Promise.resolve();
  var h = new Headers();
  h.set("If-None-Match", etag);
  return fetch(req.url, { method: "GET", headers: h, mode: "cors", credentials: "omit", cache: "no-store" })
    .then(function (res) {
      if (res && res.status === 200) return storeMedia(c, mkey, res.clone());
      return undefined;
    }).catch(function () {});
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    /* Public storage objects only. A signed URL (/object/sign/...) is private:
       it is left to the network so the storage server checks the token and the
       student's access on every single request. */
    var media = url.pathname.match(/^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
    if (!media) return;
    var key = self.location.origin + MEDIA_PUBLIC + media[1] + "/" + media[2];
    e.respondWith(caches.open(MEDIA).then(function (c) {
      var mkey = new Request(key);
      return c.match(mkey).then(function (hit) {
        if (hit) {
          e.waitUntil(revalidateMedia(c, mkey, req, hit));
          return hit;
        }
        return fetchMedia(c, mkey, req);
      });
    }));
    return;
  }
  if (/\/sw\.js$/.test(url.pathname)) return;
  // Cache only the static app shell. API or user-specific responses are never stored.
  if (!/(?:^|\/)(?:[^/]+\.(?:html|css|js|json|png|webp|svg|webmanifest)|)$/.test(url.pathname)) return;
  var cacheKey = url.origin + url.pathname;
  var isPage = req.mode === "navigate" || /(?:^|\/)(?:[^/]+\.html|)$/.test(url.pathname);
  function store(res) {
    if (res && res.status === 200) {
      var copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(cacheKey, copy); }));
    }
    return res;
  }
  function offline() {
    return caches.match(cacheKey).then(function (hit) {
      if (hit) return hit;
      // A page we hold no copy of: show the offline shell instead of a broken screen.
      if (req.mode === "navigate") return caches.match(new URL("./offline.html", self.location.href).href);
      return new Response("Offline", { status: 503, statusText: "Offline" });
    });
  }
  if (isPage) {
    // Pages: network first, but on a weak connection fall back to the saved copy after 4 seconds.
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        caches.match(cacheKey).then(function (hit) { if (hit && !done) { done = true; resolve(hit); } });
      }, 4000);
      fetch(req).then(store).then(function (res) { clearTimeout(timer); if (!done) { done = true; resolve(res); } })
        .catch(function () { clearTimeout(timer); if (!done) { done = true; offline().then(resolve); } });
    }));
    return;
  }
  // Scripts and styles: network first, so a publish is live on the first load
  // instead of the load after it. The saved copy is the fallback when the network
  // fails or takes longer than 3 seconds.
  if (/\.(?:js|css|json|webmanifest)$/.test(url.pathname)) {
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        caches.match(cacheKey).then(function (hit) { if (hit && !done) { done = true; resolve(hit); } });
      }, 3000);
      fetch(req).then(store).then(function (res) { clearTimeout(timer); if (!done) { done = true; resolve(res); } })
        .catch(function () { clearTimeout(timer); if (!done) { done = true; offline().then(resolve); } });
    }));
    return;
  }
  // Images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
