/* حزمة ميزات كورساتي: 15 ملف صغير (قفل الجهاز، التذاكر، اسأل، بوش، دقايق المذاكرة،
   أدمن الطالب، شريط المراجعة، باندل الصف، صلاحية الشهر، كروت امتحانات الشهر، خريطة المنهج،
   أفضل نتيجة، العدّاد، ستريك، PDF الامتحان) في ملف واحد بنفس الترتيب. */
/* ==== js/device-lock.js ==== */
/* device-lock.js - حساب الطالب مربوط بجهاز واحد.
   أول جهاز يدخل بيسجّل نفسه، وأي جهاز تاني بيوقف عند شاشة واضحة بدل ما يفتح
   الكورس. المدرس بيحلّها من لوحة التحكم بزرار «إعادة تعيين الجهاز».
   الربط نفسه في الداتابيز (bind_device) فالطالب ما يقدرش يلوي عليه من المتصفح. */
(function () {
  "use strict";
  if (window.__deviceLock) return;
  window.__deviceLock = true;

  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var DEVICE_KEY = "eg:device-id";
  var BLOCK_ID = "eg-device-block";
  var WA = "https://wa.me/201029973592";

  function en() { return document.documentElement.lang === "en"; }
  function T(ar, eng) { return en() ? eng : ar; }

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }

  function deviceId() {
    var id = null;
    try { id = localStorage.getItem(DEVICE_KEY); } catch (e) {}
    if (id && id.length >= 8) return id;
    var rnd = "";
    try {
      if (window.crypto && crypto.randomUUID) rnd = crypto.randomUUID();
    } catch (e) {}
    if (!rnd) {
      rnd = "dev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    }
    try { localStorage.setItem(DEVICE_KEY, rnd); } catch (e) {}
    return rnd;
  }

  function deviceLabel() {
    var ua = navigator.userAgent || "";
    var os = /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "جهاز";
    var br = /Chrome/.test(ua) && !/Edg/.test(ua) ? "Chrome" : /Safari/.test(ua) && !/Chrome/.test(ua) ? "Safari" : /Firefox/.test(ua) ? "Firefox" : /Edg/.test(ua) ? "Edge" : "";
    return (os + (br ? " · " + br : "")).slice(0, 60);
  }

  function rpc(name, body) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    return fetch(URL + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: KEY,
        Authorization: "Bearer " + s.token
      },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }

  function fmt(d) {
    if (!d) return "";
    try {
      return new Date(d).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    } catch (e) { return String(d); }
  }

  /* شاشة «جهاز تاني» بقت مسار طلب: الطالب يبعت طلب فتح، وكريم يوافق من اللوحة. */
  function showBlock(info) {
    var old = document.getElementById(BLOCK_ID);
    if (old) old.parentNode.removeChild(old);
    var wrap = document.createElement("div");
    wrap.id = BLOCK_ID;
    wrap.setAttribute("dir", en() ? "ltr" : "rtl");
    wrap.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,18,28,.94);overflow:auto";
    var card = document.createElement("div");
    card.style.cssText = "max-width:420px;width:100%;background:#0C1B2A;border:1px solid #1B2D42;border-radius:20px;padding:22px 18px;text-align:center;color:#F2F7FB;font-family:inherit";
    var icon = document.createElement("div");
    icon.textContent = "🔒";
    icon.style.cssText = "font-size:34px;margin-bottom:8px";
    var h = document.createElement("h2");
    h.textContent = T("الحساب مفتوح على جهاز تاني", "This account is open on another device");
    h.style.cssText = "font-size:1.1rem;margin:0 0 8px;color:#F2F7FB";
    var p = document.createElement("p");
    p.textContent = T("كل حساب مسموح له بجهازين (موبايل + لابتوب مثلًا). الجهاز الجديد بيقفل الحساب لحد ما مستر كريم يوافق، عشان الحساب ما يتشاركش بين طلبة تانية.",
      "Each account may use two devices (a phone and a laptop, for example). A new device locks the account until your teacher approves, so the account is not shared between students.");
    var steps = document.createElement("ol");
    steps.style.cssText = "text-align:start;font-size:.85rem;line-height:1.9;color:#9BB0C2;margin:0 0 12px;padding-inline-start:20px";
    [T("دوس «اطلب فتح على الجهاز الجديد».", "Tap “Request unlock for this device”."),
     T("مستر كريم بيوصله الطلب على طول، وبيوافق عليه.", "Your teacher gets the request right away and approves it."),
     T("أول ما يوافق، الصفحة بتفتح لوحدها من غير ما تعمل حاجة.", "Once approved, the page opens by itself.")
    ].forEach(function (line) { var li = document.createElement("li"); li.textContent = line; steps.appendChild(li); });
    p.style.cssText = "font-size:.9rem;line-height:1.8;color:#9BB0C2;margin:0 0 12px";
    var meta = document.createElement("p");
    meta.textContent = info && info.since ? T("مربوط من", "bound since ") + fmt(info.since) : "";
    meta.style.cssText = "font-size:.78rem;color:#7C93A8;margin:0 0 14px";
    var note = document.createElement("p");
    note.style.cssText = "font-size:.85rem;color:#7ff0ff;margin:0 0 12px;min-height:1em";
    var ask = document.createElement("button");
    ask.type = "button";
    ask.textContent = T("اطلب فتح على الجهاز الجديد", "Request unlock for this device");
    ask.style.cssText = "width:100%;min-height:46px;border:0;border-radius:14px;background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B;font:inherit;font-weight:800;cursor:pointer;margin-bottom:10px";
    var wa = document.createElement("a");
    wa.href = WA + "?text=" + encodeURIComponent(T("أنا محتاج تفعيل حسابي على جهاز جديد", "I need my account activated on a new device"));
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.textContent = T("كلّم مستر كريم على واتساب", "Message the teacher on WhatsApp");
    wa.style.cssText = "display:block;background:transparent;border:1px solid #1B2D42;color:#9BB0C2;font-weight:700;text-decoration:none;border-radius:14px;padding:12px 16px;margin-bottom:10px";
    var out = document.createElement("button");
    out.type = "button";
    out.textContent = T("خروج من الحساب", "Sign out");
    out.style.cssText = "width:100%;background:none;border:0;color:#9BB0C2;font-size:.85rem;text-decoration:underline;cursor:pointer;padding:8px";
    out.addEventListener("click", function () {
      try {
        if (window.__sb && window.__sb.auth && window.__sb.auth.signOut) { window.__sb.auth.signOut(); }
        else { localStorage.removeItem("sb-muylazfwejossqxfxgis-auth-token"); location.href = "login.html"; }
      } catch (e) { location.href = "login.html"; }
    });
    card.appendChild(icon); card.appendChild(h); card.appendChild(p); card.appendChild(steps); card.appendChild(meta);
    card.appendChild(note); card.appendChild(ask); card.appendChild(wa); card.appendChild(out);
    wrap.appendChild(card);
    document.body.appendChild(wrap);

    function waiting(sinceTxt) {
      note.textContent = sinceTxt
        ? T("طلبك اتبعت ومستني موافقة مستر كريم (من " + sinceTxt + ").", "Request sent, waiting for your teacher's approval.")
        : T("طلبك اتبعت ومستني موافقة مستر كريم.", "Request sent, waiting for your teacher's approval.");
      ask.disabled = true;
      ask.textContent = T("الطلب مستني الموافقة…", "Waiting for approval…");
      ask.style.opacity = ".6";
    }

    /* لو فيه طلب سابق، بنوريه على طول */
    rpc("my_device_unlock_request", {}).then(function (r) {
      var d = (r && r.data) || {};
      if (d.status === "pending") waiting(d.created_at ? fmt(d.created_at) : "");
      else if (d.status === "rejected") note.textContent = T("طلبك الأخير اترفض. تقدر تبعت طلب جديد بعد 24 ساعة.", "Your last request was declined. You can ask again in 24 hours.");
    });

    ask.addEventListener("click", function () {
      ask.disabled = true;
      ask.textContent = T("بنبعت الطلب…", "Sending…");
      rpc("request_device_unlock", { p_device_id: deviceId(), p_label: deviceLabel() }).then(function (r) {
        var d = (r && r.data) || {};
        if (d.ok && d.bound) { hideBlock(); location.reload(); return; }
        if (d.ok && d.pending) { waiting(d.since ? fmt(d.since) : ""); return; }
        ask.disabled = false;
        ask.textContent = T("اطلب فتح على الجهاز الجديد", "Request unlock for this device");
        if (d.reason === "too_soon") note.textContent = T("بعت طلب قبل كده قريب. تقدر تبعت طلب جديد بعد 24 ساعة من آخر طلب.", "You already asked recently. You can ask again 24 hours after your last request.");
        else note.textContent = T("مش قادر أبعت الطلب دلوقتي، جرّب تاني أو كلّم مستر كريم على واتساب.", "Could not send the request. Try again or message your teacher.");
      }, function () {
        ask.disabled = false;
        ask.textContent = T("اطلب فتح على الجهاز الجديد", "Request unlock for this device");
        note.textContent = T("الشبكة قطعت والطلب مبعتش. جرّب تاني.", "Network problem, request not sent. Try again.");
      });
    });
  }

  function hideBlock() {
    var b = document.getElementById(BLOCK_ID);
    if (b) b.parentNode.removeChild(b);
  }

  var lastUid = null;

  function check() {
    var s = session();
    if (!s) { hideBlock(); lastUid = null; return; }
    if (lastUid === s.uid && document.getElementById(BLOCK_ID)) return;
    lastUid = s.uid;
    /* المدرس والمساعدين بيديروا المنصة من أكتر من جهاز، فقفل الجهاز للطلبة بس. */
    exempt(s.uid).then(function (skip) {
      if (skip) { hideBlock(); return; }
      /* مفتاح «قفل الجهاز» من تاب المميزات: لو مقفول، مفيش قفل خالص. */
      return rpc("feature_flags", {}).then(function (fr) {
        var flags = (fr && fr.data) || {};
        if (flags.device_lock === false) { hideBlock(); return; }
        return bindAndMaybeBlock();
      });
    });
  }

  function bindAndMaybeBlock() {
    return new Promise(function (resolve) {
      var s = session();
      if (!s) { hideBlock(); return resolve(); }
      rpc("bind_device", { p_device_id: deviceId(), p_label: deviceLabel() }).then(function (r) {
        if (r.error) { resolve(); return; } // مشكلة شبكة: منقفلش الطالب برّا
        var d = r.data || {};
        if (d.ok) { hideBlock(); resolve(); return; }
        if (d.reason === "other_device") { showBlock(d); resolve(); return; }
        resolve();
      }, function () { resolve(); });
    });
  }

  var exemptCache = {};
  function exempt(uid) {
    if (Object.prototype.hasOwnProperty.call(exemptCache, uid)) return Promise.resolve(exemptCache[uid]);
    return Promise.all([rpc("am_i_admin", {}), rpc("am_assistant", {})]).then(function (rs) {
      var ex = rs.some(function (r) { return r && !r.error && r.data === true; });
      exemptCache[uid] = ex;
      return ex;
    }, function () { return false; });
  }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    check();
    if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
      window.__sb.auth.onAuthStateChange(function () { setTimeout(check, 0); });
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

