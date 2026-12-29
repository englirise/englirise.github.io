// Englirise service worker
// ÃÂ¨ÃÂÃÂ®ÃÂ¯ÃÂ ÃÂ§ÃÂÃÂ£ÃÂµÃÂÃÂ ÃÂ§ÃÂÃÂ«ÃÂ§ÃÂ¨ÃÂªÃÂ© ÃÂ¨ÃÂ³ ÃÂÃÂ ÃÂÃÂÃÂ³ ÃÂ§ÃÂÃÂÃÂÃÂÃÂ¹ (HTML/CSS/JS/ÃÂµÃÂÃÂ±/ÃÂ®ÃÂ·ÃÂÃÂ·).
// ÃÂ£ÃÂ ÃÂ·ÃÂÃÂ¨ ÃÂÃÂ³ÃÂÃÂ¨ÃÂ§ÃÂ¨ÃÂÃÂ² ÃÂ£ÃÂ ÃÂÃÂ£ÃÂ ÃÂ¯ÃÂÃÂÃÂÃÂ ÃÂªÃÂ§ÃÂÃÂ ÃÂ¨ÃÂÃÂ¹ÃÂ¯ÃÂ ÃÂ¹ÃÂÃÂ ÃÂ§ÃÂÃÂ´ÃÂ¨ÃÂÃÂ© ÃÂ²ÃÂ ÃÂÃÂ§ ÃÂÃÂ Ã¢ÂÂ ÃÂÃÂÃÂÃÂ´ ÃÂ£ÃÂ ÃÂÃÂ§ÃÂ´
// ÃÂÃÂ·ÃÂÃÂ¨ÃÂ§ÃÂª ÃÂ§ÃÂÃÂ¯ÃÂ§ÃÂªÃÂ§ÃÂ¨ÃÂÃÂ² ÃÂÃÂÃÂ§ ÃÂÃÂ¨ÃÂÃÂ§ÃÂÃÂ§ÃÂª ÃÂ·ÃÂ§ÃÂÃÂ¨. ÃÂ§ÃÂÃÂÃÂ§ÃÂ´ ÃÂÃÂ­ÃÂ¯ÃÂÃÂ¯ ÃÂ¨ÃÂ60 ÃÂÃÂÃÂ ÃÂ¨ÃÂ§ÃÂÃÂÃÂªÃÂÃÂ±ÃÂ ÃÂÃÂ£ÃÂ ÃÂ¥ÃÂµÃÂ¯ÃÂ§ÃÂ±
// ÃÂ¬ÃÂ¯ÃÂÃÂ¯ ÃÂ¨ÃÂÃÂ§ÃÂ®ÃÂ¯ ÃÂÃÂÃÂ§ÃÂ ÃÂ§ÃÂÃÂÃÂ¯ÃÂÃÂ ÃÂ¹ÃÂÃÂ ÃÂ·ÃÂÃÂ (skipWaiting + clients.claim).
var VERSION = "englirise-v921-20261229";
var CACHE = VERSION;
var MAX_ENTRIES = 60;
/* ÃÂÃÂ§ÃÂ´ ÃÂ§ÃÂÃÂÃÂ³ÃÂ§ÃÂ¦ÃÂ· (mp3/pdf ÃÂÃÂ ÃÂ³ÃÂÃÂ¨ÃÂ§ÃÂ¨ÃÂÃÂ²) ÃÂ§ÃÂ³ÃÂÃÂ ÃÂ«ÃÂ§ÃÂ¨ÃÂª ÃÂÃÂ´ ÃÂÃÂ±ÃÂ¨ÃÂÃÂ· ÃÂ¨ÃÂ§ÃÂÃÂ¥ÃÂµÃÂ¯ÃÂ§ÃÂ±: ÃÂÃÂ§ÃÂ ÃÂ¨ÃÂÃÂªÃÂºÃÂÃÂÃÂ±
   ÃÂÃÂ¹ ÃÂÃÂ ÃÂÃÂ´ÃÂ±ÃÂ ÃÂÃÂ§ÃÂÃÂ·ÃÂÃÂ§ÃÂ¨ ÃÂÃÂ§ÃÂÃÂÃÂ§ ÃÂ¨ÃÂÃÂÃÂ²ÃÂÃÂÃÂÃÂ§ ÃÂÃÂÃÂ³ ÃÂ§ÃÂÃÂÃÂÃÂÃÂ§ÃÂª ÃÂÃÂ ÃÂ§ÃÂÃÂ£ÃÂÃÂ ÃÂÃÂ ÃÂÃÂ±ÃÂ© (ÃÂ¯ÃÂ§ÃÂªÃÂ§ ÃÂ¹ÃÂÃÂÃÂÃÂ
   ÃÂegress ÃÂ¹ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ´ÃÂ±ÃÂÃÂ¹). ÃÂÃÂ ÃÂÃÂÃÂ ÃÂÃÂ³ÃÂ§ÃÂ¦ÃÂ· ÃÂ§ÃÂªÃÂ­ÃÂÃÂÃÂ ÃÂÃÂÃÂÃÂ³ ÃÂ§ÃÂÃÂÃÂÃÂÃÂÃÂ ÃÂºÃÂÃÂÃÂ± ÃÂ§ÃÂÃÂ§ÃÂ³ÃÂ ÃÂÃÂmedia-v2. */
