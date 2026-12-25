/* Englirise — مشغّل الفيديو بملء الشاشة.
   --------------------------------------------------------------------------
   كل فيديو في المنصة (فيديو درس، فيديو خطة الأسبوع، مشغّل الملف، الشورتس)
   بيتفتح على الشاشة كلها: من غير الكارت الأبيض اللي حواليه ولا الحدود، الفيديو
   بيملا المتاح، وزرار إغلاق واضح. بيشتغل في Portrait وLandscape.

   الطريقة: مابنقلش الـiframe من مكانه (النقل بيعيد تحميل الفيديو من الأول)،
   بناخد العنصر اللي حواليه ونخلّيه fixed على الشاشة كلها بكلاس واحد. عشان كده
   الفيديو بيكمّل من نفس الثانية اللي وقف عندها.

   قراءة وعرض بس: مابيكتبش أي بيانات ومابيبعتش أي حاجة. */
(function () {
  "use strict";
  if (window.__engVideoFS) return;
  window.__engVideoFS = true;

  var host = null;        // العنصر اللي بقى ملء الشاشة
  var btnClose = null;
  var titleEl = null;
  var lastFocus = null;

  function isVideoFrame(f) {
    var src = (f.getAttribute("src") || "") + " " + (f.getAttribute("data-src") || "");
    return /youtube|youtu\.be|vimeo|player\./i.test(src) || f.classList.contains("video") || f.classList.contains("id-frame");
  }

  function candidateHosts() {
    var out = [];
    var frames = document.querySelectorAll("iframe");
    for (var i = 0; i < frames.length; i++) {
      var f = frames[i];
      if (!isVideoFrame(f)) continue;
      /* الشورتس عندها مشغّل ملء الشاشة أصلًا من الـCSS */
      if (f.closest(".id-modal")) continue;
      if (f.closest(".su-fs-host")) continue;
      var h = f.parentElement;
      if (!h) continue;
      out.push(h);
    }
    return out;
  }

  function addButton(h) {
    if (!h || h.dataset.suFsBtn === "1") return;
    if (h.querySelector(":scope > .su-fs-btn")) { h.dataset.suFsBtn = "1"; return; }
    var cs = window.getComputedStyle(h);
    if (cs.position === "static") h.style.position = "relative";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "su-fs-btn";
    b.setAttribute("aria-label", "شغّل الفيديو على الشاشة كلها");
    b.title = "ملء الشاشة";
    b.textContent = "⛶";
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      open(h);
    });
    h.appendChild(b);
    h.dataset.suFsBtn = "1";
  }

  function scan() {
    var list = candidateHosts();
    for (var i = 0; i < list.length; i++) addButton(list[i]);
  }

  function open(h) {
    if (host || !h) return;
    host = h;
    lastFocus = document.activeElement;
    h.classList.add("su-fs-host");

    titleEl = document.createElement("div");
    titleEl.className = "su-fs-title";
    var f = h.querySelector("iframe");
    titleEl.textContent = (f && f.getAttribute("title")) || "";
    if (!titleEl.textContent) titleEl.style.display = "none";

    btnClose = document.createElement("button");
    btnClose.type = "button";
    btnClose.className = "su-fs-close";
    btnClose.setAttribute("aria-label", "اقفل الفيديو");
    btnClose.textContent = "✕";
    btnClose.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      close();
    });

    document.body.appendChild(titleEl);
    document.body.appendChild(btnClose);
    document.documentElement.classList.add("su-fs-open");
    document.body.classList.add("su-fs-open");
    try { btnClose.focus(); } catch (e) {}
  }

  function close() {
    if (!host) return;
    host.classList.remove("su-fs-host");
    host = null;
    if (btnClose) { btnClose.remove(); btnClose = null; }
    if (titleEl) { titleEl.remove(); titleEl = null; }
    document.documentElement.classList.remove("su-fs-open");
    document.body.classList.remove("su-fs-open");
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    lastFocus = null;
    scan();
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && host) { e.preventDefault(); close(); }
  });

  /* لو الصفحة اتغيّرت (تاب تاني، درس تاني) بنقفل ونعيد الفحص.
     مهم: طول ما المشغّل مفتوح مابنقفلوش على أي تغيير في الصفحة — هو نفسه
     بيضيف زرار الإغلاق والعنوان، فكان بيقفل نفسه بعد أقل من ثانية من الفتح.
     بنقفل بس لو العنصر اللي كان ملء الشاشة اتشال من الصفحة. */
  var pending = null;
  function schedule() {
    if (pending) return;
    pending = setTimeout(function () {
      pending = null;
      if (host) { if (!host.isConnected) close(); return; }
      scan();
    }, 250);
  }

  function start() {
    scan();
    try {
      var mo = new MutationObserver(schedule);
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    window.addEventListener("orientationchange", function () {
      /* المتصفح بيعيد حساب الأبعاد لوحده؛ الإغلاق مش مطلوب */
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.engVideoFullscreen = open;
})();