/* ==== js/ticket-unread.js ==== */
/* ticket-unread.js - شارة «جديد» على التذاكر والرسايل، للطالب والمدرس.
   بتقرأ حالة القراءة من ticket_messages.read_by_admin_at / read_by_student_at،
   وبتعلّم الرسايل مقروءة لما التذكرة تتفتح. ومبتعملش أي جدول جديد. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var isAdminPage = /\/admin\.html$/.test(location.pathname);
  var isCoursePage = /\/course\.html$/.test(location.pathname);
  var isProfilePage = /\/profile\.html$/.test(location.pathname);
  if (!isAdminPage && !isCoursePage && !isProfilePage) return;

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
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* شارة التاب لازم تبقى بـ::after مش عنصر جوه الزر، لأن كود التابات في
     course.html بيقارن نص الزر نفسه («المزيد») وبيخفي أي تاب نصّه مختلف. */
  (function () {
    if (document.getElementById("eg-unread-css")) return;
    var st = document.createElement("style");
    st.id = "eg-unread-css";
    st.textContent =
      "#app .ctab.eg-unread{position:relative;padding-inline-end:26px!important}" +
      "#app .ctab.eg-unread.eg-unread::after{content:attr(data-eg-unread)!important;" +
      "position:absolute;top:50%;transform:translateY(-50%);inset-inline-end:6px;" +
      "min-width:16px;height:16px;line-height:16px;padding:0 4px;border-radius:999px;" +
      "background:#FF4D4F;color:#fff;font-size:10px;font-weight:800;text-align:center}" +
      "#adm-nav .adm-navbtn[data-eg-unread]::after,#adm-menu-btn[data-eg-unread]::after{" +
      "content:attr(data-eg-unread)!important;display:inline-block;min-width:18px;height:18px;" +
      "line-height:18px;padding:0 5px;margin-inline-start:6px;border-radius:999px;background:#FF4D4F;" +
      "color:#fff;font-size:11px;font-weight:800;text-align:center}";
    (document.head || document.documentElement).appendChild(st);
  })();
  /* وسم الدرس #L:<uuid> بيتخزن في نص الرسالة عشان نعرف السؤال جاي من أي درس،
     بس مش لازم يظهر للطالب ولا للمدرس. */
  var LESSON_TAG = /#L:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\s*/gi;
  window.__egCleanBody = function (s) {
    return String(s == null ? "" : s).replace(LESSON_TAG, "").trim();
  };
  function dot() {
    var d = el("span", "eg-unread-dot", "");
    d.style.cssText = "display:inline-block;min-width:18px;height:18px;line-height:18px;padding:0 5px;border-radius:999px;" +
      "background:#FF4D4F;color:#fff;font-size:11px;font-weight:800;text-align:center;margin-inline-start:6px";
    return d;
  }

  /* ---------- الطالب ---------- */
  function studentRefresh() {
    var s = session();
    if (!s) return;
    api("ticket_messages?select=id,ticket_id&sender=eq.teacher&read_by_student_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintStudentTab(n);
      paintTicketCard(n);
      paintFab(n);
    });
    /* الأدمن بيفتح صفحة الكورس كمان، وكارت «تذاكر الطلاب» موجود هناك. */
    api("ticket_messages?select=id&sender=eq.student&read_by_admin_at=is.null&limit=200").then(function (r2) {
      paintAdminCard((!r2.error && r2.data) ? r2.data.length : 0);
    });
    api("student_messages?select=id&read_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintDirect(n);
    });
  }

  function moreTab() {
    var tabs = document.querySelectorAll("#app button, #app a, .tabs button, .tab, [data-tab]");
    for (var i = 0; i < tabs.length; i++) {
      if ((tabs[i].textContent || "").trim().indexOf("المزيد") === 0) return tabs[i];
    }
    return null;
  }
  function paintStudentTab(n) {
    var tab = moreTab();
    if (!tab) return;
    if (n) {
      tab.setAttribute("data-eg-unread", String(n));
      tab.classList.add("eg-unread");
    } else {
      tab.removeAttribute("data-eg-unread");
      tab.classList.remove("eg-unread");
    }
  }
  /* نقطة حمراء على زرار «اسأل عن الدرس» بعدد الردود اللي الطالب ماشفهاش. */
  function paintFab(n) {
    var fab = document.getElementById("ls-ask-fab");
    if (!fab) return;
    var b = fab.querySelector(".eg-fab-badge");
    if (!b) {
      b = el("span", "eg-fab-badge", "");
      b.style.cssText = "position:absolute;top:-5px;inset-inline-start:-5px;min-width:18px;height:18px;line-height:18px;padding:0 5px;border-radius:999px;background:#FF4D4F;color:#fff;font-size:11px;font-weight:800;text-align:center";
      fab.style.position = "fixed";
      fab.appendChild(b);
    }
    b.textContent = n ? String(n) : "";
    b.style.display = n ? "inline-block" : "none";
  }

  function ticketCard() {
    var all = document.querySelectorAll("h2,h3,h4,b,strong");
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || "").indexOf("تذاكر الدعم") >= 0) return all[i].closest(".card,section,article,div");
    }
    return null;
  }
  var cardBadge = null;
  function paintTicketCard(n) {
    var card = ticketCard();
    if (!card) return;
    var head = card.querySelector("h2,h3,h4,b,strong");
    if (!head) return;
    if (!cardBadge || !cardBadge.parentNode) { cardBadge = dot(); head.appendChild(cardBadge); }
    cardBadge.textContent = n ? String(n) : "";
    cardBadge.style.display = n ? "inline-block" : "none";
  }

  /* ---------- رسايل مستر كريم المباشرة ---------- */
  var directCard = null;
  function paintDirect(unreadCount) {
    if (!directCard) buildDirectCard();
    if (!directCard) return;
    var badge = directCard.querySelector(".eg-dm-badge");
    if (badge) {
      badge.textContent = unreadCount ? String(unreadCount) : "";
      badge.style.display = unreadCount ? "inline-block" : "none";
    }
    directCard.style.display = "";
  }
  /* الطالب بيرد على رسالة مباشرة: بنفتح تذكرة عادية فيها ردّه + الرسالة
     الأصلية، فالسؤال يظهر للمدرس في «أسئلة الطلبة» بنفس نظام التذاكر. */
  function replyForm(row, msg, acts) {
    if (row.querySelector(".eg-dm-reply")) return;
    acts.style.display = "none";
    var box = el("div", "eg-dm-reply");
    box.style.cssText = "margin-top:8px;display:grid;gap:8px";
    var ta = document.createElement("textarea");
    ta.rows = 3;
    ta.placeholder = "اكتب ردك لمستر كريم…";
    ta.style.cssText = "width:100%;box-sizing:border-box;border-radius:12px;padding:10px 12px;font:inherit;" +
      "font-size:.88rem;background:#08161F;color:#F2F7FB;border:1px solid var(--edge);resize:vertical";
    var send = el("button", "", "ابعت الرد");
    send.type = "button";
    send.style.cssText = "background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B;border:0;" +
      "border-radius:12px;padding:10px;font:inherit;font-size:.85rem;font-weight:800;cursor:pointer";
    var status = el("p", "", "");
    status.style.cssText = "margin:0;font-size:.75rem;color:var(--muted)";
    box.appendChild(ta); box.appendChild(send); box.appendChild(status);
    row.appendChild(box);
    ta.focus();

    send.addEventListener("click", function () {
      var text = String(ta.value || "").trim();
      if (!text) { status.textContent = "اكتب ردك الأول."; return; }
      if (!session()) { status.textContent = "سجّل دخولك الأول."; return; }
      send.disabled = true;
      status.textContent = "بنبعت…";
      var original = String(msg.body || "").replace(/\s+/g, " ").trim();
      if (original.length > 300) original = original.slice(0, 300) + "…";
      var subject = "رد على رسالة مستر كريم — " +
        new Date(msg.created_at).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
      api("tickets", {
        method: "POST", body: { subject: subject.slice(0, 120) }, prefer: "return=representation"
      }).then(function (r) {
        if (r.error || !Array.isArray(r.data) || !r.data.length) {
          send.disabled = false;
          status.textContent = "مش قادر أبعت دلوقتي، جرّب تاني.";
          return;
        }
        var tid = r.data[0].id;
        var body = text + "\n\n— ردًّا على رسالتك: «" + original + "»";
        api("ticket_messages", {
          method: "POST", body: { ticket_id: tid, sender: "student", body: body }
        }).then(function (m) {
          send.disabled = false;
          if (m.error) { status.textContent = "التذكرة اتفتحت بس الرد ما اتبعتش، جرّب تاني."; return; }
          api("student_messages?id=eq." + encodeURIComponent(msg.id), {
            method: "PATCH", body: { read_at: new Date().toISOString() }
          }).then(function () { if (window.__egRefreshTicketBadges) window.__egRefreshTicketBadges(); });
          box.textContent = "";
          var ok = el("p", "", "وصل لمستر كريم ✓ — هتلاقي ردّه في «تذاكر الدعم» تحت.");
          ok.style.cssText = "margin:0;font-size:.8rem;color:#5EE0F5;font-weight:700";
          box.appendChild(ok);
          row.style.background = "";
          row.style.borderColor = "var(--edge)";
          var bd = directCard.querySelector(".eg-dm-badge");
          if (bd) bd.style.display = "none";
        });
      });
    });
  }

  function buildDirectCard() {
    var host = null;
    var card = ticketCard();
    if (card && card.parentNode) host = card.parentNode;
    if (!host) {
      var box = document.getElementById("extras5-box");
      if (box) host = box;
    }
    if (!host) return;
    directCard = el("div", "card");
    directCard.id = "eg-direct-messages";
    var h = el("h3", "", "📩 رسايل من مستر كريم");
    var badge = dot(); badge.className = "eg-unread-dot eg-dm-badge";
    h.appendChild(badge);
    directCard.appendChild(h);
    var list = el("div", "");
    list.style.cssText = "display:grid;gap:8px;margin-top:8px";
    directCard.appendChild(list);
    var empty = el("p", "", "مفيش رسايل جديدة.");
    empty.style.cssText = "font-size:.85rem;color:var(--muted);margin:0";
    list.appendChild(empty);
    directCard.style.display = "none";
    if (card && card.parentNode) card.parentNode.insertBefore(directCard, card.nextSibling);
    else host.appendChild(directCard);

    api("student_messages?select=id,body,created_at,read_at&order=created_at.desc&limit=30").then(function (r) {
      list.textContent = "";
      var rows = (!r.error && r.data) || [];
      if (!rows.length) {
        var p = el("p", "", "مفيش رسايل من مستر كريم.");
        p.style.cssText = "font-size:.85rem;color:var(--muted);margin:0";
        list.appendChild(p);
        return;
      }
      rows.forEach(function (m) {
        var row = el("div", "");
        row.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:10px 12px;" + (m.read_at ? "" : "background:rgba(18,200,220,.07);border-color:rgba(18,200,220,.35)");
        var b = el("p", "", m.body);
        b.style.cssText = "margin:0;font-size:.9rem;line-height:1.75;white-space:pre-wrap";
        var t = el("div", "", new Date(m.created_at).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }));
        t.style.cssText = "font-size:.7rem;color:var(--muted);margin-top:4px";
        var acts = el("div", "");
        acts.style.cssText = "display:flex;justify-content:flex-start;margin-top:6px";
        var rb = el("button", "", "رد على الرسالة");
        rb.type = "button";
        rb.style.cssText = "background:none;border:1px solid rgba(94,224,245,.45);color:#5EE0F5;" +
          "border-radius:999px;padding:6px 12px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer";
        rb.addEventListener("click", function () { replyForm(row, m, acts); });
        acts.appendChild(rb);
        row.appendChild(b); row.appendChild(t); row.appendChild(acts);
        list.appendChild(row);
      });
      /* مش بنعلّمها مقروءة غير لما الطالب يضغط على الكارت، عشان الشارة تفضل
         ظاهرة لحد ما يشوف الرسالة فعلاً. */
      var unread = rows.filter(function (m) { return !m.read_at; });
      var head = directCard.querySelector("h3");
      if (head && unread.length && !head.dataset.wired) {
        head.dataset.wired = "1";
        head.style.cursor = "pointer";
        head.addEventListener("click", function () {
          api("student_messages?id=in.(" + unread.map(function (m) { return m.id; }).join(",") + ")", {
            method: "PATCH", body: { read_at: new Date().toISOString() }
          }).then(function () {
            var badge = directCard.querySelector(".eg-dm-badge");
            if (badge) badge.style.display = "none";
            unread.forEach(function (m) { m.read_at = new Date().toISOString(); });
          });
        });
      }
    });
  }

  /* extras5 بينادي الدالة دي لما الطالب يفتح تذكرة. */
  window.__egMarkTicketRead = function (ticketId) {
    if (!ticketId) return;
    api("ticket_messages?ticket_id=eq." + encodeURIComponent(ticketId) + "&sender=eq.teacher&read_by_student_at=is.null", {
      method: "PATCH", body: { read_by_student_at: new Date().toISOString() }
    }).then(function () { studentRefresh(); });
  };
  /* extras6 بينادي الدالة دي لما المدرس يفتح تذكرة. */
  window.__egMarkTicketReadAdmin = function (ticketId) {
    if (!ticketId) return;
    api("ticket_messages?ticket_id=eq." + encodeURIComponent(ticketId) + "&sender=eq.student&read_by_admin_at=is.null", {
      method: "PATCH", body: { read_by_admin_at: new Date().toISOString() }
    }).then(function () { adminRefresh(); });
  };

  /* ---------- المدرس ---------- */
  /* الشارة على زر «أسئلة الطلبة» وعلى عنوان الشاشة في الهيدر (الموبايل).
     بـ attribute + ::after عشان نص الزر يفضل زي ما هو — admin-app بياخد نص
     الزر ويعرضه في الهيدر. */
  function paintNavBadge(n) {
    var targets = [document.getElementById("adm-nav-tickets"), document.getElementById("adm-menu-btn")];
    for (var i = 0; i < targets.length; i++) {
      var b = targets[i];
      if (!b) continue;
      if (n) b.setAttribute("data-eg-unread", String(n));
      else b.removeAttribute("data-eg-unread");
    }
  }
  function adminRefresh() {
    var s = session();
    if (!s) return;
    api("ticket_messages?select=id,ticket_id&sender=eq.student&read_by_admin_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintNavBadge(n);
      paintAdminCard(n);
      messagesBanner(n);
    });
    messagesRefresh();
  }

  /* ---------- «الرسائل» المباشرة: رقم المدرس ----------
     الرقم بيعد الرسايل اللي الطلبة مقروهاش (read_at = null)، مش اللي
     المدرس شافها — دي الحاجة اللي بتهمه فعلاً. */
  function paintMessagesNav(n) {
    var btn = document.querySelector('#adm-nav .adm-navbtn[data-screen="messages"]');
    if (!btn) return;
    if (n) btn.setAttribute("data-eg-unread", String(n));
    else btn.removeAttribute("data-eg-unread");
  }
  function messagesRefresh() {
    api("student_messages?select=id&read_at=is.null&limit=500").then(function (r) {
      paintMessagesNav((!r.error && r.data) ? r.data.length : 0);
    });
  }
  function paintAdminCard(n) {
    var all = document.querySelectorAll("h2,h3,h4,b,strong");
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || "").indexOf("تذاكر الطلاب") >= 0) {
        var head = all[i];
        var b = head.querySelector(".eg-unread-dot");
        if (!b) { b = dot(); b.className = "eg-unread-dot"; head.appendChild(b); }
        b.textContent = n ? String(n) : "";
        b.style.display = n ? "inline-block" : "none";
        return;
      }
    }
  }

  function messagesBanner(n) {
    var host = document.getElementById("adm-screen");
    if (!host) return;
    var old = document.getElementById("eg-tickets-banner");
    var visible = host.textContent && host.textContent.indexOf("الرسالة بتظهر في حساب الطالب") >= 0;
    if (!visible) { if (old) old.remove(); return; }
    if (!n) { if (old) old.remove(); return; }
    var box = old || document.createElement("div");
    box.id = "eg-tickets-banner";
    box.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#FFFAEB;border:1px solid #FEC84B;" +
      "border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:13px;color:#7A2E0E;font-weight:600";
    box.textContent = "";
    var txt = document.createElement("span");
    txt.textContent = "عندك " + n + " رسالة جديدة من طلبة في «تذاكر الطلاب» — التذاكر والرد بتظهر في صفحة الكورس.";
    var a = document.createElement("a");
    a.href = "course.html";
    a.textContent = "افتح صفحة الكورس";
    a.style.cssText = "background:#B54708;color:#fff;text-decoration:none;border-radius:8px;padding:6px 12px;font-weight:700";
    box.appendChild(txt); box.appendChild(a);
    if (!old) host.insertBefore(box, host.firstChild);
  }

  window.__egRefreshTicketBadges = function () { if (isAdminPage) adminRefresh(); else studentRefresh(); };

  function tick() {
    if (!session()) return;
    if (isAdminPage) adminRefresh(); else studentRefresh();
  }
  var obs = new MutationObserver(function () { clearTimeout(obs._t); obs._t = setTimeout(tick, 600); });
  function start() {
    tick();
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(tick, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else setTimeout(start, 800);
})();

/* ==== js/lesson-ask.js ==== */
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
 /* 📷 إرفاق صورة السؤال: بنصغّرها في المتصفح (أقصى 1100px، JPEG) وبعدين بنرفعها
    على نفس bucket التسجيلات اللي الطلبة بيرفعوا عليه أصلًا، والرسالة بتحمل مسارها.
    الصورة بتظهر للطالب وللأدمن عن طريق js/ticket-media.js. */
 var shot = null;
 var attachRow = el("div", "");
 attachRow.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px";
 var pickBtn = el("button", "", "📷 صورة السؤال");
 pickBtn.type = "button";
 pickBtn.style.cssText = "background:#0F2233;color:#5EE0F5;border:1px solid rgba(94,224,245,.4);border-radius:12px;padding:9px 13px;font:inherit;font-size:.84rem;font-weight:700;cursor:pointer";
 var fileIn = document.createElement("input");
 fileIn.type = "file";
 fileIn.accept = "image/*";
 fileIn.style.display = "none";
 var shotNote = el("span", "", "");
 shotNote.style.cssText = "font-size:.8rem;color:#7C93A8";
 attachRow.appendChild(pickBtn);
 attachRow.appendChild(fileIn);
 attachRow.appendChild(shotNote);
 sheet.appendChild(attachRow);
 /* 🎙 تسجيل صوتي للسؤال: تسجيل من الميكروفون (أقصى ٩٠ ثانية)، رفع على نفس bucket
    التسجيلات، والرسالة بتحمل مساره — js/ticket-media.js بيعرضه مشغّل صوت. */
 var voice = null, rec = null, recChunks = [], recT0 = 0, recTimer = null;
 var voiceBtn = el("button", "", "🎙 سجّل صوتك");
 voiceBtn.type = "button";
 voiceBtn.style.cssText = "background:#0F2233;color:#5EE0F5;border:1px solid rgba(94,224,245,.4);border-radius:12px;padding:9px 13px;font:inherit;font-size:.84rem;font-weight:700;cursor:pointer";
 var voiceNote = el("span", "", "");
 voiceNote.style.cssText = "font-size:.8rem;color:#7C93A8";
 attachRow.appendChild(voiceBtn);
 attachRow.appendChild(voiceNote);
 function stopRec() {
   if (recTimer) { clearInterval(recTimer); recTimer = null; }
   try { if (rec && rec.state !== "inactive") rec.stop(); } catch (e) {}
 }
 voiceBtn.addEventListener("click", function () {
   if (rec && rec.state === "recording") { stopRec(); return; }
   var s = session();
   if (!s) { voiceNote.textContent = "سجّل دخولك الأول."; return; }
   if (!navigator.mediaDevices || !window.MediaRecorder) { voiceNote.textContent = "المتصفح ده مش بيسجّل صوت."; return; }
   navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
     recChunks = [];
     var mime = "";
     try { if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) mime = "audio/webm;codecs=opus"; } catch (e) {}
     rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
     rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
     rec.onstop = function () {
       try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
       voiceBtn.textContent = "🎙 سجّل صوتك";
       var blob = new Blob(recChunks, { type: rec.mimeType || "audio/webm" });
       if (!blob.size) { voiceNote.textContent = "التسجيل فاضي، جرّب تاني."; return; }
       voiceNote.textContent = "بنرفع التسجيل…";
       var ext = /mp4/.test(blob.type) ? "m4a" : /ogg/.test(blob.type) ? "ogg" : "webm";
       var path = s.uid + "/ticket-voice-" + Date.now() + "." + ext;
       fetch(URL + "/storage/v1/object/voice-recordings/" + path, {
         method: "POST",
         headers: { apikey: KEY, Authorization: "Bearer " + s.token, "Content-Type": blob.type || "audio/webm", "x-upsert": "false" },
         body: blob
       }).then(function (r) {
         if (!r.ok) { voiceNote.textContent = "الرفع مش راضي يعدّي، جرّب تاني."; return; }
         voice = { path: path };
         voiceNote.textContent = "التسجيل جاهز ✓ (" + Math.max(1, Math.round(blob.size / 1024)) + " كيلو)";
       }, function () { voiceNote.textContent = "الرفع مش راضي يعدّي، جرّب تاني."; });
     };
     rec.start();
     recT0 = Date.now();
     voiceBtn.textContent = "⏹ وقّف التسجيل";
     voiceNote.textContent = "بنسجّل… 0s";
     recTimer = setInterval(function () {
       var sec = Math.round((Date.now() - recT0) / 1000);
       voiceNote.textContent = "بنسجّل… " + sec + "s";
       if (sec >= 90) stopRec();
     }, 500);
   }, function () {
     voiceNote.textContent = "مش قادر أوصل للميكروفون. اسمح للمتصفح بالتسجيل وجرّب تاني.";
   });
 });
 function shrinkImg(file, cb) {
   var img = new Image();
   var u = window.URL.createObjectURL(file);
   img.onload = function () {
     var max = 1100, w = img.width, h = img.height;
     if (w > max || h > max) { var sc = Math.min(max / w, max / h); w = Math.round(w * sc); h = Math.round(h * sc); }
     var cv = document.createElement("canvas");
     cv.width = w; cv.height = h;
     try { cv.getContext("2d").drawImage(img, 0, 0, w, h); } catch (e) { window.URL.revokeObjectURL(u); cb(null); return; }
     window.URL.revokeObjectURL(u);
     try { cv.toBlob(function (b) { cb(b); }, "image/jpeg", 0.72); } catch (e) { cb(null); }
   };
   img.onerror = function () { window.URL.revokeObjectURL(u); cb(null); };
   img.src = u;
 }
 pickBtn.addEventListener("click", function () { fileIn.click(); });
 fileIn.addEventListener("change", function () {
   var f = fileIn.files && fileIn.files[0];
   if (!f) return;
   var s = session();
   if (!s) { shotNote.textContent = "سجّل دخولك الأول."; return; }
   shotNote.textContent = "بنجهّز الصورة…";
   pickBtn.disabled = true;
   shrinkImg(f, function (blob) {
     if (!blob) { shotNote.textContent = "الصورة مش راضية تتقري، جرّب صورة تانية."; pickBtn.disabled = false; return; }
     var path = s.uid + "/ticket-" + Date.now() + ".jpg";
     fetch(URL + "/storage/v1/object/voice-recordings/" + path, {
       method: "POST",
       headers: { apikey: KEY, Authorization: "Bearer " + s.token, "Content-Type": "image/jpeg", "x-upsert": "false" },
       body: blob
     }).then(function (r) {
       pickBtn.disabled = false;
       if (!r.ok) { shotNote.textContent = "الرفع مش راضي يعدّي، جرّب تاني."; return; }
       shot = { path: path };
       shotNote.textContent = "الصورة جاهزة ✓ هتتبعت مع سؤالك";
     }, function () {
       pickBtn.disabled = false;
       shotNote.textContent = "الرفع مش راضي يعدّي، جرّب تاني.";
     });
   });
 });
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
          body: { ticket_id: tid, sender: "student", body: text + (shot ? "\n#IMG:voice-recordings/" + shot.path : "") + (voice ? "\n#AUD:voice-recordings/" + voice.path : "") + (id ? "\n#L:" + id : "") }
        }).then(function (m) {
          send.disabled = false;
          if (m.error) { status.textContent = "التذكرة اتفتحت بس الرسالة ما اتبعتتش، جرّب تاني."; return; }
          ta.value = "";
          status.textContent = "وصل لمستر كريم ✓ — أول ما يرد هيجيلك إشعار في الجرس، والرد نفسه في «بياناتي» ← «تذاكر الدعم».";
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

  /* قسم «تمرين» في نفس الصفحة (مش تاب) — بنخبّي الزرار العائم وهو في الشاشة
     عشان مايغطيش آخر اختيار (كريم 28 ديسمبر). */
  function quizInView() {
    var q = document.getElementById("ls-quiz");
    return !!(q && q.__askInView);
  }
  function watchQuiz() {
    var q = document.getElementById("ls-quiz");
    if (!q || q.__askWatched || typeof IntersectionObserver !== "function") return;
    q.__askWatched = 1;
    try {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { q.__askInView = !!(en.isIntersecting && en.intersectionRatio > 0.12); });
        refresh();
      }, { threshold: [0, 0.12, 0.4] }).observe(q);
    } catch (e) {}
  }
  document.addEventListener("click", function () { setTimeout(refresh, 80); }, true);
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
    /* زرار «اسأل عن الدرس» العائم كان بيعدّي على آخر اختيار في تاب التمرين.
       بنخبّيه وهو فاتح التمرين ويرجع في باقي التابات (كريم 28 ديسمبر). */
    watchQuiz();
    var __show = !!(s && id && !quizInView());
    /* الكلاس ده هو اللي بيخلي الزرار يظهر على الموبايل (شوف ستايل
       #ls-ask-fab في course.html): من غيره كان بيتفرض ظاهر كدايرة سودا
       على أي صفحة حتى لو مفيش درس مفتوح. */
    try { fab.classList.toggle("eng-on", __show); } catch (e) {}
    fab.style.display = __show ? "inline-block" : "none";
    if (!id) close();
  }

  window.addEventListener("hashchange", refresh);
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { setTimeout(refresh, 0); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(refresh, 1200); });
  else setTimeout(refresh, 1200);
  setInterval(refresh, 4000);

  /* الزرار العايم مايغطيش محتوى: بيبان وقت الحركة، وبيختفي لوحده بعد ثانيتين
     ونص من غير تمرير — بدل ما يقعد فوق صف سرعات الفيديو (كريم ٢٩ ديسمبر). */
  var lastY = window.scrollY || 0, fabHidden = false, idleT = null;
  function hideFab(){ if (!fab) return; fabHidden = true; fab.style.opacity = "0"; fab.style.pointerEvents = "none"; }
  function showFab(){ if (!fab) return; fabHidden = false; fab.style.opacity = "1"; fab.style.pointerEvents = "auto"; }
  function kickIdle(){ if (idleT) clearTimeout(idleT); idleT = setTimeout(hideFab, 2500); }
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0;
    var down = y > lastY + 8;
    lastY = y;
    if (!fab) return;
    if (down && y > 120) hideFab(); else showFab();
    kickIdle();
  }, { passive: true });
  window.addEventListener("touchstart", function () { showFab(); kickIdle(); }, { passive: true });
  kickIdle();
})();

