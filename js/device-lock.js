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
      return new Date(d).toLocaleString("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    } catch (e) { return String(d); }
  }

  function showBlock(info) {
    var old = document.getElementById(BLOCK_ID);
    if (old) old.parentNode.removeChild(old);
    var wrap = document.createElement("div");
    wrap.id = BLOCK_ID;
    wrap.setAttribute("dir", en() ? "ltr" : "rtl");
    wrap.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,18,28,.94)";
    var card = document.createElement("div");
    card.style.cssText = "max-width:420px;width:100%;background:#0C1B2A;border:1px solid #1B2D42;border-radius:20px;padding:22px 18px;text-align:center;color:#F2F7FB;font-family:inherit";
    var icon = document.createElement("div");
    icon.textContent = "🔒";
    icon.style.cssText = "font-size:34px;margin-bottom:8px";
    var h = document.createElement("h2");
    h.textContent = T("الحساب ده مفتوح على جهاز تاني", "This account is open on another device");
    h.style.cssText = "font-size:1.1rem;margin:0 0 8px;color:#F2F7FB";
    var p = document.createElement("p");
    p.textContent = T("كل حساب بيشتغل على جهاز واحد. لو غيّرت موبايلك أو مسحت بيانات المتصفح، كلّم مستر كريم وهو يفتحه لك من لوحة التحكم في ثانية.",
      "Each account works on one device. If you changed your phone or cleared your browser data, ask your teacher to reset it from the control panel.");
    p.style.cssText = "font-size:.9rem;line-height:1.8;color:#9BB0C2;margin:0 0 14px";
    var meta = document.createElement("p");
    var since = info && info.since ? T("مربوط من ", "bound since ") + fmt(info.since) : "";
    meta.textContent = since;
    meta.style.cssText = "font-size:.78rem;color:#7C93A8;margin:0 0 14px";
    var wa = document.createElement("a");
    wa.href = WA + "?text=" + encodeURIComponent(T("أنا محتاج تفعيل حسابي على جهاز جديد", "I need my account activated on a new device"));
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.textContent = T("كلّم مستر كريم على واتساب", "Message the teacher on WhatsApp");
    wa.style.cssText = "display:block;background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B;font-weight:800;text-decoration:none;border-radius:14px;padding:13px 16px;margin-bottom:10px";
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
    card.appendChild(icon); card.appendChild(h); card.appendChild(p); card.appendChild(meta);
    card.appendChild(wa); card.appendChild(out);
    wrap.appendChild(card);
    document.body.appendChild(wrap);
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
      rpc("bind_device", { p_device_id: deviceId(), p_label: deviceLabel() }).then(function (r) {
      if (r.error) return; // مشكلة شبكة: منقفلش الطالب برّا
      var d = r.data || {};
        if (d.ok) { hideBlock(); return; }
        if (d.reason === "other_device") showBlock(d);
      });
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
