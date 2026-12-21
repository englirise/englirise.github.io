/* شريط الأسبوع في شاشة الطالب: ٧ أيام من النهاردة، ونقطة على أي يوم فيه امتحان
   لصفّه. القراءة للامتحانات المنشورة بس (نفس اللي الطالب بيشوفه في تاب الامتحانات).

   الشريط بيترسم مع رسم الصفحة نفسها، مش بعدها: الصفحة بترسم #app أكتر من مرة،
   وكل رسم بيمسح اللي جواه. قبل كده الشريط كان بيتحط بعد ١.٥ ثانية من التحميل،
   فكان بينزل فوق المحتوى ويزق العنوان والكروت لتحت (قفزة في الشاشة). دلوقتي
   بيسجّل نفسه في خطافات الرسم (__engAfterRender) وبيتحط في نفس الفريم، والأرقام
   جاهزة من غير شبكة — الشبكة بس بتحط نقط الامتحانات في مكانها. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__wkStrip) return;
  window.__wkStrip = 1;

  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var DAY = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var marks = null;        /* {'2026-12-21': ['امتحان ١']} — null يعني لسه */
  var focusText = "";      /* سطر جلسات المذاكرة النهاردة */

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

  function homeHost() {
    var host = document.getElementById("app");
    if (!host) return null;
    var h1 = host.querySelector("h1");
    if (!h1 || h1.textContent.trim() !== "كورساتي") return null;
    return host;
  }

  function cells(wrap) {
    var days = wrap.querySelector(".wk-days");
    if (!days) { days = document.createElement("div"); days.className = "wk-days"; wrap.appendChild(days); }
    days.style.cssText = "display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding:4px 2px 0";
    days.textContent = "";
    var today = new Date(); today.setHours(0, 0, 0, 0);
    for (var i = 0; i < 7; i++) {
      var d = new Date(today.getTime() + i * 86400000);
      var list = (marks && marks[ymd(d)]) || [];
      var has = list.length > 0;
      var cell = document.createElement("div");
      cell.style.cssText = "min-width:0;box-sizing:border-box;text-align:center;border:1px solid var(--line);border-radius:14px;padding:8px 2px;white-space:nowrap;" +
        (has ? "border-color:rgba(18,200,220,.55);background:rgba(18,200,220,.10)" : "");
      cell.title = has ? list.join(" · ") : "";
      var top = document.createElement("div");
      top.style.cssText = "font-size:9px;color:var(--muted);white-space:nowrap";
      top.textContent = i === 0 ? "النهاردة" : DAY[d.getDay()];
      var num = document.createElement("div");
      num.style.cssText = "font-weight:800;font-size:15px";
      num.textContent = String(d.getDate());
      var dot = document.createElement("div");
      dot.style.cssText = "height:6px;width:6px;border-radius:99px;margin:5px auto 0;" + (has ? "background:#12C8DC" : "background:transparent");
      cell.appendChild(top); cell.appendChild(num); cell.appendChild(dot);
      days.appendChild(cell);
    }
  }

  /* مكان سطر جلسات المذاكرة محجوز من أول رسم (مخفي) عشان لما البيانات توصل
     مايزقش اللي تحته. */
  function focusLine(wrap) {
    var p = wrap.querySelector(".wk-focus");
    if (!p) {
      p = document.createElement("p");
      p.className = "wk-focus";
      p.style.cssText = "margin:4px 0 0;font-size:.82rem;line-height:1.35;min-height:1.35em;color:var(--muted,#5a6c7c);visibility:hidden";
      wrap.appendChild(p);
    }
    if (focusText) { p.textContent = focusText; p.style.visibility = "visible"; }
    return p;
  }

  function build() {
    var host = homeHost();
    var old = document.querySelector(".wk-strip");
    if (!host || !sess()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var wrap = old;
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "wk-strip";
      wrap.style.cssText = "margin:0 0 6px";
    }
    cells(wrap);
    focusLine(wrap);
    host.insertBefore(wrap, host.firstChild);
  }

  function start() {
    var s = sess();
    if (!s) return;
    api("profiles?select=grade&id=eq." + s.user.id, s.access_token).then(function (p) {
      var grade = p && p[0] && p[0].grade;
      if (!grade) return;
      api("exams?select=title,opens_at,closes_at&published=eq.true&grade=eq." + encodeURIComponent(grade), s.access_token).then(function (ex) {
        var m = {};
        (ex || []).forEach(function (e) {
          var when = e.opens_at || e.closes_at;
          if (!when) return;
          var k = ymd(new Date(when));
          (m[k] = m[k] || []).push(e.title || "امتحان");
        });
        marks = m;
        build();
      });
    });
    var startDay = new Date(); startDay.setHours(0, 0, 0, 0);
    api("focus_sessions?select=minutes&started_at=gte." + encodeURIComponent(startDay.toISOString()), s.access_token).then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return;
      var mins = rows.reduce(function (a, x) { return a + (Number(x.minutes) || 0); }, 0);
      focusText = "⏱ جلسات المذاكرة النهاردة: " + rows.length + " · " + mins + " دقيقة";
      build();
    });
  }

  /* نفس الفريم مع أي رسم للصفحة: مفيش ظهور متأخر ومفيش اختفاء. */
  (window.__engAfterRender = window.__engAfterRender || []).push(build);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { build(); start(); });
  else { build(); start(); }
})();
