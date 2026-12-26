/* Englirise: دفتر الحسابات 📒 — كارت في أدوات الصف بيعدّ أكواد الشهر:
   كام كود اتولد، كام اتفعّل، وكام لكل صف. الدخل بيفضل فاضي لحد ما سعر
   الكود يتحدد؛ مفيش أي رقم بيتخترع هنا. قراءة بس من course_codes و courses. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__abLoaded) return;
  window.__abLoaded = 1;

  var ID = "ab-card";
  var loadVersion = 0, activeUid = null, authBound = false;
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function codesCard() {
    var cards = document.querySelectorAll(".my-courses");
    for (var i = 0; i < cards.length; i++) {
      if ((cards[i].textContent || "").indexOf("أكواد تفعيل الكورسات") >= 0) return cards[i];
    }
    return null;
  }
  function monthStart() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  function monthLabel() {
    try { return monthStart().toLocaleDateString("ar-EG-u-nu-latn", { month: "long", year: "numeric" }); } catch (e) { return ""; }
  }

  function draw(card, rows, gradeOf) {
    var body = card.querySelector(".ab-body");
    if (!body) return;
    body.textContent = "";

    var made = rows.length, used = 0, perGrade = {};
    rows.forEach(function (r) {
      var g = gradeOf[r.course_id] || "غير محدد";
      perGrade[g] = perGrade[g] || { made: 0, used: 0 };
      perGrade[g].made++;
      if (r.redeemed_by) { used++; perGrade[g].used++; }
    });

    var stats = el("div", "gr-stats");
    [["أكواد الشهر", made], ["اتفعّلت", used], ["مش متاح بعد", made - used]].forEach(function (p) {
      var s = el("div", "gr-stat");
      s.appendChild(el("b", "", String(p[1])));
      s.appendChild(el("span", "", p[0]));
      stats.appendChild(s);
    });
    body.appendChild(stats);

    Object.keys(perGrade).sort().forEach(function (g) {
      var d = el("div");
      d.style.cssText = "display:flex;justify-content:space-between;gap:10px;font-size:.9rem;padding-top:6px;border-top:1px solid var(--edge,var(--navy-700))";
      d.appendChild(el("span", "", g));
      d.appendChild(el("b", "", perGrade[g].used + " مفعّل من " + perGrade[g].made));
      body.appendChild(d);
    });

    var money = el("div");
    money.style.cssText = "display:flex;justify-content:space-between;gap:10px;font-size:.9rem;padding-top:8px;border-top:1px solid var(--edge,var(--navy-700))";
    money.appendChild(el("span", "", "الدخل"));
    money.appendChild(el("b", "", "—"));
    body.appendChild(money);
    var note = el("p", "", "الدخل بيتحسب لما سعر الكود يتحدد. عدّ الأكواد جاهز، والرقم مستني سعر من مستر كريم.");
    note.style.cssText = "margin:0;font-size:.82rem;opacity:.8";
    body.appendChild(note);
  }

  function load() {
    var client = sb(), anchor = codesCard();
    if (!client || !anchor || !client.auth || !client.auth.getSession) return false;
    if (document.getElementById(ID)) return true;
    if (!authBound && client.auth.onAuthStateChange) {
      authBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeUid) return;
        activeUid = uid;
        loadVersion++;
        var old = document.getElementById(ID);
        if (old) old.remove();
        if (uid) setTimeout(load, 0);
      });
    }
    var version = ++loadVersion;
    client.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid || version !== loadVersion) return;
      var admin = await client.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
      var latest = await client.auth.getSession();
      var current = latest && latest.data && latest.data.session;
      if (version !== loadVersion || !current || !current.user || current.user.id !== uid || !admin || admin.error || !admin.data) return;
      activeUid = uid;

      var card = el("div", "my-courses");
      card.id = ID;
      card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
      card.appendChild(el("h4", "", "دفتر الحسابات 📒 — " + monthLabel()));
      var body = el("div", "ab-body");
      body.appendChild(el("p", "", "بنجهّز أرقام الشهر..."));
      card.appendChild(body);
      var freshAnchor = codesCard();
      if (!freshAnchor || document.getElementById(ID) || version !== loadVersion) return;
      if (freshAnchor.parentNode) freshAnchor.parentNode.insertBefore(card, freshAnchor.nextSibling);

      var from = monthStart().toISOString();
      var results = await Promise.all([
        client.from("course_codes").select("code,course_id,redeemed_by,created_at").gte("created_at", from),
        client.from("courses").select("id,grade")
      ]);
      var check = await client.auth.getSession();
      var latestSession = check && check.data && check.data.session;
      if (version !== loadVersion || !latestSession || !latestSession.user || latestSession.user.id !== uid) {
        if (card.parentNode) card.remove();
        return;
      }
      if (results[0] && results[0].error || results[1] && results[1].error) {
        body.textContent = "تعذر قراءة أكواد الشهر دلوقتي.";
        return;
      }
      var rows = (results[0] && results[0].data) || [];
      var courses = (results[1] && results[1].data) || [];
      var gradeOf = {};
      courses.forEach(function (c) { gradeOf[c.id] = GRADES[c.grade] || c.grade || "غير محدد"; });
      if (card.isConnected) draw(card, rows, gradeOf);
    }).catch(function () {
      if (version === loadVersion) {
        var failedCard = document.getElementById(ID);
        if (failedCard) failedCard.remove();
      }
    });
    return true;
  }

  var tries = 0;
  (function wait() {
    if (load()) return;
    if (++tries > 60) return;
    setTimeout(wait, 700);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_accounts_book); window.__mtd_accounts_book = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
