/* Englirise: عداد المنهج — كام درس باقي، وإمتى الامتحان الجاي.
   Read-only: reads lessons, lesson_progress and published exams. Nothing is written or sent. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__ccLoaded) return;
  window.__ccLoaded = 1;

  var ID = "cc-card";
  var built = false;
  var Q = null, Qcid = null;   /* الطلب بيتعمل مرة واحدة في الصفحة: إعادة الرسم بتستخدم نفس الإجابة */
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function host() {
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }
  function videoRoute() { return /^#l-/i.test(location.hash || ""); }
  function courseId() {
    var m = /#c-([0-9a-fA-F-]{20,})/.exec(location.hash || "");
    if (m) return m[1];
    return videoRoute() ? String(window.__lastCourseId || "") : "";
  }
  function arDate(iso) { try { return new Date(iso).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
  function line(label, value, sub) {
    var r = el("div");
    r.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
    var b = el("b", "", value); b.style.cssText = "font-size:1.15rem;line-height:1.2";
    r.appendChild(b);
    r.appendChild(el("span", "", label + (sub ? " · " + sub : "")));
    return r;
  }

  function draw(card, note, lessons, done, exams) {
    var total = lessons.length, finished = lessons.filter(function (l) { return done[l.id]; }).length;
    var left = total - finished;
    note.textContent = total ? "" : "لسه مفيش دروس متنزلة في الكورس ده.";

    if (total) {
      card.appendChild(line("باقي من المنهج", left + " درس", "خلصت " + finished + " من " + total));
      var bar = el("div");
      bar.style.cssText = "height:8px;border-radius:99px;background:var(--bg,#08131b);overflow:hidden";
      var fill = el("div");
      var p = total ? Math.round(finished / total * 100) : 0;
      fill.style.cssText = "height:100%;width:" + p + "%;background:" + (p === 100 ? "#2ecc71" : "var(--brand-500)");
      bar.appendChild(fill);
      card.appendChild(bar);
      if (left === 0) card.appendChild(el("p", "best", "خلّصت المنهج كله ✓ راجع بس اللي محتاج مراجعة."));
    }

    var now = Date.now(), soon = null;
    exams.forEach(function (e) {
      var o = e.opens_at ? Date.parse(e.opens_at) : null;
      if (o && o > now && (!soon || o < Date.parse(soon.opens_at))) soon = e;
    });
    if (soon) {
      var days = Math.floor((Date.parse(soon.opens_at) - now) / 86400000);
      card.appendChild(line("الامتحان الجاي", days > 0 ? (days + " يوم") : "أقل من يوم", (soon.title || "امتحان") + " · " + arDate(soon.opens_at)));
      if (total && left > 0 && days > 0) {
        var perDay = Math.ceil(left / days);
        card.appendChild(el("p", "best", "لو خلّصت " + perDay + " درس في اليوم، تخلص المنهج قبل الامتحان."));
      }
    } else if (total) {
      card.appendChild(el("p", "best", "مفيش امتحان مجدول دلوقتي، فخد وقتك في الدروس."));
    }
  }

  function load() {
    if (!videoRoute()) {
      var old = document.getElementById(ID);
      if (old) old.remove();
      built = false;
      return;
    }
    if (window.__engReady !== true || built) return;
    if (document.getElementById(ID)) { built = true; return; }
    var cid = courseId();
    if (!cid) return;
    var client = sb(), h = host();
    if (!client || !h || document.getElementById(ID)) return;
    built = true;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "عداد المنهج ⏳"));
    var note = el("p", "best", "بنجهّز العداد...");
    card.appendChild(note);
    h.insertBefore(card, h.firstChild);
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      cid ? client.from("lessons").select("id,title").eq("course_id", cid).limit(500) : Promise.resolve({ data: [] }),
      client.from("lesson_progress").select("lesson_id"),
      client.from("exams").select("id,title,opens_at,published").eq("published", true).limit(200)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var done = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { done[r.lesson_id] = 1; });
      draw(card, note, ((a[0] && a[0].data) || []), done, ((a[2] && a[2].data) || []));
    }, function () { note.textContent = "العداد مش متاح دلوقتي، جرّب تحديث الصفحة."; });
  }

  var tries = 0;
  var __engStarted = false;
  var __engStart = function () { if (__engStarted || !videoRoute()) return; __engStarted = true; (function wait() {
    if (!videoRoute() || window.__engNoSession) return;
    if (document.getElementById("ux-practice") || document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 400);
  })(); };
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) __engStart(); }); else __engStart();
  window.addEventListener("hashchange", function () {
    var card = document.getElementById(ID);
    if (!videoRoute()) {
      if (card) card.remove();
      built = false;
      __engStarted = false;
      return;
    }
    if (card) card.remove();
    built = false;
    __engStarted = false;
    tries = 0;
    __engStart();
  });
  try { new MutationObserver(function () {
    if (!videoRoute()) {
      var stale = document.getElementById(ID);
      if (stale) stale.remove();
      built = false;
      return;
    }
    if (document.getElementById(ID)) return;
    built = false;
    clearTimeout(window.__mtd_curriculum_countdown);
    window.__mtd_curriculum_countdown = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250);
  }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
