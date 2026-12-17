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

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(wire, 300); });
  else setTimeout(wire, 300);
})();
