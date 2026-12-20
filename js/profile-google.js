/* ربط حساب جوجل بحساب الطالب من صفحة الملف الشخصي.
   الربط بيتم مرة واحدة من هنا، وبعدها الدخول بجوجل من صفحة الدخول بيدخل
   على نفس الحساب. جوجل مش بيستخدم لإنشاء حساب جديد (الحساب بيتعمل بالموبايل). */
(function () {
  "use strict";
  var btn = document.getElementById("pf-google-link");
  if (!btn) return;
  var stateEl = document.getElementById("pf-google-state");
  var noteEl = document.getElementById("pf-google-note");

  function client() { return window.__sb || null; }
  function say(t, bad) {
    if (!noteEl) return;
    noteEl.textContent = t || "";
    noteEl.style.color = bad ? "#c0392b" : "";
  }
  function paintLinked(linked) {
    if (!stateEl) return;
    stateEl.textContent = linked ? "✓ حساب جوجل مربوط بحسابك" : "حساب جوجل لسه مش مربوط";
    stateEl.style.color = linked ? "#12805c" : "";
    btn.textContent = linked ? "اربط حساب جوجل تاني" : "اربط حساب جوجل";
  }

  function check() {
    var c = client();
    if (!c || !c.auth.getUserIdentities) { paintLinked(false); return; }
    c.auth.getUserIdentities().then(function (r) {
      var ids = (r && r.data && r.data.identities) || [];
      var linked = ids.some(function (i) { return i && i.provider === "google"; });
      paintLinked(linked);
    }, function () { paintLinked(false); });
  }

  btn.addEventListener("click", function () {
    var c = client();
    if (!c || !c.auth.linkIdentity) { say("الربط مش متاح دلوقتي. جرّب تحديث الصفحة.", true); return; }
    btn.disabled = true;
    say("بنحوّلك على جوجل…");
    c.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin + location.pathname } })
      .then(function (r) {
        if (r && r.error) {
          say(/manual linking|not enabled/i.test(r.error.message || "")
            ? "الربط محتاج يتفعّل من إعدادات المشروع الأول."
            : "مش قادر أبدأ الربط: " + (r.error.message || ""), true);
          btn.disabled = false;
          return;
        }
        say("تمام — كمّل الخطوات في صفحة جوجل.");
      }, function () { say("حصلت مشكلة في الربط. جرّب تاني.", true); btn.disabled = false; });
  });

  check();
  setTimeout(check, 1500);
})();
