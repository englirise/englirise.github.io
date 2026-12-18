/* إعدادات الإشعارات في ملف الطالب: تفعيل/إيقاف إشعارات المتصفح (web push).
   بيستخدم نفس مفتاح VAPID اللي في js/web-push.js، وبيحفظ الاشتراك في
   push_subscriptions، وبيظبط notify_prefs.enabled عشان السيرفر يبعت. */
(function () {
  "use strict";

  var VAPID_PUBLIC = "BGSlHExB2esZy38GxjubwdTMoJr7DYa2Dry5ZdsI9flx1H4FjHjOR4Lxc0JRoXArk_WHYbHo53K1JzF1h5nUqes";
  var host = document.getElementById("pf-push");
  if (!host) return;

  var btn = document.getElementById("pf-push-toggle");
  var note = document.getElementById("pf-push-note");
  var chip = document.getElementById("pf-push-chip");

  function sb() { return window.__sb || null; }

  function say(text, bad) {
    if (!note) return;
    note.textContent = text || "";
    note.className = "pf-note" + (bad ? " bad" : "");
  }

  function supported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) && ("Notification" in window);
  }

  function urlB64ToUint8(base64) {
    var pad = "=".repeat((4 - (base64.length % 4)) % 4);
    var b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
    var raw = atob(b64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function uid() {
    var c = sb();
    if (!c) return Promise.reject(new Error("مفيش اتصال"));
    return c.auth.getUser().then(function (r) {
      var id = r && r.data && r.data.user && r.data.user.id;
      if (!id) throw new Error("محتاج تسجّل دخول الأول");
      return id;
    });
  }

  function setPref(id, on) {
    return sb().from("notify_prefs").upsert({
      user_id: id,
      enabled: !!on,
      last_seen: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }, { onConflict: "user_id" });
  }

  function paint(state, message, bad) {
    host.setAttribute("data-state", state);
    if (chip) {
      chip.textContent = state === "on" ? "مفعّلة" : "";
      chip.style.display = state === "on" ? "" : "none";
    }
    if (!btn) return;
    btn.style.display = "";
    btn.disabled = false;
    if (state === "on") {
      btn.textContent = "إيقاف الإشعارات";
      btn.className = "pf-btn ghost";
    } else {
      btn.textContent = "فعّل الإشعارات";
      btn.className = "pf-btn";
    }
    say(message, bad);
  }

  function hideButton(message, bad) {
    if (btn) btn.style.display = "none";
    if (chip) chip.style.display = "none";
    host.setAttribute("data-state", "blocked");
    say(message, bad);
  }

  function refresh() {
    if (!supported()) {
      hideButton("المتصفح ده مش بيدعم الإشعارات. افتح الموقع من كروم على الأندرويد أو من تطبيق الموقع على موبايلك.");
      return Promise.resolve();
    }
    if (Notification.permission === "denied") {
      hideButton("الإشعارات متقفلة من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح واسمح بالإشعارات، وبعدها ارجع للصفحة دي.", true);
      return Promise.resolve();
    }
    return Promise.race([
      navigator.serviceWorker.ready.catch(function () { return null; }),
      new Promise(function (r) { setTimeout(function () { r(null); }, 3500); })
    ]).then(function (reg) {
      if (!reg) return null;
      return reg.pushManager.getSubscription();
    }).then(function (sub) {
      if (!sub) return paint("off", "اضغط الزرار واسمح بالإشعارات لما المتصفح يسألك. هيوصلك «درس النهاردة» مرة واحدة كل يوم.");
      return uid().then(function (id) {
        return sb().from("notify_prefs").select("enabled").eq("user_id", id).maybeSingle();
      }).then(function (r) {
        var on = !!(r && r.data && r.data.enabled);
        if (on) paint("on", "الإشعارات مفعّلة — هيوصلك «درس النهاردة» مرة واحدة كل يوم.");
        else paint("off", "الاشتراك موجود بس الإشعارات متوقفة. اضغط الزرار لتفعيلها من جديد.");
      });
    }).catch(function () {
      paint("off", "مش قادر أقرا حالة الإشعارات. جرّب تحديث الصفحة.");
    });
  }

  function enable() {
    if (!supported()) return Promise.resolve(false);
    btn.disabled = true;
    btn.textContent = "بنجهّز…";
    say("بنجهّز الإشعارات…");
    var reg = null;
    return navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (r) {
      reg = r;
      return Notification.requestPermission();
    }).then(function (perm) {
      if (perm !== "granted") {
        paint("off", "لازم تسمح بالإشعارات من المتصفح عشان توصلك. لو قفلت السماح، افتح إعدادات الموقع في المتصفح واسمح.", true);
        return false;
      }
      return navigator.serviceWorker.ready.then(function () {
        return reg.pushManager.getSubscription();
      }).then(function (sub) {
        if (sub) return sub;
        return reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlB64ToUint8(VAPID_PUBLIC)
        });
      }).then(function (sub) {
        var j = sub.toJSON ? sub.toJSON() : sub;
        return uid().then(function (id) {
          return sb().from("push_subscriptions").upsert({
            user_id: id,
            endpoint: j.endpoint,
            p256dh: j.keys.p256dh,
            auth: j.keys.auth,
            ua: (navigator.userAgent || "").slice(0, 180),
            updated_at: new Date().toISOString()
          }, { onConflict: "endpoint" }).then(function (r) {
            if (r && r.error) throw new Error(r.error.message);
            return setPref(id, true);
          });
        });
      }).then(function () {
        paint("on", "الإشعارات اتفعّلت — «درس النهاردة» هيوصلك مرة واحدة كل يوم حتى لو الموقع مقفول.");
        return true;
      });
    }).catch(function (e) {
      paint("off", "مقدرتش أفعّل الإشعارات: " + ((e && e.message) || ""), true);
      return false;
    });
  }

  function disable() {
    btn.disabled = true;
    btn.textContent = "بنوقف…";
    return uid().then(function (id) {
      return setPref(id, false).then(function () {
        return navigator.serviceWorker.getRegistration();
      }).then(function (reg) {
        if (!reg) return null;
        return reg.pushManager.getSubscription();
      }).then(function (sub) {
        if (!sub) return null;
        var ep = sub.endpoint;
        return sb().from("push_subscriptions").delete().eq("endpoint", ep).then(function () {
          return sub.unsubscribe();
        });
      }).then(function () {
        paint("off", "الإشعارات اتوقفت. تقدر تفضّلها تاني في أي وقت.");
        return true;
      });
    }).catch(function (e) {
      paint("on", "مقدرتش أوقف الإشعارات: " + ((e && e.message) || ""), true);
      return false;
    });
  }

  if (btn) {
    btn.addEventListener("click", function () {
      if (host.getAttribute("data-state") === "on") disable();
      else enable();
    });
  }

  function boot() {
    if (!sb()) { setTimeout(boot, 400); return; }
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
