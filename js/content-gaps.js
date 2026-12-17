/* Englirise: خريطة النواقص — للأستاذ بس. كل درس ناقصه إيه: فيديو، ملفات، ولا أسئلة.
   Read-only: بيقرأ lessons و lesson_files و lesson_quiz_questions وبس. مفيش كتابة ولا إرسال. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__cgLoaded) return;
  window.__cgLoaded = 1;

  var ID = "cg-card";
  var Q = null, Qcid = null;   /* الطلب بيتعمل مرة واحدة في الصفحة: إعادة الرسم بتستخدم نفس الإجابة */
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function isAdm() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    return !!(P && P.isAdmin());
  }
  function courseId() {
    var m = /#c-([0-9a-fA-F-]{20,})/.exec(location.hash || "");
    return m ? m[1] : "";
  }
  function host() {
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }

  function draw(card, note, lessons, files, quiz) {
    if (!lessons.length) { note.textContent = "افتح كورس الأول عشان تشوف النواقص."; return; }
    // Only judge "files" if the teacher actually uses lesson_files; an empty table
    // would otherwise mark every lesson as incomplete.
    var filesInUse = Object.keys(files).length > 0;
    var rows = lessons.map(function (l) {
      var gaps = [];
      if (l.has_video === false) gaps.push("فيديو");
      if (filesInUse && !files[l.id]) gaps.push("ملفات");
      if (!quiz[l.id]) gaps.push("أسئلة");
      return { l: l, gaps: gaps };
    });
    var withGaps = rows.filter(function (r) { return r.gaps.length; });
    note.textContent = withGaps.length
      ? (withGaps.length + " من " + lessons.length + " درس فيهم حاجة ناقصة، وفوق")
      : ("كل " + lessons.length + " درس كامل ✓");

    var wrap = el("div");
    wrap.style.cssText = "display:grid;gap:6px;font-size:.85rem";
    withGaps.slice(0, 40).forEach(function (r) {
      var line = el("div");
      line.style.cssText = "display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--edge,#22323f)";
      var name = el("span", "", (r.l.unit ? ("و" + r.l.unit + " · ") : "") + (r.l.title || "درس"));
      var tag = el("b", "", "ناقص: " + r.gaps.join(" + "));
      tag.style.cssText = "white-space:nowrap;color:" + (r.gaps.length > 1 ? "#e74c3c" : "var(--brand-500)");
      line.appendChild(name); line.appendChild(tag);
      wrap.appendChild(line);
    });
    card.appendChild(wrap);
    if (withGaps.length > 40) card.appendChild(el("p", "best", "بيظهر أول 40 درس بس."));
  }

  function load() {
    var client = sb(), h = host();
    if (!client || !h || !isAdm() || document.getElementById(ID)) return;
    var cid = courseId();
    if (!cid) return;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "خريطة النواقص 🧩"));
    var note = el("p", "best", "بنجهّز النواقص...");
    card.appendChild(note);
    h.insertBefore(card, h.firstChild);
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      client.from("lessons").select("id,title,unit,has_video").eq("course_id", cid).limit(500),
      client.from("lesson_files").select("lesson_id").limit(3000),
      client.from("lesson_quiz_questions").select("lesson_id").limit(5000)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var files = {}, quiz = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { files[r.lesson_id] = 1; });
      ((a[2] && a[2].data) || []).forEach(function (r) { quiz[r.lesson_id] = 1; });
      draw(card, note, ((a[0] && a[0].data) || []), files, quiz);
    }, function () { note.textContent = "مش قادر أجيب النواقص دلوقتي."; });
  }

  var tries = 0;
  (function wait() {
    if (document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_content_gaps); window.__mtd_content_gaps = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
