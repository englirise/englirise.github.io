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
  var forgotShown = false;

  function sb() { return window.__sb || null; }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function digits(v) {
    return String(v == null ? "" : v)
      .replace(/[٠-٩]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1776); })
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

  /* ---------- 1) forgot password ---------- */

  function buildForgot() {
    var box = document.querySelector(".auth-box");
    if (!box) return null;
    var form = h("form", "auth-form");
    form.id = "forgot-form";
    form.setAttribute("novalidate", "novalidate");

    var title = h("p", "", "استرجاع كلمة المرور");
    title.style.cssText = "margin:0 0 4px;font-size:16px;font-weight:800";

    var lPhone = h("label", "", "رقم الموبايل");
    lPhone.setAttribute("for", "forgot-phone");
    var iPhone = h("input", "");
    iPhone.id = "forgot-phone"; iPhone.name = "phone"; iPhone.type = "tel";
    iPhone.setAttribute("inputmode", "numeric"); iPhone.required = true;
    iPhone.placeholder = "01xxxxxxxxx";

    var lMail = h("label", "", "الإيميل المسجّل على حسابك");
    lMail.setAttribute("for", "forgot-email");
    var iMail = h("input", "");
    iMail.id = "forgot-email"; iMail.name = "email"; iMail.type = "email";
    iMail.required = true; iMail.placeholder = "example@gmail.com";
    iMail.setAttribute("autocomplete", "email");

    var hint = h("p", "exam-muted", "هنبعتلك رابط على الإيميل ده تغيّر منه كلمة المرور. لو مش فاكر الإيميل أو مش مسجّل، كلّم أ/ كريم.");
    hint.style.fontSize = "12px"; hint.style.margin = "6px 0 0";

    var submit = h("button", "btn auth-submit");
    submit.type = "submit";
    submit.appendChild(h("span", "", "ابعتلي رابط التغيير"));

    var back = h("button", "text-action", "رجوع لتسجيل الدخول");
    back.type = "button";
    back.addEventListener("click", function () { hideForgot(); });

    form.append(title, lPhone, iPhone, lMail, iMail, submit, back, hint);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var phone = egPhone(iPhone.value);
      var email = String(iMail.value || "").trim().toLowerCase();
      if (!phone) return authSay("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).", "error");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return authSay("اكتب إيميل صحيح.", "error");
      var client = sb();
      if (!client) return authSay("الصفحة لسه بتجهز، جرّب تاني بعد ثانية.", "error");

      submit.disabled = true;
      authSay("بنتأكد من البيانات...");
      var check;
      try {
        check = await client.rpc("student_email_matches", { p_phone: phone, p_email: email });
      } catch (e) {
        submit.disabled = false;
        return authSay("تعذر الاتصال بالسيرفر. جرّب تاني.", "error");
      }
      if (check.error) {
        submit.disabled = false;
        return authSay("مش عارف أتأكد من البيانات دلوقتي. جرّب تاني أو كلّم أ/ كريم.", "error");
      }
      if (check.data !== true) {
        submit.disabled = false;
        return authSay("الرقم والإيميل مش متطابقين مع حساب مسجّل. راجعهم أو كلّم أ/ كريم.", "error");
      }

      authSay("بنبعت الإيميل...");
      var sent = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      submit.disabled = false;
      if (sent.error) {
        var m = String(sent.error.message || "");
        if (/rate limit|too many/i.test(m)) return authSay("بعتناه كتير في وقت قصير. استنى شوية وجرّب تاني.", "error");
        return authSay("تعذر إرسال الإيميل دلوقتي. جرّب تاني أو كلّم أ/ كريم.", "error");
      }
      form.reset();
      authSay("بعتنالك رابط على " + email + ". افتح الإيميل واضغط الرابط وغيّر كلمة المرور. لو ملكيتوش، بص في Spam.", "success");
    });

    return form;
  }

  function showForgot() {
    var box = document.querySelector(".auth-box");
    if (!box) return;
    if (!forgotShown) {
      var form = buildForgot();
      if (!form) return;
      box.insertBefore(form, box.lastElementChild);
      forgotShown = true;
    }
    var login = document.getElementById("login-form");
    var signup = document.getElementById("signup-form");
    var recovery = document.getElementById("recovery-form");
    var tabs = document.querySelector(".auth-tabs");
    var form = document.getElementById("forgot-form");
    if (login) login.hidden = true;
    if (signup) signup.hidden = true;
    if (recovery) recovery.hidden = true;
    if (tabs) { tabs.hidden = true; tabs.style.display = "none"; }
    if (form) form.hidden = false;
    authSay("اكتب رقم موبايلك والإيميل اللي مسجّل على الحساب.");
    var f = document.getElementById("forgot-phone");
    if (f) f.focus();
  }

  function hideForgot() {
    var form = document.getElementById("forgot-form");
    if (form) form.hidden = true;
    var tabs = document.querySelector(".auth-tabs");
    if (tabs) { tabs.hidden = false; tabs.style.display = ""; }
    var login = document.getElementById("login-form");
    if (login) login.hidden = false;
    var signup = document.getElementById("signup-form");
    if (signup) signup.hidden = true;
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
    var nameIn = field("acc-name", "text", profile.full_name || "", "اسمك بالكامل", { maxlength: "80" });
    var nameBtn = action("حفظ الاسم");
    nameBtn.addEventListener("click", async function () {
      var v = String(nameIn.value || "").trim();
      if (v.length < 3) return say("اكتب اسمك بالكامل (3 حروف على الأقل).");
      nameBtn.disabled = true;
      var r = await client.from("profiles").update({ full_name: v }).eq("id", user.id);
      nameBtn.disabled = false;
      if (r.error) return say("ماحفظش الاسم: " + r.error.message);
      client.auth.updateUser({ data: { full_name: v } }).catch(function () {});
      var welcome = document.getElementById("student-welcome");
      if (welcome) welcome.textContent = "أهلًا، " + v;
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
      var r = await client.rpc("change_my_phone", { p_new_phone: v });
      phoneBtn.disabled = false;
      if (r.error) {
        var m = String(r.error.message || "");
        if (m.indexOf("phone_taken") !== -1) return say("الرقم ده مستخدم على حساب تاني. جرّب رقم غيره أو كلّم أ/ كريم.");
        if (m.indexOf("invalid_phone") !== -1) return say("الرقم مش مظبوط (11 رقم يبدأ بـ 01).");
        return say("ماتغيرش: " + m);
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
      var r = await client.from("profiles").update({ contact_email: v }).eq("id", user.id);
      mailBtn.disabled = false;
      if (r.error) return say("ماحفظش الإيميل: " + r.error.message);
      profile.contact_email = v;
      say("اتحفظ إيميلك ✓", true);
    });
    body.appendChild(row("الإيميل (لاسترجاع كلمة المرور)", mailIn, mailBtn, "هنبعت عليه رابط تغيير كلمة المرور لو نسيتها."));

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
      var check = await client.auth.signInWithPassword({ email: email, password: cur });
      if (check.error) { passBtn.disabled = false; return say("كلمة المرور الحالية غلط."); }
      var upd = await client.auth.updateUser({ password: next });
      passBtn.disabled = false;
      if (upd.error) {
        var m = String(upd.error.message || "");
        if (/password should be|weak/i.test(m)) return say("كلمة المرور ضعيفة. جرّب واحدة أقوى (8 أحرف على الأقل).");
        return say("ماتغيرتش: " + m);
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
    mountedFor = user.id;

    client.from("profiles").select("full_name, contact_email").eq("id", user.id).maybeSingle().then(function (r) {
      var profile = (r && r.data) || {};
      var card = buildAccount(user, profile);
      var pane = document.querySelector("#pane-more .pane-dyn") || document.querySelector("#pane-more");
      var dash = document.getElementById("student-dashboard");
      if (pane) {
        card.style.margin = "12px 0 0";
        pane.appendChild(card);
      } else if (dash) {
        // The dashboard is a two-column flex row; give the card its own line.
        dash.style.flexWrap = "wrap";
        card.style.flex = "1 1 100%";
        dash.appendChild(card);
      }
    });
  }

  function boot() {
    var client = sb();
    if (!client) return false;
    client.auth.getSession().then(function (s) {
      var session = s && s.data && s.data.session;
      if (session && session.user) mount(session.user);
    });
    client.auth.onAuthStateChange(function (event, session) {
      if (session && session.user) { if (event !== "TOKEN_REFRESHED") mount(session.user); }
      else { mountedFor = null; var c = document.getElementById("account-card"); if (c) c.remove(); }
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
  setInterval(relocate, 1200);

  window.EngliriseAccount = { showForgot: showForgot, hideForgot: hideForgot, resetEnabled: RESET_ENABLED };

  if (!RESET_ENABLED) {
    var forget = document.getElementById("forgot-password");
    if (forget) forget.style.display = "none";
  }
})();
