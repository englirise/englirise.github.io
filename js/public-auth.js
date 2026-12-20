/* لينك الدخول في شريط الصفحات العامة: «تسجيل الدخول» للزائر،
   و«حسابي» للطالب اللي داخل بالفعل. */
(function () {
  "use strict";
  function hasSession() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return false;
      var s = JSON.parse(raw);
      var tok = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
      var exp = s && (s.expires_at || (s.currentSession && s.currentSession.expires_at));
      if (!tok) return false;
      if (exp && exp * 1000 < Date.now()) return false;
      return true;
    } catch (e) { return false; }
  }
  function paint() {
    var inside = hasSession();
    Array.prototype.forEach.call(document.querySelectorAll("[data-auth-link]"), function (a) {
      a.setAttribute("href", inside ? "profile.html" : "login.html");
      var label = inside ? "حسابي" : "تسجيل الدخول";
      try { if (window.SITE_TEXT && window.SITE_TEXT.get) label = window.SITE_TEXT.get(inside ? "pub.account" : "pub.login", label); } catch (e) {}
      a.textContent = label;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paint);
  else paint();
  setTimeout(paint, 1200);
})();