/* ==== js/web-push.js ==== */
/* إشعارات web push حقيقية: الاشتراك بيتم من المتصفح بمفتاح VAPID العام،
   والاشتراك بيتحفظ في push_subscriptions، والإرسال بيتم من السيرفر.
   المفتاح الخاص مش هنا (مش في الريبو العام) — محفوظ عند الباني بس. */
(function () {
  var VAPID_PUBLIC = "BGSlHExB2esZy38GxjubwdTMoJr7DYa2Dry5ZdsI9flx1H4FjHjOR4Lxc0JRoXArk_WHYbHo53K1JzF1h5nUqes";
  function sb() { return window.__sb || null; }

  function urlB64ToUint8(base64) {
    var pad = "=".repeat((4 - (base64.length % 4)) % 4);
    var b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(b64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function say(text, bad) {
    var el = document.getElementById("wp-note");
    if (!el) return;
    el.textContent = text || "";
    el.style.color = bad ? "#f0b0a8" : "";
  }

  function save(sub) {
    var c = sb();
    if (!c || !sub) return Promise.resolve();
    var j = sub.toJSON ? sub.toJSON() : sub;
    return c.auth.getUser().then(function (u) {
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) throw new Error("no user");
      return c.from("push_subscriptions").upsert({
        user_id: uid,
        endpoint: j.endpoint,
        p256dh: j.keys.p256dh,
        auth: j.keys.auth,
        ua: (navigator.userAgent || "").slice(0, 180),
        updated_at: new Date().toISOString()
      }, { onConflict: "endpoint" });
    });
  }

  function enable() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      say("المتصفح ده مش بيدعم الإشعارات.", true);
      return Promise.resolve(false);
    }
    say("بنجهّز الإشعارات…");
    return navigator.serviceWorker.register("sw.js").then(function () {
      return Notification.requestPermission();
    }).then(function (perm) {
      if (perm !== "granted") { say("لازم تسمح بالإشعارات من المتصفح.", true); return false; }
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (existing) {
          if (existing) return existing;
          return reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlB64ToUint8(VAPID_PUBLIC)
          });
        });
      }).then(function (sub) {
        return save(sub).then(function () { say("الإشعارات اتفعّلت — هتوصلك حتى لو الموقع مقفول."); return true; });
      });
    }).catch(function (e) {
      say("مقدرتش أفعّل الإشعارات: " + (e && e.message ? e.message : ""), true);
      return false;
    });
  }


  /* لو المتصفح مسمح بالإشعارات خلاص، بنسجّل الاشتراك من غير ما نسأل تاني */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(auto, 1500); });
  else setTimeout(auto, 1500);
  function auto() {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      if (!sb()) return;
      enable();
    } catch (e) {}
  }
})();

/* ==== js/study-minutes.js ==== */
/* Englirise: تسجيل دقايق المذاكرة بهدوء.
   مفيش أي واجهة للطالب: مفيش شريط ولا زرار ولا هدف. السكربت بيعدّ **الوقت الظاهر
   الفعلي** اللي الطالب فيه على درس مفتوح، وبيكتب في study_sessions فرق الدقايق بس
   (مفيش تكرار ومفيش حساب مرتين).

   إيه اللي بيتحسب:
   • التاب لازم يكون ظاهر. مخفي = وقف عدّ.
   • الطالب لازم يكون بيتفاعل (لمس/تمرير/كيبورد). سايب الصفحة من غير حركة = وقف عدّ.
   • درس مفتوح فعلًا (خطوة الفيديو موجودة). الدرس المقفول مش بيتحسب.
   • تغيير الدرس أو الخروج من الصفحة = بنكتب اللي اتجمع ونبدأ من جديد.

   الكتابة مش بتحصل كل ثانية: كل 5 دقايق مرة، وكمان عند إخفاء التاب أو تغيير الدرس
   أو الخروج. يعني طلب واحد كل 5 دقايق في أسوأ حالة.

   ليه موجود: النقط (نقطة لكل 5 دقايق مذاكرة) و«آخر نشاط» في تقرير المتابعة بيقروا
   من الجدول ده. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__studyMinutes) return;
  window.__studyMinutes = 1;

  var MIN_CREDIT_MS = 60 * 1000;      /* أقل حاجة تتسجل: دقيقة */
  var FLUSH_EVERY = 5 * 60 * 1000;    /* كتابة واحدة كل 5 دقايق */
  var IDLE_MS = 3 * 60 * 1000;        /* 3 دقايق من غير أي حركة = وقف عدّ */
  var MAX_MINUTES = 120;              /* سقف الحاجة الواحدة */

  var lessonId = null;
  var visibleSince = null;   /* بداية فترة العدّ الحالية */
  var creditedMs = 0;        /* اللي اتجمع في الدرس الحالي */
  var reportedMin = 0;       /* اللي اتكتب منه للداتابيز */
  var lastActivity = Date.now();
  var timer = null, pushes = 0, lastError = null;

  function sbClient() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    try { if (typeof window.db !== "undefined" && window.db && window.db.from) return window.db; } catch (e) {}
    return null;
  }
  function hashLesson() {
    var h = location.hash || "";
    return h.indexOf("#l-") === 0 ? h.slice(3) : null;
  }
  function lessonReallyOpen() {
    return !!document.getElementById("ls-video");
  }
  function counting() {
    return visibleSince !== null;
  }
  function visibleMs() {
    return creditedMs + (visibleSince !== null ? Date.now() - visibleSince : 0);
  }
  function startCounting() {
    if (visibleSince !== null) return;
    if (document.hidden) return;
    if (Date.now() - lastActivity > IDLE_MS) return; /* سايب الصفحة: مش بنعدّ */
    if (!lessonId || !lessonReallyOpen()) return;
    visibleSince = Date.now();
  }
  function stopCounting() {
    if (visibleSince === null) return;
    creditedMs += Date.now() - visibleSince;
    visibleSince = null;
  }
  function push(minutes) {
    var c = sbClient();
    if (!c || minutes < 1) return;
    pushes++;
    c.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user;
      if (!u) return;
      return c.from("study_sessions").insert({ user_id: u.id, minutes: Math.min(MAX_MINUTES, minutes) })
        .then(function (res) { if (res && res.error) lastError = res.error.message; });
    }).catch(function (e) { lastError = String(e && e.message || e); });
  }
  /* بيكتب الفرق بس: floor(الوقت الظاهر / دقيقة) − اللي اتكتب قبل كده */
  function flush() {
    if (!lessonId || !lessonReallyOpen()) return;
    var due = Math.floor(visibleMs() / MIN_CREDIT_MS) - reportedMin;
    if (due < 1) return;
    reportedMin += due;
    push(due);
  }
  function resetCredit() {
    creditedMs = 0;
    reportedMin = 0;
    visibleSince = null;
  }
  function sync() {
    var id = hashLesson();
    if (!id) { stopCounting(); flush(); resetCredit(); lessonId = null; return; }
    if (id === lessonId) { startCounting(); return; }
    /* درس مختلف: نكتب اللي فات على الدرس القديم ونبدأ من صفر */
    stopCounting();
    flush();
    resetCredit();
    lessonId = id;
    lastActivity = Date.now();
    startCounting();
    if (!timer) timer = setInterval(function () { if (!document.hidden) flush(); }, FLUSH_EVERY);
  }

  ["pointerdown", "keydown", "wheel", "touchstart", "scroll"].forEach(function (ev) {
    window.addEventListener(ev, function () {
      lastActivity = Date.now();
      if (visibleSince === null && !document.hidden) startCounting();
    }, { passive: true });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopCounting();
      flush();
    } else {
      lastActivity = Date.now();
      startCounting();
    }
  });
  window.addEventListener("pagehide", function () { stopCounting(); flush(); });
  window.addEventListener("hashchange", function () { setTimeout(sync, 80); });
  if (window.engOnChange) {
    try { window.engOnChange(function () { setTimeout(sync, 500); }); } catch (e) {}
  }

  /* قراءة الحالة بس — مفيش أي تغيير من هنا. مفيدة للاختبار وللتشخيص. */
  window.__studyMinutesDebug = function () {
    return {
      lesson: lessonId ? lessonId.slice(0, 8) : null,
      counting: counting(),
      visibleSec: Math.round(visibleMs() / 1000),
      reportedMin: reportedMin,
      pushes: pushes,
      idleSec: Math.round((Date.now() - lastActivity) / 1000),
      lastError: lastError
    };
  };

  setTimeout(sync, 1200);
})();

/* ==== js/student-admin.js ==== */
/* Englirise: delete a student from the teacher dashboard.
   The dashboard lists every student as a card. This adds one button to each card
   (two taps: "حذف الطالب" then "تأكيد الحذف؟") and calls the admin-only database
   function, which removes the login and every row that belongs to it.

   The card itself carries no student id, so this reads the class list once
   (profiles: id, name, grade, contact email) and matches each card by name and
   grade. A name that is not unique inside its grade gets no button: deleting the
   wrong student cannot be undone, so an unsure match is skipped, not guessed. */
(function () {
  "use strict";

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  var byKey = null, loadedAt = 0, loading = false, loadingUid = null;
  var activeUid = null, requestVersion = 0;

  function sb() { return window.__sb || null; }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  async function loadClassList(done) {
    var client = sb();
    if (!client || !client.auth || !client.auth.getSession) return;
    var auth;
    try { auth = await client.auth.getSession(); } catch (e) { return; }
    var user = auth && auth.data && auth.data.session && auth.data.session.user;
    var uid = user && user.id;
    if (!uid) return;
    if (activeUid !== uid) {
      activeUid = uid;
      requestVersion++;
      byKey = null;
      loadedAt = 0;
    }
    if (byKey && uid === activeUid && Date.now() - loadedAt < 60000) return done(byKey);
    if (loading && loadingUid === uid) return;
    loading = true;
    loadingUid = uid;
    var version = requestVersion, map = {};
    try {
      var offset = 0, pageSize = 1000;
      while (true) {
        var r = await client.from("profiles")
          .select("id, full_name, grade, contact_email")
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (version !== requestVersion || activeUid !== uid) return;
        if (!r || r.error) throw (r && r.error) || new Error("Could not load student list");
        var rows = Array.isArray(r.data) ? r.data : [];
        rows.forEach(function (p) {
          var key = String(p.full_name || "").trim() + "|" + String(p.grade || "");
          if (map[key]) map[key].dup = true;
          else map[key] = { id: p.id, email: p.contact_email || "", dup: false };
        });
        if (rows.length < pageSize) break;
        offset += pageSize;
      }
      if (version !== requestVersion || activeUid !== uid) return;
      byKey = map;
      loadedAt = Date.now();
      done(map);
    } catch (e) {
      if (version === requestVersion && activeUid === uid) {
        try { console.warn("englirise: student list could not be fully loaded; delete actions remain unavailable.", e); } catch (ignored) {}
      }
    } finally {
      if (version === requestVersion && loadingUid === uid) {
        loading = false;
        loadingUid = null;
      }
    }
  }

  function gradeOf(card) {
    var meta = card.querySelector(".exam-admin-result-meta");
    var text = meta ? meta.textContent : "";
    for (var code in GRADES) if (text.indexOf(GRADES[code]) !== -1) return code;
    return "";
  }

  function noteIn(card, text, bad) {
    var n = card.querySelector(".acc-delete-note");
    if (!n) { n = h("p", "exam-muted acc-delete-note"); n.style.cssText = "margin:6px 0 0;font-size:12px"; card.appendChild(n); }
    n.textContent = text || "";
    n.style.color = bad ? "#e58b8b" : "";
  }

  function enhance() {
    var client = sb();
    if (!client) return;
    var cards = document.querySelectorAll("#teacher-dash-body .teacher-dash-student");
    if (!cards.length) return;
    var pending = [];
    Array.prototype.forEach.call(cards, function (card) {
      if (card.dataset.deleteReady === "1") return;
      pending.push(card);
    });
    if (!pending.length) return;

    loadClassList(function (map) {
      if (!activeUid) return;
      pending.forEach(function (card) {
        if (card.dataset.deleteReady === "1") return;
        var nameEl = card.querySelector(".exam-admin-result-student");
        var name = nameEl ? nameEl.textContent.trim() : "";
        var grade = gradeOf(card);
        var hit = map[name + "|" + grade];
        if (!hit || hit.dup) return;          // unsure match: no delete button
        card.dataset.deleteReady = "1";

        var right = card.querySelector(".teacher-dash-right") || card;
        if (hit.email) {
          var em = h("span", "exam-muted acc-delete-mail", hit.email);
          em.style.cssText = "font-size:12px;word-break:break-all";
          right.appendChild(em);
        }

        var btn = h("button", "exam-text-button acc-delete-btn", "حذف الطالب");
        btn.type = "button";
        btn.style.cssText = "color:#e58b8b;border-color:rgba(229,139,139,.5)";
        var armed = false, armTimer = null;
        var actionUid = activeUid, actionVersion = requestVersion;

        function disarm() {
          armed = false;
          btn.textContent = "حذف الطالب";
          btn.style.fontWeight = "";
          if (armTimer) { clearTimeout(armTimer); armTimer = null; }
        }

        btn.addEventListener("click", async function () {
          if (actionVersion !== requestVersion || actionUid !== activeUid) {
            disarm();
            btn.disabled = true;
            return;
          }
          if (!armed) {
            armed = true;
            btn.textContent = "تأكيد الحذف؟";
            btn.style.fontWeight = "800";
            noteIn(card, "هيتحذف حساب " + (name || "الطالب") + " وكل درجاته وتقدمه. مش هيترجع.", true);
            armTimer = setTimeout(disarm, 6000);
            return;
          }
          if (armTimer) clearTimeout(armTimer);
          btn.disabled = true;
          btn.textContent = "بينحذف...";
          noteIn(card, "");
          var r;
          try {
            r = await client.rpc("admin_delete_student", { p_user_id: hit.id });
          } catch (networkError) {
            if (actionVersion !== requestVersion || actionUid !== activeUid) return;
            btn.disabled = false;
            disarm();
            return noteIn(card, "الاتصال بالسيرفر انقطع؛ مش هنعرف نأكد الحذف. حدّث القائمة وحاول تاني.", true);
          }
          if (actionVersion !== requestVersion || actionUid !== activeUid) return;
          if (!r || r.error) {
            var m = String((r && r.error && r.error.message) || "تعذر الاتصال بالسيرفر");
            btn.disabled = false;
            disarm();
            if (m.indexOf("not_allowed") !== -1) return noteIn(card, "الحذف للأدمن بس.", true);
            if (m.indexOf("cannot_delete_admin") !== -1) return noteIn(card, "مش ممكن تحذف حساب أدمن.", true);
            if (m.indexOf("cannot_delete_self") !== -1) return noteIn(card, "مش ممكن تحذف حسابك.", true);
            if (m.indexOf("student_not_found") !== -1) return noteIn(card, "الحساب مش موجود خلاص.", true);
            if (m.indexOf("attendance_rows_block_delete") !== -1) return noteIn(card, "الحساب ده مسجّل حضور حصص؛ امسح سجلات الحضور الأول.", true);
            return noteIn(card, "ماتحذفش: " + m, true);
          }
          card.style.opacity = ".45";
          noteIn(card, "اتحذف " + ((r.data && r.data.name) || name || "الطالب") + " ✓");
          byKey = null;
          setTimeout(function () {
            var refresh = document.getElementById("teacher-dash-refresh");
            if (refresh) refresh.click();
          }, 900);
        });

        right.appendChild(btn);
      });
    });
  }

  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function (event, session) {
      var uid = session && session.user && session.user.id || null;
      if (uid === activeUid) return;
      activeUid = uid;
      requestVersion++;
      byKey = null;
      loadedAt = 0;
      loading = false;
      loadingUid = null;
      // Remove account-scoped contact details and actions before another
      // signed-in account can reuse the dashboard DOM.
      var cards = document.querySelectorAll("#teacher-dash-body .teacher-dash-student");
      Array.prototype.forEach.call(cards, function (card) {
        card.querySelectorAll(".acc-delete-mail, .acc-delete-btn, .acc-delete-note").forEach(function (node) { node.remove(); });
        delete card.dataset.deleteReady;
      });
    });
  }
  /* Was setInterval(enhance, 900): it polled the DOM for ever on every page. The
     dashboard only needs enhancing when its cards appear, so watch for them. */
  (function () {
    var t = null;
    function later() {
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; enhance(); }, 300);
    }
    if (window.MutationObserver) {
      new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) later(); });
    window.addEventListener("load", later);
  })();
})();

/* ==== js/review-bar.js ==== */
/* شريط «راجع غلطاتك» أعلى صفحة الكورس.
   بيظهر لما يكون عند الطالب غلطات في الامتحانات، وبيدي لينك لدرس المراجعة
   المربوط بكل سؤال (نفس بيانات my_exam_mistakes)، وزرار يفتح تاب الامتحانات
   على كارت «غلطاتي في الامتحانات». النص من «نصوص الموقع» (course.mistakes.*). */
