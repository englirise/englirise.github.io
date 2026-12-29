// Englirise service worker
// Ø¨ÙØ®Ø¯Ù Ø§ÙØ£ØµÙÙ Ø§ÙØ«Ø§Ø¨ØªØ© Ø¨Ø³ ÙÙ ÙÙØ³ Ø§ÙÙÙÙØ¹ (HTML/CSS/JS/ØµÙØ±/Ø®Ø·ÙØ·).
// Ø£Ù Ø·ÙØ¨ ÙØ³ÙØ¨Ø§Ø¨ÙØ² Ø£Ù ÙØ£Ù Ø¯ÙÙÙÙ ØªØ§ÙÙ Ø¨ÙØ¹Ø¯Ù Ø¹ÙÙ Ø§ÙØ´Ø¨ÙØ© Ø²Ù ÙØ§ ÙÙ â ÙÙÙØ´ Ø£Ù ÙØ§Ø´
// ÙØ·ÙØ¨Ø§Øª Ø§ÙØ¯Ø§ØªØ§Ø¨ÙØ² ÙÙØ§ ÙØ¨ÙØ§ÙØ§Øª Ø·Ø§ÙØ¨. Ø§ÙÙØ§Ø´ ÙØ­Ø¯ÙØ¯ Ø¨Ù60 ÙÙÙ Ø¨Ø§ÙÙØªÙØ±Ø ÙØ£Ù Ø¥ØµØ¯Ø§Ø±
// Ø¬Ø¯ÙØ¯ Ø¨ÙØ§Ø®Ø¯ ÙÙØ§Ù Ø§ÙÙØ¯ÙÙ Ø¹ÙÙ Ø·ÙÙ (skipWaiting + clients.claim).
var VERSION = "englirise-v920-20261229";
var CACHE = VERSION;
var MAX_ENTRIES = 60;
/* ÙØ§Ø´ Ø§ÙÙØ³Ø§Ø¦Ø· (mp3/pdf ÙÙ Ø³ÙØ¨Ø§Ø¨ÙØ²) Ø§Ø³ÙÙ Ø«Ø§Ø¨Øª ÙØ´ ÙØ±Ø¨ÙØ· Ø¨Ø§ÙØ¥ØµØ¯Ø§Ø±: ÙØ§Ù Ø¨ÙØªØºÙÙØ±
   ÙØ¹ ÙÙ ÙØ´Ø±Ø ÙØ§ÙØ·ÙØ§Ø¨ ÙØ§ÙÙØ§ Ø¨ÙÙØ²ÙÙÙØ§ ÙÙØ³ Ø§ÙÙÙÙØ§Øª ÙÙ Ø§ÙØ£ÙÙ ÙÙ ÙØ±Ø© (Ø¯Ø§ØªØ§ Ø¹ÙÙÙÙ
   Ùegress Ø¹ÙÙ Ø§ÙÙØ´Ø±ÙØ¹). ÙÙ ÙÙÙ ÙØ³Ø§Ø¦Ø· Ø§ØªØ­ÙÙÙ ÙÙÙØ³ Ø§ÙÙÙÙÙØ ØºÙÙØ± Ø§ÙØ§Ø³Ù ÙÙmedia-v2. */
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
      /* Ø¨ÙÙØ³Ø­ ÙØ§Ø´ Ø§ÙØ¥ØµØ¯Ø§Ø±Ø§Øª Ø§ÙÙØ¯ÙÙØ© ÙØ§ÙÙØ³Ø§Ø¦Ø· Ø§ÙÙØ¯ÙÙØ© Ø¨Ø³.
         Ø§ÙØ¯Ø±ÙØ³ Ø§ÙÙÙ Ø§ÙØ·Ø§ÙØ¨ ÙØ²ÙÙÙØ§ ÙÙØ£ÙÙÙØ§ÙÙ (offline-lessons) ÙØ§ÙÙØ§Ø´ Ø¹ÙØ§ÙØ©
         Ø¨Ø§ÙØ¥ØµØ¯Ø§Ø±Ø ÙÙØ§ÙØª Ø¨ØªØªÙØ³Ø­ ÙØ¹ ÙÙ ÙØ´Ø± â ÙØ¹ÙÙ Ø§ÙØ·Ø§ÙØ¨ ÙØ§Ù Ø¨ÙÙÙØ¯ Ø¯Ø±ÙØ³Ù
         Ø§ÙÙØ­ÙÙÙØ© ÙÙ ÙØ±Ø© Ø§ÙÙÙØµØ© ØªØªØ­Ø¯ÙØ«Ø ÙÙ ØºÙØ± Ø£Ù Ø±Ø³Ø§ÙØ©. */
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

