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

  window.engEnablePush = enable;
  window.engPushReady = function () { return "serviceWorker" in navigator && "PushManager" in window; };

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
