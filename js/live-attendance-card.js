/* Englirise: «حضورك في الحصص اللايف» — بطاقة للطالب في صفحة الكورسات.
   Read-only: بتنده دالة my_attendance() اللي بترجّع حضور الطالب نفسه بس
   (سجل الحصص + عدد الحضور والغياب). مفيش كتابة، ومفيش بيانات طالب تاني. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__laLoaded) return;
  window.__laLoaded = 1;

  var ID = "la-card";
  var built = false;
  var data = null, loaded = false, fetching = false;
  var activeUid = '', requestVersion = 0;

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.rpc) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.rpc) return db; } catch (e) {}
    return null;
  }
  function host() {
    var ach = document.getElementById("ach-card");
    if (ach && ach.parentNode) return { node: ach.parentNode, before: ach };
    var practice = document.getElementById("ux-practice");
    var h = (practice && practice.parentNode) || document.getElementById("app");
    return h ? { node: h, before: h.firstChild } : null;
  }
  function arDate(iso) {
    try { return new Date(iso).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; }
  }
  function statusWord(s) {
    if (s === "present") return "حضرت";
    if (s === "absent") return "غياب";
    if (s === "excused") return "بعذر";
    return "—";
  }
  function statusColor(s) {
    if (s === "present") return "var(--cyan,#3ecfcf)";
    if (s === "absent") return "#e58b8b";
    return "var(--muted,#8fb2c4)";
  }

  function draw(card) {
    var note = card.querySelector(".la-note");
    var list = card.querySelector(".la-list");
    list.textContent = "";
    if (!loaded) return;

    var d = data || {};
    var present = Number(d.present_count || 0);
    var absent = Number(d.absent_count || 0);
    var excused = Number(d.excused_count || 0);
    var total = present + absent + excused;

    if (!total) {
      note.textContent = "لسه مفيش حصص لايف متسجّلة على حسابك. أول ما المستر يسجّل حضورك هتلاقي هنا حضرت كام حصة.";
      return;
    }
    var rate = Math.round(present / total * 100);
    note.textContent = "حضرت " + present + " من " + total + " حصة لايف (" + rate + "%)" +
      (absent ? " · غياب " + absent : "") +
      (excused ? " · بعذر " + excused : "");

    (d.sessions || []).slice(0, 4).forEach(function (s) {
      var row = el("div");
      row.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
      var b = el("b", "", statusWord(s.status));
      b.style.cssText = "font-size:.95rem;color:" + statusColor(s.status);
      row.appendChild(b);
      row.appendChild(el("span", "", (s.title || "حصة لايف") + (s.starts_at ? " · " + arDate(s.starts_at) : "")));
      list.appendChild(row);
    });
  }

  function load() {
    if (window.__engReady !== true || built) return;
    if (document.getElementById(ID)) { built = true; return; }
    if (window.__engReady !== true) return;
    var client = sb(), h = host();
    if (!client || !h || document.getElementById(ID)) return;
    built = true;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "حضورك في الحصص اللايف 🎥"));
    var note = el("p", "la-note", loaded ? "" : "بنجهّز حضورك...");
    note.style.cssText = "margin:0;font-size:.88rem;opacity:.92";
    card.appendChild(note);
    var list = el("div", "la-list");
    list.style.cssText = "display:grid;gap:2px";
    card.appendChild(list);
    if (h.before) h.node.insertBefore(card, h.before); else h.node.insertBefore(card, h.node.firstChild);
    draw(card);

    if (loaded || fetching) return;
    fetching = true;
    var version = ++requestVersion;
    client.auth.getSession().then(function (sessionResult) {
      if (version !== requestVersion) return;
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid) {
        activeUid = ""; fetching = false; loaded = true; data = null;
        var signedOutCard = document.getElementById(ID);
        if (signedOutCard) {
          var signedOutNote = signedOutCard.querySelector(".la-note");
          if (signedOutNote) signedOutNote.textContent = "سجّل الدخول لعرض حضورك في الحصص.";
          var signedOutList = signedOutCard.querySelector(".la-list");
          if (signedOutList) signedOutList.textContent = "";
        }
        return;
      }
      activeUid = uid;
      return client.rpc("my_attendance").then(function (r) {
        if (version !== requestVersion || activeUid !== uid) return;
        fetching = false; loaded = true; data = (r && !r.error) ? r.data : null;
        var c = document.getElementById(ID); if (c) draw(c);
      });
    }).catch(function () {
      if (version !== requestVersion) return;
      fetching = false; loaded = true; data = null;
      var c = document.getElementById(ID);
      if (c) { var n = c.querySelector(".la-note"); if (n) n.textContent = "تعذر تحميل الحضور دلوقتي."; }
    });
  }

  var tries = 0;
  var __engStarted = false;
  var __engStart = function () { if (__engStarted) return; __engStarted = true; (function wait() {
    if (window.__engNoSession) return;
    if (document.getElementById("app")) load();
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500);
  })(); };
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) __engStart(); }); else __engStart();
  try {
    var authClient = sb();
    if (authClient && authClient.auth && authClient.auth.onAuthStateChange) {
      authClient.auth.onAuthStateChange(function (event, session) {
        requestVersion++;
        activeUid = session && session.user ? session.user.id : "";
        data = null; loaded = false; fetching = false;
        var card = document.getElementById(ID);
        if (card) {
          var note = card.querySelector(".la-note");
          if (note) note.textContent = activeUid ? "بنحدّث حضورك..." : "سجّل الدخول لعرض حضورك في الحصص.";
          var list = card.querySelector(".la-list"); if (list) list.textContent = "";
        }
        if (activeUid) setTimeout(function () { load(); }, 0);
      });
    }
  } catch (e) {}
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_live_attendance_card); window.__mtd_live_attendance_card = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