var MEDIA = "media-v1";
var MEDIA_MAX = 80;
var SHELL = [
  "./", "./index.html", "./offline.html", "./offline-downloads.html", "./manifest.json",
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
      /* ÃÂ¨ÃÂÃÂÃÂ³ÃÂ­ ÃÂÃÂ§ÃÂ´ ÃÂ§ÃÂÃÂ¥ÃÂµÃÂ¯ÃÂ§ÃÂ±ÃÂ§ÃÂª ÃÂ§ÃÂÃÂÃÂ¯ÃÂÃÂÃÂ© ÃÂÃÂ§ÃÂÃÂÃÂ³ÃÂ§ÃÂ¦ÃÂ· ÃÂ§ÃÂÃÂÃÂ¯ÃÂÃÂÃÂ© ÃÂ¨ÃÂ³.
         ÃÂ§ÃÂÃÂ¯ÃÂ±ÃÂÃÂ³ ÃÂ§ÃÂÃÂÃÂ ÃÂ§ÃÂÃÂ·ÃÂ§ÃÂÃÂ¨ ÃÂÃÂ²ÃÂÃÂÃÂÃÂ§ ÃÂÃÂÃÂ£ÃÂÃÂÃÂÃÂ§ÃÂÃÂ (offline-lessons) ÃÂÃÂ§ÃÂÃÂÃÂ§ÃÂ´ ÃÂ¹ÃÂÃÂ§ÃÂÃÂ©
         ÃÂ¨ÃÂ§ÃÂÃÂ¥ÃÂµÃÂ¯ÃÂ§ÃÂ±ÃÂ ÃÂÃÂÃÂ§ÃÂÃÂª ÃÂ¨ÃÂªÃÂªÃÂÃÂ³ÃÂ­ ÃÂÃÂ¹ ÃÂÃÂ ÃÂÃÂ´ÃÂ± Ã¢ÂÂ ÃÂÃÂ¹ÃÂÃÂ ÃÂ§ÃÂÃÂ·ÃÂ§ÃÂÃÂ¨ ÃÂÃÂ§ÃÂ ÃÂ¨ÃÂÃÂÃÂÃÂ¯ ÃÂ¯ÃÂ±ÃÂÃÂ³ÃÂ
         ÃÂ§ÃÂÃÂÃÂ­ÃÂÃÂÃÂÃÂ© ÃÂÃÂ ÃÂÃÂ±ÃÂ© ÃÂ§ÃÂÃÂÃÂÃÂµÃÂ© ÃÂªÃÂªÃÂ­ÃÂ¯ÃÂÃÂ«ÃÂ ÃÂÃÂ ÃÂºÃÂÃÂ± ÃÂ£ÃÂ ÃÂ±ÃÂ³ÃÂ§ÃÂÃÂ©. */
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE && k !== OFFLINE && k !== MEDIA;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (e) {
  if (e.data === "SKIP_WAITING") { self.skipWaiting(); return; }
  var d = e.data || {};
  var port = e.ports && e.ports[0];
  if (d.type === "OFFLINE_CACHE" && Array.isArray(d.urls)) {
    e.waitUntil(offlineCache(d.urls, function (done, total, bytes) {
      if (port) port.postMessage({ type: "OFFLINE_PROGRESS", done: done, total: total, bytes: bytes });
    }).then(function (st) {
      if (port) port.postMessage({ type: "OFFLINE_DONE", ok: st.ok, bytes: st.bytes, failed: st.failed, total: d.urls.length });
    }));
    return;
  }
  if (d.type === "OFFLINE_DROP" && Array.isArray(d.urls)) {
    e.waitUntil(offlineDrop(d.urls).then(function () {
      if (port) port.postMessage({ type: "OFFLINE_DONE", ok: true, bytes: 0, failed: 0 });
    }));
    return;
  }
});

