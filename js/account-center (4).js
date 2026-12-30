/* Englirise: the student's own account, without the teacher in the middle.
   Two things live here:
     1) "نسيت كلمة المرور؟" asks for the mobile number and the contact email on
        the account, checks the pair against the database, and asks Supabase to
        email a reset link. The link brings the student back to the site, where
        the existing recovery form sets the new password.
     2) "بياناتي" lets a signed-in student change their name, their mobile
        number (which is their login) and their password.
   No database write happens from here except the student's own row and the
   two account functions the migration adds. */
(function () {
  "use strict";

  /* The reset email needs custom SMTP in Supabase: with the built-in mailer only
     addresses on the project team receive it. Until that is set up the entry
     point stays hidden, so no student sees a form that cannot send. Flip this
     one flag after SMTP is on. */
  var RESET_ENABLED = false;

  var mountedFor = null;
  var mountRequest = 0;
  var forgotShown = false;

  function sb() { return window.__sb || null; }

  /* رسايل الأخطاء التقنية (JWT، فشل شبكة، صلاحيات) مش مفهومة للطالب —
     بنحوّلها لجملة عربية واضحة، وأي رسالة تانية بتفضل زي ما هي. */
  function friendly(msg) {
    var m = String(msg == null ? "" : msg);
    if (/JWT|Failed to fetch|NetworkError|Load failed|fetch failed|timeout|timed out|ETIMEDOUT|ECONNRESET/i.test(m)) return "تعذر الاتصال بالسيرفر. جرّب تاني بعد لحظة.";
    if (/permission denied|row-level security|42501|insufficient/i.test(m)) return "مش مسموح بتعديل الحقل ده. كلّم أ/ كريم.";
    if (/duplicate key|already exists/i.test(m)) return "القيمة دي محفوظة عند حساب تاني.";
    return m;
  }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function digits(v) {
    return String(v == null ? "" : v)
      .replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1632 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1776 + 48); })
      .replace(/\D/g, "");
  }

  function egPhone(v) {
    var d = digits(v);
    if (d.indexOf("0020") === 0) d = d.slice(4);
    if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    return /^01[0125]\d{8}$/.test(d) ? d : null;
  }

  function phoneOf(user) {
    var m = user && user.user_metadata && user.user_metadata.phone;
    if (m) return m;
    var x = /^englirise\.(\d+)@/.exec((user && user.email) || "");
    return x ? x[1] : "";
  }

  /* ---------- password recovery is intentionally disabled ---------- */
  // The platform uses phone-derived internal Auth emails. A safe reset flow
  // needs a server-side recovery endpoint and a configured transactional mailer.
  // Do not restore the old client-side email-match RPC flow.
  /* ---------- 2) the student's own account ---------- */

  function row(label, input, button, hintText) {
    var wrap = h("div", "acc-row");
    wrap.style.cssText = "display:grid;gap:6px;margin:0 0 12px";
    var lab = h("label", "", label);
    lab.style.fontWeight = "600";
    wrap.appendChild(lab);
    var line = h("div", "acc-line");
    line.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    line.appendChild(input);
    line.appendChild(button);
    wrap.appendChild(line);
    if (hintText) {
      var hint = h("p", "exam-muted", hintText);
      hint.style.cssText = "margin:2px 0 0;font-size:12px";
      wrap.appendChild(hint);
    }
    return wrap;
  }

  function field(id, type, value, placeholder, extra) {
    var i = h("input", "");
    i.id = id; i.type = type || "text"; i.value = value == null ? "" : value;
    if (placeholder) i.placeholder = placeholder;
    i.style.cssText = "flex:1 1 180px;min-width:150px;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#243b53);background:transparent;color:inherit;font:inherit";
    if (extra) for (var k in extra) i.setAttribute(k, extra[k]);
    return i;
  }

  function action(text) {
    var b = h("button", "btn btn-outline");
    b.type = "button";
    b.appendChild(h("span", "", text));
    b.style.cssText = "padding:10px 16px;white-space:nowrap";
    return b;
  }

  /* ---------- كارت «بياناتي»: صفوف معلومات هادية، والتعديل في بانل بيتفتح ---------- */
  var GRADE_NAMES = { grade9: "تالتة إعدادي", grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات اللغة", business: "Business English" };

  function ensureCss() {
    if (document.getElementById("acc-css")) return;
    var st = document.createElement("style");
    st.id = "acc-css";
    st.textContent = [
      ".acc2{display:grid;grid-template-columns:minmax(0,1fr);gap:0;margin-top:4px}",
      ".acc2-row{display:flex;align-items:center;gap:10px;padding:15px 2px;border-bottom:1px solid var(--line,#243b53);min-height:56px;min-width:0}",
      ".acc2-id{display:flex;align-items:center;gap:12px;padding:2px 0 14px;border-bottom:1px solid var(--line,#243b53);margin:0 0 4px}",
      ".acc2-av{flex:0 0 auto;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.05rem;background:linear-gradient(135deg,#0A93A6,#0B2230);color:#fff}",
      ".acc2-nm{display:grid;gap:3px;min-width:0}",
      ".acc2-nm b{font-size:1.04rem;font-weight:800;line-height:1.3}",
      ".acc2-nm small{font-size:.82rem;color:var(--muted,#8aa0b4);line-height:1.4}",
      "#student-dashboard .acct-head{display:none}",
      "#student-hub:has(#student-dashboard:not([hidden])) .hub-heading{display:none}",
      ".acc2-row:last-of-type{border-bottom:0}",
      ".acc2-k{flex:0 0 auto;min-width:92px;font-size:.84rem;color:var(--muted,#8aa0b4);font-weight:600}",
      ".acc2-v{flex:1 1 auto;min-width:0;font-weight:700;font-size:.97rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".acc2-v.dim{color:var(--muted,#8aa0b4);font-weight:600;letter-spacing:.12em}",
      ".acc2-btn{flex:0 0 auto;padding:6px 2px;border:0;background:transparent;color:var(--muted,#8aa0b4);font:inherit;font-weight:700;font-size:.8rem;cursor:pointer;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}",
      ".acc2-btn:hover{color:var(--cyan,#12C8DC)}",
      ".acc2-btn.primary{background:var(--brand-500,#12C8DC);border-color:transparent;color:#04121C}",
      ".acc2-btn.primary:hover{filter:brightness(1.05)}",
      ".acc2-panel{margin:2px 0 14px;padding:14px;border-radius:14px;border:1px solid var(--line,#243b53);background:rgba(18,200,220,.07);display:grid;gap:10px}",
      ".acc2-panel[hidden]{display:none}",
      ".acc2-panel .fld{display:grid;gap:5px}",
      ".acc2-panel label{font-size:.8rem;font-weight:700;color:var(--muted,#8aa0b4)}",
      ".acc2-panel input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:11px;border:1px solid var(--line,#243b53);background:var(--surface,#fff);color:inherit;font:inherit}",
      ".acc2-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:2px}",
      ".acc2-actions .acc2-btn{flex:1 1 auto;min-width:118px;padding:11px 16px}",
      "@media(max-width:480px){.acc2-k{min-width:76px;font-size:.79rem}.acc2-v{font-size:.93rem}.acc2-btn{padding:8px 12px}}",
      "#student-dashboard #account-card{margin:0;padding:0;border:0;background:transparent;box-shadow:none}",
      "#student-dashboard{padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}",
      "#student-dashboard .acc3-box{display:block}",
      "#student-dashboard .acc3 input{background:var(--panel);color:var(--ink);opacity:1;-webkit-text-fill-color:currentColor}",
      "#student-dashboard .acc3 input[readonly]{cursor:text}",
      "#student-dashboard .acct-head{display:none!important}",
      "#student-dashboard .acct-title{display:none!important}",
      "#student-dashboard .acc3{width:100%}",
      "#student-dashboard .acc3 input[readonly]{cursor:default}",
      "#student-dashboard .acct-row-out{display:block;width:100%;margin:14px 0 0;padding:12px 0;border:0;border-top:1px solid var(--line,#243b53);background:transparent;text-align:center;color:var(--muted,#8aa0b4);font:inherit;font-weight:700;font-size:13px;text-decoration:underline;text-underline-offset:4px;min-height:auto;justify-content:center}",
      "#student-dashboard .acct-row-out .acct-ic{display:none}",
      "#student-dashboard .acct-row-out .acct-t{font-size:13px}"
    ].join("");
    document.head.appendChild(st);
  }

  function buildAccount(user, profile) {
    /* الحالة بعد الدخول — منطق More English بتصميم Englirise:
       أفاتار + الاسم + شيب الصف، وتحته كروت صغيرة للنقاط والمستوى والترتيب.
       مفيش موبايل ولا إيميل ولا خانات ولا لابلات. */
    var details = h("div", "acc-card");
    details.id = "account-card";

    var box = h("div", "acc3-box");
    box.style.cssText = "display:block;border:1px solid var(--edge);border-radius:18px;padding:20px;background:var(--bg)";
    details.appendChild(box);

    var sessionName = (user && user.user_metadata && user.user_metadata.full_name) || "";
    var name = String(profile.full_name || sessionName || "").trim();
    var phone = phoneOf(user);
    var gradeName = GRADE_NAMES[String(profile.grade || "").toLowerCase()] || "";
    var first = name.trim().charAt(0) || "E";

    var head = h("div", "");
    head.style.cssText = "display:flex;align-items:center;gap:12px;justify-content:flex-start";
    var av = h("div", "", first);
    av.style.cssText = "flex:0 0 auto;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:1.15rem;background:linear-gradient(135deg,#0A93A6,#0B2230);color:#fff";
    var nm = h("div", "");
    nm.style.cssText = "display:grid;gap:6px;min-width:0";
    var nmB = h("b", "", name || "طالب Englirise");
    nmB.style.cssText = "font-size:17px;font-weight:800;line-height:1.3";
    nm.appendChild(nmB);
    /* رقم الموبايل تحت الاسم على طول، سطر صغير رمادي من غير لابل (كريم ٣٠ ديسمبر). */
    if (phone) {
      var phEl = h("span", "", phone);
      phEl.dir = "ltr";
      phEl.style.cssText = "display:block;font-size:13px;font-weight:600;line-height:1.2;color:var(--muted,#8aa0b4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;unicode-bidi:plaintext;justify-self:start";
      nm.appendChild(phEl);
    }
    if (gradeName) {
      var chip = h("span", "", gradeName);
      chip.style.cssText = "justify-self:start;display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid var(--edge);font-size:12px;font-weight:700;color:var(--muted,#8aa0b4)";
      nm.appendChild(chip);
    }
    head.append(av, nm);
    box.appendChild(head);

    var grid = h("div", "");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px";
    function mini(label) {
      var c = h("div", "");
      c.style.cssText = "border:1px solid var(--edge);border-radius:14px;padding:12px;background:var(--panel);text-align:center";
      var l = h("p", "", label);
      l.style.cssText = "margin:0 0 6px;font-size:11.5px;font-weight:700;color:var(--muted,#8aa0b4)";
      var v = h("div", "", "—");
      v.style.cssText = "font-size:19px;font-weight:800;line-height:1.2";
      c.append(l, v);
      grid.appendChild(c);
      return v;
    }
    var pointsV = mini("رصيد النقاط");
    var levelV = mini("الترتيب على الصف");
    box.appendChild(grid);

    try {
      var client = sb();
      if (client && client.rpc) {
        client.rpc("student_profile_bundle").then(function (r) {
          var d = (r && r.data) || {};
          var pts = d.points || {};
          var rk = d.rank || {};
          var available = Number(pts.available);
          pointsV.textContent = isFinite(available) ? String(available) : "0";
          var me = rk.me == null ? null : Number(rk.me);
          var of = rk.of == null ? null : Number(rk.of);
          if (me && of) levelV.textContent = me + " من " + of;
          else levelV.textContent = "—";
        }, function () { pointsV.textContent = "—"; levelV.textContent = "—"; });
      }
    } catch (e) {}

    try {
      var oldHead = document.querySelector("#student-dashboard .acct-head");
      if (oldHead) oldHead.style.display = "none";
      var oldTitle = document.querySelector("#student-dashboard .acct-title");
      if (oldTitle) oldTitle.style.display = "none";
    } catch (e) {}

    var note = h("p", "", "كلمة المرور بتتغير عن طريق مستر كريم.");
    note.style.cssText = "margin:16px 0 0;font-size:12.5px;color:var(--muted,#8aa0b4);text-align:center";
    var waBtn = h("button", "text-action", "اطلب كلمة مرور جديدة على واتساب");
    waBtn.type = "button";
    waBtn.style.cssText = "display:block;margin:2px auto 0;font-size:13px";
    waBtn.addEventListener("click", function () {
      var msg = "السلام عليكم مستر كريم، أنا طالب على Englirise وعايز أغير كلمة المرور بتاعتي."
        + (phone ? (" رقم الموبايل بتاعي: " + phone + ".") : "");
      var url = window.engWa ? window.engWa(msg) : "https://wa.me/201558582141?text=" + encodeURIComponent(msg);
      try { window.open(url, "_blank", "noopener"); } catch (e) { location.href = url; }
    });
    box.append(note, waBtn);

    return details;
  }

  function relocate() {
    var card = document.getElementById("account-card");
    if (!card) return;
    var pane = document.querySelector("#pane-more .pane-dyn") || document.querySelector("#pane-more");
    if (pane && card.parentElement !== pane) {
      card.style.margin = "12px 0 0";
      pane.appendChild(card);
    }
  }

  function mount(user) {
    if (!user || !user.id || mountedFor === user.id) return;
    var client = sb();
    if (!client) return;

    // A direct account switch must not leave the previous student's card or
    // unsaved field values visible while the new profile is loading.
    var request = ++mountRequest;
    mountedFor = user.id;
    var oldCard = document.getElementById("account-card");
    if (oldCard) oldCard.remove();

    function placeCard(profile, loadError) {
      if (request !== mountRequest || mountedFor !== user.id) return;
      var card = buildAccount(user, profile || {});
      var haveSessionName = !!(user && user.user_metadata && user.user_metadata.full_name);
      if (loadError && !haveSessionName) {
        var note = h("div", "");
        note.style.cssText = "margin:10px 0 0;font-size:12px";
        var message = h("p", "exam-muted", "تعذر تحميل بعض بيانات الحساب بسبب الاتصال. تقدر تحاول تاني من غير ما تعيد تحميل الصفحة.");
        var retry = action("إعادة المحاولة");
        retry.addEventListener("click", function () {
          retry.disabled = true;
          retry.textContent = "بيحاول...";
          loadProfile();
        });
        note.append(message, retry);
        card.insertBefore(note, card.children[1] || null);
      }
      /* الكارت بيعيش جوه «المزيد» في صفحة الكورس بس. صفحة الدخول بقى فيها
         زرار «بياناتي وإعدادات الحساب» بيروح على course.html#tab-more،
         فمفيش داعي لكارت تاني يتحط تحت كارت الحساب. */
      var pane = document.querySelector("#pane-more .pane-dyn") || document.querySelector("#pane-more");
      var inline = document.getElementById("acct-inline");
      if (pane) {
        card.style.margin = "12px 0 0";
        pane.appendChild(card);
      } else if (inline) {
        /* صفحة الدخول: «بياناتي» تاب جوه كارت الحساب نفسه — مفيش تحويل لصفحة تانية. */
        inline.textContent = "";
        card.style.margin = "0";
        inline.appendChild(card);
        try { card.open = true; } catch (e) {}
      }
    }

    function loadProfile() {
      var thisRequest = request;
      Promise.resolve().then(function () {
        return client.from("profiles").select("full_name, contact_email, grade").eq("id", user.id).maybeSingle();
      }).then(function (r) {
        if (thisRequest !== mountRequest || mountedFor !== user.id) return;
        placeCard((r && r.data) || {}, !!(r && r.error));
      }).catch(function () {
        if (thisRequest !== mountRequest || mountedFor !== user.id) return;
        placeCard({}, true);
      });
    }
    loadProfile();
  }

  /* فيه جلسة متخزنة على الجهاز أصلًا؟ الزائر مالوش جلسة، وgetUser بترجّع له
     «Auth session missing» — اللي كان بيتقري كـ«توكن مرفوض» فبيطرده على صفحة
     الدخول. من غير الفحص ده، أي صفحة فيها كارت الحساب كانت بتقفل على الزوار
     (صفحة الكورس مثلًا)، والزائر مش شايف اللي بيتباع. */
  function hasStoredSession() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return false;
      var s = JSON.parse(raw);
      return !!(s && (s.access_token || (s.currentSession && s.currentSession.access_token)));
    } catch (e) { return false; }
  }

  /* بنسمع حدث الدخول من أول ما عميل سوبابيز يبقى موجود — مش بس لما يكون فيه
     جلسة متخزنة وقت فتح الصفحة. الطالب اللي بيكتب رقمه وكلمة مروره بهدوء على
     الموبايل (أكتر من ١٥ ثانية) كان المؤقت بيقف قبل ما يدخل، والكارت كان بيفضل
     «بنجهّز بياناتك…» لحد ما يعمل ريفريش (كريم ٣٠ ديسمبر). */
  function watchAuth(client) {
    if (!client || !client.auth || client.__engAcctAuthWatch) return;
    client.__engAcctAuthWatch = true;
    client.auth.onAuthStateChange(function (event, session) {
      if (session && session.user) {
        if (event !== "TOKEN_REFRESHED") mount(session.user);
      } else {
        ++mountRequest;
        mountedFor = null;
        var c = document.getElementById("account-card");
        if (c) c.remove();
      }
    });
  }

  function boot() {
    var client = sb();
    if (!client) return false;
    watchAuth(client);
    if (!hasStoredSession()) return false;
    /* التوكن ممكن يكون بايت أو الحساب نفسه اتشال: getSession بترجّع الجلسة
       المحفوظة على الجهاز من غير ما تسأل السيرفر، فالطالب كان بيشوف كارت
       حساب فاضي. بنسأل السيرفر (getUser) — ولو رفض التوكن (401/403) بنسجّل
       خروج ونرجّعه لصفحة الدخول. أي غلط تاني (نت ضعيف) بيسيب الجلسة زي ما هي. */
    client.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user;
      var err = r && r.error;
      var code = err && (err.status || err.code);
      if (err && (code === 401 || code === 403 || /jwt|token|session.*(missing|invalid)/i.test(String(err.message || "")))) {
        ++mountRequest; mountedFor = null;
        var c0 = document.getElementById("account-card");
        if (c0) c0.remove();
        client.auth.signOut().catch(function () {}).then(function () {
          try { location.replace("login.html"); } catch (e) {}
        });
        return;
      }
      if (u) mount(u);
      return;
    }).catch(function () {});
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    var done = boot();
    /* المؤقت بيقف لما الكارت يتركّب، أو بعد ١٥ ثانية لو المستمع اتعلّق (ساعتها
       الدخول الجاي بيوصل من الحدث نفسه). */
    if (done || (sb() && sb().__engAcctAuthWatch && tries > 60)) clearInterval(timer);
  }, 250);

  // The course page builds its tabs after login; move the card into "المزيد" when
  // that pane appears, and keep it there across repaints.
  if (window.engOnChange) window.engOnChange(relocate); else relocate();

  /* زرار «نسيت كلمة المرور؟»: إعادة التعيين بالإيميل لسه مقفولة، لكن الاستعادة
     بقت عن طريق واتساب مستر كريم — فالزرار بيظهر وبيجهّز رسالة جاهزة فيها رقم
     الطالب (نفس سلوك js/portal.js). كان مخفي فمكانش فيه أي طريق للاستعادة. */
  (function () {
    var forget = document.getElementById("forgot-password");
    if (!forget || forget.__engForgotBound || window.__engForgotHandlerInstalled) return;
    forget.__engForgotBound = true;
    forget.addEventListener("click", function () {
      var phoneInput = document.querySelector('#login-form input[name="phone"]');
      var phone = phoneInput ? String(phoneInput.value || "").replace(/\D/g, "") : "";
      if (phone.indexOf("20") === 0) phone = "0" + phone.slice(2);
      var msg = "السلام عليكم مستر كريم، أنا طالب على Englirise ونسيت كلمة المرور بتاعتي."
        + (phone ? (" رقم الموبايل بتاعي: " + phone + ".") : "")
        + " ممكن تعملي كلمة مرور جديدة؟";
      var wa = window.engWa ? window.engWa(msg) : "https://wa.me/201558582141?text=" + encodeURIComponent(msg);
      var host = document.getElementById("auth-message") || document.querySelector(".auth-message");
      if (host) {
        host.textContent = "كلمة المرور بتتغير عن طريق مستر كريم. اضغط الزرار تحت وابعتله الرسالة الجاهزة وهو هيغيّرها لك.";
        host.className = "auth-message success";
      }
      var old = document.getElementById("forgot-wa");
      if (old) old.remove();
      var a = document.createElement("a");
      a.id = "forgot-wa";
      a.className = "btn";
      a.href = wa;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "اطلب كلمة مرور جديدة على واتساب";
      a.style.cssText = "display:inline-block;margin-top:10px";
      if (host && host.parentNode) host.parentNode.insertBefore(a, host.nextSibling);
    });
  })();
})();
