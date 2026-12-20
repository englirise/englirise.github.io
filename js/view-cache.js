/* Englirise: كاش العرض — آخر نسخة ناجحة من أي شاشة بتترسم فورًا بعدين بنجيب الجديد.
   الفكرة: الشاشة اللي بتستنى الشبكة بتحس إنها واقفة. بنحفظ آخر بايلود (أو HTML
   جاهز) لكل مستخدم، وبنرسمه من غير أي انتظار، وبعدين بنقارن مع اللي جاي من
   السيرفر ونبدّل بس لو فيه فرق فعلي. الهيكل المؤقت (skeleton) مابيظهرش غير لما
   مايكونش فيه كاش خالص.
   كل المفاتيح مربوطة بمعرّف المستخدم، وبتتمسح أول ما الحساب يتغيّر أو يخرج. */
(function () {
  "use strict";
  if (window.EngVC) return;

  var PREFIX = "eg:vc:";
  var CAP = 400 * 1024;   /* سقف حجم معقول للكاش كله، عشان ما ناكلش مساحة المتصفح */

  function uid() {
    try {
      var s = window.engStoredSession && window.engStoredSession();
      return (s && s.user && s.user.id) || "anon";
    } catch (e) { return "anon"; }
  }
  function full(k) { return PREFIX + uid() + ":" + k; }

  function get(k) {
    try {
      var raw = localStorage.getItem(full(k));
      if (!raw) return null;
      var o = JSON.parse(raw);
      return (o && typeof o === "object" && o.d !== undefined) ? o : null;
    } catch (e) { return null; }
  }

  function sizeOf(k) {
    try { return (localStorage.getItem(k) || "").length; } catch (e) { return 0; }
  }

  function trim() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      var total = keys.reduce(function (s, k) { return s + sizeOf(k); }, 0);
      if (total <= CAP) return;
      keys.sort(function (a, b) {
        var ta = 0, tb = 0;
        try { ta = (JSON.parse(localStorage.getItem(a)) || {}).t || 0; } catch (e) {}
        try { tb = (JSON.parse(localStorage.getItem(b)) || {}).t || 0; } catch (e) {}
        return ta - tb;
      });
      for (var j = 0; j < keys.length && total > CAP * 0.7; j++) {
        total -= sizeOf(keys[j]);
        localStorage.removeItem(keys[j]);
      }
    } catch (e) {}
  }

  function set(k, d) {
    var payload = JSON.stringify({ t: Date.now(), d: d });
    try { localStorage.setItem(full(k), payload); }
    catch (e) { trim(); try { localStorage.setItem(full(k), payload); } catch (_) {} }
  }

  function del(k) { try { localStorage.removeItem(full(k)); } catch (e) {} }

  function sig(x) { try { return JSON.stringify(x); } catch (e) { return ""; } }

  /* رسم فوري من الكاش: بترجّع true لو فيه نسخة محفوظة واترسمت. */
  function paint(k, mount, build) {
    var o = get(k);
    if (!o || !mount) return false;
    try {
      var out = build(o.d);
      var nodes = Array.isArray(out) ? out : [out];
      mount.replaceChildren.apply(mount, nodes);
      return true;
    } catch (e) { return false; }
  }

  function clear() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      keys.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  /* تسجيل الخروج أو تغيير الحساب: الكاش بتاع حد مايتعرضش لحد تاني */
  try {
    var c = window.__sb || window.supabase;
    if (c && c.auth && c.auth.onAuthStateChange) {
      c.auth.onAuthStateChange(function (evt, session) {
        var id = (session && session.user && session.user.id) || "";
        if (evt === "SIGNED_OUT" || (id && window.__engUid && id !== window.__engUid)) clear();
        if (id) window.__engUid = id;
      });
    }
  } catch (e) {}

  window.EngVC = { get: get, set: set, del: del, sig: sig, paint: paint, clear: clear, uid: uid };
})();
