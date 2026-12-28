/* Englirise: وضع البيانات الأقل — low-data mode for a student on a small bundle.
   OFF by default. A student who never turns it on sees exactly the same page as before.
   When ON:
     - the lesson video waits for a tap and then loads at a lower quality,
     - the lesson's PDF files get a one-tap download row so they can be studied offline.
   No database writes, no new tables. Reads lesson_files only while the mode is on. */
(function () {
  "use strict";
  var KEY = "engl-data-saver";
  var on = false;
  try { on = localStorage.getItem(KEY) === "1"; } catch (e) {}
  var path = location.pathname;
  if (!/course\.html$/.test(path)) return;

  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    try { if (typeof client !== "undefined" && client && client.from) return client; } catch (e) {}
    return null;
  }
  function ytIdOf(src) { var m = String(src || "").match(/embed\/([\w-]{11})/); return m ? m[1] : ""; }
  function savedPos(id) {
    try { var s = JSON.parse(localStorage.getItem("ytpos-" + id) || "null"); return s && s.t > 15 ? Math.floor(s.t) : 0; } catch (e) { return 0; }
  }
  function lessonId() { var h = location.hash || ""; return h.indexOf("#l-") === 0 ? h.slice(3) : ""; }

  /* ---------- الزرار: «توفير النت» باين بنفسه ----------
     أيقونة لوحدها مكانتش مفهومة، فبقى زرار صغير مكتوب عليه «توفير النت»
     وبيلوّن تركوازي لما يشتغل، وجنبه كلمة «شغال». أول مرة يتفتح بيطلع شيت
     شرح قصير بالعربي. نفس الشكل في كل صفحة فيها الزرار. */
  var INTRO_KEY = "engl-ds-intro";
  var pill = null;
  var toastEl = null;

  function injectCss() {
    if (document.getElementById("ds-css")) return;
    var st = document.createElement("style");
    st.id = "ds-css";
    st.textContent =
      ".ds-btn{display:inline-flex;align-items:center;gap:6px;min-height:38px;height:38px;padding:0 12px;" +
      "border-radius:999px;border:1px solid var(--edge,var(--line,#E5EEF4));background:var(--panel,#fff);" +
      "color:var(--ink,#0E2130);font:700 12px/1 Cairo,Tahoma,system-ui,sans-serif;cursor:pointer;" +
      "-webkit-tap-highlight-color:transparent;white-space:nowrap}" +
      ".ds-btn .ds-i{font-size:15px;line-height:1;transform:translateY(-1px)}" +
      ".ds-btn .ds-on{font-style:normal;font-size:10.5px;font-weight:800;color:#0A93A6;" +
      "background:rgba(18,200,220,.14);border-radius:999px;padding:2px 6px;margin-inline-start:2px}" +
      ".ds-btn .ds-off{font-style:normal;font-size:10.5px;font-weight:800;color:#6C7F8D;" +
      "background:rgba(108,127,141,.14);border-radius:999px;padding:2px 6px;margin-inline-start:2px}" +
      "html[data-theme=dark] .ds-btn .ds-off{color:#9BB0C2;background:rgba(155,176,194,.16)}" +
      ".ds-btn.is-on{border-color:rgba(18,200,220,.55);background:rgba(18,200,220,.12);color:#0A93A6}" +
      "html[data-theme=dark] .ds-btn{background:#10283D;border-color:#1B3448;color:#F2F7FB}" +
      "html[data-theme=dark] .ds-btn.is-on{background:rgba(18,200,220,.16);color:#12C8DC}" +
      "@media(max-width:430px){.ds-btn{font-size:11px;padding:0 10px;gap:5px}}" +
      ".ds-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 14px 0;" +
      "max-width:1100px;margin:0 auto;box-sizing:border-box;direction:inherit}" +
      ".ds-note{font:600 11.5px/1.5 Cairo,Tahoma,system-ui,sans-serif;color:#6C7F8D;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      "html[data-theme=dark] .ds-note{color:#9BB0C2}" +
      "@media(max-width:430px){.ds-row{padding:8px 12px 0;gap:6px}.ds-note{font-size:11px}}" +
      ".ds-back{position:fixed;inset:0;z-index:2147482000;background:rgba(6,16,26,.55);" +
      "display:flex;align-items:flex-end;justify-content:center;padding:0;backdrop-filter:blur(2px)}" +
      ".ds-sheet{width:min(460px,100%);background:var(--panel,#fff);color:var(--ink,#0E2130);" +
      "border-radius:22px 22px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom,0px));" +
      "box-shadow:0 -12px 40px rgba(0,0,0,.28);font-family:Cairo,Tahoma,system-ui,sans-serif;direction:rtl;text-align:right}" +
      "html[data-theme=dark] .ds-sheet{background:#10283D;color:#F2F7FB}" +
      ".ds-sheet h3{margin:0 0 10px;font-size:1.05rem;font-weight:800}" +
      ".ds-sheet ul{margin:0 0 16px;padding-inline-start:18px;display:grid;gap:8px}" +
      ".ds-sheet li{font-size:.9rem;line-height:1.7;color:#5A7183}" +
      "html[data-theme=dark] .ds-sheet li{color:#9BB0C2}" +
      ".ds-sheet button{width:100%;min-height:50px;border-radius:14px;border:0;background:#0A93A6;" +
      "color:#fff;font:800 .95rem/1 Cairo,Tahoma,sans-serif;cursor:pointer}" +
      ".ds-toast{position:fixed;inset-inline:0;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:2147482001;" +
      "display:flex;justify-content:center;pointer-events:none;opacity:0;transition:opacity .2s ease}" +
      ".ds-toast.show{opacity:1}" +
      ".ds-toast span{background:rgba(6,16,26,.9);color:#fff;font:700 .82rem/1.4 Cairo,Tahoma,sans-serif;" +
      "padding:10px 16px;border-radius:999px;box-shadow:0 8px 22px rgba(0,0,0,.3)}";
    document.head.appendChild(st);
  }

  function label() {
    var en = document.documentElement.lang === "en";
    return en ? "Data saver" : "توفير النت";
  }
  function stateWord() {
    var en = document.documentElement.lang === "en";
    if (on) return en ? "on" : "شغال";
    return en ? "off" : "مقفول";
  }

  function paint() {
    if (!pill) return;
    var hint = on
      ? "توفير النت شغال: الفيديو بيشتغل لما تدوس عليه بجودة أقل، والملفات بتتحمّل مرة واحدة."
      : "شغّله لو باقتك صغيرة: فيديو أخف وملفات تتحمّل بضغطة.";
    pill.setAttribute("aria-pressed", on ? "true" : "false");
    pill.setAttribute("aria-label", label() + (on ? " — شغال" : " — مقفول") + ". " + hint);
    pill.title = label() + " — " + hint;
    pill.classList.toggle("is-on", on);
    pill.replaceChildren();
    var ic = el("span", "⤓", "");
    ic.className = "ds-i";
    var tx = el("span", label(), "");
    tx.className = "ds-t";
    pill.append(ic, tx);
    var word = stateWord();
    if (word) {
      var sw = el("i", word, "");
      sw.className = on ? "ds-on" : "ds-off";
      pill.appendChild(sw);
    }
  }

  function toast(msg) {
    if (!toastEl) {
      toastEl = el("div", null, "");
      toastEl.className = "ds-toast";
      var sp = el("span", "", "");
      toastEl.appendChild(sp);
      document.body.appendChild(toastEl);
      toastEl._sp = sp;
    }
    toastEl._sp.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }

  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {}
    paint();
    if (typeof window.route === "function") { try { window.route(); } catch (e) {} }
  }

  function seenIntro() {
    try { return localStorage.getItem(INTRO_KEY) === "1"; } catch (e) { return false; }
  }

  /* الجولة التعريفية (js/onboarding.js) بتيجي الأول. شيت «توفير النت»
     ميفتحش وهي مفتوحة، عشان الطالب مايتلخبطش بنافذتين فوق بعض. */
  function tourOpen() { return !!document.getElementById("tour-overlay"); }
  function whenTourClosed(fn) {
    if (!tourOpen()) { fn(); return; }
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (!tourOpen()) { clearInterval(iv); fn(); }
      else if (n > 240) { clearInterval(iv); }
    }, 500);
  }

  function showIntro() {
    var back = el("div", null, "");
    back.className = "ds-back";
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.setAttribute("aria-label", "توفير النت");
    var sheet = el("div", null, "");
    sheet.className = "ds-sheet";
    var h = el("h3", "توفير النت", "");
    var lead = el("p", "مفيد لو باقتك قليلة أو النت ضعيف. الزرار ده بيقولك دايمًا شغال ولا مقفول، وتقدر تقفله في أي وقت.", "margin:0 0 12px;font-size:.85rem;line-height:1.7;color:#5A7183");
    var ul = document.createElement("ul");
    ["الفيديو مش بيتحمّل غير لما تدوس عليه.",
     "بيشتغل بجودة أقل، فبياكل من الباقة أقل.",
     "ملفات الدرس بتظهر بزرار تحميل واحد عشان تذاكر أوفلاين."].forEach(function (t) {
      var li = document.createElement("li");
      li.textContent = t;
      ul.appendChild(li);
    });
    var ok = document.createElement("button");
    ok.type = "button";
    ok.textContent = "تمام";
    function close(enable) {
      try { localStorage.setItem(INTRO_KEY, "1"); } catch (e) {}
      back.remove();
      if (enable) { setOn(true); toast("توفير النت شغال ✓"); }
    }
    ok.addEventListener("click", function () { close(true); });
    back.addEventListener("click", function (e) { if (e.target === back) close(false); });
    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape" && document.body.contains(back)) { document.removeEventListener("keydown", esc); close(false); }
    });
    sheet.append(h, lead, ul, ok);
    back.appendChild(sheet);
    document.body.appendChild(back);
    try { ok.focus(); } catch (e) {}
  }

  /* الزرار في سطر صغير تحت الهيدر، مش عايم: العايم كان بيقع فوق كروت
     الكورسات ويغطّي كلامها. السطر بيتبني مرة واحدة بره #app فمش بيتمسح
     لما الصفحة تعيد الرسم. */
  function buildPill() {
    if (pill || document.getElementById("ds-toggle")) return;
    injectCss();
    var row = el("div", null, "");
    row.id = "ds-row";
    row.className = "ds-row";
    pill = el("button", null, "");
    pill.type = "button";
    pill.id = "ds-toggle";
    pill.className = "ds-btn";
    pill.addEventListener("click", function () {
      if (!seenIntro()) { whenTourClosed(showIntro); return; }
      setOn(!on);
      toast(on ? "توفير النت شغال ✓" : "توفير النت مقفول");
    });
    var note = el("span", "فيديو أخف وملفات أوفلاين", "");
    note.className = "ds-note";
    row.appendChild(pill);
    row.appendChild(note);
    var h = document.querySelector("header");
    if (h && h.parentNode) h.parentNode.insertBefore(row, h.nextSibling);
    else document.body.insertBefore(row, document.body.firstChild);
    paint();
  }

  /* ---------- the video: tap to load, lower quality ---------- */
  function facade(frame) {
    var src = frame.getAttribute("src") || "";
    var id = ytIdOf(src);
    var wrap = el("div", null, "position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#0b1a24;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;box-sizing:border-box;text-align:center");
    wrap.className = "ds-facade";
    var title = el("p", "الفيديو مش هيتحمّل غير لما تدوس.", "margin:0;font-size:.9rem;color:#cfe8f5;line-height:1.5");
    var btn = el("button", "▶ شغّل الفيديو (جودة أقل)", "font:700 .95rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:12px 20px;border-radius:999px;border:1px solid var(--brand-500);background:#0B2230;color:var(--brand-500);cursor:pointer");
    btn.type = "button";
    var note = el("p", "بيوفر بيانات مقارنة بالتشغيل التلقائي.", "margin:0;font-size:.75rem;color:#8fb2c4");
    btn.addEventListener("click", function () {
      if (!id) return;
      var start = savedPos(lessonId() || id);
      var f = document.createElement("iframe");
      f.className = "video";
      f.title = frame.getAttribute("title") || "Lesson video";
      f.src = "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&vq=small" + (start ? "&start=" + start : "");
      f.allow = "accelerometer; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      f.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0";
      wrap.replaceChildren(f);
    });
    wrap.append(title, btn, note);
    return wrap;
  }

  /* ---------- PDF notes for offline study ---------- */
  function notesRow() {
    var box = el("section", null, "margin:14px 0 0");
    box.className = "ds-notes";
    var lid = lessonId();
    var client = sb();
    if (!lid || !client) return box;
    box.appendChild(el("h2", "ملاحظات للتحميل", "font-size:1rem;margin:0 0 8px"));
    box.appendChild(el("p", "نزّلها مرة واحدة وذاكر من غير ما تستهلك باقتك.", "margin:0 0 10px;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    var list = el("div", null, "display:flex;flex-wrap:wrap;gap:8px");
    box.appendChild(list);
    client.from("lesson_files").select("id,title,url,position").eq("lesson_id", lid).order("position").then(function (r) {
      var files = (r && r.data) || [];
      var pdfs = files.filter(function (f) { return /\.pdf($|\?)/i.test(String(f.url || "")) || /\.pdf$/i.test(String(f.title || "")); });
      if (!pdfs.length) { box.remove(); return; }
      pdfs.forEach(function (f) {
        var b = el("button", "⬇ " + (f.title || "ملف PDF"), "font:600 .9rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:10px 14px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--panel,#0f1b25);color:var(--ink,#e8f4ff);cursor:pointer");
        b.type = "button";
        b.addEventListener("click", function () {
          var u = String(f.url || "");
          if (!/^storage:/.test(u)) { window.open(u, "_blank", "noopener"); return; }
          b.disabled = true;
          b.textContent = "بنجهّز الملف...";
          var path = u.replace("storage:lesson-files/", "");
          var ask = window.engSignedUrl
            ? window.engSignedUrl(client, "lesson-files", path, 300, { download: true })
            : client.storage.from("lesson-files").createSignedUrl(path, 300, { download: true }).then(function (s) { return s && s.data ? s.data.signedUrl : null; }, function () { return null; });
          ask.then(function (url) {
            b.disabled = false;
            b.textContent = "⬇ " + (f.title || "ملف PDF");
            if (url) window.location.href = url;
            else b.textContent = "الملف مش متاح دلوقتي";
          });
        });
        list.appendChild(b);
      });
    }).catch(function () { box.remove(); });
    return box;
  }

  /* ---------- hook into the page's own renderer ---------- */
  function enhance(args) {
    if (!on) return;
    var sawVideo = false;
    for (var i = 0; i < args.length; i++) {
      var n = args[i];
      if (!n || n.nodeType !== 1) continue;
      if (n.tagName === "IFRAME" && n.classList.contains("video")) { args[i] = facade(n); sawVideo = true; }
    }
    if (sawVideo && !document.querySelector(".ds-notes")) {
      var host = document.getElementById("app") || document.body;
      var row = notesRow();
      args.push(row);
      void host;
    }
  }
  function hook() {
    if (window.__englDSHooked || typeof window.show !== "function") return;
    var orig = window.show;
    window.show = function () {
      var args = Array.prototype.slice.call(arguments);
      try { enhance(args); } catch (e) {}
      return orig.apply(this, args);
    };
    window.__englDSHooked = true;
  }

  /* In low-data mode we do not want YouTube's player assets downloaded at all,
     so the page's own "load the YouTube API" call is skipped. The start position
     is still honoured through the embed URL above. */
  var origAppend = Node.prototype.appendChild;
  document.head.appendChild = function (n) {
    try {
      if (on && n && n.tagName === "SCRIPT" && /youtube(-nocookie)?\.com\/iframe_api/.test(n.src || "")) return n;
    } catch (e) {}
    return origAppend.apply(this, arguments);
  };
  /* Belt and braces: never let the player attach to an element that is no longer
     on the page (the facade replaced it). */
  function guardYT() {
    if (!window.YT || !window.YT.Player || window.YT.__dsGuarded) return;
    var P = window.YT.Player;
    var G = function (node, opts) {
      if (!node || !node.isConnected) return { destroy: function () {}, getCurrentTime: function () { return 0; }, getDuration: function () { return 0; } };
      return new P(node, opts);
    };
    for (var k in P) { try { G[k] = P[k]; } catch (e) {} }
    G.__dsGuarded = true;
    try { window.YT.Player = G; } catch (e) {}
  }

  /* أول درس فيه فيديو: لو الطالب ما شافش شرح «توفير النت»، الشيت
     بيطلع بعد الجولة التعريفية (مش معاها)، ومرة واحدة بس لكل حساب. */
  function armLessonIntro() {
    if (seenIntro()) return;
    var fired = false;
    function maybe() {
      if (fired || seenIntro()) return;
      if (!document.querySelector("iframe.video") && !document.querySelector(".ds-facade")) return;
      fired = true;
      try { obs.disconnect(); } catch (e) {}
      whenTourClosed(function () {
        /* كان بيفتح شيت كامل بيغطي الدرس لكل زائر جديد. بقى تنبيه صغير مش بيغطي
           حاجة، وبيتسجل إنه اتشاف من أول مرة (كريم 28 ديسمبر). */
        setTimeout(function () {
          if (seenIntro()) return;
          try { localStorage.setItem(INTRO_KEY, "1"); } catch (e) {}
          toast("توفير النت شغال — الفيديو بيشتغل لما تدوس عليه، وملفات الدرس بتتحمّل مرة واحدة.");
        }, 900);
      });
    }
    var obs = new MutationObserver(maybe);
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    maybe();
    window.addEventListener("hashchange", function () { setTimeout(maybe, 1200); });
    if (window.engOnChange) { try { window.engOnChange(function () { setTimeout(maybe, 800); }); } catch (e) {} }
  }

  function start() {
    buildPill();
    hook();
    guardYT();
    armLessonIntro();
    if (window.engOnChange) window.engOnChange(guardYT); else guardYT();
    // If the lesson was already drawn before this file loaded, draw it once more
    // so the facade applies. Only happens when the mode is on.
    if (on) {
      setTimeout(function () {
        try {
          if (document.querySelector("iframe.video") && typeof window.route === "function") window.route();
        } catch (e) {}
      }, 300);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
