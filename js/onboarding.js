/* جولة أول مرة للطالب الجديد: 3 خطوات قصيرة + خطوة تحديد المستوى.
   - تظهر مرة واحدة بس لكل حساب (بتتخزن في المتصفح بمفتاح فيه رقم الحساب).
   - قابلة للتخطي من أي خطوة.
   - متظهرش للأدمن ولا للمساعدين.
   - كل نصوصها من «نصوص الموقع» (مفاتيح tour.*) وفيها نص أصلي لو الخانة فاضية. */
(function () {
  "use strict";
  var API = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var ID = "tour-overlay";

  function T(k, d) {
    var v = window.engText ? window.engText(k) : "";
    return (v && String(v).trim()) ? v : d;
  }

  var STEPS = [
    { t: "tour.1.title", td: "كورس صفك هنا", b: "tour.1.body", bd: "كل دروس صفك مقسومة وحدات. افتح أي وحدة من القايمة وهتلاقي دروسها وملفاتها." },
    { t: "tour.2.title", td: "ابدأ أول درس", b: "tour.2.body", bd: "دوس على اسم الدرس: فيه الشرح، وملف PDF، وتدريب بتصحيح فوري. علّم الدرس كـ«خلصت» عشان تتابع تقدمك." },
    { t: "tour.3.title", td: "امتحن نفسك", b: "tour.3.body", bd: "تاب «الامتحانات» فيه امتحانات على المنهج، بتصحيح فوري ونتيجة بتظهر في «درجاتي»." },
    { t: "tour.4.title", td: "متعرفش تبدأ منين؟", b: "tour.4.body", bd: "اختبار تحديد المستوى 10 دقايق بيوريك مستواك ويقولك تبدأ من أنهي وحدة.", cta: true }
  ];

  function session() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s) return null;
      var tok = s.access_token || (s.currentSession && s.currentSession.access_token);
      var user = s.user || (s.currentSession && s.currentSession.user);
      if (!tok || !user) return null;
      return { token: tok, uid: user.id };
    } catch (e) { return null; }
  }

  function rpc(name, tok) {
    return fetch(API + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + tok },
      body: "{}"
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function doneKey(uid) { return "englirise_tour_" + uid; }

  /* الجولة بتتحفظ في البروفايل كمان، فمش بتظهر تاني على أي جهاز للطالب. */
  function markDone(uid, tok) {
    try { localStorage.setItem(doneKey(uid), "1"); } catch (e) {}
    if (!tok) return;
    fetch(API + "/rest/v1/profiles?id=eq." + encodeURIComponent(uid), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + tok, Prefer: "return=minimal" },
      body: JSON.stringify({ tour_done: true })
    }).catch(function () {});
  }

  function finish(uid) {
    var s = session();
    markDone(uid, s && s.token);
    var o = document.getElementById(ID);
    if (o) o.remove();
  }

  function show(uid) {
    if (document.getElementById(ID)) return;
    /* «مرة واحدة بس»: بنعلّم إنها اتشافت أول ما تظهر، فلو الطالب قفل الصفحة
       من غير ما يخلصها مش هترجع له تاني في كل تحميل. */
    try { localStorage.setItem(doneKey(uid), "1"); } catch (e) {}
    var step = 0;

    var back = document.createElement("div");
    back.id = ID;
    back.setAttribute("dir", "rtl");
    back.style.cssText = "position:fixed;inset:0;z-index:9998;background:rgba(6,18,28,.55);display:flex;align-items:flex-end;justify-content:center;padding:14px;padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))";

    var card = document.createElement("div");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.style.cssText = "width:100%;max-width:440px;background:var(--surface,#fff);color:var(--text,#12212e);border:1px solid var(--line,#dbe6ef);border-radius:20px;padding:18px 18px 16px;box-shadow:0 20px 60px rgba(6,18,28,.35);font-family:inherit";

    var top = document.createElement("div");
    top.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px";
    var dots = document.createElement("div");
    dots.style.cssText = "display:flex;gap:6px;align-items:center";
    var skip = document.createElement("button");
    skip.type = "button";
    skip.style.cssText = "border:0;background:none;color:var(--muted,#5b7183);font:inherit;font-size:.85rem;padding:10px;min-height:44px;cursor:pointer";
    skip.addEventListener("click", function () { finish(uid); });
    top.appendChild(dots);
    top.appendChild(skip);
    card.appendChild(top);

    var h = document.createElement("h3");
    h.style.cssText = "margin:0 0 6px;font-size:1.12rem";
    card.appendChild(h);
    var p = document.createElement("p");
    p.style.cssText = "margin:0 0 14px;font-size:.92rem;line-height:1.9;color:var(--muted,#5b7183)";
    card.appendChild(p);

    var acts = document.createElement("div");
    acts.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    card.appendChild(acts);

    back.appendChild(card);
    document.body.appendChild(back);
    /* دوس برّه الكارت أو Esc يقفلها فورًا */
    back.addEventListener("click", function (e) { if (e.target === back) finish(uid); });
    back.addEventListener("keydown", function (e) { if (e.key === "Escape") finish(uid); });

    function paint() {
      var s = STEPS[step];
      h.textContent = T(s.t, s.td);
      p.textContent = T(s.b, s.bd);
      skip.textContent = T("tour.skip", "تخطي الجولة");
      dots.textContent = "";
      STEPS.forEach(function (_, i) {
        var d = document.createElement("i");
        d.style.cssText = "width:8px;height:8px;border-radius:50%;display:inline-block;background:" + (i === step ? "var(--brand-600,#0f8a99)" : "var(--line,#dbe6ef)");
        dots.appendChild(d);
      });
      acts.textContent = "";
      if (s.cta) {
        var go = document.createElement("a");
        go.href = "diagnostic.html";
        go.textContent = T("tour.4.cta", "ابدأ اختبار تحديد المستوى");
        go.style.cssText = "flex:1;min-height:46px;display:inline-flex;align-items:center;justify-content:center;background:var(--brand-600,#0f8a99);color:#fff;border-radius:12px;font-weight:800;text-decoration:none;padding:11px 14px";
        go.addEventListener("click", function () { finish(uid); });
        acts.appendChild(go);
        var no = document.createElement("button");
        no.type = "button";
        no.textContent = T("tour.4.later", "بعدين");
        no.style.cssText = "flex:1;min-height:46px;background:transparent;border:1px solid var(--line,#dbe6ef);color:inherit;border-radius:12px;font:inherit;font-weight:700;cursor:pointer";
        no.addEventListener("click", function () { finish(uid); });
        acts.appendChild(no);
        return;
      }
      var next = document.createElement("button");
      next.type = "button";
      next.textContent = T("tour.next", "التالي");
      next.style.cssText = "flex:1;min-height:46px;background:var(--brand-600,#0f8a99);color:#fff;border:0;border-radius:12px;font:inherit;font-weight:800;cursor:pointer";
      next.addEventListener("click", function () { step++; paint(); });
      acts.appendChild(next);
    }

    paint();
  }

  function boot() {
    if (window.__tourBooted) return;
    window.__tourBooted = 1;
    var s = session();
    if (!s) return;
    var key = doneKey(s.uid);
    try { if (localStorage.getItem(key) === "1") return; } catch (e) {}
    /* لو الجولة اتعملت قبل كده على أي جهاز، مش بنعرضها تاني. */
    var tourDone = fetch(API + "/rest/v1/profiles?select=tour_done&id=eq." + encodeURIComponent(s.uid), {
      headers: { apikey: KEY, Authorization: "Bearer " + s.token }
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
      return !!(rows && rows[0] && rows[0].tour_done === true);
    }).catch(function () { return false; });
    tourDone.then(function (already) {
    if (already) { try { localStorage.setItem(key, "1"); } catch (e) {} return; }
    Promise.all([rpc("am_i_admin", s.token), rpc("am_assistant", s.token), rpc("feature_flags", s.token)]).then(function (rs) {
      if (rs[0] === true || rs[1] === true) { try { localStorage.setItem(key, "1"); } catch (e) {} return; }
      /* مفتاح «جولة الطالب الجديد» من اللوحة: لو مقفول، الجولة متظهرش خالص. */
      var flags = rs[2] || {};
      if (flags.tour === false) return;
      /* لو شيت «توفير النت» مفتوح، الجولة بتستنى لما يقفل: نافذة واحدة بس في المرة. */
      var tries = 0;
      /* الجولة بتظهر على صفحة الكورس بس: خطواتها كلها عن الكورس والامتحان،
         ولو ظهرت على صفحة درس بتغطي رسالة «الدرس مقفول» (28 ديسمبر). */
      function onCourseHome() {
        return /course\.html$/.test(location.pathname) && !/^#l-/.test(location.hash || "");
      }
      function showWhenFree() {
        if (!onCourseHome()) return;
        if (document.querySelector(".ds-back")) {
          if (++tries > 40) return;
          setTimeout(showWhenFree, 1000);
          return;
        }
        show(s.uid);
      }
      setTimeout(showWhenFree, 900);
    });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
