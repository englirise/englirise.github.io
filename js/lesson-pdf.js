/* Englirise: «ملزمة الدرس (PDF)» — زر تحميل ظاهر للطالب في صفحة الدرس.
   Read-only: بيقرأ lesson_files للدرس المفتوح بس، وبيعمل رابط تحميل موقّع لمدة 5 دقايق
   وقت ما الطالب يدوس. مفيش كتابة ولا إرسال. ملفات الوورد والبوربوينت مش بتظهر هنا. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__lpdfLoaded) return;
  window.__lpdfLoaded = 1;

  var card = null;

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
  function lessonId() {
    var h = location.hash || "";
    return h.indexOf("#l-") === 0 ? h.slice(3) : "";
  }
  function host() {
    return document.getElementById("app") || document.body;
  }
  function drop() {
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
  }

  function build(client, lid, rows) {
    var pdfs = rows.filter(function (f) {
      return /\.pdf($|\?)/i.test(String((f && f.url) || ""));
    });
    if (!pdfs.length) return;
    var c = el("section", null, "display:grid;gap:10px;margin:0 0 16px;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:14px;background:var(--panel,#0f1b25)");
    c.id = "lpdf-card";
    c.setAttribute("data-lesson", lid);
    c.appendChild(el("b", "ملزمة الدرس 📄", "font-size:1.02rem"));
    c.appendChild(el("p", "نزّل الملزمة قبل الحصة. الملف PDF وبيفتح على أي جهاز.", "margin:0;font-size:.86rem;opacity:.9"));
    pdfs.forEach(function (f) {
      var b = el("button", "⬇ " + ((f && f.title) || "ملزمة الدرس (PDF)"), "font:700 .95rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:12px 16px;border-radius:12px;border:1px solid var(--edge,#2a3a48);background:var(--accent,#1f8f7a);color:#fff;cursor:pointer;justify-self:start");
      b.type = "button";
      b.addEventListener("click", function () {
        var u = String((f && f.url) || "");
        if (!/^storage:/.test(u)) { window.open(u, "_blank", "noopener"); return; }
        var label = b.textContent;
        b.disabled = true;
        b.textContent = "بنجهّز الملف...";
        client.storage.from("lesson-files").createSignedUrl(u.replace("storage:lesson-files/", ""), 300, { download: true }).then(function (s) {
          b.disabled = false;
          b.textContent = label;
          if (s && s.data && s.data.signedUrl) { window.location.href = s.data.signedUrl; }
          else { b.textContent = "الملف مش متاح دلوقتي، جرّب تاني بعد شوية"; }
        });
      });
      c.appendChild(b);
    });
    var h = host();
    h.insertBefore(c, h.firstChild);
    card = c;
  }

  function sync() {
    var lid = lessonId();
    if (!lid) { if (card) drop(); return; }
    if (card && document.contains(card) && card.getAttribute("data-lesson") === lid) return;
    if (card && !document.contains(card)) card = null;
    var tries = window.__lpdfTries || (window.__lpdfTries = {});
    if ((tries[lid] || 0) >= 8) return;
    tries[lid] = (tries[lid] || 0) + 1;
    var client = sb();
    if (!client) return;
    client.from("lesson_files").select("title,url,position").eq("lesson_id", lid).order("position").then(function (r) {
      if (lessonId() !== lid) return;
      var rows = (r && r.data) || [];
      if (!rows.length) return;
      try { build(client, lid, rows); } catch (e) { /* keep the page untouched on failure */ }
    }).catch(function () {});
  }

  function hook() {
    if (window.__lpdfHooked || typeof window.show !== "function") return;
    var orig = window.show;
    window.show = function () {
      var out = orig.apply(this, arguments);
      setTimeout(sync, 80);
      return out;
    };
    window.__lpdfHooked = true;
  }

  function start() {
    hook();
    window.addEventListener("hashchange", function () { window.__lpdfTries = {}; setTimeout(sync, 150); });
    setInterval(function () { hook(); sync(); }, 1500);
    setTimeout(sync, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
