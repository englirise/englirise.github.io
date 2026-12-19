/* lesson-ask.js - زرار «اسأل عن الدرس» جوه صفحة الدرس.
   بيفتح تذكرة دعم عادية (نفس نظام التذاكر الموجود) ومربوطة بالدرس برقمه،
   فالمدرس يشوفها في «تذاكر الطلاب» ويعرف الدرس من غير ما الطالب يكتبه. */
(function () {
  "use strict";
  if (!/\/course\.html$/.test(location.pathname)) return;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }
  function api(path, init) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    var opts = init || {};
    var headers = { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + s.token };
    if (opts.prefer) headers.Prefer = opts.prefer;
    return fetch(URL + "/rest/v1/" + path, {
      method: opts.method || "GET", headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  var fab = null, panel = null;

  function lessonId() {
    var m = /^#l-([0-9a-f-]{36})/i.exec(location.hash || "");
    return m ? m[1] : null;
  }
  function lessonTitle() {
    var h = document.querySelector("#app h1");
    return h ? (h.textContent || "").trim().slice(0, 90) : "";
  }

  function close() { if (panel && panel.parentNode) panel.parentNode.removeChild(panel); panel = null; }

  function open() {
    close();
    var title = lessonTitle();
    var id = lessonId();
    panel = el("div", "");
    panel.style.cssText = "position:fixed;inset:0;z-index:80;background:rgba(4,12,20,.62);display:flex;align-items:flex-end;justify-content:center";
    var sheet = el("div", "");
    sheet.setAttribute("dir", "rtl");
    sheet.style.cssText = "width:100%;max-width:520px;background:#0C1B2A;color:#F2F7FB;border:1px solid #1B2D42;" +
      "border-top-left-radius:22px;border-top-right-radius:22px;padding:16px 16px 20px;font-family:inherit";
    var head = el("div", "");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:6px";
    head.appendChild(el("strong", "", "اسأل عن الدرس"));
    var x = el("button", "", "✕");
    x.type = "button";
    x.style.cssText = "background:none;border:0;color:#9BB0C2;font-size:1.1rem;cursor:pointer;padding:4px 8px";
    x.addEventListener("click", close);
    head.appendChild(x);
    sheet.appendChild(head);
    var sub = el("p", "", title ? "سؤالك عن: " + title : "اكتب سؤالك وأنا أرد عليك في تذاكر الدعم.");
    sub.style.cssText = "margin:0 0 10px;font-size:.8rem;color:#7C93A8";
    sheet.appendChild(sub);
    var ta = document.createElement("textarea");
    ta.rows = 4;
    ta.placeholder = "اكتب سؤالك… (مثال: مش فاهم الفرق بين الأول والتاني)";
    ta.style.cssText = "width:100%;box-sizing:border-box;border-radius:14px;padding:11px 12px;font:inherit;font-size:.9rem;" +
      "background:#08161F;color:#F2F7FB;border:1px solid #1B2D42;resize:vertical";
    sheet.appendChild(ta);
    var send = el("button", "", "ابعت السؤال");
    send.type = "button";
    send.style.cssText = "width:100%;margin-top:10px;background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B;border:0;" +
      "border-radius:14px;padding:13px;font:inherit;font-size:.92rem;font-weight:800;cursor:pointer;transition:opacity .2s ease";
    sheet.appendChild(send);
    var status = el("p", "", "");
    status.setAttribute("role", "status");
    status.style.cssText = "margin:8px 0 0;font-size:.8rem;color:#7C93A8;min-height:18px";
    sheet.appendChild(status);
    panel.appendChild(sheet);
    panel.addEventListener("click", function (e) { if (e.target === panel) close(); });
    document.body.appendChild(panel);
    ta.focus();

    send.addEventListener("click", function () {
      var text = String(ta.value || "").trim();
      if (!text) { status.textContent = "اكتب سؤالك الأول."; return; }
      if (!session()) { status.textContent = "سجّل دخولك الأول عشان أقدر أرد عليك."; return; }
      send.disabled = true;
      status.textContent = "بنبعت…";
      api("tickets", {
        method: "POST",
        body: { subject: "سؤال درس: " + (title || "درس") },
        prefer: "return=representation"
      }).then(function (r) {
        if (r.error || !Array.isArray(r.data) || !r.data.length) {
          send.disabled = false;
          status.textContent = "مش قادر أبعت دلوقتي، جرّب تاني.";
          return;
        }
        var tid = r.data[0].id;
        return api("ticket_messages", {
          method: "POST",
          body: { ticket_id: tid, sender: "student", body: text + (id ? "\n#L:" + id : "") }
        }).then(function (m) {
          send.disabled = false;
          if (m.error) { status.textContent = "التذكرة اتفتحت بس الرسالة ما اتبعتتش، جرّب تاني."; return; }
          ta.value = "";
          status.textContent = "وصل لمستر كريم ✓ — الرد هيظهر لك في «المزيد» ← «تذاكر الدعم».";
        });
      });
    });
  }

  /* شريط «ثبّت Englirise» بيقعد فوق شريط التنقّل في نفس المكان، فكان الزرار
     العايم بيركب عليه. بنرفعه بطول الشريط لما يكون ظاهر. */
  if (!document.getElementById('ls-ask-style')) {
    var st = document.createElement('style');
    st.id = 'ls-ask-style';
    /* الزرار العايم ليه bottom مكتوب inline، فلازم !important عشان يتحرك فوق
       شريط التنقّل وتنبيه التثبيت بدل ما يركب عليهم. */
    st.textContent = '#ls-ask-fab{z-index:61;bottom:calc(84px + env(safe-area-inset-bottom,0px))!important}'
      + 'body.pwa-tip-open #ls-ask-fab{bottom:calc(84px + var(--pwa-tip-h,72px) + 14px + env(safe-area-inset-bottom,0px))!important}'
      + 'body.ek-has-tabs #ls-ask-fab{bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}'
      + 'body.ek-has-tabs.pwa-tip-open #ls-ask-fab{bottom:calc(96px + var(--pwa-tip-h,72px) + 16px + env(safe-area-inset-bottom,0px))!important}'
      + '@media(max-width:600px){#ls-ask-fab{bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}'
      + 'body.pwa-tip-open #ls-ask-fab{bottom:calc(96px + var(--pwa-tip-h,72px) + 16px + env(safe-area-inset-bottom,0px))!important}}';
    document.head.appendChild(st);
  }

  function refresh() {
    var s = session();
    var id = lessonId();
    if (!fab) {
      fab = el("button", "", "💬 اسأل عن الدرس");
      fab.id = "ls-ask-fab";
      fab.type = "button";
      fab.style.cssText = "position:fixed;inset-inline-start:14px;bottom:84px;z-index:60;display:none;background:#0C1B2A;" +
        "color:#5EE0F5;border:1px solid rgba(94,224,245,.45);border-radius:999px;padding:10px 15px;font:inherit;" +
        "font-size:.84rem;font-weight:700;box-shadow:0 10px 26px rgba(0,0,0,.35);cursor:pointer";
      fab.addEventListener("click", open);
      document.body.appendChild(fab);
    }
    fab.style.display = (s && id) ? "inline-block" : "none";
    if (!id) close();
  }

  window.addEventListener("hashchange", refresh);
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { setTimeout(refresh, 0); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(refresh, 1200); });
  else setTimeout(refresh, 1200);
  setInterval(refresh, 4000);

  /* الزرار العايم بيغطي صف من صفوف الدروس لو فضل ثابت: بنخفيه وهو بينزل
     في الصفحة، وبنرجّعه أول ما يطلع فوق تاني. */
  var lastY = window.scrollY || 0, fabHidden = false;
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0;
    var down = y > lastY + 8;
    lastY = y;
    if (!fab) return;
    if (down && y > 120 && !fabHidden) { fabHidden = true; fab.style.opacity = "0"; fab.style.pointerEvents = "none"; }
    else if ((!down || y <= 120) && fabHidden) { fabHidden = false; fab.style.opacity = "1"; fab.style.pointerEvents = "auto"; }
  }, { passive: true });
})();
