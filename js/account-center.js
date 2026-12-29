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
      "#student-dashboard #account-card{margin:0;padding:0;border:0;background:transparent}",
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
    var client = sb();
    ensureCss();

    /* كارت «بياناتي» بنفس لغة تصميم فورم الدخول/إنشاء الحساب بالحرف:
       نفس الكلاسات (.auth-form / .btn.auth-submit) فالخطوط والمقاسات
       والمسافات هي هي، ومفيش صفوف «تعديل» على الشمال ولا بانلات. */
    var details = h("div", "acc-card");
    details.id = "account-card";
    /* عنوان الصفحة (STUDENT AREA / منطقة دخول الطالب) بيتخفي بعد الدخول،
       فبنحطه جوه الكارت بنفس شكل فورم الدخول. */
    try {
      var copyEl = document.querySelector(".auth-copy");
      if (copyEl && getComputedStyle(copyEl).display === "none") {
        var head = h("div", "acc3-head");
        head.style.cssText = "padding:0 0 10px;text-align:center";
        var eb = h("span", "eyebrow", "STUDENT AREA");
        eb.style.cssText = "display:inline-block;font-size:11px;font-weight:800;letter-spacing:.08em;color:var(--cyan,#12C8DC);margin-bottom:6px";
        var h3 = h("h3", "", "منطقة دخول الطالب");
        h3.style.cssText = "margin:0 0 6px;font-size:20px;font-weight:800";
        var pp = h("p", "", "أنشئ حسابك أو سجّل دخولك لمتابعة ملفك الدراسي.");
        pp.style.cssText = "margin:0;font-size:13px;color:var(--muted,#8aa0b4)";
        head.append(eb, h3, pp);
        details.appendChild(head);
      }
    } catch (e) {}
    var form = h("div", "auth-form acc3");
    details.appendChild(form);

    var sessionName = (user && user.user_metadata && user.user_metadata.full_name) || "";
    var name = String(profile.full_name || sessionName || "").trim();
    var phone = phoneOf(user);
    var email = String(profile.contact_email || "").trim();
    var gradeName = GRADE_NAMES[String(profile.grade || "").toLowerCase()] || "";

    var status = h("p", "auth-message", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    function say(text, ok) {
      status.textContent = text || "";
      status.className = "auth-message" + (ok ? " success" : (text ? " error" : ""));
    }

    function mk(parent, labelText, el, id) {
      var l = h("label", "", labelText);
      if (id) l.setAttribute("for", id);
      parent.append(l, el);
      return el;
    }
    function input(type, value, ph, id, extra) {
      var i = h("input", "");
      i.type = type || "text";
      if (id) i.id = id;
      i.value = value == null ? "" : value;
      if (ph) i.placeholder = ph;
      if (extra) for (var k in extra) i.setAttribute(k, extra[k]);
      return i;
    }

    var nameIn = mk(form, "الاسم بالكامل", input("text", name, "اسمك بالكامل", "acc3-name", { maxlength: "80", autocomplete: "name" }), "acc3-name");
    var phoneIn = mk(form, "رقم الموبايل", input("tel", phone, "01xxxxxxxxx", "acc3-phone", { inputmode: "numeric", autocomplete: "tel" }), "acc3-phone");
    var gradeIn = mk(form, "الصف", input("text", gradeName, "الصف مش محدد", "acc3-grade", { readonly: "readonly", tabindex: "-1" }), "acc3-grade");
    gradeIn.style.opacity = ".7";
    var emailIn = mk(form, "الإيميل", input("email", email, "example@gmail.com", "acc3-email", { autocomplete: "email" }), "acc3-email");

    /* كلمة المرور: خانة بنقط + زرار العين (js/pw-eye.js بيلقط أي باسوورد)،
       ولينك «تغيير» تحتها بيفتح خانات التغيير. */
    var passWrap = h("span", "");
    passWrap.style.cssText = "position:relative;display:block;width:100%";
    var passIn = input("password", "", "••••••••", "acc3-pass", { readonly: "readonly", tabindex: "-1" });
    passIn.style.paddingInlineEnd = "46px";
    passWrap.appendChild(passIn);
    var eye = h("button", "", "");
    eye.type = "button";
    eye.className = "pw-eye";
    eye.setAttribute("aria-label", "إظهار كلمة السر");
    eye.title = "إظهار كلمة السر";
    eye.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    eye.style.cssText = "position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;display:grid;place-items:center;border:0;border-radius:9px;background:transparent;color:inherit;opacity:.75;cursor:pointer";
    eye.addEventListener("click", function () {
      var shown = passIn.getAttribute("type") === "text";
      passIn.setAttribute("type", shown ? "password" : "text");
      eye.style.opacity = shown ? ".75" : "1";
    });
    passWrap.appendChild(eye);
    passIn.__pwEye = true; /* pw-eye.js مايلفّوش تاني */
    mk(form, "كلمة المرور", passWrap, "acc3-pass");
    var changeBtn = h("button", "text-action", "تغيير");
    changeBtn.type = "button";
    changeBtn.style.cssText = "justify-self:start;margin-top:-2px";
    form.appendChild(changeBtn);

    var pwBox = h("div", "auth-form");
    pwBox.hidden = true;
    var curIn = mk(pwBox, "كلمة المرور الحالية", input("password", "", "كلمة المرور الحالية", "acc3-cur", { autocomplete: "current-password" }), "acc3-cur");
    var newIn = mk(pwBox, "كلمة المرور الجديدة", input("password", "", "8 أحرف على الأقل", "acc3-new", { autocomplete: "new-password", minlength: "8" }), "acc3-new");
    var confIn = mk(pwBox, "تأكيد كلمة المرور", input("password", "", "أكّد كلمة المرور الجديدة", "acc3-conf", { autocomplete: "new-password", minlength: "8" }), "acc3-conf");
    var pwSave = h("button", "btn auth-submit");
    pwSave.type = "button";
    pwSave.appendChild(h("span", "", "حفظ كلمة المرور"));
    pwBox.appendChild(pwSave);
    form.appendChild(pwBox);

    changeBtn.addEventListener("click", function () {
      pwBox.hidden = !pwBox.hidden;
      if (!pwBox.hidden) { try { curIn.focus({ preventScroll: true }); } catch (e) {} }
    });

    var save = h("button", "btn auth-submit");
    save.type = "button";
    save.appendChild(h("span", "", "حفظ التعديلات"));
    form.appendChild(save);
    form.appendChild(status);

    function syncHead() {
      var welcome = document.getElementById("student-welcome");
      if (welcome) welcome.textContent = "أهلًا، " + (name.split(/\s+/)[0] || name || "بك");
      var det = document.getElementById("student-details");
      if (det) det.textContent = [gradeName, phone].filter(Boolean).join(" · ");
    }
    syncHead();

    save.addEventListener("click", async function () {
      var vName = String(nameIn.value || "").trim();
      var vPhone = egPhone(phoneIn.value);
      var vEmail = String(emailIn.value || "").trim().toLowerCase();
      if (vName.length < 3) return say("اكتب اسمك بالكامل (3 حروف على الأقل).");
      if (!vPhone) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).");
      if (vEmail && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(vEmail)) return say("اكتب إيميل صحيح.");
      save.disabled = true;
      say("بنحفظ…");
      var changed = [];
      if (vName !== name) {
        var r1;
        try { r1 = await client.from("profiles").update({ full_name: vName }).eq("id", user.id); }
        catch (e) { save.disabled = false; return say("تعذر الاتصال. الاسم ما اتحفظش؛ جرّب تاني."); }
        if (r1.error) { save.disabled = false; return say("ماحفظش الاسم: " + friendly(r1.error.message)); }
        name = vName;
        client.auth.updateUser({ data: { full_name: vName } }).catch(function () {});
        changed.push("الاسم");
      }
      if (vEmail !== email) {
        var r3;
        try { r3 = await client.from("profiles").update({ contact_email: vEmail }).eq("id", user.id); }
        catch (e) { save.disabled = false; return say("تعذر الاتصال. الإيميل ما اتحفظش؛ جرّب تاني."); }
        if (r3.error) { save.disabled = false; return say("ماحفظش الإيميل: " + friendly(r3.error.message)); }
        email = vEmail;
        changed.push("الإيميل");
      }
      if (vPhone && vPhone !== phone) {
        var r2;
        try { r2 = await client.rpc("change_my_phone", { p_new_phone: vPhone }); }
        catch (e) { save.disabled = false; return say("تعذر الاتصال. الرقم ما اتغيرش؛ جرّب تاني."); }
        if (r2.error) {
          var m = String(r2.error.message || "");
          save.disabled = false;
          if (m.indexOf("phone_taken") !== -1) return say("الرقم ده مستخدم على حساب تاني. جرّب رقم غيره أو كلّم أ/ كريم.");
          if (m.indexOf("invalid_phone") !== -1) return say("الرقم مش مظبوط (11 رقم يبدأ بـ 01).");
          return say("ماتغيرش الرقم: " + friendly(m));
        }
        phone = vPhone;
        client.auth.refreshSession().catch(function () {});
        changed.push("رقم الموبايل");
      }
      save.disabled = false;
      syncHead();
      say(changed.length ? ("اتحفظ: " + changed.join(" و") + " ✓") : "بياناتك محدّثة ✓", true);
    });

    pwSave.addEventListener("click", async function () {
      var cur = String(curIn.value || "");
      var next = String(newIn.value || "");
      var conf = String(confIn.value || "");
      if (cur.length < 1) return say("اكتب كلمة المرور الحالية الأول.");
      if (next.length < 8) return say("كلمة المرور الجديدة لازم 8 أحرف على الأقل.");
      if (next !== conf) return say("تأكيد كلمة المرور مش مطابق.");
      if (next === cur) return say("كلمة المرور الجديدة هي نفسها القديمة.");
      pwSave.disabled = true;
      say("بتأكد من كلمة المرور الحالية...");
      var check;
      try { check = await client.auth.signInWithPassword({ email: (user.email || ""), password: cur }); }
      catch (e) { pwSave.disabled = false; return say("تعذر الاتصال أثناء التحقق. جرّب تاني."); }
      if (check.error) { pwSave.disabled = false; return say("كلمة المرور الحالية غلط."); }
      var upd;
      try { upd = await client.auth.updateUser({ password: next }); }
      catch (e) { pwSave.disabled = false; return say("تعذر الاتصال. كلمة المرور ما اتغيرتش؛ جرّب تاني."); }
      pwSave.disabled = false;
      if (upd.error) {
        var m = String(upd.error.message || "");
        if (/password should be|weak/i.test(m)) return say("كلمة المرور ضعيفة. جرّب واحدة أقوى (8 أحرف على الأقل).");
        return say("ماتغيرتش: " + friendly(m));
      }
      curIn.value = ""; newIn.value = ""; confIn.value = "";
      pwBox.hidden = true;
      say("اتغيرت كلمة المرور ✓", true);
    });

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

  function boot() {
    var client = sb();
    if (!client) return false;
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
