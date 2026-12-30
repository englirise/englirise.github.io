/* Englirise — دمج النداءات المتكررة (2026-12-29).
   الصفحة كانت بتعمل نداءات متطابقة لنفس الجدول/الدالة في نفس اللحظة:
   site_images ٧ مرات، read_bundle ٩، read_bundle_rpcs ٧، my_month_access ٧.
   الملف ده بيتحمّل أول حاجة في الهيد قبل supabase.min.js عشان عميل سوبابيز
   ياخد النسخة المدموجة. بنلمّ النداء الجاري الواحد فقط: مفتاح = الرابط +
   البادي، والنتيجة بتفضل ٣ ثواني بس بعد ما تخلص. أي دالة بتكتب (insert/
   update/delete) مش بتتلمس.

   v1076 — الجلسة المنتهية (كريم ٣٠ ديسمبر): لما التوكن يبقى مرفوض، سوبابيز
   بترجّع 401. قبل كده الصفحة كانت تكمّل، تعمل تسع طلبات فاشلة، وتفضل عارضة
   الاسم القديم وحالة نص مكسورة. دلوقتي أول 401 معناها شاشة واحدة واضحة
   «جلستك انتهت — سجّل دخول»، والجلسة القديمة تتشال من المتصفح عشان مفيش
   بيانات طالب قديمة تفضل معروضة. */
(function () {
  if (window.__engFetchDedupe2) return;
  window.__engFetchDedupe2 = 1;
  var orig = window.fetch;
  if (typeof orig !== "function") return;

  /* ---- شاشة انتهاء الجلسة ---- */
  var expiredShown = false;
  function hasStoredSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > -1) return true;
      }
    } catch (e) {}
    return false;
  }
  function dropStoredSession() {
    try {
      var kill = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > -1) kill.push(k);
      }
      kill.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }
  function showExpired() {
    if (expiredShown) return;
    expiredShown = true;
    window.__engSessionExpired = true;
    try { window.__engProfile = null; } catch (e) {}
    dropStoredSession();
    var next = location.pathname + location.search + location.hash;
    var ov = document.createElement("div");
    ov.id = "ek-session-expired";
    ov.setAttribute("role", "alertdialog");
    ov.setAttribute("aria-label", "جلستك انتهت");
    ov.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(8,22,34,.55);display:flex;align-items:center;justify-content:center;padding:24px;font-family:inherit";
    var card = document.createElement("div");
    card.style.cssText = "background:#fff;color:#0B2230;border-radius:18px;max-width:360px;width:100%;padding:26px 22px;text-align:center;box-shadow:0 20px 60px rgba(8,22,34,.35)";
    var ico = document.createElement("div");
    ico.textContent = "\uD83D\uDD12";
    ico.style.cssText = "font-size:2rem;line-height:1;margin-bottom:10px";
    var ttl = document.createElement("b");
    ttl.textContent = "جلستك انتهت";
    ttl.style.cssText = "display:block;font-size:1.15rem;margin-bottom:8px;color:#0B2230";
    var sub = document.createElement("p");
    sub.textContent = "سجّل دخول من جديد وكمّل من نفس المكان.";
    sub.style.cssText = "margin:0 0 18px;font-size:.95rem;line-height:1.6;color:#41586B";
    var go = document.createElement("a");
    go.href = "/login.html?next=" + encodeURIComponent(next);
    go.textContent = "سجّل دخول";
    go.style.cssText = "display:block;background:#0A7C8C;color:#fff;text-decoration:none;font-weight:800;padding:13px 18px;border-radius:999px";
    card.append(ico, ttl, sub, go);
    ov.appendChild(card);
    function attach() {
      if (document.body) document.body.appendChild(ov);
      else setTimeout(attach, 50);
    }
    attach();
  }
  /* v1087 — كاش قصير لنداءات القراءة الغالية (كريم ٣٠ ديسمبر، السرعة):
     read_bundle_rpcs لوحده بياخد ٣.٥ ثانية على أول تحميل، وكل تنقّل بين
     المستويات بيعيده. بنحفظ ردّه ٦٠ ثانية في sessionStorage عشان التنقّل
     التاني يبقى فوري، ومن غير ما نلمس أي نداء بيكتب. */
  var RPC_TTL = 60000;
  function rpcCacheKey(url) {
    if (!/\/rest\/v1\/rpc\/(read_bundle_rpcs|read_bundle|course_outline|public_counts)$/.test(url)) return null;
    return "engrpc:" + url;
  }
  function readRpcCache(k) {
    try {
      var raw = sessionStorage.getItem(k);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.t || (Date.now() - o.t) > RPC_TTL) return null;
      return o;
    } catch (e) { return null; }
  }
  function saveRpcCache(k, resp) {
    try {
      resp.clone().text().then(function (t) {
        if (t && t.length < 200000) sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), body: t }));
      }, function () {});
    } catch (e) {}
  }

  /* أي 401 من سوبابيز (بيانات أو توكن) والجلسة لسه متخزنة = التوكن مرفوض. */
  function watch(p, url) {
    return p.then(function (r) {
      try {
        if (r && r.status === 401 && /\/rest\/v1\/|\/auth\/v1\//.test(url) && hasStoredSession()) showExpired();
        if (r && r.ok) { var ck = rpcCacheKey(url); if (ck) saveRpcCache(ck, r); }
      } catch (e) {}
      return r;
    });
  }

  var live = {};
  /* دوال قراءة بس: أي حاجة تانية بتعدي زي ما هي. */
  var READ_RPC = /\/rest\/v1\/rpc\/(read_bundle|read_bundle_rpcs|my_month_access|public_pricing|public_counts|course_outline|monthly_board|student_month_board|review_due|top_wrong_questions|room_feed|am_assistant)$/;
  function keyOf(url, init) {
    if (/\/rest\/v1\/site_images(\?|$)/.test(url)) return "si|" + url;
    if (READ_RPC.test(url)) return "rpc|" + url + "|" + ((init && init.body) || "");
    return null;
  }
  window.fetch = function (input, init) {
    var url = "";
    try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { url = ""; }
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "POST") return orig.apply(this, arguments);
    var ck = rpcCacheKey(url);
    if (ck) {
      var hit = readRpcCache(ck);
      if (hit) return Promise.resolve(new Response(hit.body, { status: 200, headers: { "Content-Type": "application/json" } }));
    }
    var key = keyOf(url, init);
    if (!key) return watch(orig.apply(this, arguments), url);
    if (live[key]) return live[key].then(function (r) { return r.clone(); });
    var p = orig.apply(this, arguments).then(function (r) {
      if (!r || !r.ok) { delete live[key]; return r; }
      setTimeout(function () { delete live[key]; }, 3000);
      return r;
    }, function (e) { delete live[key]; throw e; });
    live[key] = watch(p, url);
    return live[key].then(function (r) { return r.clone(); });
  };
})();