/* ---- ÃÂ§ÃÂÃÂ£ÃÂÃÂÃÂÃÂ§ÃÂÃÂ: ÃÂªÃÂ®ÃÂ²ÃÂÃÂ ÃÂ¯ÃÂ±ÃÂÃÂ³ ÃÂÃÂ§ÃÂÃÂÃÂ© ÃÂ¨ÃÂ£ÃÂÃÂ± ÃÂ§ÃÂÃÂ·ÃÂ§ÃÂÃÂ¨ + ÃÂÃÂ³ÃÂ­ÃÂÃÂ§ ----
   ÃÂÃÂ ÃÂ¯ÃÂ±ÃÂ³ ÃÂ¨ÃÂÃÂªÃÂ®ÃÂ²ÃÂ ÃÂÃÂ ÃÂÃÂ§ÃÂ´ ÃÂÃÂÃÂÃÂµÃÂ (offline-lessons) ÃÂ¹ÃÂ´ÃÂ§ÃÂ ÃÂÃÂ³ÃÂ­ ÃÂ¯ÃÂ±ÃÂ³ ÃÂÃÂ§ ÃÂÃÂÃÂ³ÃÂ­ÃÂ´
   ÃÂ¨ÃÂ§ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂÃÂÃÂ¹ÃÂ ÃÂÃÂ§ÃÂÃÂfetch ÃÂ¨ÃÂÃÂ±ÃÂ¬ÃÂ¹ÃÂÃÂ ÃÂÃÂ¨ÃÂ ÃÂ£ÃÂ ÃÂ­ÃÂ§ÃÂ¬ÃÂ© ÃÂªÃÂ§ÃÂÃÂÃÂ© ÃÂÃÂÃÂ§ ÃÂÃÂÃÂÃÂ ÃÂÃÂÃÂ¬ÃÂÃÂ¯. */
var OFFLINE = "offline-lessons";
function offlineCache(urls, onProgress) {
  var bytes = 0, failed = 0, done = 0;
  return caches.open(OFFLINE).then(function (c) {
    return urls.reduce(function (chain, u) {
      return chain.then(function () {
        return c.match(u).then(function (hit) {
          if (hit) { done += 1; return; }
          return fetch(u, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
            if (!res || res.status >= 400) { failed += 1; return; }
            var len = Number(res.headers.get("content-length") || 0);
            var copy = res.clone();
            return c.put(u, copy).then(function () { bytes += len; });
          }).catch(function () { failed += 1; }).then(function () {
            done += 1;
            if (onProgress) onProgress(done, urls.length, bytes);
          });
        });
      });
    }, Promise.resolve()).then(function () {
      return { ok: failed === 0 || bytes > 0, bytes: bytes, failed: failed };
    });
  });
}
function offlineDrop(urls) {
  return caches.open(OFFLINE).then(function (c) {
    return Promise.all(urls.map(function (u) { return c.delete(u).catch(function () {}); }));
  });
}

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

/* ÃÂ³ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ§ÃÂ´: ÃÂÃÂ ÃÂ²ÃÂ§ÃÂ¯ ÃÂ¹ÃÂ MAX_ENTRIES ÃÂ¨ÃÂÃÂÃÂ³ÃÂ­ ÃÂ§ÃÂÃÂ£ÃÂÃÂ¯ÃÂ */
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map(function (k) { return cache.delete(k); }));
  });
}

/* ÃÂ§ÃÂÃÂ£ÃÂµÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ ÃÂ¨ÃÂÃÂÃÂ§ÃÂ´ÃÂÃÂ§: ÃÂÃÂÃÂÃÂ§ÃÂª ÃÂ«ÃÂ§ÃÂ¨ÃÂªÃÂ© ÃÂ¨ÃÂ³. ÃÂÃÂÃÂÃÂ´ mp3/mp4 ÃÂÃÂÃÂ§ ÃÂÃÂ£ÃÂ ÃÂ§ÃÂÃÂÃÂ³ÃÂ§ÃÂ¦ÃÂ· ÃÂ¹ÃÂÃÂ
   ÃÂ³ÃÂÃÂ¨ÃÂ§ÃÂ¨ÃÂÃÂ² ÃÂ£ÃÂµÃÂÃÂÃÂ§ ÃÂÃÂ¨ÃÂªÃÂ¹ÃÂ¯ÃÂ ÃÂ¹ÃÂÃÂ ÃÂ§ÃÂÃÂ´ÃÂ¨ÃÂÃÂ©. */
