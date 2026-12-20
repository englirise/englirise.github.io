/* Englirise: بطاقة «أفضل نتيجة» — أعلى درجة، أسرع امتحان، أحسن أسبوع.
   Read-only and private: it reads only the signed-in student's own rows (RLS) from
   exam_results and mock_results. Nothing is written, nothing is sent to anyone. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__pbLoaded) return;
  window.__pbLoaded = 1;

  var ID = "pb-card";
  var built = false;
  var Q = null, QUid = null, loadVersion = 0, activeUid = null, authBound = false;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function host() {
    /* كارت الأرقام مكانه جوه صفحة الكورس، مش على تاب كورساتي (كروت الصفوف بس). */
    if (!document.querySelector(".ctabs")) return null;
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }
  function pct(c, t) { return t > 0 ? Math.round(c / t * 100) : 0; }
  function arDate(iso) { try { return new Date(iso).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
  function span(seconds) {
    var m = Math.floor(seconds / 60), s = seconds % 60;
    if (m <= 0) return s + " ثانية";
    return m + " دقيقة" + (s ? (" و" + s + " ثانية") : "");
  }
  function row(label, value, sub) {
    var r = el("div");
    r.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
    var b = el("b", "", value);
    b.style.cssText = "font-size:1.15rem;line-height:1.2";
    r.appendChild(b);
    var t = el("span", "", label + (sub ? " · " + sub : ""));
    t.style.cssText = "font-size:.85rem;opacity:.9";
    r.appendChild(t);
    return r;
  }

  function weekStart(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (x.getDay() + 6) % 7; // Monday = 0
    x.setDate(x.getDate() - day);
    return x;
  }

  function draw(card, exams, mocks) {
    var note = card.querySelector(".pb-note");
    var all = [];
    exams.forEach(function (r) {
      if (r && r.total > 0) all.push({ c: r.score, t: r.total, at: r.created_at, kind: "exam" });
    });
    mocks.forEach(function (r) {
      if (r && r.total > 0) all.push({ c: r.correct, t: r.total, at: r.created_at, kind: "mock" });
    });
    if (!all.length) {
      note.textContent = "لسه مفيش امتحانات على حسابك. أول امتحان تخلصه هتلاقي هنا أعلى درجة، أسرع امتحان، وأحسن أسبوع ليك.";
      return;
    }
    note.textContent = "أرقامك انت بس، محدش غيرك بيشوفها.";

    var best = all.reduce(function (a, b) { return pct(b.c, b.t) > pct(a.c, a.t) ? b : a; });
    card.appendChild(row("أعلى درجة جبتها", pct(best.c, best.t) + "%",
      best.c + " من " + best.t + " · " + arDate(best.at)));

    var timed = mocks.filter(function (r) { return r && r.seconds > 0 && r.total > 0; });
    if (timed.length) {
      var fast = timed.reduce(function (a, b) { return b.seconds < a.seconds ? b : a; });
      card.appendChild(row("أسرع امتحان خلصته", span(fast.seconds),
        pct(fast.correct, fast.total) + "% · " + arDate(fast.created_at)));
    }

    var byWeek = {};
    all.forEach(function (r) {
      var k = weekStart(new Date(r.at)).getTime();
      (byWeek[k] = byWeek[k] || []).push(pct(r.c, r.t));
    });
    var weeks = Object.keys(byWeek).map(Number).sort(function (a, b) { return a - b; });
    if (weeks.length) {
      var bestWeek = null;
      weeks.forEach(function (k) {
        var arr = byWeek[k];
        var avg = arr.reduce(function (s, v) { return s + v; }, 0) / arr.length;
        if (!bestWeek || avg > bestWeek.avg) bestWeek = { k: k, avg: Math.round(avg), n: arr.length };
      });
      var from = new Date(bestWeek.k), to = new Date(bestWeek.k + 6 * 86400000);
      var label = "أحسن أسبوع";
      var sub = arDate(from.toISOString()) + " – " + arDate(to.toISOString()) + " · " + bestWeek.n + " امتحان";
      card.appendChild(row(label, bestWeek.avg + "%", sub));
      if (weeks.length > 1) {
        var prevKey = weeks[weeks.indexOf(bestWeek.k) - 1];
        if (prevKey != null) {
          var prevArr = byWeek[prevKey];
          var prevAvg = Math.round(prevArr.reduce(function (s, v) { return s + v; }, 0) / prevArr.length);
          var diff = bestWeek.avg - prevAvg;
          if (diff > 0) {
            var up = el("p", "best", "ده أحسن من الأسبوع اللي قبله بـ " + diff + " نقطة.");
            up.style.cssText = "font-size:.85rem;color:#2ecc71";
            card.appendChild(up);
          }
        }
      }
    }
  }

  function load() {
    if (window.__engReady !== true) return false;
    var client = sb(), h = host();
    if (!client || !client.auth || !client.auth.getSession || !h) return false;
    if (document.getElementById(ID)) return true;
    if (!authBound && client.auth.onAuthStateChange) {
      authBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeUid) return;
        activeUid = uid;
        loadVersion++;
        Q = null;
        QUid = null;
        built = false;
        var old = document.getElementById(ID);
        if (old) old.remove();
        if (uid) setTimeout(load, 0);
      });
    }
    var version = ++loadVersion;
    client.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid || version !== loadVersion || document.getElementById(ID)) return;
      if (activeUid !== uid) { activeUid = uid; Q = null; QUid = null; }
      var card = el("section", "card");
      card.id = ID;
      card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
      card.appendChild(el("b", "", "أفضل نتيجة ليك 🏅"));
      var note = el("p", "best pb-note", "بنجهّز أرقامك...");
      card.appendChild(note);
      var target = host();
      if (!target || version !== loadVersion || document.getElementById(ID)) return;
      target.insertBefore(card, target.firstChild);
      if (!Q || QUid !== uid) {
        QUid = uid;
        Q = Promise.all([
          client.from("exam_results").select("score,total,created_at").order("created_at", { ascending: false }).limit(300),
          client.from("mock_results").select("correct,total,seconds,created_at").order("created_at", { ascending: false }).limit(300)
        ]);
      }
      try {
        var results = await Q;
        var latest = await client.auth.getSession();
        var latestUser = latest && latest.data && latest.data.session && latest.data.session.user;
        if (version !== loadVersion || !latestUser || latestUser.id !== uid) {
          if (card.parentNode) card.remove();
          return;
        }
        if ((results[0] && results[0].error) || (results[1] && results[1].error)) {
          note.textContent = "مش قادر أجيب نتايجك دلوقتي، جرّب تحديث الصفحة.";
          return;
        }
        draw(card, ((results[0] && results[0].data) || []), ((results[1] && results[1].data) || []));
      } catch (e) {
        if (version === loadVersion) note.textContent = "مش قادر أجيب نتايجك دلوقتي، جرّب تحديث الصفحة.";
      }
    }).catch(function () {});
    return true;
  }

  var tries = 0;
  var __engStarted = false;
  var __engStart = function () { if (__engStarted) return; __engStarted = true; (function wait() {
    if (window.__engNoSession) return;
    if (document.getElementById("ux-practice") || document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 400);
  })(); };
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) __engStart(); }); else __engStart();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_personal_best); window.__mtd_personal_best = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
