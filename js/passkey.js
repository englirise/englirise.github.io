/* Englirise — passkeys (WebAuthn) via Supabase Auth (experimental).
   Fail-safe: any error here leaves the normal password login untouched. */
(function () {
  "use strict";
  try {
    var DISMISS = "engl-passkey-dismissed";
    var DONE = "engl-passkey-done";
    var FP = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4c-2.2 0-4.2 1-5.5 2.6"></path><path d="M4.6 10.2A8 8 0 0 1 20 12v2"></path><path d="M8 12a4 4 0 0 1 8 0v3a5 5 0 0 1-.4 2"></path><path d="M12 12v4a8 8 0 0 1-1 3.8"></path><path d="M5.2 15.5A10 10 0 0 1 4 19"></path><path d="M19 17.5a12 12 0 0 1-.7 2.5"></path></svg>';

    function sb() { return window.__engSb || null; }
    function supported() { return !!(window.PublicKeyCredential && window.isSecureContext); }
    function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

    function toast(msg, bad) {
      var t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;inset-inline:12px;bottom:18px;z-index:2147483000;margin:0 auto;max-width:420px;padding:12px 14px;border-radius:12px;font-weight:700;font-size:.92rem;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.25);background:" + (bad ? "#8a1f2b" : "#0A7C8C") + ";color:#fff";
      document.body.appendChild(t);
      setTimeout(function () { t.style.opacity = "0"; t.style.transition = "opacity .4s"; }, 3600);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4200);
    }

    function addRow() {
      var form = document.getElementById("login-form");
      if (!form) return;
      var btn = form.querySelector(".auth-submit");
      if (!btn || document.getElementById("pk-row")) return;
      var sup = supported();
      var wrap = document.createElement("div");
      wrap.id = "pk-row";
      wrap.style.cssText = "margin-top:12px";
      wrap.innerHTML = '<div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;color:#6b8794;font-size:.8rem"><span style="flex:1;height:1px;background:#d7e3e8"></span><span>أو</span><span style="flex:1;height:1px;background:#d7e3e8"></span></div>' +
        '<button type="button" id="pk-signin" class="btn"' + (sup ? '' : ' disabled aria-disabled="true"') + ' style="width:100%;display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;border:1.6px solid #0A7C8C;color:#0A7C8C;font-weight:800;font-size:1rem;border-radius:12px;padding:12px 14px;cursor:' + (sup ? 'pointer' : 'not-allowed') + ';' + (sup ? '' : 'opacity:.5;') + '">' + FP + '<span>الدخول بالبصمة</span></button>' +
        '<p id="pk-note" style="margin:8px 0 0;color:#6b8794;font-size:.78rem;line-height:1.7;text-align:center"></p>';
      btn.parentNode.insertBefore(wrap, btn.nextSibling);
      var note = wrap.querySelector("#pk-note");
      if (!sup) note.textContent = "المتصفح ده مش بيدعم الدخول بالبصمة — استخدم رقم الموبايل وكلمة المرور.";
      function fail(msg) {
        if (msg) { note.textContent = msg; return; }
        note.innerHTML = 'مفيش بصمة مسجّلة على الجهاز ده. سجّلها الأول من حسابك بعد ما تدخل بكلمة المرور — <a href="course.html" style="color:#0A7C8C;font-weight:800">افتح حسابي</a>';
      }
      wrap.querySelector("#pk-signin").addEventListener("click", function () {
        if (!sup) return;
        var b = wrap.querySelector("#pk-signin");
        var c = sb();
        if (!c || !c.auth || !c.auth.signInWithPasskey) { fail("خدمة الدخول لسه بتحمّل — استنى ثانية أو ادخل بكلمة المرور."); return; }
        b.disabled = true;
        c.auth.signInWithPasskey().then(function (r) {
          b.disabled = false;
          if (r && r.error) { fail(); return; }
          location.reload();
        }).catch(function () { b.disabled = false; fail(); });
      });
    }

    function showCard() {
      if (document.getElementById("pk-card")) return;
      var ov = document.createElement("div");
      ov.id = "pk-card";
      ov.style.cssText = "position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(11,32,44,.45)";
      ov.innerHTML = '<div style="width:100%;max-width:360px;background:#fff;border-radius:18px;padding:22px 20px 14px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.28)">' +
        '<div style="width:64px;height:64px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#e6f6f8;color:#0A7C8C">' + FP + '</div>' +
        '<div style="font-weight:800;font-size:1.08rem;color:#0b3a44;margin-bottom:6px">تحب تدخل بالبصمة المرة الجاية؟</div>' +
        '<div style="font-size:.88rem;color:#5b7b86;line-height:1.7;margin-bottom:16px">هتدخل بلمسة بصمة أو بوجهك من غير ما تكتب كلمة السر تاني. البصمة بتتخزن على جهازك بس.</div>' +
        '<button type="button" id="pk-enable" style="width:100%;border:0;border-radius:12px;padding:13px;background:#12b6c9;color:#fff;font-weight:800;font-size:1rem;cursor:pointer">فعّل البصمة</button>' +
        '<button type="button" id="pk-later" style="width:100%;border:0;background:none;color:#5b7b86;font-weight:700;font-size:.92rem;padding:12px;cursor:pointer">مش دلوقتي</button>' +
        '</div>';
      document.body.appendChild(ov);
      ov.querySelector("#pk-later").addEventListener("click", function () {
        lsSet(DISMISS, "1");
        if (ov.parentNode) ov.parentNode.removeChild(ov);
      });
      ov.querySelector("#pk-enable").addEventListener("click", function () {
        var c = sb();
        if (!c || !c.auth || !c.auth.registerPasskey) { toast("البصمة مش متاحة على المتصفح ده", true); return; }
        var b = ov.querySelector("#pk-enable");
        b.disabled = true; b.textContent = "بنفعّل…";
        c.auth.registerPasskey().then(function (r) {
          if (r && r.error) {
            b.disabled = false; b.textContent = "فعّل البصمة";
            toast("مش عارفين نفعّل البصمة على الجهاز ده.", true);
            return;
          }
          lsSet(DONE, "1");
          if (ov.parentNode) ov.parentNode.removeChild(ov);
          toast("تمام — البصمة اتفعّلت.");
        }).catch(function () {
          b.disabled = false; b.textContent = "فعّل البصمة";
          toast("مش عارفين نفعّل البصمة على الجهاز ده.", true);
        });
      });
    }

    function maybeCard() {
      if (!ls("sb-muylazfwejossqxfxgis-auth-token")) return;
      if (ls(DISMISS) || ls(DONE)) return;
      if (/login\.html?$/i.test(location.pathname)) return;
      setTimeout(showCard, 1200);
    }

    function clientReady(cb, tries) {
      var c = sb();
      if (c && c.auth && c.auth.signInWithPasskey) { cb(true); return; }
      if (tries <= 0) { cb(false); return; }
      setTimeout(function () { clientReady(cb, tries - 1); }, 400);
    }

    function init() {
      addRow();
      if (!supported()) return;
      clientReady(function (ok) {
        if (!ok) return;
        var b = document.getElementById("pk-signin");
        if (b && !b.getAttribute("data-lock")) b.disabled = false;
        maybeCard();
      }, 20);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  } catch (e) {}
})();
