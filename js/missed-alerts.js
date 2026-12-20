/* تنبيه الأستاذ: امتحانات اتقفلت وفيها طلاب ما سلّموش.
   Read-only. It only reads published exams that have already closed, the students of that
   grade, and their results, then lists who has no submission. Nothing is written, nothing is
   sent to students, and it only ever appears inside the admin exams section. */
(function () {
  "use strict";
  if (window.__maLoaded) return;
  window.__maLoaded = 1;

  var CARD_ID = "ma-card";
  var loadVersion = 0;
  var activeUid = null;
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function fmtDate(v) {
    if (!v) return "";
    var d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" });
  }

  function render(card, groups, closedCount) {
    card.textContent = "";
    var head = el("div", "");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap";
    head.appendChild(el("strong", "", "امتحانات اتقفلت وطلاب ما سلّموهاش"));
    var total = groups.reduce(function (n, g) { return n + g.missing.length; }, 0);
    var pill = el("span", "", total ? (total + " طالب") : "تمام");
    pill.style.cssText = "font-size:.8rem;padding:3px 10px;border-radius:99px;border:1px solid currentColor;opacity:.9";
    head.appendChild(pill);
    card.appendChild(head);

    var sub = el("p", "", closedCount ? ("اتأكدنا من " + closedCount + " امتحان قفل.") : "مفيش امتحان مقفول لحد دلوقتي.");
    sub.style.cssText = "opacity:.7;font-size:.85rem;margin:6px 0 10px";
    card.appendChild(sub);

    if (!groups.length) {
      card.appendChild(el("p", "", "مفيش طالب ناقص في الامتحانات اللي اتقفلت. 👍"));
      return;
    }
    groups.forEach(function (g) {
      var row = el("div", "");
      row.style.cssText = "border-top:1px solid rgba(255,255,255,.12);padding:8px 0";
      var t = el("div", "", g.exam.title);
      t.style.cssText = "font-weight:600;font-size:.95rem";
      var meta = el("div", "", (GRADES[g.exam.grade] || g.exam.grade) + " · قفل " + fmtDate(g.exam.closes_at) + " · " + g.missing.length + " من " + g.total + " ما سلّموش");
      meta.style.cssText = "opacity:.7;font-size:.82rem;margin:2px 0 6px";
      var names = el("div", "", g.missing.slice(0, 12).join(" · ") + (g.missing.length > 12 ? " · +" + (g.missing.length - 12) : ""));
      names.style.cssText = "font-size:.88rem;line-height:1.9";
      row.append(t, meta, names);
      card.appendChild(row);
    });
  }

  async function load(card, attempt) {
    attempt = attempt || 0;
    var client = sb();
    if (!client) {
      // The page may inject this card before its Supabase client exists; wait for it.
      if (attempt < 40 && document.body.contains(card)) {
        setTimeout(function () { load(card, attempt + 1); }, 500);
      }
      return;
    }
    var version = ++loadVersion;
    var authRes = await client.auth.getSession();
    var uid = authRes && authRes.data && authRes.data.session && authRes.data.session.user && authRes.data.session.user.id;
    if (!uid || version !== loadVersion || !document.body.contains(card)) { card.textContent = ""; return; }
    activeUid = uid;
    card.textContent = "";
    card.appendChild(el("p", "", "بنجهّز التنبيه…"));
    var nowIso = new Date().toISOString();
    var examsRes = await client.from("exams")
      .select("id, title, grade, closes_at, published")
      .eq("published", true)
      .not("closes_at", "is", null)
      .lt("closes_at", nowIso)
      .order("closes_at", { ascending: false })
      .limit(60);
    var afterExams = await client.auth.getSession();
    var afterExamsUid = afterExams && afterExams.data && afterExams.data.session && afterExams.data.session.user && afterExams.data.session.user.id;
    if (version !== loadVersion || afterExamsUid !== uid || !document.body.contains(card)) return;
    if (examsRes.error) {
      card.textContent = "";
      card.appendChild(el("p", "", "تعذر تحميل الامتحانات: " + examsRes.error.message));
      return;
    }
    var exams = examsRes.data || [];
    if (!exams.length) return render(card, [], 0);
    var grades = exams.map(function (e) { return e.grade; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var results = await Promise.all([
      client.from("profiles").select("id, full_name, grade, approved").in("grade", grades),
      client.from("admins").select("user_id"),
      client.from("exam_results").select("exam_id, user_id").in("exam_id", exams.map(function (e) { return e.id; }))
    ]);
    var profRes = results[0], admRes = results[1], resRes = results[2];
    var afterDetails = await client.auth.getSession();
    var afterDetailsUid = afterDetails && afterDetails.data && afterDetails.data.session && afterDetails.data.session.user && afterDetails.data.session.user.id;
    if (version !== loadVersion || afterDetailsUid !== uid || !document.body.contains(card)) return;
    if (profRes.error || admRes.error || resRes.error) {
      card.textContent = "";
      card.appendChild(el("p", "", "تعذر تحميل بيانات الطلاب: " + ((profRes.error || admRes.error || resRes.error).message)));
      return;
    }
    var adminIds = {};
    (admRes.data || []).forEach(function (a) { adminIds[a.user_id] = 1; });
    var submitted = {};
    (resRes.data || []).forEach(function (r) { submitted[r.exam_id + "|" + r.user_id] = 1; });
    var students = (profRes.data || []).filter(function (p) { return !adminIds[p.id]; });
    var groups = [];
    exams.forEach(function (exam) {
      var inGrade = students.filter(function (p) { return p.grade === exam.grade; });
      var missing = inGrade.filter(function (p) { return !submitted[exam.id + "|" + p.id]; })
        .map(function (p) { return p.full_name || "طالب"; });
      if (missing.length) groups.push({ exam: exam, missing: missing, total: inGrade.length });
    });
    render(card, groups, exams.length);
  }

  function hook() {
    var list = document.getElementById("exam-admin-list");
    if (!list) return false;
    if (document.getElementById(CARD_ID)) return true;
    var card = el("section", "exam-admin-card");
    card.id = CARD_ID;
    card.style.cssText = "display:block;margin:0 0 12px";
    list.insertAdjacentElement("beforebegin", card);
    load(card);
    return true;
  }

  function start() {
    /* Was a 500ms timer for up to 240 rounds. hook() returns true when it is
       done, so stop the watcher then; otherwise it runs on DOM changes only. */
    var stop = null;
    var runHook = function () { if (hook() && stop) { stop(); stop = null; } };
    if (window.engOnChange) stop = window.engOnChange(runHook, { debounce: 200 }); else runHook();
  }

  function watchAuth() {
    var client = sb();
    if (!client || !client.auth || !client.auth.onAuthStateChange) return false;
    client.auth.onAuthStateChange(function (_event, session) {
      var nextUid = session && session.user ? session.user.id : null;
      if (nextUid === activeUid) return;
      activeUid = nextUid;
      loadVersion++;
      var card = document.getElementById(CARD_ID);
      if (card) {
        card.textContent = "";
        if (nextUid) load(card);
      }
    });
    return true;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  var authTries = 0;
  var authTimer = setInterval(function () {
    authTries++;
    if (watchAuth() || authTries >= 40) clearInterval(authTimer);
  }, 500);
})();
