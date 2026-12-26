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

/* ===== صوت واحد بس في نفس الوقت =====
   كريم: لو مقطع شغال وفتحت/شغّلت مقطع تاني، الأول يقف والتاني هو اللي يشتغل.
   المصدر واحد (متغير واحد فيه العنصر الشغال)، والاعتماد على حدث play نفسه
   بـcapture — يعني حتى لو الطالب شغّل من كنترول المتصفح أو من مشغّل تاني
   جوه الصفحة، الصوت القديم بيقف برضه. الملف ده متحمّل في كل الصفحات تقريبًا،
   فالقاعدة واحدة في كل مشغّلات المنصة. */
(function () {
  if (window.__engAudioOne) return;
  window.__engAudioOne = true;
  var playing = null;

  function stop(el) {
    if (!el || el === playing) return;
    try { el.pause(); } catch (e) {}
    try { if (!el.ended) el.currentTime = 0; } catch (e) {}
  }

  /* playExclusive: تتنادى قبل أي تشغيل من كود المنصة */
  window.playExclusive = function (el) {
    if (!el) return null;
    if (playing && playing !== el) stop(playing);
    playing = el;
    try {
      var p = el.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {}
    return el;
  };

  /* الحارس الأساسي: بنلفّ play() نفسها على مستوى الصفحة كلها، فأي تشغيل —
     من كود المنصة، من كنترول المتصفح، من أي مشغّل تاني — بيعدّي من هنا.
     ده أضمن من الاعتماد على حدث play لوحده (الحدث مش بيتضمن إن الكود بتاعنا
     هو اللي بدأ التشغيل، وممكن يتوه لو العنصر في سياق تاني). */
  try {
    var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
    if (proto && !proto.__engOneWrapped) {
      var origPlay = proto.play;
      proto.play = function () {
        if (playing && playing !== this) stop(playing);
        playing = this;
        return origPlay.apply(this, arguments);
      };
      proto.__engOneWrapped = true;
    }
  } catch (e) {}

  /* وأي تشغيل من أي مكان (زرار المنصة، كنترول المتصفح، مشغّل تاني) بيوقف اللي قبله */
  document.addEventListener("play", function (e) {
    var t = e.target;
    if (!t || (t.tagName !== "AUDIO" && t.tagName !== "VIDEO")) return;
    if (playing && playing !== t) stop(playing);
    playing = t;
  }, true);

  /* لو العنصر خلص أو اتوقف، منسيبش إشارة لعنصر مش شغال */
  document.addEventListener("ended", function (e) {
    if (e.target === playing) playing = null;
  }, true);
  document.addEventListener("pause", function (e) {
    if (e.target === playing) playing = null;
  }, true);

  /* حارس ثالث بيدور كل نص ثانية: لو لقى أكتر من عنصر شغال، بيسيب اللي بدأ
     آخر واحد ويوقف الباقي. ده مش بيعتمد على أي حدث ولا على أي مشغّل معيّن —
     شغال حتى لو الصوت جاي من كنترول المتصفح أو من كود مش بيستخدم الدالة. */
  var lastStart = null;
  document.addEventListener("play", function (e) {
    var t = e.target;
    if (t && (t.tagName === "AUDIO" || t.tagName === "VIDEO")) lastStart = t;
  }, true);
  setInterval(function () {
    var list = document.getElementsByTagName("audio"), live = [], i, el;
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (!el.paused && !el.ended && el.currentTime > 0.05) live.push(el);
    }
    if (live.length < 2) return;
    /* اللي بدأ آخر واحد: العنصر المسجّل من حدث play، وإلا الأقل وقت تشغيل */
    var keep = (lastStart && live.indexOf(lastStart) > -1) ? lastStart : live[0];
    if (!(lastStart && live.indexOf(lastStart) > -1)) {
      keep = live.reduce(function (a, b) { return b.currentTime < a.currentTime ? b : a; }, live[0]);
    }
    live.forEach(function (x) {
      if (x === keep) return;
      try { x.pause(); } catch (e) {}
      try { if (!x.ended) x.currentTime = 0; } catch (e) {}
    });
  }, 600);
})();
