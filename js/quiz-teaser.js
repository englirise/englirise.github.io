/* Englirise: بطاقة الكويز السريع من غير حساب — بتظهر في الصفحة الرئيسية بس،
   وبتودّي على quiz.html (صفحة مستقلة، مفيش فيها تسجيل ولا بيانات). */
(function () {
  "use strict";
  if (!/(index\.html)?$/.test(location.pathname)) return;
  if (window.__qtLoaded) return;
  window.__qtLoaded = 1;

  var ID = "qt-card";
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  function host() {
    var anchor = document.getElementById("placement-card");
    if (anchor && anchor.parentNode) return { node: anchor.parentNode, before: anchor };
    var hub = document.getElementById("student-hub");
    if (hub && hub.parentNode) return { node: hub.parentNode, before: hub };
    return null;
  }

  function load() {
    var h = host();
    if (!h || document.getElementById(ID)) return;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "كويز سريع من غير حساب 🎯"));
    var note = el("p", "best", "ستة أسئلة إنجليزي في دقيقة. تشوف مستواك، والإجابة الصح وليه لكل سؤال.");
    note.style.cssText = "margin:0;font-size:.9rem;opacity:.9";
    card.appendChild(note);
    var a = el("a", "btn", "ابدأ الكويز");
    a.href = "quiz.html";
    a.style.cssText = "justify-self:start;text-decoration:none";
    card.appendChild(a);
    h.node.insertBefore(card, h.before);
  }

  var tries = 0;
  (function wait() {
    load();
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_quiz_teaser); window.__mtd_quiz_teaser = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