var STATIC_RE = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|m4a|mp4|webm|ogg|pdf)$/i;

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  /* ÃÂ¯ÃÂ±ÃÂ³ ÃÂÃÂ­ÃÂÃÂÃÂ ÃÂ£ÃÂÃÂÃÂÃÂ§ÃÂÃÂÃÂ ÃÂ¨ÃÂÃÂ®ÃÂ¯ÃÂÃÂ ÃÂÃÂ ÃÂÃÂ§ÃÂ´ ÃÂ§ÃÂÃÂ¯ÃÂ±ÃÂÃÂ³ ÃÂ¹ÃÂÃÂ ÃÂ·ÃÂÃÂÃÂ ÃÂ­ÃÂªÃÂ ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂª ÃÂ´ÃÂºÃÂ§ÃÂ. */
  e.respondWith(
    caches.open(OFFLINE).then(function (c) { return c.match(req); }).then(function (hit) {
      return hit || handle(req, url);
    })
  );
  function handle(req, url) {
  /* ÃÂ³ÃÂÃÂ¨ÃÂ§ÃÂ¨ÃÂÃÂ²: ÃÂ¨ÃÂÃÂªÃÂ¯ÃÂ®ÃÂÃÂ ÃÂÃÂ ÃÂÃÂÃÂÃÂ§ÃÂª ÃÂ§ÃÂÃÂ³ÃÂªÃÂÃÂ±ÃÂÃÂ¬ ÃÂ¨ÃÂ³ (ÃÂÃÂ§ÃÂ´ ÃÂÃÂÃÂÃÂ³ÃÂ§ÃÂ¦ÃÂ·)ÃÂ ÃÂÃÂ£ÃÂ ÃÂ·ÃÂÃÂ¨ ÃÂªÃÂ§ÃÂÃÂ ÃÂ¨ÃÂÃÂ¹ÃÂ¯ÃÂ ÃÂ²ÃÂ ÃÂÃÂ§ ÃÂÃÂ */
  var isStorage = url.pathname.indexOf("/storage/v1/object/") > -1;
  if (url.origin !== self.location.origin && !isStorage) return fetch(req);
  /* ÃÂÃÂÃÂÃÂ§ÃÂª ÃÂ§ÃÂÃÂ³ÃÂªÃÂÃÂ±ÃÂÃÂ¬ (mp3/pdf/ÃÂµÃÂÃÂ±) ÃÂÃÂ ÃÂ³ÃÂÃÂ¨ÃÂ§ÃÂ¨ÃÂ§ÃÂ³: ÃÂ¨ÃÂÃÂÃÂ§ÃÂ´ÃÂÃÂ§ ÃÂÃÂ­ÃÂÃÂÃÂÃÂ§ ÃÂ¹ÃÂ´ÃÂ§ÃÂ ÃÂªÃÂªÃÂÃÂªÃÂ­ ÃÂÃÂ
     ÃÂºÃÂÃÂ± ÃÂÃÂ§ ÃÂªÃÂªÃÂ­ÃÂÃÂÃÂ ÃÂªÃÂ§ÃÂÃÂÃÂ ÃÂÃÂ¯ÃÂ ÃÂ¨ÃÂÃÂÃÂÃÂ ÃÂ§ÃÂÃÂegress ÃÂ¹ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ´ÃÂ±ÃÂÃÂ¹. */
  if (url.pathname.indexOf("/storage/v1/object/") > -1) {
    return (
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
  }

  var isStatic = STATIC_RE.test(url.pathname);
  var isNav = req.mode === "navigate";
  if (!isStatic && !isNav) return fetch(req);

  if (isNav) {
    /* HTML: ÃÂ§ÃÂÃÂ´ÃÂ¨ÃÂÃÂ© ÃÂ§ÃÂÃÂ£ÃÂÃÂ ÃÂ¹ÃÂ´ÃÂ§ÃÂ ÃÂ£ÃÂ ÃÂÃÂ´ÃÂ± ÃÂ¬ÃÂ¯ÃÂÃÂ¯ ÃÂÃÂ¨ÃÂ§ÃÂ ÃÂ¹ÃÂÃÂ ÃÂ·ÃÂÃÂÃÂ ÃÂÃÂ§ÃÂÃÂÃÂ§ÃÂ´ ÃÂÃÂÃÂ§ ÃÂ§ÃÂÃÂÃÂª ÃÂÃÂÃÂ¹ ÃÂ¨ÃÂ³.
       ÃÂÃÂÃÂ: ÃÂ¨ÃÂÃÂ·ÃÂÃÂ¨ ÃÂ¨ÃÂcache:"no-cache" Ã¢ÂÂ ÃÂÃÂ ÃÂºÃÂÃÂ±ÃÂÃÂ§ ÃÂ§ÃÂÃÂÃÂªÃÂµÃÂÃÂ­ ÃÂ¨ÃÂÃÂ±ÃÂ¯ ÃÂÃÂ ÃÂÃÂ§ÃÂ´ HTTP ÃÂ¨ÃÂªÃÂ§ÃÂ¹ÃÂ
       (GitHub Pages ÃÂ¨ÃÂÃÂ­ÃÂ· max-age=600) ÃÂÃÂ§ÃÂÃÂÃÂ´ÃÂ± ÃÂ§ÃÂÃÂ¬ÃÂ¯ÃÂÃÂ¯ ÃÂ¨ÃÂÃÂÃÂµÃÂ ÃÂÃÂªÃÂ£ÃÂ®ÃÂ± 10 ÃÂ¯ÃÂÃÂ§ÃÂÃÂÃÂ
       ÃÂÃÂ£ÃÂÃÂ reload ÃÂ¨ÃÂ¹ÃÂ¯ ÃÂÃÂ´ÃÂ± ÃÂÃÂ§ÃÂ ÃÂ¨ÃÂÃÂ±ÃÂ¬ÃÂ¹ ÃÂ¨ÃÂÃÂÃÂ³ ÃÂ§ÃÂÃÂµÃÂÃÂ­ÃÂ© ÃÂ§ÃÂÃÂÃÂ¯ÃÂÃÂÃÂ©. */
    return fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match("./offline.html"); });
      });
  }

  /* ÃÂ§ÃÂÃÂÃÂÃÂ¯ (js/css) ÃÂÃÂ ÃÂ§ÃÂÃÂ´ÃÂ¨ÃÂÃÂ© ÃÂ§ÃÂÃÂ£ÃÂÃÂ: ÃÂ£ÃÂ ÃÂ¥ÃÂµÃÂÃÂ§ÃÂ­ ÃÂ¨ÃÂÃÂÃÂµÃÂ ÃÂÃÂ ÃÂ£ÃÂÃÂ ÃÂªÃÂ­ÃÂ¯ÃÂÃÂ« ÃÂÃÂÃÂµÃÂÃÂ­ÃÂ©.
     ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂª ÃÂÃÂÃÂ¹ ÃÂ¨ÃÂÃÂ±ÃÂ¬ÃÂ¹ ÃÂÃÂÃÂÃÂ§ÃÂ´. ÃÂ§ÃÂÃÂµÃÂÃÂ± ÃÂÃÂ§ÃÂÃÂ®ÃÂ·ÃÂÃÂ· ÃÂ¨ÃÂªÃÂÃÂ¶ÃÂ ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ§ÃÂ´ ÃÂÃÂÃÂ±ÃÂÃÂ§ ÃÂÃÂÃÂ³ÃÂ±ÃÂ¹ÃÂ©. */
  if (/\.(?:js|mjs|css)$/i.test(url.pathname)) {
    return fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || Response.error(); });
      });
  }

  /* ÃÂ£ÃÂµÃÂÃÂ ÃÂ«ÃÂ§ÃÂ¨ÃÂªÃÂ© (ÃÂµÃÂÃÂ±/ÃÂ®ÃÂ·ÃÂÃÂ·): ÃÂÃÂ ÃÂ§ÃÂÃÂÃÂ§ÃÂ´ ÃÂÃÂÃÂ±ÃÂÃÂ§ ÃÂÃÂ¹ ÃÂªÃÂ­ÃÂ¯ÃÂÃÂ« ÃÂÃÂ ÃÂ§ÃÂÃÂ®ÃÂÃÂÃÂÃÂ© */
  return caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { return c.put(req, copy).then(function () { return trim(c); }); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }
});
