/* حماية الفيديو (منع التحميل والكليك اليمين والصورة داخل الصورة).
   ملاحظة صريحة: ده بيمنع الطرق السهلة بس، مش حماية كاملة — أي حد عارف
   أدوات المتصفح يقدر يسجّل الشاشة. الهدف إن التحميل المباشر والكليك اليمين
   مايبقوش طريق مفروش، من غير ما نتعب الطالب في المشاهدة. */
(function () {
  "use strict";
  function guard(v) {
    if (!v || v.tagName !== "VIDEO" || v.__engGuarded) return;
    v.__engGuarded = 1;
    try { v.disablePictureInPicture = true; } catch (e) {}
    try { v.setAttribute("disablepictureinpicture", ""); } catch (e) {}
    var cl = (v.getAttribute("controlsList") || "").split(/\s+/).filter(Boolean);
    ["nodownload", "noremoteplayback"].forEach(function (k) { if (cl.indexOf(k) < 0) cl.push(k); });
    try { v.setAttribute("controlsList", cl.join(" ")); } catch (e) {}
    v.addEventListener("contextmenu", function (e) { e.preventDefault(); }, { passive: false });
  }
  function scan() {
    var all = document.querySelectorAll("video");
    for (var i = 0; i < all.length; i++) guard(all[i]);
  }
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (t && (t.tagName === "VIDEO" || (t.closest && t.closest("video")))) e.preventDefault();
  }, { passive: false });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
  try {
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  window.engGuardVideo = guard;
})();