(function () {
  "use strict";
  function txt(k, fb) {
    try { if (window.engText) { var v = window.engText(k); if (v) return v; } } catch (e) {}
    return fb;
  }
  function el(t, x) { var e = document.createElement(t); if (x !== undefined) e.textContent = x; return e; }
  /* العدد بالعربي الصح: غلطة واحدة، غلطتين، 3 غلطات، 11 غلطة. */
  function counted(n) {
    if (n === 1) return "غلطة واحدة";
    if (n === 2) return "غلطتين";
    if (n >= 3 && n <= 10) return n + " غلطات";
    return n + " غلطة";
  }
  function paint(bar) {
    bar.style.cssText = "margin:0 0 16px;padding:12px 14px;border-radius:14px;border:1px solid var(--ds-line,#E4EDF2);background:var(--ds-card-2,#F2F7F9)";
  }
  function openMistakes() {
    var b = [].slice.call(document.querySelectorAll(".ctab")).filter(function (x) { return (x.textContent || "").indexOf("الامتحانات") >= 0; })[0];
    if (b) b.click();
    setTimeout(function () {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, hit = null;
      while ((n = w.nextNode())) { if (/غلطاتي في الامتحانات/.test(n.nodeValue)) { hit = n.parentElement; break; } }
      if (hit) {
        var sec = hit.closest("section") || hit;
        var a = sec;
        for (var i = 0; i < 14 && a && a !== document.documentElement; i++) {
          if (a.scrollHeight > a.clientHeight + 20) {
            a.scrollTop += (sec.getBoundingClientRect().top - a.getBoundingClientRect().top) - 90;
          }
          a = a.parentElement;
        }
        try { sec.scrollIntoView({ block: "center" }); } catch (e) {}
      }
    }, 800);
  }
  async function build() {
    if (!window.__sb || document.getElementById("rv-bar")) return;
    if (!document.querySelector(".ctabs")) return;
    var sess = null;
    try { sess = await window.__sb.auth.getSession(); } catch (e) { return; }
    var u = sess && sess.data && sess.data.session && sess.data.session.user;
    if (!u) return;
    var r = null;
    try { r = await window.__sb.rpc("my_exam_mistakes"); } catch (e) { return; }
    if (!r || r.error || !r.data || !r.data.length) return;
    var rows = r.data, lessons = {}, order = [];
    rows.forEach(function (x) { if (x.lesson_id && !lessons[x.lesson_id]) { lessons[x.lesson_id] = x.lesson_title; order.push(x.lesson_id); } });
    var bar = el("section");
    bar.id = "rv-bar";
    bar.setAttribute("role", "status");
    paint(bar);
    var head = el("b", txt("course.mistakes.bar", "عندك {n} في الامتحانات — راجع الدرس قبل ما تكمل.").replace("{n}", counted(rows.length)));
    head.style.cssText = "display:block;font-size:.95rem;margin-bottom:8px";
    bar.appendChild(head);
    if (order.length) {
      var wrap = el("div");
      wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;margin-bottom:10px";
      order.slice(0, 3).forEach(function (id) {
        var a = el("a", "راجع: " + lessons[id]);
        a.href = "#l-" + id;
        a.style.cssText = "color:var(--brand-500,#0f8a99);font-size:.9rem";
        wrap.appendChild(a);
      });
      bar.appendChild(wrap);
    }
    var btn = el("button", txt("course.mistakes.btn", "افتح غلطاتك كلها"));
    btn.type = "button";
    btn.className = "btn";
    btn.addEventListener("click", openMistakes);
    bar.appendChild(btn);
    var anchor = document.getElementById("ux-today") || document.querySelector(".sub");
    if (anchor && anchor.parentNode) anchor.insertAdjacentElement("afterend", bar);
    else { var ct = document.querySelector(".ctabs"); if (ct && ct.parentNode) ct.parentNode.insertBefore(bar, ct); }
  }
  if (window.engOnChange) window.engOnChange(build);
  setTimeout(build, 2500);
  setTimeout(build, 7000);
})();

/* ==== js/grade-bundle.js ==== */
/* js/grade-bundle.js - DRAFT, NOT PUBLISHED, NOT IN THE SW SHELL.
   One read for the whole grade page instead of the courses -> lessons -> extras chain.
   Off unless window.ENG_GRADE_BUNDLE is true. With the flag off nothing changes.

   FALLBACK CONTRACT - any of these means: run the old path in full, never paint a partial page.
     - rpc error, timeout (6s), or a result that is not an object
     - courses or lessons missing, not an array, or any of the other keys absent
     - a key that came back EMPTY while the same data exists on the server. Emptiness is never
       trusted on its own: for each empty key we run one tiny probe (limit 1) with the same
       filter the page uses today. If the probe finds rows, the bundle under-returned and the
       page falls back completely. If the probe finds nothing too, the data really is empty
       (or RLS hides it from this caller, exactly as it does today) and the page draws normally.
   Cost: zero extra requests when the bundle is complete; at most 5 small probes when it is not.

   Integration in course.html, two lines:
   1) build() ~line 1727:
        var ex = window.EngGradeBundle
          ? window.EngGradeBundle.loadExtras(db, opts, state, loadExtras)
          : loadExtras(opts, state);
        ex.then(function () { render(); });
   2) grade list ~line 3767 (optional): if a bundle is already in hand, use bundle.courses
      instead of the separate db.from('courses') query; otherwise leave that query alone.

   What it does NOT replace: gateFor/computeGate (per-student quiz + vocab results),
   loadDone(), course_access, mistakes. Those stay as they are. */
(function () {
  var BUNDLE_TIMEOUT = 6000;
  var PROBE_TIMEOUT = 4000;

  function enabled() { return window.ENG_GRADE_BUNDLE === true; }

  function withTimeout(p, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
      p.then(
        function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
        function () { if (!done) { done = true; clearTimeout(t); resolve(null); } }
      );
    });
  }

  var KEYS = ['courses', 'lessons', 'lesson_files', 'quiz_counts', 'exams', 'assignments', 'vocab'];

  // Structural check: every key present and of the right shape.
  function wellFormed(d) {
    if (!d || typeof d !== 'object') return false;
    for (var i = 0; i < KEYS.length; i++) {
      if (!(KEYS[i] in d) || d[KEYS[i]] === null) return false;
    }
    if (!Array.isArray(d.courses) || !Array.isArray(d.lessons)) return false;
    if (!Array.isArray(d.lesson_files) || !Array.isArray(d.exams)) return false;
    if (!Array.isArray(d.assignments) || !Array.isArray(d.vocab)) return false;
    return typeof d.quiz_counts === 'object';
  }

  // Emptiness check: one limit-1 probe per empty key, same filters the page uses today.
  function probeIncomplete(db, grade, d) {
    var ids = (d.lessons || []).map(function (x) { return x.id; }).slice(0, 100);
    var jobs = [];
    function probe(q) {
      jobs.push(withTimeout(q, PROBE_TIMEOUT).then(function (r) {
        return !!(r && !r.error && Array.isArray(r.data) && r.data.length);
      }));
    }
    var hasLessons = d.lessons.length > 0;
    if (hasLessons && !(d.vocab || []).length) {
      probe(db.from('vocab_words').select('unit').eq('grade', grade).limit(1));
    }
    if (hasLessons && !(d.lesson_files || []).length) {
      probe(db.from('lesson_files').select('id').in('lesson_id', ids).limit(1));
    }
    if (hasLessons && !Object.keys(d.quiz_counts || {}).length) {
      probe(db.from('lesson_quiz_questions').select('lesson_id').in('lesson_id', ids).limit(1));
    }
    if (!(d.exams || []).length) {
      probe(db.from('exams').select('id').eq('grade', grade).eq('published', true).limit(1));
    }
    if (!(d.assignments || []).length) {
      probe(db.from('assignments').select('id').eq('grade', grade).eq('published', true).limit(1));
    }
    if (!jobs.length) return Promise.resolve(false);
    return Promise.all(jobs).then(function (found) {
      return found.some(Boolean);
    });
  }

  function fetchBundle(db, grade, ms) {
    if (!enabled() || !db || !db.rpc || grade === undefined || grade === null || grade === '') {
      return Promise.resolve(null);
    }
    return withTimeout(db.rpc('course_grade_bundle', { p_grade: String(grade) }), ms || BUNDLE_TIMEOUT)
      .then(function (r) {
        if (!r || r.error || !wellFormed(r.data)) return null;
        return probeIncomplete(db, grade, r.data).then(function (incomplete) {
          return incomplete ? null : r.data;
        }, function () { return null; });   // a failed probe is treated as "cannot confirm" -> fall back
      });
  }

  // Fill the exact `state` object build()/loadExtras already use.
  function applyTo(state, d) {
    state.files = {};
    state.quizzes = {};
    state.exams = d.exams || [];
    state.assignments = d.assignments || [];
    state.vocab = {};
    (d.lesson_files || []).forEach(function (f) {
      (state.files[f.lesson_id] = state.files[f.lesson_id] || []).push(f);
    });
    var qc = d.quiz_counts || {};
    Object.keys(qc).forEach(function (k) { if (Number(qc[k]) > 0) state.quizzes[k] = true; });
    (d.vocab || []).forEach(function (w) {
      var u = Number(w.unit) || 0;
      (state.vocab[u] = state.vocab[u] || []).push(w);
    });
    return state;
  }

  // Drop-in replacement for loadExtras(opts, state) in course.html.
  function loadExtras(db, opts, state, fallback) {
    opts = opts || {};
    var ids = (opts.lessons || []).map(function (x) { return x.id; });
    if (!ids.length) return typeof fallback === 'function' ? fallback(opts, state) : Promise.resolve();
    return fetchBundle(db, opts.grade).then(function (d) {
      if (!d) return typeof fallback === 'function' ? fallback(opts, state) : null;
      return applyTo(state, d);
    });
  }

  window.EngGradeBundle = {
    enabled: enabled,
    fetch: fetchBundle,
    applyTo: applyTo,
    loadExtras: loadExtras,
    wellFormed: wellFormed
  };
})();

/* ==== js/monthly-access.js ==== */
/* Englirise monthly subscriptions.
   One card per month = the two units of that month: a cover image, the month
   name, the student's subscription state, the subscription price, and the unit
   lessons inside. The card content (image, title, short line, price) is
   editable from the admin panel and stored in the pricing_plans rows
   month1..month3 (body = JSON with image / normal).
   The lesson gate stays server-side and is off until the course flag
   monthly_access_enabled is turned on. */
