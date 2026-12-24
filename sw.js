// Englirise service worker
// بيخدم الأصول الثابتة بس من نفس الموقع (HTML/CSS/JS/صور/خطوط).
// أي طلب لسوبابيز أو لأي دومين تاني بيعدي على الشبكة زي ما هو — مفيش أي كاش
// لطلبات الداتابيز ولا لبيانات طالب. الكاش محدود بـ60 ملف بالكتير، وأي إصدار
// جديد بياخد مكان القديم على طول (skipWaiting + clients.claim).
var VERSION = "englirise-v499-20261224";
var CACHE = VERSION;
var MAX_ENTRIES = 60;
var MEDIA = "media-" + VERSION;
var MEDIA_MAX = 80;
var SHELL = [
  "./", "./index.html", "./offline.html", "./manifest.json",
  "./css/styles.css", "./icon-192.png", "./icon-512.png", "./favicon.ico"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .catch(function () {})
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (e) {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : "" }; }
  var title = data.title || "Englirise";
  var options = {
    body: data.body || "",
    icon: "icon-192.png",
    badge: "icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: data.tag || "englirise-daily",
    data: { url: data.url || "course.html" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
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

/* سقف الكاش: لو زاد عن MAX_ENTRIES بنمسح الأقدم */
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map(function (k) { return cache.delete(k); }));
  });
}

/* الأصول اللي بنكاشها: ملفات ثابتة بس. مفيش mp3/mp4 هنا لأن الوسائط على
   سوبابيز أصلًا وبتعدي على الشبكة. */
var STATIC_RE = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|m4a|mp4|webm|ogg|pdf)$/i;

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  /* سوبابيز: بنتدخّل في ملفات الستوريج بس (كاش للوسائط)، وأي طلب تاني بيعدي زي ما هو */
  var isStorage = url.pathname.indexOf("/storage/v1/object/") > -1;
  if (url.origin !== self.location.origin && !isStorage) return;
  /* ملفات الستوريج (mp3/pdf/صور) من سوباباس: بنكاشها محليًا عشان تتفتح من
     غير ما تتحمّل تاني، وده بيقلل الـegress على المشروع. */
  if (url.pathname.indexOf("/storage/v1/object/") > -1) {
    e.respondWith(
      caches.open(MEDIA).then(function (c) {
        return c.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && (res.status === 200 || res.status === 206)) {
              var copy = res.clone();
              c.put(req, copy).then(function () {
                c.keys().then(function (keys) {
                  if (keys.length > MEDIA_MAX) {
                    return Promise.all(keys.slice(0, keys.length - MEDIA_MAX).map(function (k) { return c.delete(k); }));
                  }
                });
              });
            }
            return res;
          });
        });
      })
    );
    return;
  }

  var isStatic = STATIC_RE.test(url.pathname);
  var isNav = req.mode === "navigate";
  if (!isStatic && !isNav) return;

  if (isNav) {
    /* HTML: الشبكة الأول عشان أي نشر جديد يبان على طول، والكاش لما النت يقع بس.
       مهم: بنطلب بـcache:"no-cache" — من غيرها المتصفح بيرد من كاش HTTP بتاعه
       (GitHub Pages بيحط max-age=600) فالنشر الجديد بيوصل متأخر 10 دقايق،
       وأول reload بعد نشر كان بيرجع بنفس الصفحة القديمة. */
    e.respondWith(
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match("./offline.html"); });
      })
    );
    return;
  }

  /* الكود (js/css) من الشبكة الأول: أي إصلاح بيوصل من أول تحديث للصفحة.
     لو النت وقع بنرجع للكاش. الصور والخطوط بتفضل من الكاش فورًا للسرعة. */
  if (/\.(?:js|mjs|css)$/i.test(url.pathname)) {
    e.respondWith(
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  /* أصول ثابتة (صور/خطوط): من الكاش فورًا مع تحديث في الخلفية */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : "" }; }
  var title = data.title || "Englirise";
  var options = {
    body: data.body || "",
    icon: "icon-192.png",
    badge: "icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: data.tag || "englirise-daily",
    data: { url: data.url || "course.html" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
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

/* سقف الكاش: لو زاد عن MAX_ENTRIES بنمسح الأقدم */
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map(function (k) { return cache.delete(k); }));
  });
}

/* الأصول اللي بنكاشها: ملفات ثابتة بس. مفيش mp3/mp4 هنا لأن الوسائط على
   سوبابيز أصلًا وبتعدي على الشبكة. */
var STATIC_RE = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|m4a|mp4|webm|ogg|pdf)$/i;

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  /* سوبابيز: بنتدخّل في ملفات الستوريج بس (كاش للوسائط)، وأي طلب تاني بيعدي زي ما هو */
  var isStorage = url.pathname.indexOf("/storage/v1/object/") > -1;
  if (url.origin !== self.location.origin && !isStorage) return;
  /* ملفات الستوريج (mp3/pdf/صور) من سوباباس: بنكاشها محليًا عشان تتفتح من
     غير ما تتحمّل تاني، وده بيقلل الـegress على المشروع. */
  if (url.pathname.indexOf("/storage/v1/object/") > -1) {
    e.respondWith(
      caches.open(MEDIA).then(function (c) {
        return c.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && (res.status === 200 || res.status === 206)) {
              var copy = res.clone();
              c.put(req, copy).then(function () {
                c.keys().then(function (keys) {
                  if (keys.length > MEDIA_MAX) {
                    return Promise.all(keys.slice(0, keys.length - MEDIA_MAX).map(function (k) { return c.delete(k); }));
                  }
                });
              });
            }
            return res;
          });
        });
      })
    );
    return;
  }

  var isStatic = STATIC_RE.test(url.pathname);
  var isNav = req.mode === "navigate";
  if (!isStatic && !isNav) return;

  if (isNav) {
    /* HTML: الشبكة الأول عشان أي نشر جديد يبان على طول، والكاش لما النت يقع بس.
       مهم: بنطلب بـcache:"no-cache" — من غيرها المتصفح بيرد من كاش HTTP بتاعه
       (GitHub Pages بيحط max-age=600) فالنشر الجديد بيوصل متأخر 10 دقايق،
       وأول reload بعد نشر كان بيرجع بنفس الصفحة القديمة. */
    e.respondWith(
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match("./offline.html"); });
      })
    );
    return;
  }

  /* الكود (js/css) من الشبكة الأول: أي إصلاح بيوصل من أول تحديث للصفحة.
     لو النت وقع بنرجع للكاش. الصور والخطوط بتفضل من الكاش فورًا للسرعة. */
  if (/\.(?:js|mjs|css)$/i.test(url.pathname)) {
    e.respondWith(
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  /* أصول ثابتة (صور/خطوط): من الكاش فورًا مع تحديث في الخلفية */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
