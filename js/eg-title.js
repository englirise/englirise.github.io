/* عنوان فيه جزء عربي وجزء إنجليزي (زي «الوحدة 3 — Protect Nature, Protect Future»)
   بيتقطع في نص الجملة الإنجليزية على الموبايل. الدالة دي بتسيب العربي في سطره
   وبتحط الإنجليزي في سطر لوحده — عرض بس، مفيش أي تغيير في الكلام نفسه. */
(function () {
  "use strict";
  var AR = /[\u0600-\u06FF]/;
  var LAT = /[A-Za-z]/;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function addCss() {
    if (document.getElementById("eg-title-css")) return;
    var s = document.createElement("style");
    s.id = "eg-title-css";
    s.textContent =
      ".eg-t2{display:block;direction:ltr;unicode-bidi:isolate;text-align:start}" +
      "@media(min-width:521px){.eg-t2{display:inline;direction:inherit;unicode-bidi:normal}}";
    (document.head || document.documentElement).appendChild(s);
  }
  window.egTitle = function (el, text) {
    if (!el) return el;
    var t = String(text == null ? "" : text);
    var parts = t.split(/\s+—\s+/);
    if (parts.length >= 2 && AR.test(parts[0]) && LAT.test(parts[1])) {
      addCss();
      var first = parts.shift();
      el.innerHTML = '<span class="eg-t1">' + esc(first) + " — </span>" +
        '<span class="eg-t2">' + esc(parts.join(" — ")) + "</span>";
    } else {
      el.textContent = t;
    }
    return el;
  };
})();
