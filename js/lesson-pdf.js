/* Englirise: «ملزمة الدرس (PDF)» — زر تحميل ظاهر للطالب في صفحة الدرس.
   Read-only: بيقرأ lesson_files للدرس المفتوح بس، وبيعمل رابط تحميل موقّع لمدة 5 دقايق
   وقت ما الطالب يدوس. مفيش كتابة ولا إرسال. ملفات الوورد والبوربوينت مش بتظهر هنا.
   ولو صفّ الطالب مش متسجّل أو مش مطابق لصف الدرس، بتظهر رسالة صغيرة بتقول له يظبّط صفّه
   (قاعدة الوصول نفسها ما اتغيّرتش: الصف لسه لازم يطابق). */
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
    var g = document.getElementById("lpdf-grade-card");
    if (g && g.parentNode) g.parentNode.removeChild(g);
  }

  function build(client, lid, rows) {
    var stale = document.getElementById("lpdf-grade-card");
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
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

  /* لو مفيش ملفات للدرس، نشوف السبب: صفّ الطالب مش متسجّل أو مش مطابق لصف الكورس.
     ساعتها بنقول له يظبّط صفّه بدل ما الصفحة تفضل فاضية من غير تفسير. */
  function gradePrompt(client, lid) {
    client.auth.getUser().then(function (u) {
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) return;
      client.from("profiles").select("grade").eq("id", uid).maybeSingle().then(function (pr) {
        var myGrade = (pr && pr.data && pr.data.grade) || "";
        client.from("lessons").select("course_id").eq("id", lid).maybeSingle().then(function (lr) {
          var courseId = (lr && lr.data && lr.data.course_id) || "";
          if (!courseId) return;
          client.from("courses").select("grade").eq("id", courseId).maybeSingle().then(function (cr) {
            var courseGrade = (cr && cr.data && cr.data.grade) || "";
            if (!courseGrade || myGrade === courseGrade) return;
            if (lessonId() !== lid) return;
            if (document.getElementById("lpdf-grade-card")) return;
            var c = el("section", null, "display:grid;gap:10px;margin:0 0 16px;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:14px;background:var(--panel,#0f1b25)");
            c.id = "lpdf-grade-card";
            c.appendChild(el("b", myGrade ? "الدرس ده مش لصفّك 📚" : "صفّك مش متسجّل على حسابك 📚", "font-size:1.02rem"));
            c.appendChild(el("p", myGrade
              ? "الدروس والمذكرات بتظهر لصفّك بس. لو صفّك اتغيّر، كلّم مستر كريم يعدّله على حسابك، وبعدها هتلاقي الدرس والمذكرة هنا."
              : "لسه مفيش صف متسجّل على حسابك، عشان كده الدروس والمذكرات مش ظاهرة. كلّم مستر كريم يحدّد صفّك على حسابك، وبعدها هتلاقي الدرس والمذكرة هنا.", "margin:0;font-size:.86rem;opacity:.92"));
            var b = el("button", "بياناتي وإعدادات الحساب", "font:700 .9rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:10px 14px;border-radius:12px;border:1px solid var(--edge,#2a3a48);background:transparent;color:inherit;cursor:pointer;justify-self:start");
            b.type = "button";
            b.addEventListener("click", function () {
              var acc = document.getElementById("account-card");
              if (acc) {
                acc.setAttribute("open", "open");
                acc.scrollIntoView({ behavior: "smooth", block: "center" });
              } else {
                location.hash = "#more";
              }
            });
            c.appendChild(b);
            var h = host();
            h.insertBefore(c, h.firstChild);
          });
        });
      });
    }).catch(function () {});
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
      if (!rows.length) { try { gradePrompt(client, lid); } catch (e) {} return; }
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