(function () {
  "use strict";
  if (window.__engliriseMonthlyAccessUI) return;
  window.__engliriseMonthlyAccessUI = true;

  var MONTHS = [
    { no: 1, slug: "month1", title: "الشهر الأول", units: [1, 2], cover: "assets/7-cover-1.webp" },
    { no: 2, slug: "month2", title: "الشهر الثاني", units: [3, 4], cover: "assets/8-cover-2.webp" },
    { no: 3, slug: "month3", title: "الشهر الثالث", units: [5, 6], cover: "assets/9-cover-3.webp" }
  ];
  /* السعر بتيجي من الباقات في اللوحة؛ مفيش سعر مكتوب في الكود. */
  var DEFAULTS = { normal: "" };
  var WHATSAPP = "https://wa.me/201558582141"; /* افتراضي — waBase() بيقرا من نصوص الموقع */
  function tx(k, f) { try { return (window.engText && window.engText(k)) || f; } catch (e) { return f; } }
  var GRADE_LABEL = { grade10: tx("grade.grade10", "أولى ثانوي"), grade11: tx("grade.grade11", "تانية ثانوي"), grade12: tx("grade.grade12", "تالتة ثانوي") };

  var CFG = {};
  var cfgPromise = null;
  var COURSE = null, coursePromise = null;
  var accessRows = [], lessons = [], doneIds = new Set();
  var authUser = null, isAdmin = false, loaded = false, dataReady = false, accessKnown = false, accessFailed = false;
  /* وصول كامل للكورس (اشتراك قديم/تفعيل يدوي) = كل الشهور مفتوحة فعلاً، فالشارة
     لازم تقول كده بدل «مش مفعّل» وهي شايفة المحتوى مفتوح. */
  var fullAccess = false, outlineRows = [];
  var decorateTimer = null, adminStarted = false, decorating = false;

  function client() { return window.__sb || null; }
  /* A slow or stuck request must never hide the cards: everything that reads
     data gives up after a few seconds and the cards render without it. */
  function withTimeout(promise, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = window.setTimeout(function () { if (!done) { done = true; resolve(null); } }, ms);
      promise.then(function (v) { if (!done) { done = true; window.clearTimeout(timer); resolve(v); } })
        .catch(function () { if (!done) { done = true; window.clearTimeout(timer); resolve(null); } });
    });
  }
  function el(tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = String(value);
    return n;
  }
  function dateLabel(v) {
    if (!v) return "—";
    var d = new Date(v);
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }); }
    catch (e) { return d.toLocaleDateString(); }
  }
  function pageGrade() {
    var g = new URLSearchParams(location.search).get("grade");
    return g || "grade12";
  }
  function monthByNo(no) {
    for (var i = 0; i < MONTHS.length; i++) if (MONTHS[i].no === Number(no)) return MONTHS[i];
    return null;
  }
  /* صور أغلفة الشهور: بتترفع من تاب «الأسعار» وبتتحفظ في site_images بمفاتيح
     month1.cover / month2.cover / month3.cover. لو مفيش صورة مرفوعة، بنستخدم
     الصورة الأصلية اللي في الريبو. */
  var COVERS = {};
  function loadCovers() {
    var sb = client();
    if (!sb) return Promise.resolve();
    /* أغلفة الشهور بتتقرا من كذا مكان في نفس الصفحة: وعد واحد مشترك. */
    var shared = window.__engMonthCovers || (window.__engMonthCovers = withTimeout(sb.from("site_images").select("key,url").in("key", ["month1.cover", "month2.cover", "month3.cover"]), 6000));
    return shared
      .then(function (r) {
        if (!r || r.error) return;
        var got = false;
        (r.data || []).forEach(function (x) {
          var mm = /^month([1-3])\.cover$/.exec(x.key || "");
          if (mm && x.url) { COVERS["month" + mm[1]] = x.url; got = true; }
        });
        /* الكروت بتكون اترسمت قبل ما الصور توصل، فبنعيد الرسم بعد ما نستلمها. */
        if (got) { try { scheduleDecorate(); } catch (e) {} }
      }).catch(function () {});
  }
  function cfgFor(m) {
    var c = CFG[m.slug] || {};
    return {
      title: c.title || m.title,
      subtitle: c.subtitle || "",
      image: COVERS[m.slug] || c.image || m.cover,
      normal: c.normal || DEFAULTS.normal
    };
  }
  function parseBody(body) {
    if (!body) return {};
    var s = String(body).trim();
    if (s.charAt(0) !== "{") return { subtitle: s };
    try { return JSON.parse(s) || {}; } catch (e) { return {}; }
  }

  /* ---------- data ---------- */
  function loadConfig() {
    if (cfgPromise) return cfgPromise;
    var sb = client();
    if (!sb) return Promise.resolve({});
    cfgPromise = sb.rpc("public_pricing").then(function (r) {
      var rows = (!r.error && r.data) || [];
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = []; } }
      (rows || []).forEach(function (row) {
        if (!row || !row.slug || !/^month[1-3]$/.test(row.slug)) return;
        var body = parseBody(row.body);
        CFG[row.slug] = {
          title: row.title || "",
          subtitle: row.subtitle || body.subtitle || "",
          image: body.image || "",
          normal: body.normal || (row.price_text || "")
        };
      });
      return CFG;
    }).catch(function () { return {}; }).then(function (v) { cfgPromise = null; return v; });
    loadCovers();
    return cfgPromise;
  }
  function loadCourse() {
    if (COURSE) return Promise.resolve(COURSE);
    if (coursePromise) return coursePromise;
    var sb = client();
    if (!sb) return Promise.resolve(null);
    coursePromise = sb.from("courses").select("id,title,grade,monthly_access_enabled")
      .eq("grade", pageGrade()).eq("published", true).order("position").limit(1)
      .then(function (r) { COURSE = (!r.error && r.data && r.data[0]) ? r.data[0] : null; return COURSE; })
      .catch(function () { return null; })
      .then(function (v) { coursePromise = null; return v; });
    return coursePromise;
  }
  function loadStudentData() {
    var sb = client();
    if (!sb) return Promise.resolve();
    return withTimeout(sb.auth.getUser(), 6000).then(function (a) {
      authUser = a && a.data && a.data.user ? a.data.user : null;
    }).catch(function () { authUser = null; }).then(function () {
      /* فحص الأدمن مش محتاج يسبق الكورس: بنشغّله مع بعض عشان نقلل الطلبات
         اللي بتتنفذ قبل ما كروت الشهور ترسم. */
      var admP = authUser
        ? withTimeout(sb.from("admins").select("user_id").eq("user_id", authUser.id).maybeSingle(), 6000)
            .then(function (r) { isAdmin = !!(r && !r.error && r.data); })
            .catch(function () { isAdmin = false; })
        : Promise.resolve();
      return Promise.all([withTimeout(loadCourse(), 6000), admP]).then(function (a) { return a[0]; });
    }).then(function (course) {
      if (!course) return null;
      var lessonsP = withTimeout(sb.from("lessons").select("id,unit,is_free").eq("course_id", course.id).eq("published", true), 8000)
        .then(function (r) { lessons = (r && !r.error && r.data) || lessons || []; })
        .catch(function () {});
      var accessP = authUser ? loadAccess(sb, course.id, 3) : Promise.resolve([]);
      var fullP = authUser
        ? withTimeout(sb.from("course_access").select("course_id").eq("course_id", course.id).maybeSingle(), 6000)
            .then(function (r) { fullAccess = !!(r && !r.error && r.data); })
            .catch(function () {})
        : Promise.resolve();
      /* عناوين وعدد دروس الكورس من دالة عامة (من غير محتوى): الطالب اللي مش مشترك
         يشوف الشكل والعدد زي الزائر، والمحتوى نفسه مقفول في الداتابيز. */
      var outlineP = authUser
        ? withTimeout(sb.rpc("course_outline", { p_grade: course.grade }), 6000).then(function (r) {
            outlineRows = (r && !r.error && r.data && r.data.lessons) || [];
          }).catch(function () { outlineRows = []; })
        : Promise.resolve();
      return Promise.all([accessP, lessonsP, fullP, outlineP]).then(function () {
        /* الدمج بعد ما قراءة الدروس تخلص، وإلا بتتكتب فوقها. */
        if (outlineRows.length) {
          var haveIds = {};
          (lessons || []).forEach(function (l) { haveIds[l.id] = true; });
          outlineRows.forEach(function (x) {
            if (!haveIds[x.id]) lessons.push({ id: x.id, unit: x.unit, is_free: !!x.is_free, outline: true });
          });
        }
        var ids = (lessons || []).map(function (l) { return l.id; });
        if (!authUser || !ids.length) return null;
        return withTimeout(sb.from("lesson_progress").select("lesson_id").eq("user_id", authUser.id).in("lesson_id", ids), 6000)
          .then(function (p) { if (p && !p.error) (p.data || []).forEach(function (x) { doneIds.add(x.lesson_id); }); })
          .catch(function () {});
      });
    }).catch(function () {}).then(function () {
      loaded = true; dataReady = true; scheduleDecorate();
      /* حرس أخير: لو التحقق من الاشتراك ما وصلش خلال 14 ثانية، الكروت تخرج من
         حالة الانتظار وتعرض «تعذّر التحقق» بدل ما تفضل معلّقة. */
      if (authUser && !accessKnown) {
        window.setTimeout(function () {
          if (!accessKnown) { accessKnown = true; accessFailed = true; scheduleDecorate(); }
        }, 14000);
      }
    });
  }
  /* The monthly badge is the one thing a paying student looks at: a single slow
     or failed read must never show "مش مفعّل" to someone whose month is open.
     A failed read is retried with a pause, and the cards redraw as soon as the
     answer arrives instead of keeping the answer the page started with. */
  function loadAccess(sb, courseId, tries) {
    return withTimeout(sb.rpc("my_month_access", { p_course_id: courseId }), 9000).then(function (r) {
      return r && !r.error ? (r.data || []) : null;
    }).catch(function () { return null; }).then(function (rows) {
      if (rows) { accessRows = rows; accessKnown = true; accessFailed = false; scheduleDecorate(); return rows; }
      if (tries <= 0) {
        /* الطلب فشل خالص. الكارت لازم يخرج من «جارٍ التحقق…» في كل الأحوال،
           ويعرض رسالة واضحة بدل ما يفضل معلّق للأبد. */
        accessKnown = true; accessFailed = true; scheduleDecorate();
        return accessRows || [];
      }
      var wait = [1400, 3000, 5000][Math.min(3 - tries, 2)];
      return new Promise(function (res) { window.setTimeout(res, wait); })
        .then(function () { return loadAccess(sb, courseId, tries - 1); });
    });
  }
  function statusFor(no) {
    /* الأدمن مش بيشترك: مفيش شارة صلاحيات على الكارت ولا شرح لطريقة الاشتراك. */
    if (isAdmin) return { kind: "admin", label: "" };
    if (!authUser) return { kind: "guest", label: "" };
    if (!accessKnown) return { kind: "pending", label: "جارٍ التحقق…" };
    if (accessFailed) return { kind: "error", label: "تعذّر التحقق" };
    if (fullAccess) return { kind: "full", label: t("course.month.fullBadge", "اشتراكك مفعّل") };
    var row = null;
    (accessRows || []).forEach(function (r) { if (Number(r.month_no) === Number(no)) row = r; });
    if (!row) return { kind: "none", label: t("course.month.noneBadge", "مش مشترك") };
    var now = Date.now();
    var start = new Date(row.starts_at).getTime();
    var end = new Date(row.expires_at).getTime();
    if (Number.isFinite(start) && start > now) return { kind: "scheduled", label: "لم يبدأ بعد", row: row };
    var active = !!row.is_active && Number.isFinite(end) && end > now;
    return { kind: active ? "active" : "expired", label: active ? "اشتراكك نشط" : "انتهى الاشتراك", row: row };
  }
  function monthProgress(m) {
    var ls = (lessons || []).filter(function (l) { return m.units.indexOf(Number(l.unit)) >= 0; });
    var done = ls.filter(function (l) { return doneIds.has(l.id); }).length;
    return { total: ls.length, done: done, pct: ls.length ? Math.round(done * 100 / ls.length) : 0 };
  }

  /* ---------- styles ---------- */
  function addStyles() {
    if (document.getElementById("eg-monthly-css")) return;
    var s = el("style");
    s.id = "eg-monthly-css";
    s.textContent = [
      ".eg-month-badge{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:99px;padding:4px 9px;font-size:.76rem;font-weight:700;white-space:nowrap}",
      ".eg-month-badge.active,.eg-month-badge.full{color:#16a34a;border-color:rgba(22,163,74,.4)}",
      ".eg-month-locked{color:#b45309}",
      "#app .cu-mhead{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:flex-start}",
      "#app .cu-minfo{flex:1 1 100%!important;min-width:0}",
      "#app .cu-mnames{display:block;min-width:0;white-space:normal;overflow-wrap:break-word;word-break:normal}",
      "#app .cu-mstatus{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:0 1 auto;max-width:100%}",
      "@media(max-width:430px){#app .cu-mhead{flex-direction:column;align-items:stretch}}",
      "#app .cu-mactions .cu-mopen{grid-column:1/-1;display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:46px;padding:0 18px;border-radius:12px;border:1px solid rgba(94,224,245,.45);background:transparent;color:inherit;opacity:1;text-decoration:none;font-weight:800;font-size:.9rem}",
      ":root[data-theme=light] #app .cu-mactions .cu-mopen{border-color:#c9dde8;color:#0f2130}",
      ".cu-month .cu-body,.cu-month.open .cu-body{display:none}",
      ".eg-month-badge.admin{color:#2563eb;border-color:rgba(37,99,235,.4)}",
      ".eg-month-badge.expired{color:#d97706;border-color:rgba(217,119,6,.4)}",
      ".eg-month-badge.scheduled{color:#2563eb;border-color:rgba(37,99,235,.4)}",
      ".eg-month-badge.none{color:var(--muted)}",
      ".eg-month-badge.pending{color:var(--muted);border-style:dashed}",
      ".eg-month-note{font-size:.78rem;color:var(--muted);margin:2px 0 0;line-height:1.6}",
      ".eg-month-pick{display:grid;gap:8px;margin:0 0 8px}",
      ".eg-month-opt{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:rgba(9,20,31,.35);cursor:pointer;min-height:46px}",
      ".eg-month-opt.on{border-color:rgba(94,224,245,.65);background:rgba(34,184,207,.12)}",
      ".eg-month-opt b{margin-inline-start:auto;font-size:.95rem;color:#BFEFFA}",
      ".eg-month-opt.solo b{margin-inline:auto;font-size:1.05rem}",
      ".eg-month-opt input{accent-color:#22B8CF;width:18px;height:18px;margin:0}",
      ":root[data-theme=light] .eg-month-opt{background:#fff}",
      
      
      
      ".eg-monthly-admin{margin:14px 0;padding:15px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}",
      ".eg-monthly-admin h5{margin:0 0 6px;font-size:1rem}",
      ".eg-monthly-admin h6{margin:14px 0 6px;font-size:.94rem}",
      ".eg-monthly-admin p{color:var(--muted);font-size:.85rem;line-height:1.6}",
      ".eg-monthly-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}",
      ".eg-monthly-stat{border:1px solid var(--line);border-radius:11px;padding:10px;background:var(--bg);min-width:0}",
      ".eg-monthly-stat strong{display:block;font-size:1.15rem;line-height:1.4}",
      ".eg-monthly-stat span{display:block;color:var(--muted);font-size:.78rem;line-height:1.45}",
      ".eg-monthly-state-note{padding:9px 11px;border-radius:9px;background:var(--bg);border:1px solid var(--line);font-size:.83rem;line-height:1.6}",
      ".eg-monthly-admin .eg-admin-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:10px 0}",
      ".eg-monthly-admin label{display:flex;flex-direction:column;gap:5px;font-size:.84rem}",
      ".eg-monthly-admin select,.eg-monthly-admin input{width:100%;min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--text);font:inherit}",
      ".eg-monthly-admin button{min-height:42px;border:1px solid var(--accent);border-radius:9px;padding:8px 14px;background:var(--accent);color:#08202b;font:inherit;font-weight:700;cursor:pointer}",
      ".eg-monthly-admin button:disabled{opacity:.55;cursor:wait}",
      ".eg-monthly-admin .eg-month-record{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line);font-size:.85rem}",
      ".eg-monthly-admin .eg-month-record button{min-height:34px;padding:5px 10px;background:transparent;color:var(--text);border-color:var(--line);font-size:.8rem}",
      ".eg-monthly-msg{min-height:1.4em;font-size:.84rem;color:var(--muted)}",
      ".eg-card-edit{border:1px solid var(--line);border-radius:12px;padding:11px;margin:10px 0;background:var(--bg)}",
      ".eg-card-edit .eg-ce-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0}",
      ".eg-card-edit .eg-ce-preview{display:flex;align-items:center;gap:9px;margin:8px 0;font-size:.78rem;color:var(--muted);overflow-wrap:anywhere}",
      ".eg-card-edit .eg-ce-preview img{width:78px;height:46px;object-fit:cover;border-radius:8px;border:1px solid var(--line);flex:0 0 auto}",
      "@media(max-width:720px){.eg-monthly-overview{grid-template-columns:repeat(2,minmax(0,1fr))}.eg-monthly-admin .eg-admin-row,.eg-card-edit .eg-ce-row{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(s);
  }

  /* ---------- month cards ---------- */
  function applyContent(card, m) {
    var cfg = cfgFor(m);
    var img = card.querySelector(".cu-mcover img");
    if (img && cfg.image && img.getAttribute("src") !== cfg.image) img.src = cfg.image;
    var over = card.querySelector(".cu-mtitle");
    if (over && cfg.title) over.textContent = cfg.title;
    var sub = card.querySelector(".cu-mnames");
    if (sub && cfg.subtitle) sub.textContent = cfg.subtitle;
  }
  function drawStatus(card, m) {
    var host = card.querySelector(".cu-mstatus");
    if (!host) return;
    var st = statusFor(m.no);
    host.replaceChildren();
    if (st.kind === "guest") return;
    host.appendChild(el("span", "eg-month-badge " + st.kind, st.label));
    if (st.kind === "active" && st.row) host.appendChild(el("span", "eg-month-note", "لحد " + dateLabel(st.row.expires_at)));
    var prog = monthProgress(m);
    if (prog.total) host.appendChild(el("span", "eg-month-note", prog.done + "/" + prog.total + " درس"));
  }
  /* One subscription option: just the price. No tier label next to it — a word
     like «عادي» makes students think there is a premium plan they are missing. */
  function pricePick(cfg) {
    var pick = el("div", "eg-month-pick");
    if (!cfg.normal) return pick;
    var row = el("div", "eg-month-opt on solo");
    row.appendChild(el("b", "", cfg.normal));
    pick.appendChild(row);
    return pick;
  }
  /* سطر «هتاخد إيه في الشهر ده» + معاينة أول درس مجاني، بيظهر لغير المشترك
     عشان يعرف قيمة الشهر قبل ما يدفع. النص من «نصوص الموقع» (course.month.*). */
  function t(key, fb) {
    try { if (window.engText) { var v = window.engText(key); if (v) return v; } } catch (e) {}
    return fb;
  }
  function monthLessons(m) {
    return (lessons || []).filter(function (l) { return m.units.indexOf(Number(l.unit)) >= 0; });
  }
  function monthWhat(m) {
    var n = monthLessons(m).length;
    if (!n) return "";
    return t("course.month.what", "هتاخد إيه في الشهر ده: {n} درس في الوحدتين {u1} و{u2} — شرح وملف لكل درس، تدريبات بتصحيح فوري، وامتحانات على المنهج.")
      .replace("{n}", n).replace("{u1}", m.units[0]).replace("{u2}", m.units[1]);
  }
  function monthPreview(host) {
    var free = (lessons || []).filter(function (l) { return l.is_free; })[0];
    if (!free) return;
    var a = el("a", "eg-month-preview", t("course.month.preview", "👀 اتفرج على درس مجاني من الكورس الأول"));
    a.href = "#l-" + free.id;
    host.appendChild(a);
  }
  function drawPlan(card, m) {
    var host = card.querySelector(".cu-mplan");
    if (!host) return;
    var cfg = cfgFor(m);
    var st = statusFor(m.no);
    var gradeName = GRADE_LABEL[pageGrade()] || "";
    if (st.kind === "admin") {
      /* الأدمن: الكارت زي أي كارت كورس — من غير عنوان «طريقة الاشتراك» ولا شرح صلاحيات. */
      host.replaceChildren();
    } else {
      host.replaceChildren(el("div", "cu-mchoose", "طريقة الاشتراك"));
    }
    if (st.kind === "admin") {
      /* مفيش أي إضافة */
    } else if (st.kind === "full") {
      host.appendChild(el("p", "eg-month-note", t("course.month.fullNote", "الكورس كله مفتوح لك — الدروس والملفات والامتحانات.")));
      monthPreview(host);
    } else if (st.kind === "guest") {
      host.appendChild(el("p", "eg-month-note", "سجّل دخولك أو اعمل حساب عشان تشترك وتتابع تقدمك في الشهر ده."));
      var whatG = monthWhat(m);
      if (whatG) host.appendChild(el("p", "eg-month-note eg-month-what", whatG));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
    } else if (st.kind === "error") {
      host.appendChild(el("p", "eg-month-note", "مش قادرين نتحقق من اشتراكك دلوقتي — جرّب تحديث الصفحة أو اضغط «جرّب تاني»."));
      var whatErr = monthWhat(m);
      if (whatErr) host.appendChild(el("p", "eg-month-note eg-month-what", whatErr));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
      var retry = el("button", "", "جرّب تاني");
      retry.type = "button";
      retry.addEventListener("click", function () {
        accessKnown = false; accessFailed = false;
        host.replaceChildren(el("p", "eg-month-note", "بنتحقق من اشتراكك…"));
        if (COURSE) loadAccess(client(), COURSE.id, 2);
      });
      host.appendChild(retry);
    } else if (st.kind === "pending") {
      host.appendChild(el("p", "eg-month-note", "بنتحقق من اشتراكك في الشهر ده…"));
      host.appendChild(pricePick(cfg));
    } else if (st.kind === "active") {
      host.appendChild(el("p", "eg-month-note", "اشتراكك في " + cfg.title + " نشط لحد " + dateLabel(st.row.expires_at) + "."));
    } else {
      if (st.kind === "expired") host.appendChild(el("p", "eg-month-note", "اشتراكك في الشهر ده انتهى — تقدر تجدده."));
      host.appendChild(el("p", "eg-month-note eg-month-locked", t("course.month.locked", "اشتراكك في الشهر ده مش مفعّل — كلّم مستر كريم للتفعيل")));
      var what = monthWhat(m);
      if (what) host.appendChild(el("p", "eg-month-note eg-month-what", what));
      monthPreview(host);
      host.appendChild(pricePick(cfg));
    }
    /* الشهر بقى له صفحة لوحده: الكارت بيفتح month.html بدل ما المحتوى يتفتح
       جواه. الزرار هنا لينك مباشر، والكارت كله بيفتح نفس الصفحة. */
    var monthHref = "month.html?grade=" + encodeURIComponent(pageGrade()) + "&month=" + m.no;
    var actions = el("div", "cu-mactions" + (st.kind === "active" || st.kind === "admin" ? " single" : ""));
    var more = el("a", "cu-mopen", t("course.month.open", "افتح الشهر"));
    more.href = monthHref;
    more.addEventListener("click", function (ev) { ev.stopPropagation(); });
    actions.appendChild(more);
    if (st.kind !== "active" && st.kind !== "admin" && st.kind !== "pending" && st.kind !== "full") {
      var price = cfg.normal;
      var msg = "أهلاً، عايز أشترك في " + cfg.title + " — الوحدتين " + m.units[0] + " و" + m.units[1] +
        (gradeName ? " (" + gradeName + ")" : "") + (price ? " — السعر " + price : "");
      var join = el("a", "cu-mjoin", st.kind === "guest" ? "سجّل دخولك واشترك" : t("course.month.subscribe", "اشترك الآن"));
      join.href = st.kind === "guest" ? "login.html" : (window.engWa ? window.engWa(msg) : WHATSAPP + "?text=" + encodeURIComponent(msg));
      join.target = "_blank";
      join.rel = "noopener";
      actions.appendChild(join);
    }
    host.appendChild(actions);
  }
  /* Decoration writes into the cards, and the observer watches the same subtree,
     so every card keeps a signature of what it was drawn with. Nothing is
     rewritten while the signature matches, which stops the redraw loop. */
  function signature(card, m) {
    var st = dataReady ? statusFor(m.no) : { kind: "pending", row: null };
    var prog = monthProgress(m);
    var cfg = cfgFor(m);
    return [m.no, st.kind, st.row ? st.row.expires_at : "", prog.done, prog.total,
      cfg.title, cfg.image, cfg.normal,
      card.classList.contains("open") ? "open" : "closed"].join("|");
  }
  function decorate() {
    if (decorating) return;
    decorating = true;
    try {
      var cards = document.querySelectorAll("#app .cu-month[data-cu-month]");
      for (var i = 0; i < cards.length; i++) {
        var m = monthByNo(cards[i].getAttribute("data-cu-month"));
        if (!m) continue;
        var sig = signature(cards[i], m);
        if (cards[i].getAttribute("data-eg-sig") === sig) continue;
        cards[i].setAttribute("data-eg-sig", sig);
        if (!cards[i].getAttribute("data-eg-href")) {
          cards[i].setAttribute("data-eg-href", "1");
          (function (card, no) {
            card.style.cursor = "pointer";
            card.addEventListener("click", function (ev) {
              if (ev.target.closest("a,button,input,select,textarea")) return;
              location.href = "month.html?grade=" + encodeURIComponent(pageGrade()) + "&month=" + no;
            });
          })(cards[i], m.no);
        }
        applyContent(cards[i], m);
        if (dataReady) drawStatus(cards[i], m);
        drawPlan(cards[i], m);
      }
    } finally {
      decorating = false;
    }
  }
  function scheduleDecorate() {
    if (decorateTimer) window.clearTimeout(decorateTimer);
    decorateTimer = window.setTimeout(function () { decorateTimer = null; decorate(); }, 120);
  }

  /* ---------- admin ---------- */
  function saveMonthCard(slug, payload, msg) {
    var sb = client();
    msg.textContent = "جارٍ الحفظ...";
    var row = {
      slug: slug, title: payload.title, subtitle: payload.subtitle,
      price_text: payload.normal, kind: "month",
      body: JSON.stringify({ image: payload.image, normal: payload.normal })
    };
    return sb.from("pricing_plans").upsert(row, { onConflict: "slug" }).then(function (r) {
      if (!r.error) return true;
      return sb.rpc("admin_set_month_card", {
        p_slug: slug, p_title: payload.title, p_subtitle: payload.subtitle,
        p_image: payload.image, p_normal: payload.normal
      }).then(function (r2) {
        if (r2.error) { msg.textContent = "مش حصل حفظ: " + (r2.error.message || r.error.message); return false; }
        var d = r2.data || {};
        if (d && d.ok === false) { msg.textContent = "مش حصل حفظ: " + (d.reason || "غير مسموح"); return false; }
        return true;
      });
    }).catch(function () { msg.textContent = "مش حصل حفظ: مشكلة اتصال."; return false; });
  }
  function cardEditor(msg) {
    var box = el("div");
    box.appendChild(el("h6", "", "بطاقات الشهور: الصورة والنصوص والسعر"));
    box.appendChild(el("p", "", "الصورة اللي فوق كل بطاقة، واسم الشهر، والسطر اللي تحته، وسعر الباقة. اللي تكتبه هنا هو اللي الطالب بيشوفه."));
    MONTHS.forEach(function (m) {
      var cfg = cfgFor(m);
      var card = el("div", "eg-card-edit");
      card.appendChild(el("h6", "", cfg.title + " — الوحدتين " + m.units[0] + " و" + m.units[1]));
      var prev = el("div", "eg-ce-preview");
      var img = document.createElement("img");
      img.src = cfg.image;
      img.alt = "";
      prev.appendChild(img);
      prev.appendChild(el("span", "", cfg.image));
      card.appendChild(prev);
      function field(labelText, value, type, placeholder) {
        var lab = el("label", "", labelText);
        var inp = document.createElement("input");
        inp.type = type || "text";
        inp.value = value || "";
        if (placeholder) inp.placeholder = placeholder;
        lab.appendChild(inp);
        return { lab: lab, inp: inp };
      }
      var fTitle = field("اسم الشهر", cfg.title);
      var fSub = field("سطر قصير تحت الاسم", cfg.subtitle);
      var row1 = el("div", "eg-ce-row");
      row1.append(fTitle.lab, fSub.lab);
      card.appendChild(row1);
      var fImg = field("رابط الصورة", cfg.image, "text", "https://…");
      var fFile = el("label", "", "أو ارفع صورة من جهازك");
      var fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/*";
      fFile.appendChild(fileInput);
      var row2 = el("div", "eg-ce-row");
      row2.append(fImg.lab, fFile);
      card.appendChild(row2);
      var fNormal = field("سعر الباقة", cfg.normal);
      var row3 = el("div", "eg-ce-row");
      row3.append(fNormal.lab);
      card.appendChild(row3);
      var save = el("button", "", "حفظ " + cfg.title);
      save.type = "button";
      save.addEventListener("click", function () {
        var payload = {
          title: fTitle.inp.value.trim(), subtitle: fSub.inp.value.trim(), image: fImg.inp.value.trim(),
          normal: fNormal.inp.value.trim()
        };
        save.disabled = true;
        var upload = Promise.resolve(true);
        if (fileInput.files && fileInput.files[0]) {
          var sb = client();
          var f = fileInput.files[0];
          var path = "covers/" + m.slug + "-" + Date.now() + "-" + f.name.replace(/[^\w.\-]/g, "_");
          upload = sb.storage.from("course-covers").upload(path, f, { upsert: true, cacheControl: "31536000" }).then(function (up) {
            if (up.error) { msg.textContent = "الصورة ما اترفعتش: " + up.error.message + " — حط رابط صورة بدلها."; return false; }
            var pub = sb.storage.from("course-covers").getPublicUrl(path);
            if (pub && pub.data && pub.data.publicUrl) { payload.image = pub.data.publicUrl; fImg.inp.value = payload.image; }
            return true;
          }).catch(function () { msg.textContent = "الصورة ما اترفعتش — حط رابط صورة بدلها."; return false; });
        }
        upload.then(function (ok) {
          if (ok === false) { save.disabled = false; return; }
          return saveMonthCard(m.slug, payload, msg).then(function (saved) {
            save.disabled = false;
            if (!saved) return;
            CFG[m.slug] = { title: payload.title, subtitle: payload.subtitle, image: payload.image, normal: payload.normal };
            msg.textContent = "اتحفظ: " + payload.title;
            img.src = payload.image || m.cover;
            decorate();
          });
        });
      });
      card.appendChild(save);
      box.appendChild(card);
    });
    box.appendChild(msg);
    return box;
  }

  function renderAdminRecords(sb, courseId, studentId, list, msg) {
    list.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل اشتراكات الطالب..."));
    sb.rpc("admin_month_access", { p_user_id: studentId, p_course_id: courseId }).then(function (r) {
      if (r.error) { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الاشتراكات: " + r.error.message)); return; }
      list.replaceChildren();
      var rows = r.data || [];
      MONTHS.forEach(function (m) {
        var row = null;
        rows.forEach(function (x) { if (Number(x.month_no) === m.no) row = x; });
        var wrap = el("div", "eg-month-record");
        var active = row && row.is_active && new Date(row.expires_at).getTime() > Date.now();
        var label = m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1] + " — " +
          (!row ? "غير مفعّل" : (active ? "نشط لحد " + dateLabel(row.expires_at) : "منتهي"));
        wrap.appendChild(el("span", "", label));
        if (row) {
          var revoke = el("button", "", "إلغاء التفعيل");
          revoke.type = "button";
          revoke.addEventListener("click", function () {
            if (!window.confirm("تأكيد إلغاء اشتراك " + m.title + " للطالب؟\n\nلن يتم حذف التقدم أو الدرجات.")) return;
            revoke.disabled = true;
            sb.rpc("admin_revoke_month_access", { p_user_id: studentId, p_course_id: courseId, p_month_no: m.no }).then(function (out) {
              revoke.disabled = false;
              if (out.error) { msg.textContent = "تعذر الإلغاء: " + out.error.message; return; }
              msg.textContent = "تم إلغاء اشتراك " + m.title + ".";
              renderAdminRecords(sb, courseId, studentId, list, msg);
              if (window.__egMonthlyOverview) window.__egMonthlyOverview();
            }).catch(function () { revoke.disabled = false; msg.textContent = "مشكلة اتصال."; });
          });
          wrap.appendChild(revoke);
        }
        list.appendChild(wrap);
      });
    }).catch(function () { list.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال بقاعدة البيانات.")); });
  }
  function renderOverview(sb, course, students, target) {
    target.replaceChildren(el("p", "eg-monthly-msg", "جارٍ تحميل ملخص الاشتراكات..."));
    sb.from("student_month_access").select("user_id,month_no,starts_at,expires_at").eq("course_id", course.id).then(function (r) {
      if (r.error) { target.replaceChildren(el("p", "eg-monthly-msg", "تعذر تحميل الملخص: " + r.error.message)); return; }
      var allowed = new Set((students || []).map(function (p) { return p.id; }));
      var now = Date.now(), active = new Set(), scheduled = 0;
      (r.data || []).forEach(function (x) {
        if (!allowed.has(x.user_id)) return;
        var s = new Date(x.starts_at).getTime(), e = new Date(x.expires_at).getTime();
        if (!(Number.isFinite(s) && Number.isFinite(e))) return;
        if (s > now && e > now) scheduled += 1;
        if (s <= now && e > now) active.add(x.user_id);
      });
      var grid = el("div", "eg-monthly-overview");
      [
        { v: allowed.size, l: "حسابات معتمدة" },
        { v: active.size, l: "حسابات باشتراك نشط" },
        { v: scheduled, l: "اشتراكات مجدولة" },
        { v: Math.max(0, allowed.size - active.size), l: "بلا اشتراك نشط" }
      ].forEach(function (x) {
        var stat = el("div", "eg-monthly-stat");
        stat.appendChild(el("strong", "", x.v));
        stat.appendChild(el("span", "", x.l));
        grid.appendChild(stat);
      });
      target.replaceChildren(grid, el("div", "eg-monthly-state-note",
        course.monthly_access_enabled
          ? "القفل الشهري مفعّل على الكورس."
          : "القفل الشهري متوقف: كل الطلاب بيدخلوا الدروس عادي، والأرقام هنا للتفعيلات الشهرية بس."));
    }).catch(function () { target.replaceChildren(el("p", "eg-monthly-msg", "تعذر الاتصال.")); });
  }
  async function mountAdmin() {
    if (adminStarted) return;
    var panel = document.getElementById("admin-panel");
    var sb = client();
    if (!panel || !sb || !isAdmin) return;
    adminStarted = true;
    var course = await withTimeout(loadCourse(), 6000);
    if (!course) { adminStarted = false; return; }
    var section = el("section", "eg-monthly-admin");
    section.id = "eg-monthly-admin"; section.dataset.agGroup = "billing";
    section.appendChild(el("h5", "", "الاشتراك الشهري"));
    var editorMsg = el("p", "eg-monthly-msg", "");
    editorMsg.setAttribute("aria-live", "polite");
    section.appendChild(cardEditor(editorMsg));
    var overview = el("div");
    section.appendChild(overview);
    var profiles = await sb.from("profiles").select("id,full_name,grade,approved")
      .eq("grade", pageGrade()).eq("approved", true).order("full_name").limit(2000);
    if (!profiles.error) {
      var students = profiles.data || [];
      var refresh = function () { return renderOverview(sb, course, students, overview); };
      window.__egMonthlyOverview = refresh;
      refresh();
      var row = el("div", "eg-admin-row");
      var sLab = el("label", "", "الطالب");
      var student = document.createElement("select");
      student.appendChild(new Option("اختر الطالب", ""));
      students.forEach(function (p) { student.appendChild(new Option(p.full_name || "طالب", p.id)); });
      sLab.appendChild(student);
      var mLab = el("label", "", "الشهر");
      var month = document.createElement("select");
      MONTHS.forEach(function (m) { month.appendChild(new Option(m.title + " — الوحدتين " + m.units[0] + " و" + m.units[1], String(m.no))); });
      mLab.appendChild(month);
      row.append(sLab, mLab);
      section.appendChild(row);
      var row2 = el("div", "eg-admin-row");
      var dLab = el("label", "", "مدة الاشتراك بالأيام");
      var days = document.createElement("input");
      days.type = "number"; days.min = "1"; days.max = "365"; days.value = "30";
      dLab.appendChild(days);
      var aLab = el("label", "", "تفعيل");
      var grant = el("button", "", "تفعيل / تجديد الشهر");
      grant.type = "button";
      aLab.appendChild(grant);
      row2.append(dLab, aLab);
      section.appendChild(row2);
      var message = el("p", "eg-monthly-msg", "اختار طالب لعرض اشتراكاته.");
      message.setAttribute("aria-live", "polite");
      section.appendChild(message);
      var list = el("div");
      section.appendChild(list);
      student.addEventListener("change", function () {
        if (student.value) renderAdminRecords(sb, course.id, student.value, list, message);
        else list.replaceChildren();
      });
      grant.addEventListener("click", function () {
        if (!student.value) { message.textContent = "اختار الطالب الأول."; return; }
        var n = Number(month.value), d = Number(days.value);
        if (!Number.isInteger(d) || d < 1 || d > 365) { message.textContent = "مدة الاشتراك من يوم إلى 365 يوم."; return; }
        var name = student.options[student.selectedIndex].textContent;
        var m = MONTHS[n - 1];
        if (!window.confirm("تأكيد التفعيل؟\n\nالطالب: " + name + "\n" + m.title + " (الوحدتين " + m.units.join(" و") + ")\nالمدة: " + d + " يوم\n\nمش بيتخصم أي مبلغ ولا بيتغير تقدم الطالب.")) return;
        grant.disabled = true;
        message.textContent = "جارٍ التفعيل...";
        sb.rpc("admin_grant_month_access", { p_user_id: student.value, p_course_id: course.id, p_month_no: n, p_days: d }).then(function (out) {
          grant.disabled = false;
          if (out.error) { message.textContent = "تعذر التفعيل: " + out.error.message; return; }
          message.textContent = "تم تفعيل " + m.title + " لمدة " + d + " يوم.";
          renderAdminRecords(sb, course.id, student.value, list, message);
          if (window.__egMonthlyOverview) window.__egMonthlyOverview();
        }).catch(function () { grant.disabled = false; message.textContent = "مشكلة اتصال."; });
      });
    } else {
      section.appendChild(el("p", "eg-monthly-msg", "تعذر تحميل قائمة الطلاب: " + profiles.error.message));
    }
    var title = panel.lastElementChild;
    if (title && title.parentNode) title.parentNode.insertBefore(section, title.nextSibling);
    else panel.insertBefore(section, panel.firstChild);
  }

  /* ---------- كاش العرض ----------
     آخر نسخة محفوظة من دروس الكورس وحالة الاشتراك بتترسم فورًا قبل أي طلب
     شبكة، فكروت الشهور مابتفضلش فاضية على النت البطيء. أول ما بيانات الشبكة
     توصل بترسم فوقها. */
  var VIEW_KEY = "eng_month_view_v1";
  function readViewCache(g) {
    try {
      var all = JSON.parse(localStorage.getItem(VIEW_KEY) || "null");
      var c = all && all[g];
      return (c && c.lessons && c.lessons.length) ? c : null;
    } catch (e) { return null; }
  }
  function writeViewCache(g) {
    if (!g || !lessons || !lessons.length) return;
    try {
      var all = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") || {};
      all[g] = { lessons: lessons, done: Array.from(doneIds), access: accessRows, full: !!fullAccess, at: Date.now() };
      localStorage.setItem(VIEW_KEY, JSON.stringify(all));
    } catch (e) {}
  }
  function applyViewCache() {
    if (dataReady || loaded) return false;
    var c = readViewCache(pageGrade());
    if (!c) return false;
    lessons = c.lessons || [];
    try { doneIds = new Set(c.done || []); } catch (e) {}
    /* حالة الاشتراك (الشارة) مابتتقريش من الكاش: دي معلومة مالية لازم تيجي من
       السيرفر. الكاش بيرسم الدروس والعدد بس، والشارة بتستنى الحقيقة. */
    accessRows = [];
    fullAccess = false;
    return true;
  }

  /* ---------- start ---------- */
  function start() {
    addStyles();
    var sb = client();
    if (!sb) return;
    /* الرسم من آخر نسخة محفوظة قبل أي طلب شبكة */
    if (applyViewCache()) decorate();
    withTimeout(loadConfig(), 5000).then(function () {
      decorate();
      return loadStudentData();
    }).then(function () {
      writeViewCache(pageGrade());
      decorate();
      if (isAdmin) mountAdmin();
      if (typeof MutationObserver !== "undefined") {
        new MutationObserver(function () {
          if (decorating) return;
          scheduleDecorate();
          if (isAdmin && !adminStarted) mountAdmin();
        }).observe(document.getElementById("app") || document.body, { childList: true, subtree: true });
      }
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();

/* ==== js/exam-month-cards.js ==== */
/* Englirise: امتحانات الصف تروح جوه كارت الشهر.
   الامتحانات اللي مش مربوطة بوحدة (زي «Present Simple Tense - Grade 3») كانت
   بتقع في بلوك لوحده تحت كروت الشهور. دلوقتي بنحدد شهرها وننقلها جوه كارت
   الشهر بتاعها:
   1) لو الأدمن حدد الشهر بنفسه (exams.plan_month) — ده اللي بيكسب دايمًا.
   2) غير كده بنجيب الوحدة من اسم الدرس اللي الامتحان على اسمه: بنقارن عنوان
      الامتحان بعناوين الدروس اللي في الصفحة، والوحدة = وحدة الدرس، والشهر =
      الشهر اللي فيه الوحدة (كل شهر وحدتين).
   اللي عمره ما يتعرف شهره بيفضل في مكانه زي الأول. قراءة وعرض بس. */
(function () {
  "use strict";
  var STOP = ["the","and","with","for","part","lesson","unit","grade","secondary","test","exam","quiz"];
  function client(){ try { if (typeof db !== "undefined" && db && db.from) return db; } catch(e){} return window.__sb || null; }
  function norm(s){ return String(s||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N} ]+/gu," ").replace(/\s+/g," ").trim(); }
  function latinTokens(s){ var m=String(s||"").toLowerCase().match(/[a-z][a-z0-9]{2,}/g)||[]; return m.filter(function(t){ return STOP.indexOf(t)<0; }); }
  var MANUAL={}, manualPromise=null;
  function loadManual(){
    if (manualPromise) return manualPromise;
    var c=client(); if(!c) return Promise.resolve(MANUAL);
    var g=new URLSearchParams(location.search).get("grade")||"grade12";
    manualPromise=c.from("exams").select("id,title,plan_month").eq("grade",g).eq("published",true)
      .then(function(r){ ((r&&!r.error&&r.data)||[]).forEach(function(e){ if(e&&e.plan_month) MANUAL[norm(e.title)]=Number(e.plan_month); }); return MANUAL; })
      .catch(function(){ return MANUAL; })
      .then(function(v){ manualPromise=null; return v; });
    return manualPromise;
  }
  function unitFromLessons(title){
    var et=norm(title), etoks=latinTokens(title), best=0, bestScore=0;
    var cards=document.querySelectorAll(".cu-unit[data-cu-unit]");
    for (var i=0;i<cards.length;i++){
      var u=Number(cards[i].getAttribute("data-cu-unit")); if(!u) continue;
      var rows=cards[i].querySelectorAll(".cu-item");
      for (var j=0;j<rows.length;j++){
        var lt=rows[j].getAttribute("data-title")||""; if(!lt) continue;
        var score=0, ln=norm(lt);
        if (ln.length>=10 && et.indexOf(ln)>=0) score=100;
        else { var toks=latinTokens(lt); if(toks.length){ var all=true; for(var k=0;k<toks.length;k++){ if(etoks.indexOf(toks[k])<0){ all=false; break; } } if(all) score=toks.length; } }
        if (score>bestScore){ bestScore=score; best=u; }
      }
    }
    return best;
  }
  function monthFor(title){
    var mo=MANUAL[norm(title)]||0; if(mo>=1&&mo<=3) return mo;
    var u=unitFromLessons(title); if(u>=1&&u<=6) return Math.ceil(u/2);
    return 0;
  }
  function style(){
    if (document.getElementById("ek-exam-months-css")) return;
    var s=document.createElement("style"); s.id="ek-exam-months-css";
    s.textContent=".cu-month.has-month-exams{height:auto!important;max-height:none!important;overflow:visible!important}"+
      ".cu-month-exams{margin:10px 0 0;border:1px solid rgba(94,224,245,.35);border-radius:12px;padding:8px 10px;background:rgba(34,184,207,.07)}"+
      ".cu-month-exams-h{font-weight:700;font-size:.9rem;margin:0 0 6px}"+
      ".cu-month-exams .cu-items{margin:0;padding:0;list-style:none}"+
      ".cu-month-exams .cu-item{margin:0;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)}"+
      ".cu-month-exams .cu-item:first-child{border-top:0}";
    document.head.appendChild(s);
  }
  function place(){
    var cards=document.querySelectorAll('.cu-month[data-cu-month]');
    if (!cards.length) return 0;
    var rows=[], sec=document.querySelector(".cu-exams");
    if (sec) rows=rows.concat([].slice.call(sec.querySelectorAll(".cu-item")));
    rows=rows.concat([].slice.call(document.querySelectorAll(".cu-month-exams .cu-item")));
    if (!rows.length) return 0;
    style();
    var moved=0;
    rows.forEach(function(row){
      var title=row.getAttribute("data-title")||row.textContent||"";
      var mo=monthFor(title); if(!mo) return;
      var card=document.querySelector('.cu-month[data-cu-month="'+mo+'"]'); if(!card) return;
      var box=card.querySelector(":scope > .cu-month-exams");
      if (!box){
        box=document.createElement("div"); box.className="cu-month-exams";
        var h=document.createElement("div"); h.className="cu-month-exams-h"; h.textContent="\uD83D\uDCDD \u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0647\u0631"; box.appendChild(h);
        var ul=document.createElement("ul"); ul.className="cu-items"; box.appendChild(ul);
        card.appendChild(box); card.classList.add("has-month-exams");
      }
      var ul=box.querySelector(".cu-items");
      var li=row.closest("li")||row;
      /* المفتاح من data-exam-key (id الامتحان) لو موجود — أدق من العنوان */
      var key=li.getAttribute("data-exam-key")||row.getAttribute("data-exam-key")||norm(title);
      /* الامتحان كان بيتكرر في كارت الشهر لما الصفحة تعيد الرسم: الصف الجديد
         كان بيتضاف جنب الصف القديم لنفس الامتحان. بنمنع التكرار بالمقارنة بالعنوان. */
      var dup=false;
      var tkey=norm(title);
      [].forEach.call(ul.children, function(ex){
        var k=ex.getAttribute("data-exam-key");
        var tk=norm(ex.getAttribute("data-title")||ex.textContent||"");
        if (!k){ k=tk; ex.setAttribute("data-exam-key", k); }
        /* التكرار بيتشال بالـid وبالعنوان: امتحانين مختلفين بنفس العنوان
           (نسخ مكررة اتعملت بالغلط) مش المفروض يظهروا مرتين في نفس الشهر. */
        if (k===key || (tkey && tk===tkey)) dup=true;
      });
      if (dup) { li.remove(); return; }
      li.setAttribute("data-exam-key", key);
      ul.appendChild(li);
      moved++;
    });
    if (sec && !sec.querySelector(".cu-item")) sec.remove();
    [].forEach.call(document.querySelectorAll(".cu-month-exams"), function(b){
      /* تنضيف أي تكرار قديم موجود بالفعل في الكارت */
      var seen={};
      [].forEach.call(b.querySelectorAll(".cu-item"), function(it){
        var k=it.getAttribute("data-exam-key")||norm(it.getAttribute("data-title")||it.textContent||"");
        var tk=norm(it.getAttribute("data-title")||it.textContent||"");
        it.setAttribute("data-exam-key", k);
        if (seen[k] || (tk && seen["t:"+tk])) { it.remove(); return; }
        seen[k]=1; if (tk) seen["t:"+tk]=1;
      });
      if (!b.querySelector(".cu-item")){ var c=b.closest(".cu-month"); b.remove(); if(c && !c.querySelector(".cu-month-exams")) c.classList.remove("has-month-exams"); }
      else {
        /* العداد لازم يطابق اللي ظاهر فعلًا بعد شيل التكرار */
        var hh=b.querySelector(".cu-month-exams-h");
        if(hh) hh.textContent="\uD83D\uDCDD \u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0647\u0631 \u00b7 "+b.querySelectorAll(".cu-item").length;
      }
    });
    return moved;
  }
  var timer=null;
  function schedule(){ if(timer) clearTimeout(timer); timer=setTimeout(function(){ timer=null; try{ place(); }catch(e){} }, 150); }
  function start(){ [].forEach.call(document.querySelectorAll('label[for="exam-plan-month"],#exam-plan-month'),function(n){ if(n&&n.parentNode) n.parentNode.removeChild(n); });
    loadManual().then(schedule).catch(schedule);
    var app=document.getElementById("app")||document.body;
    if (typeof MutationObserver!=="undefined") new MutationObserver(schedule).observe(app,{childList:true,subtree:true});
    window.addEventListener("hashchange",schedule);
    [800,2000,4000,8000].forEach(function(t){ setTimeout(function(){ try{ place(); }catch(e){} }, t); });
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true}); else start();
})();

/* ==== js/curriculum-map.js ==== */
/* Englirise: خريطة المنهج — a per-unit progress map for the student's course page.
   Read-only: it reads lessons and lesson_progress and draws six unit rows with a bar each.
   Nothing is written and nothing is sent to anyone. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__cmLoaded) return;
  window.__cmLoaded = 1;

  var CARD = "cm-card";
  var Q = null, Qcid = null;   /* الطلب بيتعمل مرة واحدة في الصفحة: إعادة الرسم بتستخدم نفس الإجابة */
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function box(css) { var n = document.createElement("div"); n.style.cssText = css; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function courseId() {
    var m = /#c-([0-9a-fA-F-]{20,})/.exec(location.hash || "");
    return m ? m[1] : "";
  }

  function build(host, course) {
    var old = document.getElementById(CARD);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:10px;margin:0 0 16px";
    card.appendChild(el("b", "", "خريطة المنهج 🗺️"));
    card.appendChild(el("p", "best", "شوف كل وحدة وصلت لفين، واضغط على الوحدة تشوف دروسها."));
    var total = el("p", "best", "");
    var list = el("div");
    list.style.cssText = "display:grid;gap:8px";
    card.appendChild(total);
    card.appendChild(list);
    host.insertBefore(card, host.firstChild);
    return { card: card, total: total, list: list, course: course };
  }

  function draw(ui, lessons, done) {
    var byUnit = {};
    lessons.forEach(function (l) {
      var u = l.unit || 0;
      (byUnit[u] = byUnit[u] || []).push(l);
    });
    var units = Object.keys(byUnit).map(Number).sort(function (a, b) { return a - b; });
    var totalLessons = lessons.length;
    var totalDone = lessons.filter(function (l) { return done[l.id]; }).length;
    ui.total.textContent = "خلصت " + totalDone + " من " + totalLessons + " درس في الكورس ده.";
    ui.list.textContent = "";
    if (!units.length) { ui.list.appendChild(el("p", "best", "مفيش دروس متاحة في الكورس.")); return; }

    units.forEach(function (u) {
      var ls = byUnit[u].slice().sort(function (a, b) { return (a.position || 0) - (b.position || 0) || String(a.title).localeCompare(String(b.title), "ar"); });
      var n = ls.length;
      var d = ls.filter(function (l) { return done[l.id]; }).length;
      var pct = n ? Math.round(d / n * 100) : 0;
      var row = box("padding:10px;border:1px solid var(--edge,var(--navy-700));border-radius:10px;cursor:pointer");
      var head = box("display:flex;justify-content:space-between;gap:8px;align-items:baseline;font-size:.9rem");
      head.appendChild(el("b", "", u ? "الوحدة " + u : "دروس أخرى"));
      var state = pct === 100 ? "مكتملة ✓" : (d ? "شغال" : "مش متاح بعد");
      head.appendChild(el("span", "", d + "/" + n + " · " + state));
      row.appendChild(head);
      var barOuter = box("margin-top:6px;height:8px;border-radius:99px;background:var(--bg,#08131b);overflow:hidden");
      var barIn = box("height:100%;width:" + pct + "%;background:" + (pct === 100 ? "#2ecc71" : "var(--brand-500)"));
      barOuter.appendChild(barIn);
      row.appendChild(barOuter);
      var detail = box("display:none;margin-top:8px;gap:6px;font-size:.85rem");
      ls.forEach(function (l) {
        var line = box("display:flex;gap:6px;align-items:baseline");
        line.appendChild(el("span", "", done[l.id] ? "✓" : "•"));
        var a = el("a", "", l.title || "درس");
        a.href = "#l-" + l.id;
        a.style.cssText = "color:inherit;text-decoration:underline;text-underline-offset:3px";
        line.appendChild(a);
        detail.appendChild(line);
      });
      row.appendChild(detail);
      row.addEventListener("click", function (e) {
        if (e.target && e.target.tagName === "A") return;
        detail.style.display = detail.style.display === "grid" ? "none" : "grid";
      });
      ui.list.appendChild(row);
    });
  }

  function load() {
    var client = sb();
    var cid = courseId();
    var practice = document.getElementById("ux-practice");
    var host = (practice && practice.parentNode) || document.getElementById("app");
    if (!client || !cid || !host) return;
    if (document.getElementById(CARD)) return;
    var ui = build(host, cid);
    // No session lookup: row-level security already limits lesson_progress to this student's rows.
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      client.from("lessons").select("id,title,unit,position").eq("course_id", cid).limit(500),
      client.from("lesson_progress").select("lesson_id").limit(2000)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var lessons = (a[0] && a[0].data) || [];
      var done = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { done[r.lesson_id] = 1; });
      draw(ui, lessons, done);
    }, function () {
      ui.total.textContent = "الخريطة مش متاحة دلوقتي، جرّب تحديث الصفحة.";
    });
  }

  var tries = 0;
  (function wait() {
    if (document.getElementById("ux-practice") || document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () {
      if (!document.getElementById(CARD)) wait();
    }, 400);
  })();
  try {
    new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_curriculum_map); window.__mtd_curriculum_map = setTimeout(function () { if (!document.getElementById(CARD)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();

/* ==== js/personal-best.js ==== */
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
      note.textContent = "مفيش امتحانات على حسابك. أول امتحان تخلصه هتلاقي هنا أعلى درجة، أسرع امتحان، وأحسن أسبوع ليك.";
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

/* ==== js/curriculum-countdown.js ==== */
/* Englirise: عداد المنهج — كام درس باقي، وإمتى الامتحان الجاي.
   Read-only: reads lessons, lesson_progress and published exams. Nothing is written or sent. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__ccLoaded) return;
  window.__ccLoaded = 1;

  var ID = "cc-card";
  var built = false;
  var Q = null, Qcid = null;   /* الطلب بيتعمل مرة واحدة في الصفحة: إعادة الرسم بتستخدم نفس الإجابة */
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function host() {
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }
  function videoRoute() { return /^#l-/i.test(location.hash || ""); }
  function courseId() {
    var m = /#c-([0-9a-fA-F-]{20,})/.exec(location.hash || "");
    if (m) return m[1];
    return videoRoute() ? String(window.__lastCourseId || "") : "";
  }
  function arDate(iso) { try { return new Date(iso).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; } }
  function line(label, value, sub) {
    var r = el("div");
    r.style.cssText = "display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--edge,#22323f)";
    var b = el("b", "", value); b.style.cssText = "font-size:1.15rem;line-height:1.2";
    r.appendChild(b);
    r.appendChild(el("span", "", label + (sub ? " · " + sub : "")));
    return r;
  }

  function draw(card, note, lessons, done, exams) {
    var total = lessons.length, finished = lessons.filter(function (l) { return done[l.id]; }).length;
    var left = total - finished;
    note.textContent = total ? "" : "مفيش دروس متنزلة في الكورس ده.";

    if (total) {
      card.appendChild(line("باقي من المنهج", left + " درس", "خلصت " + finished + " من " + total));
      var p = total ? Math.round(finished / total * 100) : 0;
      /* شريط فاضي عند 0% كان بيبان كشريط رمادي بعرض الصفحة من غير أي معنى —
         بنرسمه بس لما يبقى فيه تقدم فعلي. */
      if (p > 0) {
        var bar = el("div");
        bar.style.cssText = "height:8px;border-radius:99px;background:var(--bg,#08131b);overflow:hidden";
        var fill = el("div");
        fill.style.cssText = "height:100%;width:" + p + "%;background:" + (p === 100 ? "#2ecc71" : "var(--brand-500)");
        bar.appendChild(fill);
        card.appendChild(bar);
      }
      if (left === 0) card.appendChild(el("p", "best", "خلّصت المنهج كله ✓ راجع بس اللي محتاج مراجعة."));
    }

    var now = Date.now(), soon = null;
    exams.forEach(function (e) {
      var o = e.opens_at ? Date.parse(e.opens_at) : null;
      if (o && o > now && (!soon || o < Date.parse(soon.opens_at))) soon = e;
    });
    if (soon) {
      var days = Math.floor((Date.parse(soon.opens_at) - now) / 86400000);
      card.appendChild(line("الامتحان الجاي", days > 0 ? (days + " يوم") : "أقل من يوم", (soon.title || "امتحان") + " · " + arDate(soon.opens_at)));
      if (total && left > 0 && days > 0) {
        var perDay = Math.ceil(left / days);
        card.appendChild(el("p", "best", "لو خلّصت " + perDay + " درس في اليوم، تخلص المنهج قبل الامتحان."));
      }
    } else if (total) {
      card.appendChild(el("p", "best", "مفيش امتحان مجدول دلوقتي، فخد وقتك في الدروس."));
    }
  }

  function load() {
    if (!videoRoute()) {
      var old = document.getElementById(ID);
      if (old) old.remove();
      built = false;
      return;
    }
    if (window.__engReady !== true || built) return;
    if (document.getElementById(ID)) { built = true; return; }
    var cid = courseId();
    if (!cid) return;
    var client = sb(), h = host();
    if (!client || !h || document.getElementById(ID)) return;
    built = true;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "عداد المنهج ⏳"));
    var note = el("p", "best", "بنجهّز العداد...");
    card.appendChild(note);
    h.insertBefore(card, h.firstChild);
    if (!Q || (Qcid !== null && Qcid !== cid)) { Q = Promise.all([
      cid ? client.from("lessons").select("id,title").eq("course_id", cid).limit(500) : Promise.resolve({ data: [] }),
      client.from("lesson_progress").select("lesson_id"),
      client.from("exams").select("id,title,opens_at,published").eq("published", true).limit(200)
    ]); Qcid = cid; }
    Q.then(function (a) {
      var done = {};
      ((a[1] && a[1].data) || []).forEach(function (r) { done[r.lesson_id] = 1; });
      draw(card, note, ((a[0] && a[0].data) || []), done, ((a[2] && a[2].data) || []));
    }, function () { note.textContent = "العداد مش متاح دلوقتي، جرّب تحديث الصفحة."; });
  }

  var tries = 0;
  var __engStarted = false;
  var __engStart = function () { if (__engStarted || !videoRoute()) return; __engStarted = true; (function wait() {
    if (!videoRoute() || window.__engNoSession) return;
    if (document.getElementById("ux-practice") || document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 400);
  })(); };
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) __engStart(); }); else __engStart();
  window.addEventListener("hashchange", function () {
    var card = document.getElementById(ID);
    if (!videoRoute()) {
      if (card) card.remove();
      built = false;
      __engStarted = false;
      return;
    }
    if (card) card.remove();
    built = false;
    __engStarted = false;
    tries = 0;
    __engStart();
  });
  try { new MutationObserver(function () {
    if (!videoRoute()) {
      var stale = document.getElementById(ID);
      if (stale) stale.remove();
      built = false;
      return;
    }
    if (document.getElementById(ID)) return;
    built = false;
    clearTimeout(window.__mtd_curriculum_countdown);
    window.__mtd_curriculum_countdown = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250);
  }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();

/* ==== js/streak-freeze.js ==== */
/* اتشال من الباندل: الكارت بقى بيتحمّل مع الصفحة نفسها (js/streak-freeze.js)
   عشان مايظهرش متأخر ويختفي مع إعادة رسم الصفحة. */
/* ==== js/exam-pdf-student.js ==== */
/* أوراق الطالب من صفحة نتيجة الامتحان: نموذج الإجابة، وأخطائي بس.
   كل البيانات من حاجات الطالب مسموح له يقراها أصلاً: أسئلة الامتحان،
   ونتيجته هو (exam_results.answers = اللي اختاره)، وget_exam_review
   اللي بيرجّع الإجابة الصح للأسئلة اللي غلط فيها بس. السؤال اللي مش في
   الريفيو معناها إنه جاوبه صح، فإجابته هي الإجابة الصح.
   مفيش أي صلاحية جديدة ولا أي قراءة لجدول المدرس. */
(function () {
  "use strict";
  if (window.__examPdfStudent) return;
  window.__examPdfStudent = 1;
  var L = ["أ", "ب", "ج", "د", "هـ", "و"];
  var GR = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };
  var CSS = "@page{size:A4;margin:16mm 14mm}" +
    "body{margin:0;font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;direction:rtl}" +
    ".hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:6px}" +
    ".brand{font-size:1.3rem;font-weight:700}.brand span{color:var(--brand-600)}.meta{font-size:.82rem;color:#333}" +
    "h1{font-size:1.3rem;margin:14px 0 4px}.score{font-size:.95rem;margin:0 0 14px;border-bottom:1px dashed #999;padding-bottom:10px}" +
    ".q{margin:0 0 14px;break-inside:avoid;border-bottom:1px solid #eee;padding-bottom:10px}" +
    ".qtext{font-size:.95rem;font-weight:600;margin-bottom:5px;direction:ltr;unicode-bidi:plaintext;text-align:left}" +
    ".opts{display:grid;grid-template-columns:1fr 1fr;gap:3px 16px;font-size:.9rem;direction:ltr;text-align:left}" +
    ".mine{font-size:.9rem;margin:6px 0 2px;color:#8a1c1c}.right{font-size:.9rem;margin:2px 0;color:#0b6b33;font-weight:700}" +
    ".why{font-size:.85rem;margin:4px 0 0;color:#333}.empty{font-size:.95rem;color:#333;margin-top:12px}" +
    /* على الشاشة مفيش هوامش @page، فبنحط حافة بسيطة عشان الكلام ميبقاش لازق في الطرف */
    "@media screen{body{padding:18px 14px}}";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function client() { return (window.__sb && window.__sb.from) ? window.__sb : null; }
  function opt(opts, i) { return (i == null || !opts || opts[i] == null) ? "" : ((L[i] || (i + 1)) + ") " + esc(opts[i])); }
  function shell(exam, inner) {
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(exam.title) + "</title>" +
      "<style>" + CSS + "</style></head><body>" +
      '<div class="hd"><div class="brand">Engli<span>rise</span></div><div class="meta">' + esc(GR[exam.grade] || exam.grade || "") + "</div></div>" +
      "<h1>" + esc(exam.title) + "</h1>" + inner +
      "<scr" + 'ipt>window.onload=function(){setTimeout(function(){window.print();},400);}</scr' + "ipt></body></html>";
  }
  /* تاب واحد للأوراق: الضغط المتكرر على زرار الورقة كان بيفتح تاب جديد كل مرة.
     لو التاب مفتوح بنكتب فيه من جديد ونروح له، وإلا بنفتح واحد ونحتفظ بيه. */
  function openWin(html) {
    var w = window.__examPaperWin;
    if (w && !w.closed) {
      try { w.document.open(); w.document.write(html); w.document.close(); w.focus(); return; } catch (e) { w = null; }
    }
    w = window.open("", "_blank");
    if (!w) return;
    window.__examPaperWin = w;
    w.document.write(html); w.document.close();
  }
  /* ورقة المقالي بتفتح جوه الصفحة. window.open بيتبحجب على موبايلات كتير،
     فالطالب كان بيدوس الزرار ومفيش حاجة بتحصل. */
  function essaySheet(title, inner) {
    var old = document.getElementById("essay-sheet");
    if (old) old.remove();
    if (!document.getElementById("essay-sheet-css")) {
      var st = document.createElement("style");
      st.id = "essay-sheet-css";
      st.textContent =
        "#essay-sheet{position:fixed;inset:0;z-index:99999;background:rgba(11,22,34,.55);display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto;direction:rtl}" +
        "#essay-sheet .es-card{background:#fff;color:#111827;max-width:720px;width:100%;border-radius:16px;padding:16px 15px 22px;box-shadow:0 18px 50px rgba(0,0,0,.3)}" +
        "#essay-sheet .es-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;font:800 15px/1.4 inherit;color:#0B2230}" +
        "#essay-sheet .es-x{border:1px solid #CFE3EC;background:#fff;color:#0B2230;border-radius:12px;padding:8px 14px;font:800 13px/1 inherit;cursor:pointer;min-height:40px}" +
        "#essay-sheet .score{font-weight:800;color:#0B2230;margin:6px 0 12px}" +
        "#essay-sheet .q{border:1px solid #E3EEF4;border-radius:12px;padding:10px 12px;margin:0 0 10px}" +
        "#essay-sheet .qtext{font-weight:800;margin-bottom:4px;color:#0B2230}" +
        "#essay-sheet .mine{font-size:.9rem;margin:6px 0 2px;color:#8a1c1c}" +
        "#essay-sheet .right{font-size:.9rem;margin:2px 0;color:#0b6b33;font-weight:700}" +
        "#essay-sheet .why{font-size:.88rem;margin:4px 0 0;color:#334155}" +
        "#essay-sheet .empty{font-size:.95rem;color:#334155;margin-top:12px}";
      document.head.appendChild(st);
    }
    var back = document.createElement("div");
    back.id = "essay-sheet";
    var card = document.createElement("div"); card.className = "es-card";
    var bar = document.createElement("div"); bar.className = "es-bar";
    var h = document.createElement("span"); h.textContent = title || "الأسئلة المقالية";
    var x = document.createElement("button"); x.type = "button"; x.className = "es-x"; x.textContent = "إغلاق";
    function close() { back.remove(); document.body.style.overflow = ""; }
    x.addEventListener("click", close);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    bar.append(h, x);
    var body = document.createElement("div"); body.innerHTML = inner;
    card.append(bar, body); back.appendChild(card);
    document.body.appendChild(back);
    document.body.style.overflow = "hidden";
    return back;
  }
  function build(examId, mode) {
    var c = client();
    if (!c || !examId) return Promise.resolve();
    return Promise.all([
      c.from("exams").select("id,title,grade").eq("id", examId).maybeSingle(),
      c.from("exam_questions").select("id,position,question,options").eq("exam_id", examId).order("position"),
      c.from("exam_results").select("answers,score,total,created_at").eq("exam_id", examId).order("created_at", { ascending: false }).limit(1),
      c.rpc("get_exam_review", { p_exam_id: examId })
    ]).then(function (r) {
      var exam = r[0].data, qs = r[1].data || [], row = (r[2].data || [])[0] || null;
      if (!exam || !qs.length) {
        return openWin(shell(exam || { title: "Englirise", grade: "" }, '<p class="empty">مش قادرين نجهّز الورقة دلوقتي. جرّب تحديث الصفحة وجرّب تاني.</p>'));
      }
      var mine = {}, rev = {};
      (Array.isArray(row && row.answers) ? row.answers : []).forEach(function (a) { if (a && a.question_id) mine[a.question_id] = a.selected_index; });
      ((r[3] && !r[3].error && r[3].data) || []).forEach(function (x) { rev[x.question_id] = x; });
      var score = row ? ('<p class="score">درجتك: ' + Number(row.score) + " / " + Number(row.total) + "</p>") : "";
      /* get_exam_review بيرجّع أخطاء المحاولة الأخيرة في أول 10 دقايق بعد التسليم بس.
         بعد كده الإجابات الصح مش متاحة للطالب خالص، فأي ورقة تطلع بعد كده هتكتب
         إجابته هو على إنها الصح. بنقول له الحقيقة بدل ورقة غلط. */
      var age = row && row.created_at ? (Date.now() - Date.parse(row.created_at)) : null;
      var closed = age !== null && age > 10 * 60 * 1000;
      if (!row || closed) {
        return openWin(shell(exam, score + '<p class="empty">' + (row
          ? "ورقة المراجعة بتتاح في أول 10 دقايق بعد تسليم الامتحان، والوقت ده عدّى. راجع أخطاءك من صفحة الامتحان، ولو محتاج الورقة كلّم مستر كريم."
          : "مفيش نتيجة محفوظة للامتحان ده على حسابك.") + "</p>"));
      }
      if (mode === "mistakes") {
        var wrong = qs.filter(function (q) { return rev[q.id]; });
        if (!wrong.length) return openWin(shell(exam, score + '<p class="empty">مفيش أخطاء مسجلة في الامتحان ده. تحفة.</p>'));
        return openWin(shell(exam, score + wrong.map(function (q, i) {
          var x = rev[q.id] || {}, opts = Array.isArray(q.options) ? q.options : [];
          return '<div class="q"><div class="qtext"><b>' + (i + 1) + ".</b> " + esc(q.question) + "</div>" +
            '<p class="mine">إجابتك: ' + (opt(opts, x.selected_index) || "—") + "</p>" +
            '<p class="right">الإجابة الصحيحة: ' + (opt(opts, x.correct_index) || "—") + "</p>" +
            (x.explanation ? '<p class="why">الشرح: ' + esc(x.explanation) + "</p>" : "") + "</div>";
        }).join("")));
      }
      openWin(shell(exam, score + qs.map(function (q, i) {
        var x = rev[q.id], opts = Array.isArray(q.options) ? q.options : [];
        var ci = (x && x.correct_index != null) ? x.correct_index : mine[q.id];
        return '<div class="q"><div class="qtext"><b>' + (i + 1) + ".</b> " + esc(q.question) + "</div>" +
          '<div class="opts">' + opts.map(function (o, oi) { return "<div><b>" + (L[oi] || (oi + 1)) + ")</b> " + esc(o) + "</div>"; }).join("") + "</div>" +
          '<p class="right">الإجابة الصحيحة: ' + (opt(opts, ci) || "—") + "</p>" +
          (x && x.explanation ? '<p class="why">الشرح: ' + esc(x.explanation) + "</p>" : "") + "</div>";
      }).join("")));
    });
  }
  window.__examPrint = {
    answerKey: function (id) { return build(id, "key"); },
    mistakes: function (id) { return build(id, "mistakes"); }
  };

  /* ---------- الأسئلة المقالية: نموذجين إجابة ----------
     صفحة نتيجة الامتحان بتعرض زرارين «نموذج إجابة مقالي 1» و«2». كل واحد بيفتح
     ورقة فيها الأسئلة المقالية، إجابة الطالب ودرجته لو موجودة، والنموذج المطلوب.
     نص السؤال من الجدول (ewq_student_read + بوابة الاشتراك)، والنموذجين من
     written_model_answers اللي بترجعهم للطالب بعد التسليم بس. */
  function essayWhichLabel(which) { return which === 2 ? "النموذج الثاني" : "النموذج الأول"; }

  function buildEssay(examId, which) {
    var c = client();
    if (!c || !examId) return Promise.resolve();
    var w = which === 2 ? 2 : 1;
    return Promise.all([
      c.from("exams").select("id,title,grade").eq("id", examId).maybeSingle(),
      /* نص السؤال والدرجة بس. النموذجين مقفولين على مستوى العمود في الجدول،
         وبيوصلوا من الدالة written_model_answers اللي بتتأكد إن الطالب سلّم. */
      c.from("exam_written_questions").select("id,position,question,max_mark").eq("exam_id", examId).order("position"),
      c.from("exam_written_answers").select("question_id,answer_text,mark").eq("exam_id", examId).order("question_id"),
      c.rpc("written_model_answers", { p_exam_id: examId })
    ]).then(function (r) {
      var exam = r[0].data, qs = r[1].data || [], mine = r[2].data || [];
      var models = {};
      var unlocked = !!(r[3] && !r[3].error && Array.isArray(r[3].data) && r[3].data.length);
      if (unlocked) r[3].data.forEach(function (m) { if (m && m.id) models[m.id] = m; });
      var byQ = {};
      mine.forEach(function (a) { byQ[a.question_id] = a; });
      if (!exam || !qs.length) {
        return openWin(shell(exam || { title: "Englirise", grade: "" },
          '<p class="empty">مفيش أسئلة مقالية في الامتحان ده.</p>'));
      }
      var rows = qs.map(function (q, i) {
        var mm = models[q.id] || {};
        var model = String((w === 2 ? mm.model_answer_2 : mm.model_answer_1) || "").trim();
        var a = byQ[q.id];
        var mineLine = a && a.answer_text
          ? '<p class="mine">إجابتك: ' + esc(a.answer_text) + "</p>" +
            (a.mark != null ? '<p class="why">درجتك: ' + esc(a.mark) + " من " + esc(q.max_mark) + "</p>" : "")
          : '<p class="why">مفيش إجابة مسجّلة للسؤال ده.</p>';
        var modelBlock = model
          ? '<p class="right">' + essayWhichLabel(w) + ":</p>" +
            '<p class="why" style="white-space:pre-wrap">' + esc(model) + "</p>"
          : (unlocked
              ? '<p class="why">مستر كريم مكتبش ' + essayWhichLabel(w) + " للسؤال ده.</p>"
              : '<p class="why">' + essayWhichLabel(w) + " بيظهر بعد ما تسلّم الامتحان.</p>");
        return '<div class="q"><div class="qtext">' + (i + 1) + ". " + esc(q.question) + "</div>" +
          '<p class="why">الدرجة: ' + esc(q.max_mark) + "</p>" + mineLine + modelBlock + "</div>";
      }).join("");
      essaySheet((exam && exam.title) || "الأسئلة المقالية", '<p class="score">الأسئلة المقالية — ' + essayWhichLabel(w) + "</p>" + rows);
    });
  }

  /* بيتنادى من صفحة النتيجة: بيضيف الزرارين لو الامتحان فيه أسئلة مقالية. */
  window.__examEssayModel = {
    mount: function (host, examId) {
      var c = client();
      if (!c || !host || !examId) return;
      /* الزرارين بيظهروا بس لو الامتحان فيه أسئلة مقالية **والطالب سلّمها**:
         بنشوف سؤاله المقالي، وبعده إجابته المسجلة في exam_written_answers
         (اللي بتتكتب لحظة التسليم). امتحان من غير مقالي أو من غير تسليم
         ما بيشوفش الزرارين خالص. */
      Promise.all([
        c.from("exam_written_questions").select("id").eq("exam_id", examId).limit(1),
        c.from("exam_written_answers").select("question_id").eq("exam_id", examId).limit(1)
      ]).then(function (rs) {
        var qs = rs[0] && !rs[0].error ? rs[0].data : null;
        var mine = rs[1] && !rs[1].error ? rs[1].data : null;
        if (!Array.isArray(qs) || !qs.length) return;
        if (!Array.isArray(mine) || !mine.length) return;
        if (host.querySelector(".exam-essay-model")) return;
        [1, 2].forEach(function (w) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "btn exam-essay-model";
          b.textContent = (w === 1 ? "📄 نموذج إجابة مقالي 1" : "📄 نموذج إجابة مقالي 2");
          b.addEventListener("click", function () { buildEssay(examId, w); });
          host.appendChild(b);
        });
      });
    }
  };
})();


