/* دردشة المنصة — ودجت «دردش معنا» بمستوى شركة:
   زرار عائم أنيق، شات صغير بفتحة سلسة، هيدر فيه صورة مستر كريم وحالة الرد،
   فقاعات رسايل مرتبة، مربع كتابة مريح، وعدّاد رسايل غير مقروءة.
   الطالب بيكتب، الرسالة توصل صندوق «الدردشة» في لوحة التحكم، ورد كريم يرجع هنا.
   الزائر (من غير حساب) الزرار بيوديه على واتساب مستر كريم. */
(function () {
  "use strict";
  if (window.__supportChat) return;
  window.__supportChat = true;
  if (/admin\.html$/.test(location.pathname)) return;

  var API = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var WA = "201558582141"; /* افتراضي — بيتقرا من نصوص الموقع في waNum() */
  var BTN = "sc-btn", PANEL = "sc-panel";
  var pollTimer = null, open = false, unread = 0, avatarUrl = null;

  /* لغة الشات: إنجليزي افتراضي، وكريم يقدر يرجّعها عربي من لوحة التحكم
     (site_images مفتاح chat.lang = "ar"). النصوص المحفوظة من «نصوص الموقع»
     ليها الأولوية، وبعدها نصوص اللغة، وبعدها الافتراضي في الكود. */
  /* لغة الشات = لغة المنصة نفسها (نفس مفتاح site-language اللي زرار EN بيغيّره).
     الافتراضي عربي؛ ولما الطالب يحوّل الموقع إنجليزي الشات بيتحول معاه. */
  function siteLang() {
    try { return localStorage.getItem("site-language") === "en" ? "en" : "ar"; } catch (e) { return "ar"; }
  }
  var LANG = siteLang();
  var STR = {
    en: {
      "chat.btn": "Chat with us",
      "chat.title": "Chat with Mr. Kareem",
      "chat.status": "Send us a message and we'll get back to you",
      "chat.close": "Close",
      "chat.ph": "Type your message…",
      "chat.send": "Send",
      "chat.wa.msg": "Hi, I'd like to ask about the platform",
      "chat.wa.option": "Or message Mr. Kareem on WhatsApp",
      "chat.empty": "Hi! Send us a message and we'll get back to you.",
      "chat.start": "Start the chat",
      "chat.typing": "typing…",
      "chat.moreq": "More questions"
    },
    ar: {
      "chat.btn": "دردش معنا",
      "chat.title": "دردشة مع مستر كريم",
      "chat.status": "ابعت رسالتك وهنرد عليك",
      "chat.close": "إغلاق",
      "chat.ph": "اكتب رسالتك هنا…",
      "chat.send": "ابعت",
      "chat.wa.msg": "أهلاً، عايز أسأل عن المنصة",
      "chat.wa.option": "أو كلّم مستر كريم على واتساب",
      "chat.empty": "أهلاً بيك، ابعت لنا رسالتك وهنرد عليك.",
      "chat.start": "ابدأ المحادثة",
      "chat.typing": "بيكتب…",
      "chat.moreq": "أسئلة تانية"
    }
  };
  function T(k, f) {
    var L = STR[LANG] || STR.en;
    /* في الوضع العربي بنستخدم نصوص اللغة الأول عشان كريم يقدر يرجّعها بكليك. */
    if (LANG === "ar" && L[k]) return L[k];
    try { var v = window.engText && window.engText(k); if (v) return v; } catch (e) {}
    return L[k] || f;
  }
  function session() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var s = JSON.parse(raw);
      var tok = s.access_token || (s.currentSession && s.currentSession.access_token);
      var user = s.user || (s.currentSession && s.currentSession.user);
      /* ٣١ ديسمبر: التوكن المتخزن ممكن يكون منتهي — كان بيتستخدم زي ما هو،
         فالصفحة تبعت نداءات مرفوضة (support_replies / support_my_unread) لكل
         زائر جلسه خلصت. بنتأكد من وقت الانتهاء قبل أي نداء، ولو منتهي بنتعامل
         كزائر عادي من غير ما نبعت حاجة. */
      var exp = Number(s.expires_at || (s.currentSession && s.currentSession.expires_at) || 0);
      if (exp && exp * 1000 <= Date.now() + 30000) return null;
      return tok && user ? { token: tok, uid: user.id } : null;
    } catch (e) { return null; }
  }
  function rpc(name, body, tok) {
    return fetch(API + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + tok },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function rest(path, tok) {
    return fetch(API + "/rest/v1/" + path, { headers: { apikey: KEY, Authorization: "Bearer " + (tok || KEY) } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function clock(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  var ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.9 8.9 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/></svg>';
  var WAI = '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.5-2.3-1.4-.8-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.2-.7-1.6-.9-2.2-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.3 3.9 1.6.7 2.2.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.3-.3z"/><path d="M12 2C6.5 2 2 6.5 2 12c0 1.8.5 3.5 1.3 5L2 22l5.1-1.3c1.4.8 3.1 1.3 4.9 1.3 5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3c-.9-1.4-1.4-3-1.4-4.6 0-4.6 3.7-8.3 8.3-8.3s8.3 3.7 8.3 8.3-3.5 8.4-8.1 8.4z"/></svg>';
  var SEND = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.5-8.4L3.4 3.6l.1 6.6 12.4 1.8-12.4 1.8z"/></svg>';

  var CSS = ""
    + "#" + PANEL + ",#" + BTN + "{--sc-bg:#0e2131;--sc-line:#1b3042;--sc-ink:#f2f7fb;--sc-mut:#9bb0c2;--sc-soft:#16394f;--sc-brand:#12c8dc}"
    + "#" + PANEL + ".sc-light,#" + BTN + ".sc-light{--sc-bg:#ffffff;--sc-line:#dbe6ef;--sc-ink:#12212e;--sc-mut:#5b7183;--sc-soft:#eef4f8}"
    + "#" + BTN + "{position:fixed;inset-inline-start:16px;bottom:calc(82px + env(safe-area-inset-bottom,0px));z-index:10001;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:999px;width:56px;height:56px;padding:0;background:linear-gradient(145deg,#17c3d6,#0a7d8d);color:#fff;font:800 14px/1 'Cairo',system-ui,-apple-system,sans-serif;box-shadow:0 10px 24px rgba(10,125,141,.34),0 2px 6px rgba(6,18,28,.18),0 0 0 6px rgba(23,195,214,.10);cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,opacity .18s ease,background .18s ease}"
    + "#" + BTN + ":hover{box-shadow:0 14px 30px rgba(10,125,141,.42),0 2px 6px rgba(6,18,28,.2),0 0 0 6px rgba(23,195,214,.14)}"
    + "#" + BTN + ":active{transform:scale(.95)}"
    + "#" + BTN + " svg{transition:transform .22s cubic-bezier(.22,.9,.24,1)}"
    + "#" + BTN + ".on svg{transform:rotate(90deg) scale(.9)}"
    + "#" + BTN + " .lbl{display:none}"
    + "#" + BTN + " .dot{position:absolute;top:-4px;inset-inline-end:-4px;min-width:20px;height:20px;border-radius:999px;background:#e8453c;color:#fff;font:700 11px/20px system-ui;text-align:center;padding:0 6px;box-shadow:0 0 0 3px rgba(6,18,28,.5)}"
    /* على الموبايل الشات بياخد الشاشة كلها — مفيش صفحة باينة وراه. */
    + "#" + PANEL + "{position:fixed;inset:0;z-index:10002;height:100vh;height:100dvh;display:flex;flex-direction:column;background:var(--sc-bg);color:var(--sc-ink);border:0;border-radius:0;box-shadow:0 -24px 70px rgba(6,18,28,.45);overflow:hidden;opacity:0;transform:translateY(26px) scale(.985);pointer-events:none;transition:opacity .24s cubic-bezier(.22,.9,.24,1),transform .28s cubic-bezier(.22,.9,.24,1)}"
    + "#" + PANEL + ".on{opacity:1;transform:none;pointer-events:auto}"
    + "@media(min-width:520px){#" + PANEL + "{top:auto;inset-inline-start:20px;inset-inline-end:auto;bottom:calc(84px + env(safe-area-inset-bottom,0px));width:372px;height:min(72vh,600px);border-radius:20px;border:1px solid var(--sc-line);box-shadow:0 24px 60px rgba(0,0,0,.45)}}"
    + "#" + PANEL + " .hd{display:flex;align-items:center;gap:12px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 14px;background:linear-gradient(140deg,#0c6f7e,#0a5563);color:#f2fdff;position:relative}"
    + "#" + PANEL + " .av.logo{background-color:#fff;background-size:74% auto;background-position:center;background-repeat:no-repeat;box-shadow:0 0 0 2px rgba(255,255,255,.85)}"
    + "#" + PANEL + " .av{position:relative;width:42px;height:42px;border-radius:999px;flex:0 0 auto;background:linear-gradient(135deg,#12c8dc,#0a93a6);color:#04222a;display:grid;place-items:center;font:800 14px/1 'Cairo',system-ui;overflow:hidden;background-size:cover;background-position:center;box-shadow:0 0 0 2px rgba(255,255,255,.5)}"
    + "#" + PANEL + " .who{flex:1;min-width:0}"
    + "#" + PANEL + " .who b{display:block;font-size:.98rem;line-height:1.35;font-weight:800;letter-spacing:.1px}"
    + "#" + PANEL + " .st{display:flex;align-items:center;gap:6px;font-size:.74rem;color:rgba(242,253,255,.78);margin-top:4px}"
    + "#" + PANEL + " .st i{display:none}"
    + "#" + PANEL + " .x{width:36px;height:36px;display:grid;place-items:center;border:0;background:rgba(255,255,255,.2);color:#f2fdff;font-size:16px;line-height:1;cursor:pointer;border-radius:999px;transition:background .16s ease}"
    + "#" + PANEL + " .x:hover{background:rgba(255,255,255,.22)}"
    + "#" + PANEL + " .ms{flex:1;overflow:auto;padding:18px 16px 10px;display:flex;flex-direction:column;gap:12px;min-height:150px;overscroll-behavior:contain;scrollbar-width:thin}"
    + "#" + PANEL + " .m{max-width:82%;display:flex;flex-direction:column;gap:5px}"
    + "#" + PANEL + " .m .b{padding:10px 14px;border-radius:18px;font-size:.9rem;line-height:1.75;white-space:pre-wrap;word-break:break-word;box-shadow:0 1px 2px rgba(6,18,28,.08)}"
    + "#" + PANEL + " .m.s{align-self:flex-start}"
    + "#" + PANEL + " .m.s .b{background:var(--sc-soft);color:var(--sc-ink);border:1px solid var(--sc-line);border-start-start-radius:7px}"
    + "#" + PANEL + " .m.a{align-self:flex-end;align-items:flex-end}"
    + "#" + PANEL + " .m.a .b{background:linear-gradient(140deg,#12c8dc,#0a93a6);color:#04222a;border-start-end-radius:7px;font-weight:600;border:0}"
    + "#" + PANEL + " .t{font-size:.68rem;color:var(--sc-mut);padding:0 5px;line-height:1.4}"
    + "#" + PANEL + " .m.s .t{align-self:flex-start}"
    + "#" + PANEL + " .m.a .t{align-self:flex-end}"
    + "#" + PANEL + " .hi{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px 22px;text-align:center;color:var(--sc-ink);font-size:.9rem;line-height:1.9}"
    + "#" + PANEL + " .hi .wc{width:100%;display:flex;flex-direction:column;align-items:center;gap:9px;background:transparent;border:0;padding:0}"
    + "#" + PANEL + " .hi .wc b{font-size:1rem;line-height:1.6;font-weight:800}"
    + "#" + PANEL + " .hi .wc span{font-size:.82rem;color:var(--sc-mut);max-width:30ch}"
    + "#" + PANEL + " .hi .wc .go{margin-top:6px;border:0;border-radius:999px;padding:12px 22px;background:linear-gradient(140deg,#12c8dc,#0a93a6);color:#04222a;font:800 13px/1 'Cairo',system-ui;cursor:pointer;box-shadow:0 8px 20px rgba(10,147,166,.28);transition:transform .16s ease,box-shadow .16s ease}"
    + "#" + PANEL + " .hi .wc .go:hover{transform:translateY(-1px);box-shadow:0 12px 24px rgba(10,147,166,.34)}"
    + "#" + PANEL + " .hi .av{width:68px;height:68px;background-size:68% auto;box-shadow:0 10px 24px rgba(10,125,141,.18),0 0 0 8px rgba(18,200,220,.10)}"
    + "#" + PANEL + " .q{display:flex;gap:7px;flex-wrap:wrap;padding:0 14px 10px}"
    + "#" + PANEL + " .q:empty{display:none}"
    + "#" + PANEL + " .q button{border:1px solid var(--sc-line);background:transparent;color:var(--sc-ink);border-radius:999px;padding:8px 12px;font:600 12px/1 'Cairo',system-ui;cursor:pointer}"
    + "#" + PANEL + " .m .b.typing{display:inline-flex;gap:5px;align-items:center;padding:12px 14px}"
    + "#" + PANEL + " .m .b.typing i{width:6px;height:6px;border-radius:999px;background:#04222a;opacity:.45;display:block;animation:scdot 1.1s infinite ease-in-out}"
    + "#" + PANEL + " .m .b.typing i:nth-child(2){animation-delay:.16s}"
    + "#" + PANEL + " .m .b.typing i:nth-child(3){animation-delay:.32s}"
    + "@keyframes scdot{0%,80%,100%{transform:translateY(0);opacity:.35}40%{transform:translateY(-3px);opacity:.95}}"
    + "#" + PANEL + " .q button.mini{font-weight:700;opacity:.85}"
    + "#" + PANEL + " .ft{display:flex;gap:9px;align-items:center;padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--sc-line);background:var(--sc-bg)}"
    + "#" + PANEL + " textarea{flex:1;resize:none;min-height:44px;max-height:118px;padding:11px 16px;border-radius:22px;border:1px solid var(--sc-line);background:var(--sc-soft);color:inherit;font:inherit;line-height:1.6;outline:none;transition:border-color .16s ease,box-shadow .16s ease}"
    + "#" + PANEL + " textarea:focus{border-color:rgba(18,200,220,.6);box-shadow:0 0 0 3px rgba(18,200,220,.14)}"
    + "#" + PANEL + " .send{flex:0 0 auto;width:44px;height:44px;border:0;border-radius:999px;background:linear-gradient(140deg,#12c8dc,#0a93a6);color:#04222a;display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 16px rgba(10,147,166,.32);transition:transform .16s ease}"
    + "#" + PANEL + " .send:hover{transform:translateY(-1px)}"
    + "#" + PANEL + " .send:disabled{opacity:.55}"
    + "#" + PANEL + " .note{font-size:.7rem;color:var(--sc-mut);text-align:center;padding:0 14px 10px}"
    + "#" + PANEL + " .wa{display:flex;align-items:center;gap:9px;margin:0 14px 10px;padding:11px 13px;border-radius:14px;background:rgba(37,211,102,.13);border:1px solid rgba(37,211,102,.34);color:#5be08d;font:800 12.5px/1.35 'Cairo',system-ui;text-decoration:none;transition:background .16s ease,border-color .16s ease,transform .16s ease}"
    + "#" + PANEL + " .wa:hover{background:rgba(37,211,102,.2);border-color:rgba(37,211,102,.5);transform:translateY(-1px)}"
    + "#" + PANEL + " .wa .wic{display:grid;place-items:center;flex:0 0 auto;width:26px;height:26px;border-radius:999px;background:#25d366;color:#04331b}"
    + "#" + PANEL + " .wa b{flex:1;min-width:0;font-weight:800;letter-spacing:.1px;color:#5be08d}"
    + "#" + PANEL + ".sc-light .wa b{color:#0d7a42}"
    + "#" + PANEL + ".sc-light .wa{background:#e9f9ef;border-color:#bfe9cd;color:#0d7a42}"
    + "#" + PANEL + ".sc-light .wa:hover{background:#ddf5e6;border-color:#9fdcb6}"
    /* The install tip sits at the bottom of the screen; lift the chat button
       above it instead of letting the two overlap. */
    + "body.pwa-tip-open #" + BTN + "{bottom:calc(188px + env(safe-area-inset-bottom,0px))}"
    + "@media(min-width:520px){body.pwa-tip-open #" + BTN + "{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}"
    /* على الموبايل الزرار العايم كان بيقف فوق زرار «اعمل حساب وابدأ» في أول
       الصفحة. بنخفيه طول ما الزرار الأساسي ظاهر، ويرجع أول ما الطالب ينزل. */
    + "@media(max-width:899px){body.sc-cta-in-view #" + BTN + "{opacity:0;pointer-events:none;transform:translateY(10px)}}";
    /* الزرار بيختفي وهو بيتسكرول عشان ما يغطّيش كارت أو زرار، ويرجع أول ما الوقوف. */
    + "#" + BTN + ".sc-hide{opacity:0;transform:translateY(14px) scale(.92);pointer-events:none}"
    /* الشات المفتوح ليه زرار قفل في الهيدر، فمش محتاجين الزرار العايم يبان تحته. */
    + "#" + BTN + ".on{opacity:0;transform:scale(.9);pointer-events:none}"
    + "#" + BTN + "{transition:transform .18s ease,box-shadow .16s ease,opacity .18s ease}";

  function injectCss() {
    if (document.getElementById("sc-css")) return;
    var st = document.createElement("style");
    st.id = "sc-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  var LOGO = "ek-logo.webp";
  function avatarNode(size) {
    var a = el("div", "av logo");
    a.style.backgroundImage = "url('" + (avatarUrl || LOGO) + "')";
    a.textContent = "";
    return a;
  }

  function paintUnread() {
    var b = document.getElementById(BTN);
  /* hide while scrolling down, come back when the page stops or scrolls up */
  if (b) {
    var lastY = window.scrollY || 0, idle = null;
    window.addEventListener("scroll", function () {
      var y = window.scrollY || 0;
      if (y > lastY + 8 && y > 160) b.classList.add("sc-hide");
      else if (y < lastY - 8) b.classList.remove("sc-hide");
      lastY = y;
      try { clearTimeout(idle); } catch (e) {}
      idle = setTimeout(function () { b.classList.remove("sc-hide"); }, 600);
    }, { passive: true });
  }
    if (!b) return;
    var old = b.querySelector(".dot");
    if (old) old.remove();
    if (unread > 0) b.appendChild(el("span", "dot", unread > 9 ? "9+" : String(unread)));
  }

  function isLight() {
    try { return document.documentElement.getAttribute("data-theme") === "light"; } catch (e) { return false; }
  }
  function syncTheme() {
    var l = isLight();
    [BTN, PANEL].forEach(function (id) {
      var n = document.getElementById(id);
      if (n) n.classList.toggle("sc-light", l);
    });
  }

  function buildButton() {
    injectCss();
    var b = el("button");
    b.id = BTN;
    b.type = "button";
    b.setAttribute("aria-label", T("chat.btn", "دردش معنا"));
    b.setAttribute("dir", LANG === "en" ? "ltr" : "rtl");
    var ic = el("span");
    ic.innerHTML = ICON;
    ic.style.display = "grid";
    b.appendChild(ic);
    b.appendChild(el("span", "lbl", T("chat.btn", "دردش معنا")));
    b.addEventListener("click", function () {
      var s = session();
      if (!s) {
        window.open(window.engWa ? window.engWa(T("chat.wa.msg", "أهلاً، عايز أسأل عن المنصة")) : "https://wa.me/" + WA + "?text=" + encodeURIComponent(T("chat.wa.msg", "أهلاً، عايز أسأل عن المنصة")), "_blank", "noopener");
        return;
      }
      togglePanel(s);
    });
    document.body.appendChild(b);
    syncTheme();
  }

  function buildPanel() {
    var p = el("div");
    p.id = PANEL;
    /* اتجاه الشات يتبع لغة الموقع: إنجليزي = LTR من الشمال، عربي = RTL */
    p.setAttribute("dir", LANG === "en" ? "ltr" : "rtl");
    p.setAttribute("lang", LANG === "en" ? "en" : "ar");
    p.setAttribute("role", "dialog");
    p.setAttribute("aria-label", T("chat.title", "دردشة مع مستر كريم"));

    var hd = el("div", "hd");
    hd.appendChild(avatarNode());
    var who = el("div", "who");
    who.appendChild(el("b", null, T("chat.title", "دردشة مع مستر كريم")));
    /* وعد وقت الرد اختياري: لو النص فاضي السطر ما يتعرضش خالص. */
    var stText = T("chat.status", "");
    if (stText) {
      /* من غير نقطة «متصل» — سطر نصي بس لو كريم حب يكتب واحد. */
      var st = el("div", "st");
      st.appendChild(el("span", null, stText));
      who.appendChild(st);
    }
    hd.appendChild(who);
    var x = el("button", "x", "✕");
    x.type = "button";
    x.setAttribute("aria-label", T("chat.close", "إغلاق"));
    x.addEventListener("click", closePanel);
    hd.appendChild(x);
    p.appendChild(hd);

    var ms = el("div", "ms");
    ms.id = "sc-ms";
    p.appendChild(ms);
    var q = el("div", "q");
    q.id = "sc-q";
    p.appendChild(q);

    var ft = el("div", "ft");
    var ta = document.createElement("textarea");
    ta.id = "sc-ta";
    ta.rows = 1;
    ta.placeholder = T("chat.ph", "اكتب رسالتك هنا…");
    ta.addEventListener("input", function () {
      ta.style.height = "auto";
      ta.style.height = Math.min(120, ta.scrollHeight) + "px";
    });
    var send = el("button", "send");
    send.type = "button";
    send.setAttribute("aria-label", T("chat.send", "ابعت"));
    send.innerHTML = SEND;
    send.addEventListener("click", function () { submit(send); });
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(send); }
    });
    ft.appendChild(ta);
    ft.appendChild(send);
    var wa = el("a", "wa");
    wa.href = window.engWa ? window.engWa(T("chat.wa.msg", "أهلاً، عايز أسأل عن المنصة")) : "https://wa.me/" + WA + "?text=" + encodeURIComponent(T("chat.wa.msg", "أهلاً، عايز أسأل عن المنصة"));
    wa.target = "_blank";
    wa.rel = "noopener";
    var wic = el("span", "wic"); wic.innerHTML = WAI;
    wa.appendChild(wic);
    wa.appendChild(el("b", null, T("chat.wa.option", "أو كلّم مستر كريم على واتساب")));
    p.appendChild(wa);
    p.appendChild(ft);
    document.body.appendChild(p);
    /* شاشة الترحيب بتظهر فورًا — الشات ما يفضلش فاضي وهو بيحمّل الرسايل. */
    renderMessages([]);
    if (QUICK.length) renderQuick(false);
    syncTheme();
    return p;
  }

  function closePanel() {
    var p = document.getElementById(PANEL);
    if (p) p.classList.remove("on");
    var b = document.getElementById(BTN);
    if (b) b.classList.remove("on");
    open = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function submit(btn) {
    var s = session();
    var ta = document.getElementById("sc-ta");
    if (!s || !ta) return;
    var body = String(ta.value || "").trim();
    if (!body) return;
    btn.disabled = true;
    ta.value = "";
    ta.style.height = "auto";
    rpc("support_send", { p_body: body }, s.token).then(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) { ta.value = body; return; }
      loadMessages(s);
      autoAnswer(body);
    }, function () { btn.disabled = false; ta.value = body; });
  }

  function renderMessages(msgs) {
    var box = document.getElementById("sc-ms");
    if (!box) return;
    box.innerHTML = "";
    if (!msgs || !msgs.length) {
      /* شاشة الترحيب: كارت فيه الترحيب ووعد وقت الرد وزرار يفتح الكتابة. */
      var hi = el("div", "hi");
      var card = el("div", "wc");
      card.appendChild(avatarNode());
      card.appendChild(el("b", null, T("chat.empty", "Hi! Send us a message and we'll get back to you.")));
      /* سطر الحالة ظاهر في الهيدر فوق، فمش بنكرره في كارت الترحيب */
      var go = el("button", "go", T("chat.start", "ابدأ المحادثة"));
      go.type = "button";
      go.addEventListener("click", function () {
        var ta = document.getElementById("sc-ta");
        if (ta) { try { ta.focus(); } catch (e) {} }
      });
      card.appendChild(go);
      hi.appendChild(card);
      box.appendChild(hi);
      return;
    }
    msgs.forEach(function (m) {
      var wrap = el("div", "m " + (m.sender === "admin" ? "a" : "s"));
      wrap.appendChild(el("div", "b", m.body));
      wrap.appendChild(el("div", "t", clock(m.at)));
      box.appendChild(wrap);
    });
    box.scrollTop = box.scrollHeight;
  }

  function loadMessages(s) {
    return rpc("support_my_thread", {}, s.token).then(function (r) {
      if (!r || !r.ok) return;
      renderMessages(r.messages || []);
      unread = 0;
      paintUnread();
    });
  }

  /* ===== الأسئلة الجاهزة بقت محادثة حقيقية =====
     الضغط على سؤال بيبعته فورًا كرسالة من الطالب، وبعده مؤشر «بيكتب…» ثم رد
     قصير من نفس قاعدة الردود (support_replies). أول ما يحصل أول رد الشيبس
     بتتقفل وتفضل زرار صغير «أسئلة تانية» يفتحها تاني. */
  var QUICK = [];
  var USED = {};
  var busy = false;

  var STOP = { "في":1,"من":1,"علي":1,"على":1,"ايه":1,"ازاي":1,"هو":1,"هل":1,"يا":1,"انا":1,"هي":1,"ده":1,"دي":1,"بس":1,"عن":1,"لو":1,"مع":1,"كيف":1,"عايز":1,"ممكن":1,"اكون":1,"كنت":1,"ليه":1,"امتي":1,"فين":1 };

  function norm(x) {
    return String(x == null ? "" : x).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\w\u0600-\u06FF\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function tokens(x) {
    return norm(x).split(" ").map(function (w) { return w.replace(/^ال/, ""); })
      .filter(function (w) { return w.length > 2 && !STOP[w]; });
  }
  function scoreOf(q, row) {
    var tb = tokens((row.label || "") + " " + (row.body || "")), n = 0;
    tokens(q).forEach(function (w) { if (tb.indexOf(w) > -1) n++; });
    return n;
  }
  function bestReply(q) {
    var best = null, bs = 0;
    QUICK.forEach(function (r) {
      var sc = scoreOf(q, r);
      if (sc > bs) { bs = sc; best = r; }
    });
    return bs >= 2 ? best : null;
  }

  function msBox() { return document.getElementById("sc-ms"); }

  function clearWelcome() {
    var box = msBox();
    if (!box) return null;
    var hi = box.querySelector(".hi");
    if (hi) box.innerHTML = "";
    return box;
  }

  function pushBubble(sender, text) {
    var box = clearWelcome();
    if (!box) return;
    var wrap = el("div", "m " + (sender === "admin" ? "a" : "s"));
    wrap.appendChild(el("div", "b", text));
    wrap.appendChild(el("div", "t", clock(new Date().toISOString())));
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
  }

  function typing(on) {
    var box = clearWelcome();
    var old = document.getElementById("sc-typing");
    var who = document.querySelector("#" + PANEL + " .hd .who");
    var st = who ? who.querySelector(".st") : null;
    var label = T("chat.typing", "بيكتب…");
    if (on) {
      if (box && !old) {
        var wrap = el("div", "m a");
        wrap.id = "sc-typing";
        var b = el("div", "b typing");
        b.appendChild(document.createElement("i"));
        b.appendChild(document.createElement("i"));
        b.appendChild(document.createElement("i"));
        b.setAttribute("aria-label", label);
        wrap.appendChild(b);
        box.appendChild(wrap);
        box.scrollTop = box.scrollHeight;
      }
      /* سطر الحالة في الهيدر بيقول «بيكتب…» طول ما هو بيرد. */
      if (who) {
        if (!st) { st = el("div", "st"); st.dataset.made = "1"; st.appendChild(el("span", null, label)); who.appendChild(st); }
        else { st.dataset.prev = st.textContent; (st.querySelector("span") || st).textContent = label; }
      }
    } else {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      if (st) {
        if (st.dataset.made === "1") { if (st.parentNode) st.parentNode.removeChild(st); }
        else if (st.dataset.prev != null) { (st.querySelector("span") || st).textContent = st.dataset.prev; delete st.dataset.prev; }
      }
    }
  }

  function answer(text, delay) {
    busy = true;
    typing(true);
    setTimeout(function () {
      typing(false);
      pushBubble("admin", text);
      busy = false;
      collapseQuick();
    }, delay || (700 + Math.round(Math.random() * 500)));
  }

  /* السؤال والجواب بلغة المنصة: عربي افتراضي، وإنجليزي لما الموقع يتحوّل.
     لو الترجمة ناقصة بنرجع للنسخة الموجودة بدل ما نخلي خانة فاضية. */
  function qKey(r) { return r.id || r.label || r.label_ar; }
  function qLabel(r) { return LANG === "ar" ? (r.label_ar || r.label || "") : (r.label || r.label_ar || ""); }
  function qBody(r) { return LANG === "ar" ? (r.body_ar || r.body || "") : (r.body || r.body_ar || ""); }

  function ask(row) {
    if (busy) return;
    USED[qKey(row)] = 1;
    pushBubble("s", qLabel(row));
    answer(qBody(row));
  }

  function renderQuick(expanded) {
    var q = document.getElementById("sc-q");
    if (!q) return;
    q.innerHTML = "";
    var left = QUICK.filter(function (r) { return !USED[qKey(r)]; });
    if (!left.length) { q.style.display = "none"; return; }
    q.style.display = "";
    var anyUsed = Object.keys(USED).length > 0;
    if (anyUsed && !expanded) {
      var t = el("button", "mini", T("chat.moreq", "أسئلة تانية"));
      t.type = "button";
      t.addEventListener("click", function () { renderQuick(true); });
      q.appendChild(t);
      return;
    }
    left.forEach(function (r) {
      var b = el("button", null, qLabel(r));
      b.type = "button";
      b.addEventListener("click", function () { ask(r); });
      q.appendChild(b);
    });
  }

  function collapseQuick() { renderQuick(false); }

  /* أي رسالة حرة: بندوّر عليها في قاعدة الردود، ولو فيه تطابق بنرد فورًا. */
  function autoAnswer(text) {
    var row = bestReply(text);
    if (!row) return false;
    USED[qKey(row)] = 1;
    answer(row.body);
    return true;
  }

  function loadQuick() {
    var s = session();
    if (!s) return;
    rest("support_replies?select=id,label,body,label_ar,body_ar&published=eq.true&order=position", s.token).then(function (rows) {
      if (!Array.isArray(rows)) return;
      QUICK = rows.filter(function (r) { return r && (r.label || r.label_ar); });
      renderQuick(false);
    });
  }

  function togglePanel(s) {
    var p = document.getElementById(PANEL) || buildPanel();
    syncTheme();
    open = !p.classList.contains("on");
    p.classList.toggle("on", open);
    var b = document.getElementById(BTN);
    if (b) b.classList.toggle("on", open);
    if (open) {
      loadMessages(s);
      loadQuick();
      var ta = document.getElementById("sc-ta");
      if (ta) setTimeout(function () { try { ta.focus(); } catch (e) {} }, 220);
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = setInterval(function () {
        var ss = session();
        if (ss && open) loadMessages(ss);
      }, 20000);
    } else if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  /* تغيير الثيم بعد ما الشات اتفتح لازم يلحق الويدجت كمان. */
  function watchTheme() {
    try {
      new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    } catch (e) {}
  }

  /* زرار EN/عربي في الهيدر بيغيّر lang الموقع؛ الشات بيلحق التغيير فورًا:
     الأسئلة الجاهزة والجواب اللي جاي بلغة المنصة الجديدة. */
  function applyLang() {
    var next = siteLang();
    if (next === LANG) return;
    LANG = next;
    USED = {};
    var p = document.getElementById(PANEL);
    var wasOpen = !!(p && p.classList.contains("on"));
    if (p && p.parentNode) p.parentNode.removeChild(p);
    if (wasOpen) { buildPanel(); var np = document.getElementById(PANEL); if (np) np.classList.add("on"); }
    renderQuick(false);
  }
  function watchLang() {
    try {
      window.addEventListener("storage", function (e) { if (!e || e.key === "site-language" || e.key === null) applyLang(); });
      document.addEventListener("eng:lang", applyLang);
      new MutationObserver(applyLang).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    } catch (e) {}
  }

  function boot() {
    /* تشغيل/إيقاف الويدجت من اللوحة: site_images مفتاح chat.enabled = 0 يخفيه.
       الأفاتار لوجو EK — بيتغيّر من «صور الموقع» مفتاح logo، والنصوص من «نصوص الموقع». */
    rest("site_images?select=key,url&key=in.(logo,chat.enabled)").then(function (rows) {
      var off = false;
      (Array.isArray(rows) ? rows : []).forEach(function (r) {
        if (!r) return;
        if (r.key === "logo" && r.url) avatarUrl = r.url;
        if (r.key === "chat.enabled" && String(r.url) === "0") off = true;
      });
      if (off) return;
      injectCss();
      buildButton();
      watchTheme();
      watchLang();
      var s = session();
      if (!s) return;
      /* الأسئلة الجاهزة بتتحمّل بدري عشان تبقى ظاهرة أول ما الشات يتفتح. */
      loadQuick();
      rpc("support_my_unread", {}, s.token).then(function (n) {
        unread = Number(n) || 0;
        paintUnread();
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* ---------- الزرار العايم ما يغطّيش زرار التسجيل في الرئيسية ----------
     بنراقب زرار «اعمل حساب وابدأ»: طول ما هو في الشاشة، الزرار العايم بيتخبى
     (CSS تحت 900px بس)، وأول ما الطالب ينزل تحته بيرجع. */
  try {
    var heroCta = document.querySelector("header.hero .btn, .hero .btn");
    if (heroCta && window.IntersectionObserver) {
      new IntersectionObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          document.body.classList.toggle("sc-cta-in-view", list[i].isIntersecting);
        }
      }, { threshold: 0.5 }).observe(heroCta);
    }
  } catch (e) {}
})();
