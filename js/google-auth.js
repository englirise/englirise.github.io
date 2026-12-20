/* الدخول بحساب جوجل — بيستخدم مزوّد جوجل المفعّل في Supabase.
   مفيش أي مفاتيح هنا: Supabase هي اللي بتكلم جوجل، والرجوع بيكون لنفس الصفحة. */
(function () {
  function client() {
    if (window.__sb && window.__sb.auth) return window.__sb;
    return null;
  }

  function note(text, bad) {
    var n = document.getElementById("google-note");
    if (!n) return;
    n.textContent = text || "";
    n.className = "auth-google-note" + (bad ? " bad" : "");
  }

  function start() {
    var c = client();
    var btn = document.getElementById("google-signin");
    if (!c) {
      note("الصفحة لسه بتحمّل… جرّب تاني بعد لحظة.", true);
      return;
    }
    if (btn) { btn.disabled = true; }
    note("بنحوّلك على جوجل…");
    var back = location.origin + location.pathname;
    var p;
    try {
      p = c.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: back, queryParams: { prompt: "select_account" } }
      });
    } catch (e) {
      p = null;
    }
    if (!p || !p.then) { note("مش قادر أبدأ الدخول بجوجل دلوقتي.", true); if (btn) btn.disabled = false; return; }
    p.then(function (r) {
      if (r && r.error) {
        note("جوجل مش متاح دلوقتي: " + (r.error.message || ""), true);
        if (btn) btn.disabled = false;
      }
    }, function (e) {
      note("حصلت مشكلة في الدخول بجوجل. جرّب تاني.", true);
      if (btn) btn.disabled = false;
    });
  }

  function wire() {
    var btn = document.getElementById("google-signin");
    if (!btn || btn.__wired) return;
    btn.__wired = 1;
    btn.addEventListener("click", start);
  }

  /* بعد الرجوع من جوجل: الحساب لازم يكون موجود عندنا بالفعل (إيميله مسجّل في profiles).
     لو جيميل جديد، بنسجّل خروج فورًا وبنقول له يسجّل برقمه — عشان مفيش حد يدخل من غير
     موبايل وصف وكود تفعيل. */
  function guard() {
    var c = client();
    if (!c) return;
    c.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s || !s.user) return;
      var prov = (s.user.app_metadata && s.user.app_metadata.provider) || "";
      if (prov !== "google") return;
      var email = s.user.email || "";
      if (!email) return;
      /* الأدمن (صاحب المنصة) مسموح له دائمًا، مش محتاج إيميل مسجّل */
      c.from("admins").select("user_id").eq("user_id", s.user.id).maybeSingle().then(function (a) {
        if (a && a.data) return;
        return c.from("profiles").select("id").ilike("contact_email", email).limit(1).then(function (p) {
          var rows = (p && p.data) || [];
          /* مربوط فعلاً = فيه بروفايل مسجّل بنفس الإيميل ده في «إيميل التواصل».
             البروفايل اللي بيتعمل تلقائيًا مع تسجيل جوجل مش ربط. */
          if (rows.length) return;
          /* مفيش حساب مطابق: بنمسح حساب الـauth اليتيم (دالة على السيرفر
             بتحذف صاحب الجلسة بس وبشرط إنه من غير بروفايل)، وبعدها خروج
             فوري ورسالة + زرار إنشاء حساب. */
          var clean = function () { return c.rpc("drop_orphan_google_account").catch(function () { return null; }); };
          clean().then(function () { return c.auth.signOut(); }).then(function () {
            note("مفيش حساب مربوط بالجيميل ده — اعمل حساب جديد برقم موبايلك.", true);
            var box = document.getElementById("google-note");
            if (box && !document.getElementById("google-signup-cta")) {
              var a = document.createElement("a");
              a.id = "google-signup-cta";
              a.className = "btn";
              a.href = "#";
              a.textContent = "اعمل حساب جديد";
              a.style.cssText = "display:inline-flex;margin-top:10px";
              a.addEventListener("click", function (ev) {
                ev.preventDefault();
                var tab = document.querySelector('[data-auth-tab="signup"], #tab-signup, [href="#signup"]');
                if (tab) { tab.click(); return; }
                var btn = document.getElementById("signup-toggle") || document.querySelector(".auth-tab-signup");
                if (btn) btn.click();
              });
              box.parentNode.insertBefore(a, box.nextSibling);
            }
          });
        }, function () {});
      });
    }, function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(wire, 300); setTimeout(guard, 900); });
  else { setTimeout(wire, 300); setTimeout(guard, 900); }
})();
