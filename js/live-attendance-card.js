/* Englirise: «حضورك في الحصص اللايف» — بطاقة للطالب في صفحة الكورسات.
   Read-only: بتنده دالة my_attendance() اللي بترجّع حضور الطالب نفسه بس
   (سجل الحصص + عدد الحضور والغياب). مفيش كتابة، ومفيش بيانات طالب تاني. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__laLoaded) return;
  window.__laLoaded = 1;

  var ID = "la-card";
  var state = { data: null, loaded: false, fetching: false };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.rpc) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.rpc) return db; } catch (e) {}
    return null;
  }
  function host() {
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }
  function arDate(iso) {
    try { return new Date(iso).toLocaleDateString("ar-EG", { day: "numeric", month: "long" }); } catch (e) { return ""; }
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
    if (!state.loaded) return;

    var data = state.data || {};
    var present = Number(data.present_count || 0);
    var absent = Number(data.absent_count || 0);
    var excused = Number(data.excused_count || 0);
    var total = present + absent + excused;

    if (!total) {
      note.textContent = "لسه مفيش حصص لايف متسجّلة على حسابك. أول ما المستر يسجّل حضورك هتلاقي هنا حضرت كام حصة.";
      return;
    }
    var rate = Math.round(present / total * 100);
    note.textContent = "حضرت " + present + " من " + total + " حصة لايف (" + rate + "%)" +
      (absent ? " · غياب " + absent : "") +
      (excused ? " · بعذر " + excused : "");

    (data.sessions || []).slice(0, 4).forEach(function (s) {
      var row = el("div");
      row.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
      var b = el("b", "", statusWord(s.status));
      b.style.cssText = "font-size:.95rem;color:" + statusColor(s.status);
      row.appendChild(b);
      row.appendChild(el("span", "", (s.title || "حصة لايف") + (s.starts_at ? " · " + arDate(s.starts_at) : "")));
      list.appendChild(row);
    });
  }

  function insert(client) {
    var h = host();
    if (!h) return false;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "حضورك في الحصص اللايف 🎥"));
    var note = el("p", "la-note", "بنجهّز حضورك...");
    note.style.cssText = "margin:0;font-size:.88rem;opacity:.92";
    card.appendChild(note);
    var list = el("div", "la-list");
    list.style.cssText = "display:grid;gap:2px";
    card.appendChild(list);
    h.insertBefore(card, h.firstChild);
    draw(card);

    if (!state.fetching && !state.loaded) {
      state.fetching = true;
      client.rpc("my_attendance").then(function (r) {
        state.fetching = false;
        state.loaded = true;
        state.data = (r && !r.error) ? r.data : null;
        var c = document.getElementById(ID);
        if (c) draw(c);
      }).catch(function () {
        state.fetching = false;
        state.loaded = true;
        state.data = null;
        var c = document.getElementById(ID);
        if (c) {
          var n = c.querySelector(".la-note");
          if (n) n.textContent = "تعذر تحميل الحضور دلوقتي.";
        }
      });
    }
    return true;
  }

  var session = null;
  var waiting = 0;
  function tick() {
    var client = sb();
    if (!client) return;
    if (!session) {
      client.auth.getSession().then(function (s) {
        session = (s && s.data && s.data.session) || null;
      }).catch(function () {});
      return;
    }
    if (document.getElementById(ID)) return;
    insert(client);
  }

  // أول ما نلاقي جلسة + مكان البطاقة، وبعدها نراقب: أي إعادة رسم للصفحة بتمسح البطاقة،
  // فبنرجّعها بالبيانات اللي عندنا من غير ما نطلبها تاني.
  var iv = setInterval(tick, 900);
  setTimeout(function () { clearInterval(iv); setInterval(tick, 1800); }, 60000);
  window.addEventListener("hashchange", function () { setTimeout(tick, 400); });
})();
