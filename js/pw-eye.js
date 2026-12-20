/* زرار «إظهار كلمة السر» (عين) على أي حقل باسوورد في الصفحة.
   بيشتغل مع الحقول الموجودة ومع أي حقل بيتضاف بعدين (نوافذ/تبويبات). */
(function () {
  "use strict";
  var EYE = "👁";
  var EYE_OFF = "🙈";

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
    b.textContent = EYE;
    b.setAttribute("aria-label", "إظهار كلمة السر");
    b.title = "إظهار كلمة السر";
    b.style.cssText = "position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);"
      + "width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:9px;"
      + "background:transparent;color:inherit;opacity:.75;font-size:16px;line-height:1;cursor:pointer";
    b.addEventListener("click", function () {
      var shown = inp.getAttribute("type") === "text";
      inp.setAttribute("type", shown ? "password" : "text");
      b.textContent = shown ? EYE : EYE_OFF;
      var label = shown ? "إظهار كلمة السر" : "إخفاء كلمة السر";
      b.setAttribute("aria-label", label);
      b.title = label;
      b.style.opacity = shown ? ".75" : "1";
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