/* ===== exam player: mobile polish + progress HUD (added by Instinct) =====
   1) a small stylesheet for the exam player (tighter answer rows, a properly
      styled cancel button, the progress bar and the fixed submit button);
   2) a HUD that shows "سؤال 3 من 15" + a progress bar above the questions and
      keeps "تسليم الامتحان" reachable while the exam is open. It clicks the
      real submit button, so validation and submission are unchanged. */
(function () {
  if (document.getElementById('exam-player-style')) return;
  var st = document.createElement('style');
  st.id = 'exam-player-style';
  st.textContent = `/* exam player: mobile polish (options tighter, controls consistent) */
@media(max-width:600px){
  .exam-question{padding:12px 10px;margin:10px 0}
  .exam-question legend{font-size:.95rem;line-height:1.55;padding:0 4px;margin-bottom:2px}
  .exam-choice{padding:11px 12px;margin:5px 0;min-height:46px;align-items:center;gap:10px}
  .exam-choice input{margin:0;width:18px;height:18px;flex:0 0 auto}
  .exam-choice>span{flex:1 1 auto;line-height:1.45}
  .exam-controls{display:grid;gap:8px;margin-top:14px}
  .exam-controls .btn{width:100%}
  .exam-controls button:not(.btn){width:100%;min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid var(--edge);background:transparent;color:var(--muted);font:inherit;font-weight:600;cursor:pointer}
  .exam-controls button:not(.btn):hover{border-color:var(--cyan);color:var(--ink)}
}

/* exam player HUD (progress + sticky submit) */
.exam-hud{position:sticky;top:10px;z-index:6;display:grid;gap:8px;padding:10px 12px;margin:0 0 12px;border:1px solid var(--edge);border-radius:12px;background:var(--panel);box-shadow:0 6px 18px rgba(0,0,0,.18)}
.exam-hud-top{display:flex;justify-content:space-between;gap:10px;font-size:.85rem;color:var(--muted)}
.exam-hud-pct{color:var(--cyan);font-weight:700;direction:ltr;unicode-bidi:isolate}
.exam-hud-track{height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}
.exam-hud-track>i{display:block;height:100%;width:0;background:var(--cyan);transition:width .25s ease}
html[data-theme="light"] .exam-hud-track{background:rgba(5,12,20,.12)}
.exam-hud-submit{position:fixed;left:0;right:0;bottom:0;display:none;z-index:60;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));background:var(--bg);border-top:1px solid var(--edge);box-shadow:0 -8px 22px rgba(0,0,0,.18)}
.exam-hud-submit.on{display:block}
.exam-hud-submit .btn{width:100%;box-shadow:0 8px 22px rgba(0,0,0,.3)}
body.exam-hud-open{padding-bottom:calc(120px + env(safe-area-inset-bottom,0px))}
@media(min-width:900px){.exam-hud-submit{bottom:0;padding-bottom:12px}}
`;
  document.head.appendChild(st);
})();

