// Englirise service worker: network-first, so updates to index.html show up right away.
// Only same-origin GET requests are cached. Supabase, YouTube and fonts are never touched.
var CACHE = "englirise-v252";
var SHELL = ["./", "./index.html", "./course.html", "./stats.html", "./free.html", "./js/free-lessons.js", "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js", "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js", "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js", "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/exam-written.js",
  "./js/exam-marking.js", "./js/lesson-prereq.js", "./js/ux2.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/admin-polish.js", "./js/lesson-studio.js", "./js/lesson-qr.js", "./js/exam-print.js", "./js/missed-alerts.js", "./js/live-exam-monitor.js", "./js/teacher-report.js", "./js/lesson-dictation.js", "./js/notify-center.js", "./js/data-saver.js", "./js/grades-export.js", "./js/xlsx-lite.js", "./js/bank-admin.js", "./js/past-papers.js", "./js/skill-analysis.js", "./js/study-plan-30.js", "./js/study-groups.js", "./js/practice-exam.js", "./js/us-lessons.js", "./js/bank-browse.js", "./js/sb-wrap.js", "./lesson-layout-v2.js", "./js/course-cards-v3.js", "./js/unit-reviews.js", "./js/lesson-homework.js", "./lesson-layout-v2.css", "./verify.html", "./manifest.json", "./vendor/supabase.min.js", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  // Fetch fresh copies (bypassing the HTTP cache) so a new version is complete before it takes over.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: "reload" })).then(function (r) { if (r && r.ok) return c.put(new URL(u, self.location.href).origin + new URL(u, self.location.href).pathname, r); }).catch(function () {});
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
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
// Englirise service worker: network-first, so updates to index.html show up right away.
// Only same-origin GET requests are cached. Supabase, YouTube and fonts are never touched.
var CACHE = "englirise-v248";
var SHELL = ["./", "./index.html", "./course.html", "./stats.html", "./free.html", "./js/free-lessons.js", "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js", "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js", "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js", "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/exam-written.js",
  "./js/exam-marking.js", "./js/lesson-prereq.js", "./js/ux2.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/admin-polish.js", "./js/lesson-studio.js", "./js/lesson-qr.js", "./js/exam-print.js", "./js/missed-alerts.js", "./js/live-exam-monitor.js", "./js/teacher-report.js", "./js/notify-center.js", "./js/data-saver.js", "./js/grades-export.js", "./js/xlsx-lite.js", "./js/bank-admin.js", "./js/past-papers.js", "./js/skill-analysis.js", "./js/study-plan-30.js", "./js/study-groups.js", "./js/practice-exam.js", "./js/us-lessons.js", "./js/bank-browse.js", "./js/sb-wrap.js", "./lesson-layout-v2.js", "./js/course-cards-v3.js", "./js/unit-reviews.js", "./js/lesson-homework.js", "./lesson-layout-v2.css", "./verify.html", "./manifest.json", "./vendor/supabase.min.js", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  // Fetch fresh copies (bypassing the HTTP cache) so a new version is complete before it takes over.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: "reload" })).then(function (r) { if (r && r.ok) return c.put(new URL(u, self.location.href).origin + new URL(u, self.location.href).pathname, r); }).catch(function () {});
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
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
// Englirise service worker: network-first, so updates to index.html show up right away.
// Only same-origin GET requests are cached. Supabase, YouTube and fonts are never touched.
var CACHE = "englirise-v249";
var SHELL = ["./", "./index.html", "./course.html", "./stats.html", "./free.html", "./js/free-lessons.js", "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js", "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js", "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js", "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/exam-written.js",
  "./js/exam-marking.js", "./js/lesson-prereq.js", "./js/ux2.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/admin-polish.js", "./js/lesson-studio.js", "./js/lesson-qr.js", "./js/exam-print.js", "./js/missed-alerts.js", "./js/live-exam-monitor.js", "./js/teacher-report.js", "./js/notify-center.js", "./js/data-saver.js", "./js/grades-export.js", "./js/xlsx-lite.js", "./js/bank-admin.js", "./js/past-papers.js", "./js/skill-analysis.js", "./js/study-plan-30.js", "./js/study-groups.js", "./js/practice-exam.js", "./js/us-lessons.js", "./js/bank-browse.js", "./js/sb-wrap.js", "./lesson-layout-v2.js", "./js/course-cards-v3.js", "./js/unit-reviews.js", "./js/lesson-homework.js", "./lesson-layout-v2.css", "./verify.html", "./manifest.json", "./vendor/supabase.min.js", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  // Fetch fresh copies (bypassing the HTTP cache) so a new version is complete before it takes over.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: "reload" })).then(function (r) { if (r && r.ok) return c.put(new URL(u, self.location.href).origin + new URL(u, self.location.href).pathname, r); }).catch(function () {});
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
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
// Englirise service worker: network-first, so updates to index.html show up right away.
// Only same-origin GET requests are cached. Supabase, YouTube and fonts are never touched.
var CACHE = "englirise-v248";
var SHELL = ["./", "./index.html", "./course.html", "./stats.html", "./free.html", "./js/free-lessons.js", "./css/styles.css", "./js/config-i18n.js", "./js/net-cache.js", "./js/permissions.js", "./js/portal.js", "./js/account-center.js", "./js/student-admin.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js", "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/monthly-export.js", "./js/extras4.js", "./js/extras5.js", "./js/extras6.js", "./js/ux1.js", "./js/exam-written.js",
  "./js/exam-marking.js", "./js/lesson-prereq.js", "./js/ux2.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/admin-polish.js", "./js/lesson-studio.js", "./js/lesson-qr.js", "./js/exam-print.js", "./js/missed-alerts.js", "./js/live-exam-monitor.js", "./js/teacher-report.js", "./js/notify-center.js", "./js/data-saver.js", "./js/grades-export.js", "./js/xlsx-lite.js", "./js/bank-admin.js", "./js/past-papers.js", "./js/skill-analysis.js", "./js/study-plan-30.js", "./js/study-groups.js", "./js/practice-exam.js", "./js/us-lessons.js", "./js/bank-browse.js", "./js/sb-wrap.js", "./lesson-layout-v2.js", "./js/course-cards-v3.js", "./js/unit-reviews.js", "./js/lesson-homework.js", "./lesson-layout-v2.css", "./verify.html", "./manifest.json", "./vendor/supabase.min.js", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  // Fetch fresh copies (bypassing the HTTP cache) so a new version is complete before it takes over.
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: "reload" })).then(function (r) { if (r && r.ok) return c.put(new URL(u, self.location.href).origin + new URL(u, self.location.href).pathname, r); }).catch(function () {});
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
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Cache only the static app shell. Supabase/API or user-specific responses are never stored.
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
      if (req.mode === "navigate") return caches.match("./index.html");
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
  // Scripts, styles and images: serve the saved copy instantly, refresh it in the background.
  e.respondWith(caches.match(cacheKey).then(function (hit) {
    var net = fetch(req).then(store).catch(function () { return hit || offline(); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
