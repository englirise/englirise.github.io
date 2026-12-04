// Englirise service worker: network-first, so updates to index.html show up right away.
// Only same-origin GET requests are cached. Supabase, YouTube and fonts are never touched.
var CACHE = "englirise-v68";
var SHELL = ["./", "./index.html", "./course.html", "./css/styles.css", "./js/config-i18n.js", "./js/portal.js", "./js/pwa.js", "./js/signup.js", "./js/public-courses.js", "./js/extras.js", "./js/extras2.js", "./js/extras3.js", "./js/extras4.js", "./js/extras5.js", "./js/extras6.js", "./js/admin-grades.js", "./js/admin-grade-page.js", "./js/admin-polish.js", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}));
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
  if (!/(?:^|\/)(?:[^/]+\.(?:html|css|js|json|png|svg|webmanifest)|)$/.test(url.pathname)) return;
  var cacheKey = url.origin + url.pathname;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(cacheKey, copy); }));
      }
      return res;
    }).catch(function () {
      return caches.match(cacheKey).then(function (hit) {
        if (hit) return hit;
        if (req.mode === "navigate") return caches.match("./index.html");
        return new Response("Offline", { status: 503, statusText: "Offline" });
      });
    })
  );
});
