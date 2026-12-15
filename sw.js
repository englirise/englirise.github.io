// Englirise service worker - v402
// The app shell is same-origin static files only. Anything on another origin (Supabase REST,
// auth and storage, YouTube, Google Fonts) is never touched here, so js/net-cache.js keeps
// owning duplicate reads and the signed-in session gate exactly as before.
var CACHE = "englirise-v402";
/* Public lesson media (audio, PDF, images) lives on Supabase storage and is by
   far the biggest download on the site: every re-listen pulled the whole mp3
   again, and egress was at 85% of the free allowance. A copy on the device
   costs nothing and never touches the database. */
var MEDIA = "englirise-media-v1";
var MEDIA_MAX = 40;
function trimMedia(c) {
  return c.keys().then(function (keys) {
    if (keys.length <= MEDIA_MAX) return;
    return Promise.all(keys.slice(0, keys.length - MEDIA_MAX).map(function (k) { return c.delete(k); }));
  });
}
var SHELL = [
  "./", "./index.html", "./course.html", "./stats.html", "./free.html", "./js/free-lessons.js",
  "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js",
  "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js",
  "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js",
  "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/exam-written.js", "./js/exam-marking.js",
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
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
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

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    /* Only public lesson media, only whole files (no range requests). */
    if (!/\/storage\/v1\/object\/public\//.test(url.pathname)) return;
    if (req.headers.get("range")) return;
    e.respondWith(caches.open(MEDIA).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var len = Number(res.headers.get("content-length") || 0);
            if (!len || len < 8 * 1024 * 1024) {
              var copy = res.clone();
              c.put(req, copy).then(function () { return trimMedia(c); }).catch(function () {});
            }
          }
          return res;
        }).catch(function () { return hit; });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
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
