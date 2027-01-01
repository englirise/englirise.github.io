(function () {
    var f = document.getElementById("signup-form");
    if (!f) return;
    var s1 = document.getElementById("su1"), s2 = document.getElementById("su2");
    var bar = document.getElementById("prog-bar"), note = document.getElementById("step-note");
    function go(n) { s1.hidden = n !== 1; s2.hidden = n !== 2; bar.style.width = (n * 50) + "%"; note.textContent = "الخطوة " + n + " من 2"; }
    /* التحقق على خطوة 1 بس. لو الضغطة وصلت بعد ما الخطوة اتخفت (دبل تاب على
       الموبايل مثلاً) الحقول بتبقى مش ظاهرة، وreportValidity على حقل مخفي
       بيطلع في الكونسول: "An invalid form control with name='full_name' is
       not focusable" من غير أي رسالة للطالب. فبنتحقق بس والحقول ظاهرة. */
    function shown(el) { return !!(el && el.getClientRects().length); }
    document.getElementById("su-next").addEventListener("click", function () {
      if (s1.hidden) return;
      var n = document.getElementById("signup-name"), g = document.getElementById("signup-grade");
      if (!shown(n)) return;
      if (!n.reportValidity()) return;
      /* الصف بقى كروت مش قايمة: الحقل المخفي مش بيتحقق منه المتصفح، فبنتأكد
         إن الطالب اختار صف/مستوى أو ضغط «لسه مش متأكد» (كريم، ٢ يناير). */
      var unsure = document.getElementById("sg-unsure");
      var picked = unsure && unsure.getAttribute("data-picked") === "1";
      var msg = document.getElementById("sg-msg");
      if (!(g && String(g.value || "").length) && !picked) {
        if (msg) msg.textContent = "اختار صفك من الكروت، أو اضغط «لسه مش متأكد».";
        return;
      }
      if (msg) msg.textContent = "";
      go(2);
    });
    document.getElementById("su-back").addEventListener("click", function () { go(1); });
    f.addEventListener("reset", function () { go(1); });
    go(1);
  })();

/* رسائل التحقق بالعربي: المتصفح بيعرض رسالته الافتراضية بالإنجليزي على فورم عربي،
   والطالب بيشوفها أول حاجة لو نسي حقل. بنستبدلها برسالة عربية لكل حالة. */
(function () {
  var MSG = {
    valueMissing: "من فضلك اكمل الحقل ده.",
    typeMismatch: "اتأكد من صيغة اللي كتبته.",
    patternMismatch: "اتأكد من صيغة اللي كتبته.",
    tooShort: "كلمة المرور لازم تكون 8 أحرف على الأقل.",
    tooLong: "اللي كتبته أطول من المسموح.",
    badInput: "اتأكد من اللي كتبته.",
    rangeUnderflow: "الرقم أصغر من المسموح.",
    rangeOverflow: "الرقم أكبر من المسموح."
  };
  document.addEventListener("invalid", function (e) {
    var el = e.target;
    if (!el || !el.setCustomValidity || !el.validity) return;
    var v = el.validity, m = "";
    for (var k in MSG) { if (v[k]) { m = MSG[k]; break; } }
    if (v.valueMissing && el.type === "checkbox") m = "لازم توافق على سياسة الاشتراك قبل ما تعمل حساب.";
    el.setCustomValidity(m);
  }, true);
  function clear(e) {
    var el = e.target;
    if (el && el.setCustomValidity) el.setCustomValidity("");
  }
  document.addEventListener("input", clear, true);
  document.addEventListener("change", clear, true);
})();

/* الزرار العايم بيتشال وهو بوابة الطالب على الشاشة، عشان ما يغطيش حقول الدخول. */
(function () {
  var hub = document.getElementById("student-hub");
  if (!hub || typeof IntersectionObserver !== "function") return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      document.body.classList.toggle("hub-in-view", en.isIntersecting && en.intersectionRatio > 0.1);
    });
  }, { threshold: [0, 0.1, 0.4] });
  io.observe(hub);
})();
