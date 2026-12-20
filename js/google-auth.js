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
          /* مفيش حساب مطابق: بناخد بيانات جوجل (الاسم والإيميل)، بنمسح حساب
             الـauth اليتيم، وبنوديه على صفحة إنشاء حساب وبياناته متعبّاة عشان
             يكمّل رقمه وصفه ويعمل الحساب، وبعدها الجيميل يتربط أوتوماتيك. */
          var nm = (s.user.user_metadata && (s.user.user_metadata.full_name || s.user.user_metadata.name)) || "";
          try {
            sessionStorage.setItem("google_pending", JSON.stringify({ email: email, name: nm }));
          } catch (e) {}
          var clean = function () { return c.rpc("drop_orphan_google_account").catch(function () { return null; }); };
          clean().then(function () { return c.auth.signOut(); }).then(function () {
            location.replace("login.html?google=1");
          });
        }, function () {});
      });
    }, function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(wire, 300); setTimeout(guard, 900); });
  else { setTimeout(wire, 300); setTimeout(guard, 900); }
})();
