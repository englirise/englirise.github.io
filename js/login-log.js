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