/* ---- Ø§ÙØ£ÙÙÙØ§ÙÙ: ØªØ®Ø²ÙÙ Ø¯Ø±ÙØ³ ÙØ§ÙÙØ© Ø¨Ø£ÙØ± Ø§ÙØ·Ø§ÙØ¨ + ÙØ³Ø­ÙØ§ ----
   ÙÙ Ø¯Ø±Ø³ Ø¨ÙØªØ®Ø²Ù ÙÙ ÙØ§Ø´ ÙÙÙØµÙ (offline-lessons) Ø¹Ø´Ø§Ù ÙØ³Ø­ Ø¯Ø±Ø³ ÙØ§ ÙÙØ³Ø­Ø´
   Ø¨Ø§ÙÙ Ø§ÙÙÙÙØ¹Ø ÙØ§ÙÙfetch Ø¨ÙØ±Ø¬Ø¹ÙÙ ÙØ¨Ù Ø£Ù Ø­Ø§Ø¬Ø© ØªØ§ÙÙØ© ÙÙØ§ ÙÙÙÙ ÙÙØ¬ÙØ¯. */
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

/* Ø³ÙÙ Ø§ÙÙØ§Ø´: ÙÙ Ø²Ø§Ø¯ Ø¹Ù MAX_ENTRIES Ø¨ÙÙØ³Ø­ Ø§ÙØ£ÙØ¯Ù */
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map(function (k) { return cache.delete(k); }));
  });
}

/* Ø§ÙØ£ØµÙÙ Ø§ÙÙÙ Ø¨ÙÙØ§Ø´ÙØ§: ÙÙÙØ§Øª Ø«Ø§Ø¨ØªØ© Ø¨Ø³. ÙÙÙØ´ mp3/mp4 ÙÙØ§ ÙØ£Ù Ø§ÙÙØ³Ø§Ø¦Ø· Ø¹ÙÙ
   Ø³ÙØ¨Ø§Ø¨ÙØ² Ø£ØµÙÙØ§ ÙØ¨ØªØ¹Ø¯Ù Ø¹ÙÙ Ø§ÙØ´Ø¨ÙØ©. */
