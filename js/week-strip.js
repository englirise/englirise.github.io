/* شريط الأسبوع في شاشة الطالب: ٧ أيام من النهاردة، ونقطة على أي يوم فيه امتحان
   لصفّه. القراءة للامتحانات المنشورة بس (نفس اللي الطالب بيشوفه في تاب الامتحانات). */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var DAY = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function api(path, tok) {
    var h = { apikey: KEY };
    if (tok) h.Authorization = "Bearer " + tok;
    return fetch(URL + "/rest/v1/" + path, { headers: h }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function build(exams) {
    var host = document.getElementById("app");
    if (!host) return;
    var days = [];
    var today = new Date(); today.setHours(0, 0, 0, 0);
    for (var i = 0; i < 7; i++) {
      var d = new Date(today.getTime() + i * 86400000);
      days.push({ d: d, key: ymd(d), exams: [] });
    }
    var byKey = {};
    days.forEach(function (x) { byKey[x.key] = x; });
    (exams || []).forEach(function (e) {
      var when = e.opens_at || e.closes_at;
      if (!when) return;
      var k = ymd(new Date(when));
      if (byKey[k]) byKey[k].exams.push(e.title || "امتحان");
    });
    /* سطر جلسات المذاكرة النهاردة (focus_sessions) — بيتحسب من الداتابيز */
    (function todayFocus(){
      var se = sess();
      if (!se) return;
      var start = new Date(); start.setHours(0,0,0,0);
      api("focus_sessions?select=minutes&started_at=gte." + encodeURIComponent(start.toISOString()), se.access_token).then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) return;
        var m = rows.reduce(function (a, x) { return a + (Number(x.minutes) || 0); }, 0);
        var line = document.createElement("p");
        line.className = "wk-focus";
        line.style.cssText = "margin:0 0 10px;font-size:.82rem;color:var(--muted,#5a6c7c)";
        line.textContent = "⏱ جلسات المذاكرة النهاردة: " + rows.length + " · " + m + " دقيقة";
        if (host.firstChild) host.insertBefore(line, host.firstChild); else host.appendChild(line);
      });
    })();
    var wrap = document.createElement("div");
    wrap.className = "wk-strip";
    wrap.style.cssText = "display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;overflow:visible;padding:4px 2px 10px;margin:0 0 10px";
    days.forEach(function (x, i) {
      var cell = document.createElement("div");
      var has = x.exams.length > 0;
      cell.style.cssText = "min-width:0;box-sizing:border-box;text-align:center;border:1px solid var(--line);border-radius:14px;padding:8px 2px;white-space:nowrap;" +
        (has ? "border-color:rgba(18,200,220,.55);background:rgba(18,200,220,.10)" : "");
      cell.title = has ? x.exams.join(" · ") : "";
      var top = document.createElement("div");
      top.style.cssText = "font-size:9px;color:var(--muted);white-space:nowrap";
      top.textContent = i === 0 ? "النهاردة" : DAY[x.d.getDay()];
      var num = document.createElement("div");
      num.style.cssText = "font-weight:800;font-size:15px";
      num.textContent = String(x.d.getDate());
      cell.appendChild(top); cell.appendChild(num);
      var dot = document.createElement("div");
      dot.style.cssText = "height:6px;width:6px;border-radius:99px;margin:5px auto 0;" + (has ? "background:#12C8DC" : "background:transparent");
      cell.appendChild(dot);
      wrap.appendChild(cell);
    });
    /* بنحطّه فوق محتوى التاب، وبنشيله ونرجّعه مع كل رسم عشان مايتكررش */
    var old = document.querySelector(".wk-strip");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    host.insertBefore(wrap, host.firstChild);
  }
  function start() {
    var s = sess();
    if (!s) return;
    api("profiles?select=grade&id=eq." + s.user.id, s.access_token).then(function (p) {
      var grade = p && p[0] && p[0].grade;
      if (!grade) return;
      api("exams?select=title,opens_at,closes_at&published=eq.true&grade=eq." + encodeURIComponent(grade), s.access_token).then(function (ex) {
        build(ex);
        try { new MutationObserver(function () { if (!document.querySelector(".wk-strip")) build(ex); }).observe(document.getElementById("app"), { childList: true }); } catch (e) {}
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 1500); });
  else setTimeout(start, 1500);
})();