/* ===== exam player HUD: progress + always-reachable submit =====
   Adds a small sticky bar above the questions ("سؤال 3 من 15" + progress bar)
   and a fixed submit button that stays reachable while the exam is open.
   Additive only: it reads the form portal.js already renders and clicks the
   real submit button, so validation and submission behave exactly as before. */
(function () {
  if (window.__examHud) return;
  window.__examHud = true;
  var player = null;
  var stick = null, form = null, fields = [], total = 0;

  function t(ar, en) { return document.documentElement.lang === 'en' ? en : ar; }

  function answered() {
    var n = 0;
    for (var i = 0; i < fields.length; i++) if (fields[i].querySelector('input:checked')) n++;
    return n;
  }

  function sync() {
    if (!form) return;
    var a = answered();
    var count = form.querySelector('.exam-hud-count');
    var pct = form.querySelector('.exam-hud-pct');
    var fill = form.querySelector('.exam-hud-track > i');
    if (count) count.textContent = t('سؤال ' + Math.min(a + 1, total) + ' من ' + total, 'Question ' + Math.min(a + 1, total) + ' of ' + total);
    if (pct) pct.textContent = a + ' / ' + total;
    if (fill) fill.style.width = (total ? Math.round(a / total * 100) : 0) + '%';
    if (stick) {
      var b = stick.querySelector('button');
      if (b) b.setAttribute('aria-label', t('تسليم الامتحان، ' + a + ' من ' + total + ' محلول', 'Submit exam, ' + a + ' of ' + total + ' answered'));
    }
    onScroll();
  }

  function onScroll() {
    if (!stick || !form || !player) return;
    /* الظهور بيتحدد من إن الفورم نفسه مرسوم على الشاشة، مش من hidden لوحدها:
       لو اللاعب متخفي بـCSS والزرار العايم فضل ظاهر، بيغطي جدول الامتحانات. */
    var style = window.getComputedStyle ? window.getComputedStyle(player) : null;
    var visible = !player.hidden
      && (!style || style.display !== 'none')
      && player.getClientRects().length > 0
      && form.getClientRects().length > 0;
    var show = visible;
    var controls = form.querySelector('.exam-controls');
    if (show && controls) {
      var r = controls.getBoundingClientRect();
      if (r.top < window.innerHeight - 16 && r.bottom > 0) show = false;
    }
    stick.classList.toggle('on', show);
    /* بنحجز مساحة الزرار العايم عشان ما يغطّيش آخر سؤال أو زرار الإلغاء. */
    if (document.body) document.body.classList.toggle('exam-hud-open', show);
  }

  function build(f) {
    if (f.dataset.examHud) return;
    f.dataset.examHud = '1';
    form = f;
    fields = [].slice.call(f.querySelectorAll('.exam-question'));
    total = fields.length;
    if (!total) return;
    var hud = document.createElement('div');
    hud.className = 'exam-hud';
    hud.innerHTML = '<div class="exam-hud-top"><span class="exam-hud-count"></span><span class="exam-hud-pct"></span></div><div class="exam-hud-track"><i></i></div>';
    f.insertBefore(hud, f.firstChild);
    var real = f.querySelector('.exam-controls .btn');
    stick = document.createElement('div');
    stick.className = 'exam-hud-submit';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = real ? real.textContent : t('تسليم الامتحان', 'Submit exam');
    btn.addEventListener('click', function () {
      if (real) real.click();
      else if (f.requestSubmit) f.requestSubmit();
    });
    stick.appendChild(btn);
    document.body.appendChild(stick);
    f.addEventListener('change', sync);
    f.addEventListener('input', sync);
    sync();
  }

  function scan() {
    if (!player) player = document.getElementById('exam-player');
    if (!player) return;
    var f = player.querySelector('form.exam-form');
    if (f) { if (f !== form) build(f); }
    else if (stick) { stick.remove(); stick = null; form = null; fields = []; total = 0; }
    onScroll();
  }

  if (window.MutationObserver) new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  setInterval(scan, 2000);
  scan();
})();
