/* زرار «إظهار كلمة السر» (عين) على أي حقل باسوورد في الصفحة.
   بيشتغل مع الحقول الموجودة ومع أي حقل بيتضاف بعدين (نوافذ/تبويبات). */
(function () {
  "use strict";
  /* أيقونات SVG مدمجة — مش محتاجة خط ولا إيموجي، وبتورّث لون النص
     فبتشتغل في الوضع الفاتح والغامق. */
  var SVG_EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  var SVG_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5c1.9 0 3.5.6 4.9 1.5"/><path d="M22 12s-3.6 6.5-10 6.5c-1.9 0-3.5-.6-4.9-1.5"/><path d="M4 4l16 16"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  function wrap(inp) {
    if (inp.__pwEye) return;
    inp.__pwEye = true;
    var box = document.createElement("span");
    box.className = "pw-eye-box";
    box.style.cssText = "position:relative;display:block;width:100%";
    inp.parentNode.insertBefore(box, inp);
    box.appendChild(inp);
    inp.style.paddingInlineEnd = "46px";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pw-eye";
    b.innerHTML = SVG_EYE;
    b.setAttribute("aria-label", "إظهار كلمة السر");
    b.title = "إظهار كلمة السر";
    b.style.cssText = "position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);"
      + "width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:9px;"
      + "background:transparent;color:inherit;opacity:.75;font-size:16px;line-height:1;cursor:pointer";
    b.addEventListener("click", function () {
      var shown = inp.getAttribute("type") === "text";
      inp.setAttribute("type", shown ? "password" : "text");
      b.innerHTML = shown ? SVG_EYE : SVG_OFF;
      var label = shown ? "إظهار كلمة السر" : "إخفاء كلمة السر";
      b.setAttribute("aria-label", label);
      b.title = label;
      b.style.opacity = shown ? ".7" : "1";
      try { inp.focus({ preventScroll: true }); } catch (e) {}
    });
    box.appendChild(b);
  }

  function scan(root) {
    var list = (root || document).querySelectorAll('input[type="password"]');
    Array.prototype.forEach.call(list, wrap);
  }

  function boot() {
    scan(document);
    try {
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          Array.prototype.forEach.call(m.addedNodes || [], function (n) {
            if (n.nodeType !== 1) return;
            if (n.matches && n.matches('input[type="password"]')) wrap(n);
            else if (n.querySelectorAll) scan(n);
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