var STATIC_RE = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp3|m4a|mp4|webm|ogg|pdf)$/i;

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  /* Ø¯Ø±Ø³ ÙØ­ÙÙÙ Ø£ÙÙÙØ§ÙÙØ Ø¨ÙØ®Ø¯ÙÙ ÙÙ ÙØ§Ø´ Ø§ÙØ¯Ø±ÙØ³ Ø¹ÙÙ Ø·ÙÙØ Ø­ØªÙ ÙÙ Ø§ÙÙØª Ø´ØºØ§Ù. */
  e.respondWith(
    caches.open(OFFLINE).then(function (c) { return c.match(req); }).then(function (hit) {
      return hit || handle(req, url);
    })
  );
  function handle(req, url) {
  /* Ø³ÙØ¨Ø§Ø¨ÙØ²: Ø¨ÙØªØ¯Ø®ÙÙ ÙÙ ÙÙÙØ§Øª Ø§ÙØ³ØªÙØ±ÙØ¬ Ø¨Ø³ (ÙØ§Ø´ ÙÙÙØ³Ø§Ø¦Ø·)Ø ÙØ£Ù Ø·ÙØ¨ ØªØ§ÙÙ Ø¨ÙØ¹Ø¯Ù Ø²Ù ÙØ§ ÙÙ */
  var isStorage = url.pathname.indexOf("/storage/v1/object/") > -1;
  if (url.origin !== self.location.origin && !isStorage) return fetch(req);
  /* ÙÙÙØ§Øª Ø§ÙØ³ØªÙØ±ÙØ¬ (mp3/pdf/ØµÙØ±) ÙÙ Ø³ÙØ¨Ø§Ø¨Ø§Ø³: Ø¨ÙÙØ§Ø´ÙØ§ ÙØ­ÙÙÙØ§ Ø¹Ø´Ø§Ù ØªØªÙØªØ­ ÙÙ
     ØºÙØ± ÙØ§ ØªØªØ­ÙÙÙ ØªØ§ÙÙØ ÙØ¯Ù Ø¨ÙÙÙÙ Ø§ÙÙegress Ø¹ÙÙ Ø§ÙÙØ´Ø±ÙØ¹. */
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
    /* HTML: Ø§ÙØ´Ø¨ÙØ© Ø§ÙØ£ÙÙ Ø¹Ø´Ø§Ù Ø£Ù ÙØ´Ø± Ø¬Ø¯ÙØ¯ ÙØ¨Ø§Ù Ø¹ÙÙ Ø·ÙÙØ ÙØ§ÙÙØ§Ø´ ÙÙØ§ Ø§ÙÙØª ÙÙØ¹ Ø¨Ø³.
       ÙÙÙ: Ø¨ÙØ·ÙØ¨ Ø¨Ùcache:"no-cache" â ÙÙ ØºÙØ±ÙØ§ Ø§ÙÙØªØµÙØ­ Ø¨ÙØ±Ø¯ ÙÙ ÙØ§Ø´ HTTP Ø¨ØªØ§Ø¹Ù
       (GitHub Pages Ø¨ÙØ­Ø· max-age=600) ÙØ§ÙÙØ´Ø± Ø§ÙØ¬Ø¯ÙØ¯ Ø¨ÙÙØµÙ ÙØªØ£Ø®Ø± 10 Ø¯ÙØ§ÙÙØ
       ÙØ£ÙÙ reload Ø¨Ø¹Ø¯ ÙØ´Ø± ÙØ§Ù Ø¨ÙØ±Ø¬Ø¹ Ø¨ÙÙØ³ Ø§ÙØµÙØ­Ø© Ø§ÙÙØ¯ÙÙØ©. */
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

  /* Ø§ÙÙÙØ¯ (js/css) ÙÙ Ø§ÙØ´Ø¨ÙØ© Ø§ÙØ£ÙÙ: Ø£Ù Ø¥ØµÙØ§Ø­ Ø¨ÙÙØµÙ ÙÙ Ø£ÙÙ ØªØ­Ø¯ÙØ« ÙÙØµÙØ­Ø©.
     ÙÙ Ø§ÙÙØª ÙÙØ¹ Ø¨ÙØ±Ø¬Ø¹ ÙÙÙØ§Ø´. Ø§ÙØµÙØ± ÙØ§ÙØ®Ø·ÙØ· Ø¨ØªÙØ¶Ù ÙÙ Ø§ÙÙØ§Ø´ ÙÙØ±ÙØ§ ÙÙØ³Ø±Ø¹Ø©. */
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

  /* Ø£ØµÙÙ Ø«Ø§Ø¨ØªØ© (ØµÙØ±/Ø®Ø·ÙØ·): ÙÙ Ø§ÙÙØ§Ø´ ÙÙØ±ÙØ§ ÙØ¹ ØªØ­Ø¯ÙØ« ÙÙ Ø§ÙØ®ÙÙÙØ© */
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
