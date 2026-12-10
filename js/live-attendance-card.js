/* Englirise: «حضورك في الحصص اللايف» — بطاقة للطالب في صفحة الكورسات.
   Read-only: بتنده دالة my_attendance() اللي بترجّع حضور الطالب نفسه بس
   (سجل الحصص + عدد الحضور والغياب). مفيش كتابة، ومفيش بيانات طالب تاني. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__laLoaded) return;
  window.__laLoaded = 1;

  var ID = "la-card";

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
    return "";
  }
  function statusColor(s) {
    if (s === "present") return "var(--cyan,#3ecfcf)";
    if (s === "absent") return "#e58b8b";
    return "var(--muted,#8fb2c4)";
  }

  function draw(card, data) {
    var present = Number((data && data.present_count) || 0);
    var absent = Number((data && data.absent_count) || 0);
    var excused = Number((data && data.excused_count) || 0);
    var total = present + absent + excused;
    var note = card.querySelector(".la-note");
    var list = card.querySelector(".la-list");
    list.textContent = "";

    if (!total) {
      note.textContent = "لسه مفيش حصص لايف متسجّلة على حسابك. أول ما المستر يسجّل حضورك هتلاقي هنا حضرت كام حصة.";
      return;
    }
    var rate = Math.round(present / total * 100);
    note.textContent = "حضرت " + present + " من " + total + " حصة لايف (" + rate + "%)" +
      (absent ? " · غياب " + absent : "") +
      (excused ? " · بعذر " + excused : "");

    var sessions = (data && data.sessions) || [];
    sessions.slice(0, 4).forEach(function (s) {
      var row = el("div");
      row.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
      var b = el("b", "", statusWord(s.status) || "—");
      b.style.cssText = "font-size:.95rem;color:" + statusColor(s.status);
      row.appendChild(b);
      var t = el("span", "", (s.title || "حصة لايف") + (s.starts_at ? " · " + arDate(s.starts_at) : ""));
      t.style.cssText = "font-size:.85rem;opacity:.9";
      row.appendChild(t);
      list.appendChild(row);
    });
  }

  function build() {
    var client = sb();
    if (!client) return false;
    client.auth.getSession().then(function (s) {
      var session = s && s.data && s.data.session;
      if (!session) return;
      var h = host();
      if (!h || document.getElementById(ID)) return;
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
      client.rpc("my_attendance").then(function (r) {
        if (r && r.error) {
          note.textContent = "تعذر تحميل الحضور دلوقتي.";
          return;
        }
        draw(card, r && r.data);
      }).catch(function () { note.textContent = "تعذر تحميل الحضور دلوقتي."; });
    });
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (build() || tries > 60) clearInterval(timer);
  }, 700);
  window.addEventListener("hashchange", function () {
    var c = document.getElementById(ID);
    if (c && c.parentNode) c.parentNode.removeChild(c);
    tries = 0;
    if (timer) clearInterval(timer);
    timer = setInterval(function () { tries++; if (build() || tries > 60) clearInterval(timer); }, 700);
  });
})();
