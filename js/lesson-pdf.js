/* Englirise: «ملزمة الدرس (PDF)» — زر تحميل ظاهر للطالب في صفحة الدرس.
   Read-only: بيقرأ lesson_files للدرس المفتوح بس، وبيعمل رابط تحميل موقّع لمدة 5 دقايق
   وقت ما الطالب يدوس. مفيش كتابة ولا إرسال. ملفات الوورد والبوربوينت مش بتظهر هنا.
   ولو صفّ الطالب مش متسجّل أو مش مطابق لصف الدرس، بتظهر رسالة صغيرة بتقول له يظبّط صفّه
   (قاعدة الوصول نفسها ما اتغيّرتش: الصف لازم يطابق). */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__lpdfLoaded) return;
  window.__lpdfLoaded = 1;

  var card = null;
  var gradeCard = null;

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
    /* تطبيع الرابط: أي صف قديم من غير بادئة storage: بيتصلّح هنا، وبعدها بنشيل
       التكرار (نفس الملف مرتين = كارت واحد) — من غير أي كتابة في الداتابيز. */
    var seen = {};
    var pdfs = [];
    rows.forEach(function (f) {
      var raw = String((f && f.url) || "").trim();
      if (!/\.pdf($|\?)/i.test(raw)) return;
      var u = raw;
      if (!/^(storage:|https?:)/i.test(u)) {
        u = /^lesson-files\//.test(u) ? "storage:" + u : "storage:lesson-files/" + u.replace(/^\/+/, "");
      }
      if (seen[u]) return;
      seen[u] = 1;
      pdfs.push({ title: (f && f.title) || "", url: u, position: (f && f.position) || 0 });
    });
    if (!pdfs.length) return;
    var c = el("section", null, "display:grid;gap:10px;margin:0 0 16px;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:14px;background:var(--panel,#0f1b25)");
    c.id = "lpdf-card";
    c.setAttribute("data-lesson", lid);
    c.appendChild(el("b", "ملزمة الدرس 📄", "font-size:1.02rem"));
    c.appendChild(el("p", "نزّل الملزمة قبل الحصة. الملف PDF وبيفتح على أي جهاز.", "margin:0;font-size:.86rem;opacity:.9"));
    pdfs.forEach(function (f) {
      var b = el("button", "⬇ " + ((f && f.title) || "ملزمة الدرس (PDF)"), "font:700 .95rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:12px 16px;border-radius:12px;border:1px solid var(--edge,var(--navy-700));background:var(--accent,#1f8f7a);color:#fff;cursor:pointer;justify-self:start");
      b.type = "button";
      b.addEventListener("click", function () {
        var u = String((f && f.url) || "");
        if (!/^storage:/.test(u)) { window.open(u, "_blank", "noopener"); return; }
        var label = b.textContent;
        b.disabled = true;
        b.textContent = "بنجهّز الملف...";
        var path = u.replace("storage:lesson-files/", "");
        var ask = window.engSignedUrl
          ? window.engSignedUrl(client, "lesson-files", path, 300, { download: true })
          : client.storage.from("lesson-files").createSignedUrl(path, 300, { download: true }).then(function (s) { return s && s.data ? s.data.signedUrl : null; }, function () { return null; });
        ask.then(function (url) {
          b.disabled = false;
          b.textContent = label;
          if (url) { window.location.href = url; }
          else { b.textContent = "الملف مش متاح دلوقتي، جرّب تاني بعد شوية"; }
        });
      });
      c.appendChild(b);
    });
    var h = host();
    h.insertBefore(c, h.firstChild);
    card = c;
  }

  /* لو مفيش ملفات ظاهرة للطالب، نشوف السبب: صفّه مش متسجّل أصلًا، أو مش مطابق
     لصف الصفحة اللي فاتحها. بنقرا صفّه من بروفايله هو (مسموح له)، وبنقارنه بصف
     الرابط، عشان ما نعتمدش على قراءة جدول الدروس اللي قاعدة الوصول بتمنعها.
     قاعدة الوصول نفسها ما اتغيّرتش: الصف لازم يطابق. */
  function gradePrompt(client, lid) {
    /* الأدمن بيفتح صفوف مش صفه عشان يراجع شغله، فالتنبيه ده كان بيقابله كل مرة. */
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin && window.EnglirisePerm.isAdmin()) return; } catch (e) {}
    client.auth.getUser().then(function (u) {
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) return;
      client.from("profiles").select("grade").eq("id", uid).maybeSingle().then(function (pr) {
        var myGrade = (pr && pr.data && pr.data.grade) || "";
        var urlGrade = "";
        try { urlGrade = new URLSearchParams(location.search).get("grade") || ""; } catch (e) {}
        var mismatch = myGrade && urlGrade && myGrade !== urlGrade;
        if (myGrade && !mismatch) return;
        if (lessonId() !== lid) return;
        if (document.getElementById("lpdf-grade-card")) return;
        var c = el("section", null, "display:grid;gap:10px;margin:0 0 16px;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:14px;background:var(--panel,#0f1b25)");
        c.id = "lpdf-grade-card";
        c.appendChild(el("b", mismatch ? "الدرس ده مش لصفّك 📚" : "صفّك مش متسجّل على حسابك 📚", "font-size:1.02rem"));
        c.appendChild(el("p", mismatch
          ? "الدروس والمذكرات بتظهر لصفّك بس. لو صفّك اتغيّر، كلّم مستر كريم يعدّله على حسابك، وبعدها هتلاقي الدرس والمذكرة هنا."
          : "مفيش صف متسجّل على حسابك، عشان كده الدروس والمذكرات مش ظاهرة. كلّم مستر كريم يحدّد صفّك على حسابك، وبعدها هتلاقي الدرس والمذكرة هنا.", "margin:0;font-size:.86rem;opacity:.92"));
        var b = el("button", "بياناتي وإعدادات الحساب", "font:700 .9rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:10px 14px;border-radius:12px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer;justify-self:start");
        b.type = "button";
        b.addEventListener("click", function () {
          var acc = document.getElementById("account-card");
          if (acc) { acc.setAttribute("open", "open"); acc.scrollIntoView({ behavior: "smooth", block: "center" }); }
          else { location.hash = "#more"; }
        });
        c.appendChild(b);
        var h = host();
        h.insertBefore(c, h.firstChild);
        gradeCard = c;
      }).catch(function () {});
    }).catch(function () {});
  }

  function sync() {
    var lid = lessonId();
    if (!lid) { if (card) drop(); return; }
    /* الصفحة بتعيد رسم المحتوى، فالكرت ممكن يتشال من غير ما نلاحظ. نرجّعه بدل ما نستسلم. */
    if (card && !document.contains(card)) { var h1 = host(); h1.insertBefore(card, h1.firstChild); }
    if (gradeCard && !document.contains(gradeCard)) { var h2 = host(); h2.insertBefore(gradeCard, h2.firstChild); }
    if (card && document.contains(card) && card.getAttribute("data-lesson") === lid) return;
    if (card && !document.contains(card)) card = null;
    var tries = window.__lpdfTries || (window.__lpdfTries = {});
    if ((tries[lid] || 0) >= 30) return;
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
    window.addEventListener("hashchange", function () { window.__lpdfTries = {}; gradeCard = null; setTimeout(sync, 150); });
    if (window.engOnChange) window.engOnChange(function () { hook(); sync(); }); else { hook(); sync(); }
    setTimeout(sync, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
