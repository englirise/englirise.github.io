/* شاشة «الرسائل» الموحّدة: رسايل الطالب (اللي بتظهر في حسابه) وأسئلة الطلبة
   (التذاكر) في مكان واحد بتبويبين، بنفس الشاشتين الموجودتين من غير أي منطق جديد. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  window.ADM_SCREENS.messagesHub = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var tabs = el("div", "adm-tabs");
    var body = el("div", "adm-list");
    host.appendChild(tabs);
    host.appendChild(body);

    var TABS = [["messages", "رسايل الطلاب"], ["tickets", "أسئلة الطلبة"]];
    TABS.forEach(function (t) {
      var b = el("button", "adm-tab", t[1]);
      b.type = "button";
      b.dataset.k = t[0];
      b.addEventListener("click", function () { show(t[0]); });
      tabs.appendChild(b);
    });

    function show(k) {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.setAttribute("aria-pressed", b.dataset.k === k ? "true" : "false");
      });
      body.innerHTML = "";
      var fn = window.ADM_SCREENS[k];
      if (typeof fn !== "function") { body.appendChild(el("p", "adm-hint bad", "الشاشة دي مش متاحة دلوقتي.")); return; }
      try { fn(body); } catch (e) { body.appendChild(el("p", "adm-hint bad", "حصل خطأ في العرض: " + (e && e.message || e))); }
    }

    show("messages");
  };
})();
