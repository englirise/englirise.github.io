/* Englirise: لينك الأسعار في الفوتر */
(function () {
  "use strict";
  if (window.__prlLoaded) return;
  window.__prlLoaded = 1;
  if (/pricing\.html$/.test(location.pathname)) return;
  function add() {
    var f = document.querySelector("footer");
    if (!f) return false;
    if (f.querySelector('a[href="pricing.html"]')) return true;
    var a = document.createElement("a");
    a.href = "pricing.html";
    a.textContent = "الأسعار";
    a.style.cssText = "margin-inline-start:8px";
    var sep = document.createElement("span");
    sep.textContent = " · ";
    sep.style.opacity = ".6";
    f.appendChild(sep);
    f.appendChild(a);
    return true;
  }
  add();
  var n = 0;
  var iv = setInterval(function () { if (add() || ++n > 40) clearInterval(iv); }, 500);
})();
