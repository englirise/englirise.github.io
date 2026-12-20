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

  function authSay(text, kind) {
    var m = document.getElementById("auth-message");
    if (!m) return;
    m.textContent = text;
    m.className = "auth-message" + (kind ? " " + kind : "");
  }

  /* ---------- password recovery is intentionally disabled ---------- */
  // The platform uses phone-derived internal Auth emails. A safe reset flow
  // needs a server-side recovery endpoint and a configured transactional mailer.
  // Do not restore the old client-side email-match RPC flow.
  function showForgot() {
    authSay("استرجاع كلمة المرور غير متاح حاليًا. تواصل مع أ/ كريم للمساعدة.", "error");
  }

  function hideForgot() {
    authSay("");
  }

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

  function buildAccount(user, profile) {
    var client = sb();
    var details = h("details", "acc-card");
    details.id = "account-card";
    details.style.cssText = "margin:14px 0;padding:14px 16px;border-radius:14px;border:1px solid var(--line,#243b53)";
    var summary = h("summary", "", "بياناتي وإعدادات الحساب");
    summary.style.cssText = "cursor:pointer;font-weight:700";
    details.appendChild(summary);

    var status = h("p", "exam-muted", "");
    status.style.cssText = "margin:10px 0 0;font-size:13px;min-height:18px";
    function say(text, ok) {
      status.textContent = text || "";
      status.style.color = ok ? "var(--cyan,#3ecfcf)" : (text ? "#e58b8b" : "");
    }

    var body = h("div", "");
    body.style.cssText = "margin-top:12px";

    /* name */
    /* الاسم من البروفايل، ولو لسه ما وصلش (أو القراءة فشلت) من الجلسة نفسها —
       عشان الخانة تبقى مليانة زي الهيدر بالظبط، مش فاضية. */
    var sessionName = (user && user.user_metadata && user.user_metadata.full_name) || "";
    var nameIn = field("acc-name", "text", profile.full_name || sessionName || "", "اسمك بالكامل", { maxlength: "80" });
    var nameBtn = action("حفظ الاسم");
    nameBtn.addEventListener("click", async function () {
      var v = String(nameIn.value || "").trim();
      if (v.length < 3) return say("اكتب اسمك بالكامل (3 حروف على الأقل).");
      nameBtn.disabled = true;
      var r;
      try { r = await client.from("profiles").update({ full_name: v }).eq("id", user.id); }
      catch (e) { nameBtn.disabled = false; return say("تعذر الاتصال. الاسم ما اتحفظش؛ جرّب تاني."); }
      nameBtn.disabled = false;
      if (r.error) return say("ماحفظش الاسم: " + friendly(r.error.message));
      client.auth.updateUser({ data: { full_name: v } }).catch(function () {});
      var welcome = document.getElementById("student-welcome");
      if (welcome) welcome.textContent = "أهلًا، " + (v.split(/\s+/)[0] || v);
      say("اتحفظ اسمك ✓", true);
    });
    body.appendChild(row("الاسم", nameIn, nameBtn));

    /* phone */
    var phoneIn = field("acc-phone", "tel", phoneOf(user), "01xxxxxxxxx", { inputmode: "numeric" });
    var phoneBtn = action("حفظ الرقم");
    phoneBtn.addEventListener("click", async function () {
      var v = egPhone(phoneIn.value);
      if (!v) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).");
      if (v === phoneOf(user)) return say("الرقم ده هو رقمك الحالي.", true);
      phoneBtn.disabled = true;
      say("بغيّر الرقم...");
      var r;
      try { r = await client.rpc("change_my_phone", { p_new_phone: v }); }
      catch (e) { phoneBtn.disabled = false; return say("تعذر الاتصال. الرقم ما اتغيرش؛ جرّب تاني."); }
      phoneBtn.disabled = false;
      if (r.error) {
        var m = String(r.error.message || "");
        if (m.indexOf("phone_taken") !== -1) return say("الرقم ده مستخدم على حساب تاني. جرّب رقم غيره أو كلّم أ/ كريم.");
        if (m.indexOf("invalid_phone") !== -1) return say("الرقم مش مظبوط (11 رقم يبدأ بـ 01).");
        return say("ماتغيرش: " + friendly(m));
      }
      phoneIn.value = v;
      client.auth.refreshSession().catch(function () {});
      var det = document.getElementById("student-details");
      if (det) det.textContent = det.textContent.replace(/01\d{9}/, v);
      say("اتغيّر رقمك. سجّل دخولك بالرقم الجديد من المرة الجاية ✓", true);
    });
    body.appendChild(row("رقم الموبايل (رقم الدخول)", phoneIn, phoneBtn, "لو غيّرته، هتدخل بالرقم الجديد من المرة الجاية."));

    /* contact email */
    var mailIn = field("acc-email", "email", profile.contact_email || "", "example@gmail.com", { autocomplete: "email" });
    var mailBtn = action("حفظ الإيميل");
    mailBtn.addEventListener("click", async function () {
      var v = String(mailIn.value || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) return say("اكتب إيميل صحيح.");
      mailBtn.disabled = true;
      var r;
      try { r = await client.from("profiles").update({ contact_email: v }).eq("id", user.id); }
      catch (e) { mailBtn.disabled = false; return say("تعذر الاتصال. الإيميل ما اتحفظش؛ جرّب تاني."); }
      mailBtn.disabled = false;
      if (r.error) return say("ماحفظش الإيميل: " + friendly(r.error.message));
      profile.contact_email = v;
      say("اتحفظ إيميلك ✓", true);
    });
    body.appendChild(row("الإيميل للتواصل (اختياري)", mailIn, mailBtn, "ده إيميل للتواصل معاك؛ استرجاع كلمة المرور مش متاح تلقائيًا حاليًا."));

    /* password */
    var curIn = field("acc-cur", "password", "", "كلمة المرور الحالية", { autocomplete: "current-password" });
    var newIn = field("acc-new", "password", "", "كلمة المرور الجديدة (8 أحرف+)", { autocomplete: "new-password", minlength: "8" });
    var passBtn = action("تغيير كلمة المرور");
    passBtn.addEventListener("click", async function () {
      var cur = String(curIn.value || "");
      var next = String(newIn.value || "");
      if (cur.length < 1) return say("اكتب كلمة المرور الحالية الأول.");
      if (next.length < 8) return say("كلمة المرور الجديدة لازم 8 أحرف على الأقل.");
      if (next === cur) return say("كلمة المرور الجديدة هي نفسها القديمة.");
      passBtn.disabled = true;
      say("بتأكد من كلمة المرور الحالية...");
      var email = (user.email || "");
      var check;
      try { check = await client.auth.signInWithPassword({ email: email, password: cur }); }
      catch (e) { passBtn.disabled = false; return say("تعذر الاتصال أثناء التحقق. جرّب تاني."); }
      if (check.error) { passBtn.disabled = false; return say("كلمة المرور الحالية غلط."); }
      var upd;
      try { upd = await client.auth.updateUser({ password: next }); }
      catch (e) { passBtn.disabled = false; return say("تعذر الاتصال. كلمة المرور ما اتغيرتش؛ جرّب تاني."); }
      passBtn.disabled = false;
      if (upd.error) {
        var m = String(upd.error.message || "");
        if (/password should be|weak/i.test(m)) return say("كلمة المرور ضعيفة. جرّب واحدة أقوى (8 أحرف على الأقل).");
        return say("ماتغيرتش: " + friendly(m));
      }
      curIn.value = ""; newIn.value = "";
      say("اتغيرت كلمة المرور ✓", true);
    });
    var passRow = h("div", "acc-row");
    passRow.style.cssText = "display:grid;gap:6px;margin:0 0 12px";
    passRow.appendChild(h("label", "", "كلمة المرور")).style.fontWeight = "600";
    var passLine = h("div", "");
    passLine.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    passLine.append(curIn, newIn, passBtn);
    passRow.appendChild(passLine);
    body.appendChild(passRow);

    details.append(body, status);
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
        return client.from("profiles").select("full_name, contact_email").eq("id", user.id).maybeSingle();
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

  function boot() {
    var client = sb();
    if (!client) return false;
    client.auth.getSession().then(function (s) {
      var session = s && s.data && s.data.session;
      if (session && session.user) mount(session.user);
    }).catch(function () {});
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
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (boot() || tries > 60) clearInterval(timer);
  }, 250);

  // The course page builds its tabs after login; move the card into "المزيد" when
  // that pane appears, and keep it there across repaints.
  if (window.engOnChange) window.engOnChange(relocate); else relocate();

  window.EngliriseAccount = { showForgot: showForgot, hideForgot: hideForgot, resetEnabled: RESET_ENABLED };

  if (!RESET_ENABLED) {
    var forget = document.getElementById("forgot-password");
    if (forget) forget.style.display = "none";
  }
})();
