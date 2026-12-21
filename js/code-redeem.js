/* Englirise: «عندك كود؟» — خانة الطالب اللي بيدخل فيها كود فودافون كاش بنفسه.
   بتستخدم دالة السيرفر redeem_payment_code، وهي اللي بتتحقق من الكود وتفتح الكورس
   أو الشهر وتفعّل الحساب. السكربت ده واجهة بس: مفيش أي كتابة مباشرة في الجداول. */
(function () {
  "use strict";
  if (!/profile\.html$/.test(location.pathname)) return;
  if (window.__engRedeemCode) return;
  window.__engRedeemCode = 1;

  function sb() {
    if (window.__sb && window.__sb.rpc) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.rpc) return db; } catch (e) {}
    try { if (typeof window.db !== "undefined" && window.db && window.db.rpc) return window.db; } catch (e) {}
    return null;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  var CSS =
    "#rc-code{margin:16px 0;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:16px;background:var(--panel,#0f1b25);display:grid;gap:10px}" +
    "#rc-code h3{margin:0;font-size:1rem}" +
    "#rc-code p{margin:0;font-size:.84rem;color:var(--muted,#8aa0b2);line-height:1.7}" +
    "#rc-code .rc-row{display:flex;gap:8px;flex-wrap:wrap}" +
    "#rc-code input{flex:1 1 200px;min-width:0;padding:11px 12px;border-radius:12px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#0a1620);color:var(--ink,#e8f1f8);font:inherit;font-size:.95rem;letter-spacing:1px;text-transform:uppercase}" +
    "#rc-code button{padding:11px 16px;border-radius:12px;border:1px solid var(--accent,#1f8f7a);background:var(--accent,#1f8f7a);color:#fff;font:700 .9rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;cursor:pointer}" +
    "#rc-code button:disabled{opacity:.6;cursor:default}" +
    "#rc-code .rc-msg{font-size:.86rem;min-height:1.2em;margin:0}" +
    "#rc-code .rc-msg.bad{color:#f0b0a8}" +
    "#rc-code .rc-msg.good{color:#7fe3c4}";

  var REASONS = {
    not_found: "الكود مش موجود. راجع الحروف والأرقام تاني.",
    used: "الكود ده مستخدم قبل كده.",
    void: "الكود ده ملغي. كلّم أ/ كريم.",
    expired: "الكود ده انتهت صلاحيته.",
    login: "سجّل دخول الأول.",
    no_course: "الكود مش مربوط بكورس. كلّم أ/ كريم."
  };

  function build() {
    var host = document.getElementById("pf");
    if (!host) return;
    var card = document.getElementById("rc-code");
    var input, btn, msg;
    if (card) {
      /* الكارت بقى مكتوب في profile.html من الأول (عشان الصفحة ما تقفزش)،
         هنا بنربط عناصره بس. */
      input = document.getElementById("rc-code-input");
      btn = document.getElementById("rc-code-btn");
      msg = document.getElementById("rc-code-msg");
      if (!input || !btn || !msg) return;
    } else {
      var client = sb();
      if (!client) return;
      var style = document.getElementById("rc-code-css");
      if (!style) { style = el("style"); style.id = "rc-code-css"; style.textContent = CSS; document.head.appendChild(style); }
      card = el("section");
      card.id = "rc-code";
      card.appendChild(el("h3", null, "عندك كود فاتورة؟"));
      card.appendChild(el("p", null, "لو دفعت بفودافون كاش ووصلك كود، اكتبه هنا وهيتفتح لك اللي دفعته عليه على طول، من غير ما تستنى حد."));
      var row = el("div", "rc-row");
      input = el("input");
      input.placeholder = "VF-XXXXXXXX";
      input.setAttribute("autocomplete", "off");
      input.setAttribute("dir", "ltr");
      input.setAttribute("maxlength", "40");
      btn = el("button", null, "فعّل الكود");
      btn.type = "button";
      row.appendChild(input);
      row.appendChild(btn);
      card.appendChild(row);
      msg = el("p", "rc-msg");
      card.appendChild(msg);
      host.insertBefore(card, host.firstChild);
    }
    if (card.__rcBound) return;
    card.__rcBound = 1;
    var client2 = sb();
    if (!client2) { card.__rcBound = 0; setTimeout(build, 600); return; }

    function say(text, bad) {
      msg.textContent = text || "";
      msg.className = "rc-msg" + (bad ? " bad" : " good");
    }

    function redeem() {
      var code = (input.value || "").trim();
      if (code.length < 4) return say("اكتب الكود كامل.", 1);
      btn.disabled = true;
      say("بنتأكد من الكود…");
      client2.rpc("redeem_payment_code", { p_code: code }).then(function (r) {
        btn.disabled = false;
        if (r.error) return say("حصلت مشكلة، جرّب تاني بعد شوية.", 1);
        var d = r.data || {};
        if (!d.ok) return say(REASONS[d.reason] || "الكود مش صح.", 1);
        input.value = "";
        say(d.kind === "month"
          ? "تمام ✅ اتفتح لك الشهر " + d.month_no + " لمدة " + d.days + " يوم. الصفحة هتتحدّث."
          : "تمام ✅ الكورس اتفتح لك. الصفحة هتتحدّث.");
        setTimeout(function () { location.reload(); }, 1400);
      }, function () {
        btn.disabled = false;
        say("حصلت مشكلة، جرّب تاني بعد شوية.", 1);
      });
    }

    btn.addEventListener("click", redeem);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") redeem(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(build, 700); });
  else setTimeout(build, 700);
})();
