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
  if (!(/course\.html$/.test(path) || /index\.html$/.test(path) || /\/$/.test(path))) return;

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

  /* ---------- the toggle ---------- */
  var pill = null;
  function paint() {
    if (!pill) return;
    var en = document.documentElement.lang === "en";
    var label = en ? (on ? "Data saver ✓" : "Data saver") : (on ? "بيانات أقل ✓" : "بيانات أقل");
    var hint = on ? "وضع البيانات الأقل شغال: الفيديو بيشتغل لما تدوس عليه بجودة أقل، والملفات بتتحمّل مرة واحدة." : "شغّله لو باقتك صغيرة: فيديو أخف وملاحظات للتحميل.";
    pill.setAttribute("aria-pressed", on ? "true" : "false");
    pill.title = label + " — " + hint;
    if (pill.classList.contains("ds-ico")) {
      pill.setAttribute("aria-label", label);
      pill.textContent = "⤓";
      pill.style.color = on ? "var(--brand-500)" : "var(--ink,#e8f4ff)";
      pill.style.borderColor = on ? "rgba(18,200,220,.55)" : "var(--edge,var(--navy-700))";
      pill.style.background = on ? "rgba(18,200,220,.16)" : "var(--panel,#0f1b25)";
      return;
    }
    pill.textContent = label;
  }
  /* The "data saver" pill and the admin "grade tools" pill share the same corner,
     so the pill steps up whenever the admin pill is on the page. */
  function placePill() {
    if (!pill) return;
    var hasFab = !!document.querySelector(".ag-fab");
    pill.style.bottom = "calc(env(safe-area-inset-bottom,0px) + " + (hasFab ? 78 : 16) + "px)";
  }
  /* The toggle lives in the header next to the theme and notification buttons,
     so it never floats over the lesson cards. Falls back to the old floating
     pill only on a page without a header. */
  function headerHost() {
    var h = document.querySelector("header");
    if (!h) return null;
    var box = h.querySelector(":scope > div");
    return box || h;
  }
  function buildPill() {
    if (pill || document.getElementById("ds-toggle")) return;
    var host = headerHost();
    pill = el("button", null, host
      ? "position:static;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;border:1px solid var(--edge,var(--navy-700));background:var(--panel,#0f1b25);color:var(--ink,#e8f4ff);font:700 16px/1 system-ui,'Segoe UI',Tahoma,sans-serif;cursor:pointer;padding:0"
      : "position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:58;font:700 12px/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:9px 13px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:var(--panel,#0f1b25);color:var(--ink,#e8f4ff);box-shadow:0 6px 18px rgba(0,0,0,.32);cursor:pointer;max-width:46vw");
    pill.type = "button";
    pill.id = "ds-toggle";
    if (host) pill.className = "ds-ico";
    pill.addEventListener("click", function () {
      on = !on;
      try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {}
      paint();
      if (typeof window.route === "function") { try { window.route(); } catch (e) {} }
    });
    paint();
    if (host) {
      host.insertBefore(pill, host.firstChild);
      return;
    }
    document.body.appendChild(pill);
    placePill();
    [500, 1500, 3500, 8000].forEach(function (ms) { setTimeout(placePill, ms); });
    try { new MutationObserver(placePill).observe(document.body, { childList: true }); } catch (e) {}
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

  function start() {
    buildPill();
    hook();
    guardYT();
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
