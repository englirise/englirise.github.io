/* Englirise: تغطية بنك الأسئلة — للأستاذ بس. بيوريك كل درس في الكورس عنده كام سؤال
   في بنك أسئلة الدرس، واللي ملوش ولا سؤال بيطلع فوق. Read-only: بيقرأ lessons
   و lesson_quiz_questions وبس. مفيش كتابة ولا إرسال. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__qcLoaded) return;
  window.__qcLoaded = 1;

  var ID = "qc-card";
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

  function draw(card, note, lessons, counts) {
    if (!lessons.length) { note.textContent = "افتح كورس الأول عشان تشوف تغطية الأسئلة."; return; }
    var rows = lessons.map(function (l) { return { l: l, n: counts[l.id] || 0 }; });
    rows.sort(function (a, b) { return a.n - b.n || (a.l.unit || 0) - (b.l.unit || 0) || String(a.l.title).localeCompare(String(b.l.title), "ar"); });
    var empty = rows.filter(function (r) { return r.n === 0; }).length;
    note.textContent = lessons.length + " درس في الكورس · " + empty + " من غير أي سؤال" + (empty ? " (فوق)" : " ✓");

    var wrap = el("div");
    wrap.style.cssText = "display:grid;gap:6px;font-size:.85rem";
    rows.slice(0, 60).forEach(function (r) {
      var line = el("div");
      line.style.cssText = "display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--edge,#22323f)";
      var name = el("span", "", (r.l.unit ? ("و" + r.l.unit + " · ") : "") + (r.l.title || "درس"));
      name.style.cssText = "opacity:" + (r.n ? ".95" : "1") + ";font-weight:" + (r.n ? "400" : "700");
      var num = el("b", "", r.n + " سؤال");
      num.style.cssText = "white-space:nowrap;color:" + (r.n === 0 ? "#e74c3c" : (r.n < 3 ? "var(--brand-500)" : "#2ecc71"));
      line.appendChild(name); line.appendChild(num);
      wrap.appendChild(line);
    });
    card.appendChild(wrap);
    if (rows.length > 60) card.appendChild(el("p", "best", "بيظهر أول 60 درس بس."));
  }

  function load() {
    var client = sb(), h = host();
    if (!client || !h || !isAdm() || document.getElementById(ID)) return;
    var cid = courseId();
    if (!cid) return;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "تغطية بنك الأسئلة 🎯"));
    var note = el("p", "best", "بنجهّز التغطية...");
    card.appendChild(note);
    h.insertBefore(card, h.firstChild);
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      client.from("lessons").select("id,title,unit,position").eq("course_id", cid).limit(500),
      client.from("lesson_quiz_questions").select("lesson_id").limit(5000)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var counts = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { counts[r.lesson_id] = (counts[r.lesson_id] || 0) + 1; });
      draw(card, note, ((a[0] && a[0].data) || []), counts);
    }, function () { note.textContent = "مش قادر أجيب الأسئلة دلوقتي."; });
  }

  var tries = 0;
  (function wait() {
    if (document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_question_coverage); window.__mtd_question_coverage = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
