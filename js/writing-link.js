/* Englirise: مدخل للإجابات النموذجية للكتابة ✍️ */
(function () {
  "use strict";
  if (window.__wlLoaded) return;
  window.__wlLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;
  var CARD = "wl-card";
  var built = false;
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    built = true;
    if (document.getElementById(CARD)) return true;
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "الكتابة ✍️"));
    var p = el("p", "", "نماذج إجابات كاملة للكتابة: الإيميل، الفقرة، المقال، والقصة — ومعاها المصحح بيدوّر على إيه بالظبط.");
    p.style.cssText = "margin:0;font-size:.88rem;opacity:.85";
    card.appendChild(p);
    var a = el("a", "btn", "افتح النماذج");
    a.href = "writing.html";
    a.style.cssText = "justify-self:start;display:inline-block;background:var(--cyan,var(--brand-600));color:#fff;border-radius:10px;padding:9px 18px;font-weight:700;text-decoration:none";
    card.appendChild(a);
    app.insertBefore(card, app.firstChild);
    return true;
  }
  mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_writing_link); window.__mtd_writing_link = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
