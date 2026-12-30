/* v996: «متابعة» في تمارين الاستماع (بناء الجملة/الإملاء/الاختيار) كانت زرار ميت:
   بيظهر بعد الإجابة الصح ومفيش أي handler مربوط بيه، فالتمرين مش بيتقدّم.
   بنمسك الضغطة هنا (capture) وننقل للتمرين اللي بعده، ولو مفيش للخطوة الجاية. */
(function () {
  if (window.__lsmGoFix) return;
  window.__lsmGoFix = true;
  document.addEventListener("click", function (ev) {
    var t = ev.target;
    var b = t && t.closest ? t.closest(".lsm-go") : null;
    if (!b) return;
    ev.preventDefault();
    var wrap = b.closest(".lsm") || b.parentElement;
    var nx = wrap ? wrap.nextElementSibling : null;
    while (nx && !(nx.classList && nx.classList.contains("lsm"))) nx = nx.nextElementSibling;
    if (nx) {
      try { nx.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
      return;
    }
    var nb = document.querySelector(".lp-stepper .lp-next");
    if (nb && !nb.disabled) { nb.click(); return; }
    try { b.scrollIntoView({ behavior: "smooth", block: "end" }); } catch (e) {}
  }, true);
})();
