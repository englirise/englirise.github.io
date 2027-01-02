/* «آخر الدروس اللي نزلت» في صفحة كورساتي (كريم، ٢ يناير ٢٠٢٧).
   الطالب بيسأل دايمًا «إيه الجديد؟» — فبدل ما يدور في الشهور، بيلاقي أحدث
   الدروس اللي نزلت في صفه فوق، وكل واحد بيفتح الدرس على طول.
   قراءة بس: lessons المنشورة لكورسات صفّه، الأحدث الأول. مفيش أي كتابة. */
(function () {
  "use strict";
  if (window.__engLastLessons) return;
  window.__engLastLessons = true;
  if (!/course\.html$/.test(location.pathname)) return;

  var BASE = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var LIMIT = 6;
  var MONTH_AR = ["الأول", "الثاني", "الثالث"];

  function tok() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var j = JSON.parse(raw) || {};
      return j.access_token || null;
    } catch (e) { return null; }
  }
  function q(path, auth) {
    var h = { apikey: KEY };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(BASE + "/rest/v1/" + path, { headers: h, cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).catch(function () { return null; });
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function when(iso) {
    var ts = Date.parse(iso || "");
    if (!ts) return "";
    var d = Math.round((Date.now() - ts) / 86400000);
    if (d <= 0) return "النهارده";
    if (d === 1) return "امبارح";
    if (d < 7) return "من " + d + " أيام";
    if (d < 30) return "من " + Math.round(d / 7) + " أسابيع";
    return "من " + Math.round(d / 30) + " شهور";
  }

  function courses() {
    var rows = Array.isArray(window.__myCourses) ? window.__myCourses : [];
    return rows.filter(function (r) { return r && r.id && !r.rest; });
  }

  function build(list, byId) {
    var sec = el("section", "ll-card");
    sec.id = "ll-card";
    sec.style.cssText = "margin:0 0 18px;background:var(--surface,#fff);border:1px solid var(--line);border-radius:18px;padding:16px 16px 8px";
    var head = el("div");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px";
    var h2 = el("h2", null, "آخر الدروس اللي نزلت");
    h2.style.cssText = "margin:0;font-size:1.05rem;font-weight:800";
    head.appendChild(h2);
    var count = el("span", null, list.length + " درس");
    count.style.cssText = "font-size:.78rem;color:var(--muted,#5b7183);font-weight:700";
    head.appendChild(count);
    sec.appendChild(head);

    list.forEach(function (l) {
      var a = el("a", "ll-row");
      a.href = "#l-" + l.id;
      a.style.cssText = "display:flex;align-items:center;gap:10px;padding:10px 4px;border-top:1px solid var(--line);text-decoration:none;color:inherit";
      var dot = el("span");
      dot.style.cssText = "flex:0 0 8px;height:8px;border-radius:50%;background:var(--accent,#12C8DC)";
      a.appendChild(dot);
      var box = el("span");
      box.style.cssText = "display:grid;gap:2px;min-width:0";
      var t = el("b", null, l.title || "درس");
      t.style.cssText = "font-size:.94rem;font-weight:800;line-height:1.45";
      box.appendChild(t);
      var meta = [];
      if (l.unit) meta.push("الوحدة " + l.unit);
      var c = byId[l.course_id];
      if (c && c.grade) meta.push("الشهر " + (MONTH_AR[Math.min(2, Math.max(0, Math.ceil(Number(l.unit || 1) / 2) - 1))] || ""));
      var w = when(l.created_at);
      if (w) meta.push(w);
      var m = el("span", null, meta.filter(Boolean).join(" · "));
      m.style.cssText = "font-size:.78rem;color:var(--muted,#5b7183)";
      box.appendChild(m);
      a.appendChild(box);
      sec.appendChild(a);
    });
    return sec;
  }

  function place(sec) {
    var grid = document.querySelector(".cc-grid:not(.cc-skel)");
    if (grid && grid.parentNode) { grid.parentNode.insertBefore(sec, grid); return true; }
    var app = document.getElementById("app");
    if (app && app.firstChild) { app.insertBefore(sec, app.firstChild); return true; }
    return false;
  }

  function run() {
    var t = tok();
    var cs = courses();
    if (!cs.length) return false;
    var ids = cs.map(function (c) { return c.id; });
    var byId = {};
    cs.forEach(function (c) { byId[c.id] = c; });
    q("lessons?select=id,title,unit,course_id,created_at&published=eq.true&course_id=in.(" + ids.join(",") + ")&order=created_at.desc&limit=" + LIMIT, t)
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        var sec = build(rows, byId);
        if (document.getElementById("ll-card")) return;
        if (!place(sec)) setTimeout(function () { place(sec); }, 1200);
      });
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (run() || tries > 20) clearInterval(timer);
  }, 700);
})();
