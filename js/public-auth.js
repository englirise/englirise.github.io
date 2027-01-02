/* لينك الدخول في شريط الصفحات العامة:
   - زائر → «تسجيل الدخول» ويفتح صفحة الدخول.
   - داخل بالفعل → «أهلًا، <الاسم الأول>» (أو «حسابي» لو مفيش اسم)، وبيفتح صفحة
     الحساب. الطالب بيتحوّل من صفحة الحساب على «كورساتي» أوتوماتيك، والأدمن
     بيفضل على كارت الحساب — فالنهاية واحدة للاتنين.
   الاسم بييجي من الجلسة نفسها (user_metadata)، ولو مش موجود بنقراه مرة واحدة
   من profiles وبنحفظه على الجهاز عشان ميتكررش مع كل صفحة. */
(function () {
  "use strict";
  var SUPA = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var CACHE = "eg:navname:";

  function session() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var s = JSON.parse(raw);
      var tok = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
      var exp = s && (s.expires_at || (s.currentSession && s.currentSession.expires_at));
      if (!tok) return null;
      if (exp && exp * 1000 < Date.now()) return null;
      return s;
    } catch (e) { return null; }
  }
  function user(s) {
    return (s && s.user) || (s && s.currentSession && s.currentSession.user) || null;
  }
  function firstName(full) {
    var v = String(full == null ? "" : full).trim();
    return v ? v.split(/\s+/)[0] : "";
  }
  function cachedName(id) {
    try { return localStorage.getItem(CACHE + id) || ""; } catch (e) { return ""; }
  }
  function saveName(id, name) {
    try { if (id && name) localStorage.setItem(CACHE + id, name); } catch (e) {}
  }
  function fetchName(s, u) {
    if (!u || !u.id) return Promise.resolve("");
    var have = cachedName(u.id);
    if (have) return Promise.resolve(have);
    var tok = s.access_token || (s.currentSession && s.currentSession.access_token);
    return fetch(SUPA + "/rest/v1/profiles?select=full_name&id=eq." + encodeURIComponent(u.id), {
      headers: { apikey: KEY, Authorization: "Bearer " + tok }
    }).then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var name = firstName(rows && rows[0] && rows[0].full_name);
        saveName(u.id, name);
        return name;
      }).catch(function () { return ""; });
  }
  function label(inside, name) {
    function T(k, fallback) {
      try { if (window.SITE_TEXT && window.SITE_TEXT.get) return window.SITE_TEXT.get(k, fallback); } catch (e) {}
      return fallback;
    }
    /* كريم طلب (24 ديسمبر): عنصر القائمة يفضل «تسجيل الدخول» على الطول،
       للزائر وللمسجل زي بعض — بدل «أهلًا، كريم». */
    return T("pub.login", "تسجيل الدخول");
  }
  function paint(name) {
    var s = session();
    var inside = !!s;
    var u = user(s);
    var nm = inside ? (firstName(u && u.user_metadata && u.user_metadata.full_name) || name || "") : "";
    Array.prototype.forEach.call(document.querySelectorAll("[data-auth-link]"), function (a) {
      var orig = a.getAttribute("data-auth-href") || a.getAttribute("href") || "login.html";
      a.setAttribute("data-auth-href", orig);
      a.setAttribute("href", inside ? "login.html" : orig);
      a.textContent = label(inside, nm);
      a.setAttribute("title", inside ? "افتح حسابك" : "تسجيل الدخول");
    });
    return s;
  }
  function boot() {
    var s = paint("");
    if (s) {
      var u = user(s);
      var known = firstName(u && u.user_metadata && u.user_metadata.full_name);
      if (!known) fetchName(s, u).then(function (n) { if (n) paint(n); });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  setTimeout(boot, 1200);
  /* تسجيل خروج/دخول في تاب تاني: اللينك يتحدّث من غير ما الصفحة تتعمل ريفريش. */
  window.addEventListener("storage", function (e) {
    if (!e || !e.key || e.key.indexOf("sb-muylazfwejossqxfxgis-auth-token") !== 0) return;
    boot();
  });
})();

/* عدّاد الزيارات: الصفحات اللي بتحمّل السكربت ده مالهاش وسم مباشر للعدّاد،
   فبنحمّله من هنا مرة واحدة (الجارد في analytics.js بيمنع التكرار). */
(function () {
  if (window.__engPV) return;
  if (document.querySelector('script[src*="analytics.js"]')) return;
  var s = document.createElement("script");
  s.src = "/js/analytics.js";
  s.async = true;
  document.head.appendChild(s);
})();
