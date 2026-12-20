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

  /* منع نسخ نص الدرس من غير ما نلمس الفورمات: بنمنع النسخ بس لو التحديد
     جوه محتوى الدرس، وأي input/textarea/محرر محتوى يفضل شغال عادي. */
  var GUARDED = ".cu-body,.read-body,.cu-sec,.cu-uhead";
  function editable(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return false;
    return !!el.closest("input,textarea,select,[contenteditable=''],[contenteditable='true']");
  }
  function guarded(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest) return false;
    return !!el.closest(GUARDED);
  }
  function blockCopy(e) {
    var sel = document.getSelection && document.getSelection();
    var node = sel && (sel.anchorNode || sel.focusNode);
    if (!node) return;
    if (editable(node)) return;
    if (guarded(node)) { e.preventDefault(); }
  }
  document.addEventListener("copy", blockCopy, true);
  document.addEventListener("cut", blockCopy, true);
  var st = document.createElement("style");
  st.textContent = GUARDED.split(",").map(function (sel) {
    return sel + "{ -webkit-user-select:none; user-select:none; }";
  }).join("");
  (document.head || document.documentElement).appendChild(st);
  window.engGuardVideo = guard;
})();
