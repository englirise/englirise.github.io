/* أرقام الواجهة كلها عربية-هندية (0123456789) زي شريط إحصائيات الكورس.
   بيمشي على نص الصفحة بعد ما تترسم وبيتابع أي محتوى جديد.
   بيسيب الأرقام الإنجليزي زي ما هي في: الكود، الخانات اللي المستخدم بيكتب فيها،
   أي حاجة معلّمة lang="en" أو dir="ltr"، وعناوين الدروس الإنجليزية (.eg-t2)،
   والإيميلات — عشان ما يتلخبطش نص إنجليزي أو رقم بنكتبه في فورم. */
(function () {
  "use strict";
  var AR = "0123456789";
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, NOSCRIPT: 1 };
  function skip(el) {
    while (el && el.nodeType === 1) {
      if (SKIP_TAGS[el.tagName]) return true;
      var lang = el.getAttribute && el.getAttribute("lang");
      if (lang && /^en/i.test(lang)) return true;
      if (el.getAttribute && el.getAttribute("dir") === "ltr") return true;
      if (el.hasAttribute && (el.hasAttribute("data-no-ar") || el.hasAttribute("data-ltr"))) return true;
      var cls = (el.className && typeof el.className === "string") ? el.className : "";
      if (/(^|\s)(eg-t2|bl-word|en-only|ltr|vt-b)(\s|$)/.test(cls)) return true;
      el = el.parentElement;
    }
    return false;
  }
  /* كريم طلب كل أرقام المنصة لاتينية (123456) — فالمحوّل بقى مابيعملش حاجة.
     سايبين الملف عشان أي صفحة بتنادي window.arDigits تفضل شغالة. */
  function convert(text) { return String(text == null ? "" : text); }
  function walk(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n, list = [];
    while ((n = walker.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) {
      var node = list[i];
      if (!/[0-9]/.test(node.nodeValue)) continue;
      if (skip(node.parentElement)) continue;
      var next = convert(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    }
  }
  /* مساعد للصفحات اللي بتكتب أرقام كل ثانية (عدّادات ومؤقتات): بتحوّل النص
     عربي-هندي من الأصل بدل ما تستنى المراقب. */
  window.arDigits = function (v) { return String(v == null ? "" : v); };

  function start() {
    walk(document.body);
    if (!window.MutationObserver) return;
    var pending = false;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      /* بعد ما الصفحة تخلص ترسيم الإطار الحالي — أسرع من أي إعادة رسم بتعملها
         الصفحات، ومفيش لوب لأن النص بعد التحويل مبقى فيه أرقام إنجليزي. */
      (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
        pending = false;
        walk(document.body);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
