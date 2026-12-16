/* Englirise: لينك «للمدرسين والسناتر» في فوتر الصفحة الرئيسية.
   صفحة مستقلة (for-teachers.html) بتشرح المنصة لمدرس إنجليزي أو سنتر. */
(function () {
  "use strict";
  if (!/(index\.html)?$/.test(location.pathname)) return;
  if (window.__ftLoaded) return;
  window.__ftLoaded = 1;
  var ID = "ft-footer-link";

  function add() {
    if (document.getElementById(ID)) return;
    var wrap = document.querySelector("footer .wrap") || document.querySelector("footer");
    if (!wrap) return;
    var p = document.createElement("p");
    p.id = ID;
    p.style.cssText = "font-size:.86rem;opacity:.85;margin:10px 0 0";
    var a = document.createElement("a");
    a.href = "for-teachers.html";
    a.textContent = "مدرس إنجليزي أو سنتر؟ اعرف إزاي طلبتك يذاكروا هنا";
    a.style.cssText = "color:inherit";
    p.appendChild(a);
    wrap.appendChild(p);
  }

  var tries = 0;
  (function wait() { add(); if (++tries > 40) return; setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500); })();
  if (window.engOnChange) {
    window.engOnChange(add, { debounce: 500 });
  } else {
    var addTimer = null;
    try {
      new MutationObserver(function () {
        if (addTimer) return;
        addTimer = setTimeout(function () { addTimer = null; add(); }, 500);
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
})();
