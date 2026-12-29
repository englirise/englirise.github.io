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
      "@media(max-width:480px){.acc2-k{min-width:76px;font-size:.79rem}.acc2-v{font-size:.93rem}.acc2-btn{padding:8px 12px}}"
    ].join("");
    document.head.appendChild(st);
  }

  function buildAccount(user, profile) {
    var client = sb();
    ensureCss();

    var details = h("details", "acc-card");
    details.id = "account-card";
    details.style.cssText = "margin:14px 0;padding:14px 16px;border-radius:16px;border:1px solid var(--line,#243b53)";
    var summary = h("summary", "", "بياناتي وإعدادات الحساب");
    summary.style.cssText = "cursor:pointer;font-weight:700;padding:2px 0";
    details.appendChild(summary);

    var status = h("p", "exam-muted", "");
    status.style.cssText = "margin:10px 0 0;font-size:13px;min-height:18px";
    function say(text, ok) {
      status.textContent = text || "";
      status.style.color = ok ? "var(--cyan,#3ecfcf)" : (text ? "#e58b8b" : "");
    }

    var body = h("div", "acc2");
    details.appendChild(body);

    var sessionName = (user && user.user_metadata && user.user_metadata.full_name) || "";
    var name = String(profile.full_name || sessionName || "").trim();
    var phone = phoneOf(user);
    var email = String(profile.contact_email || "").trim();
    var gradeName = GRADE_NAMES[String(profile.grade || "").toLowerCase()] || "";

    /* هيدر واحد للصفحة: حرف الطالب + الاسم + الصف ورقم الموبايل.
       البيانات تحته سطور هادية، والتعديل رابط صغير — مش زرار لكل سطر. */
    var idHead = h("div", "acc2-id");
    var av = h("div", "acc2-av", (name || "ط").trim().charAt(0));
    var nm = h("div", "acc2-nm");
    nm.appendChild(h("b", "", name || "طالب Englirise"));
    var subline = [gradeName, phone].filter(Boolean).join(" · ");
    nm.appendChild(h("small", "", subline || "بياناتك على Englirise"));
    idHead.append(av, nm);
    body.appendChild(idHead);

    function btn(text, primary) {
      var b = h("button", "acc2-btn" + (primary ? " primary" : ""));
      b.type = "button";
      b.textContent = text;
      return b;
    }
    function input(type, value, ph, extra) {
      var i = h("input", "");
      i.type = type || "text";
      i.value = value == null ? "" : value;
      if (ph) i.placeholder = ph;
      if (extra) for (var k in extra) i.setAttribute(k, extra[k]);
      return i;
    }
    function fld(labelText, el) {
      var w = h("div", "fld");
      var l = h("label", "", labelText);
      w.append(l, el);
      return w;
    }
    /* كل صف: عنوان + قيمة كنص + زرار. البانل بيتفتح تحته وبيقفل أي بانل تاني. */
    var openPanel = null;
    function infoRow(key, valueText, btnText, onOpen, dim, ltr) {
      var rowEl = h("div", "acc2-row");
      var k = h("div", "acc2-k", key);
      var v = h("div", "acc2-v" + (dim ? " dim" : ""));
      if (ltr) { v.dir = "ltr"; v.style.textAlign = "start"; }
      v.textContent = valueText;
      rowEl.append(k, v);
      if (btnText) {
        var b = btn(btnText);
        b.addEventListener("click", function () { onOpen(rowEl, v); });
        rowEl.appendChild(b);
      }
      body.appendChild(rowEl);
      return { row: rowEl, value: v };
    }
    function panelFor(rowEl, build) {
      if (openPanel) { openPanel.remove(); openPanel = null; }
      var p = h("div", "acc2-panel");
      build(p);
      rowEl.after(p);
      openPanel = p;
      return p;
    }
    function closePanel() {
      if (openPanel) { openPanel.remove(); openPanel = null; }
    }

    /* ---- الاسم ---- */
    infoRow("الاسم", name || "—", "تعديل", function (rowEl, vEl) {
      panelFor(rowEl, function (p) {
        var i = input("text", name, "اسمك بالكامل", { maxlength: "80" });
        var save = btn("حفظ", true), cancel = btn("إلغاء");
        var acts = h("div", "acc2-actions"); acts.append(save, cancel);
        p.append(fld("اسمك بالكامل", i), acts);
        i.focus();
        cancel.addEventListener("click", closePanel);
        save.addEventListener("click", async function () {
          var v = String(i.value || "").trim();
          if (v.length < 3) return say("اكتب اسمك بالكامل (3 حروف على الأقل).");
          save.disabled = true;
          var r;
          try { r = await client.from("profiles").update({ full_name: v }).eq("id", user.id); }
          catch (e) { save.disabled = false; return say("تعذر الاتصال. الاسم ما اتحفظش؛ جرّب تاني."); }
          save.disabled = false;
          if (r.error) return say("ماحفظش الاسم: " + friendly(r.error.message));
          name = v;
          vEl.textContent = v;
          client.auth.updateUser({ data: { full_name: v } }).catch(function () {});
          var welcome = document.getElementById("student-welcome");
          if (welcome) welcome.textContent = "أهلًا، " + (v.split(/\s+/)[0] || v);
          closePanel();
          say("اتحفظ اسمك ✓", true);
        });
      });
    });

    /* ---- رقم الموبايل ---- */
    infoRow("رقم الموبايل", phone || "—", "تعديل", function (rowEl, vEl) {
      panelFor(rowEl, function (p) {
        var i = input("tel", phone, "01xxxxxxxxx", { inputmode: "numeric" });
        var save = btn("حفظ", true), cancel = btn("إلغاء");
        var acts = h("div", "acc2-actions"); acts.append(save, cancel);
        p.append(fld("رقم الدخول — هتدخل بيه من المرة الجاية", i), acts);
        i.focus();
        cancel.addEventListener("click", closePanel);
        save.addEventListener("click", async function () {
          var v = egPhone(i.value);
          if (!v) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).");
          if (v === phone) return say("الرقم ده هو رقمك الحالي.", true);
          save.disabled = true;
          say("بغيّر الرقم...");
          var r;
          try { r = await client.rpc("change_my_phone", { p_new_phone: v }); }
          catch (e) { save.disabled = false; return say("تعذر الاتصال. الرقم ما اتغيرش؛ جرّب تاني."); }
          save.disabled = false;
          if (r.error) {
            var m = String(r.error.message || "");
            if (m.indexOf("phone_taken") !== -1) return say("الرقم ده مستخدم على حساب تاني. جرّب رقم غيره أو كلّم أ/ كريم.");
            if (m.indexOf("invalid_phone") !== -1) return say("الرقم مش مظبوط (11 رقم يبدأ بـ 01).");
            return say("ماتغيرش: " + friendly(m));
          }
          phone = v;
          vEl.textContent = v;
          client.auth.refreshSession().catch(function () {});
          var det = document.getElementById("student-details");
          if (det) det.textContent = det.textContent.replace(/01\d{9}/, v);
          closePanel();
          say("اتغيّر رقمك. سجّل دخولك بالرقم الجديد من المرة الجاية ✓", true);
        });
      });
    }, false, true);

    /* ---- الصف (معلومة، بيتغير من مستر كريم) ---- */
    if (gradeName) infoRow("الصف", gradeName, "");

    /* ---- الإيميل للتواصل ---- */
    infoRow("الإيميل", email || "مش مضاف", "تعديل", function (rowEl, vEl) {
      panelFor(rowEl, function (p) {
        var i = input("email", email, "example@gmail.com", { autocomplete: "email" });
        var save = btn("حفظ", true), cancel = btn("إلغاء");
        var acts = h("div", "acc2-actions"); acts.append(save, cancel);
        p.append(fld("إيميل للتواصل معاك (اختياري)", i), acts);
        i.focus();
        cancel.addEventListener("click", closePanel);
        save.addEventListener("click", async function () {
          var v = String(i.value || "").trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) return say("اكتب إيميل صحيح.");
          save.disabled = true;
          var r;
          try { r = await client.from("profiles").update({ contact_email: v }).eq("id", user.id); }
          catch (e) { save.disabled = false; return say("تعذر الاتصال. الإيميل ما اتحفظش؛ جرّب تاني."); }
          save.disabled = false;
          if (r.error) return say("ماحفظش الإيميل: " + friendly(r.error.message));
          email = v;
          vEl.textContent = v;
          closePanel();
          say("اتحفظ إيميلك ✓", true);
        });
      });
    }, false, true);

    /* ---- كلمة المرور: مفيش خانات ظاهرة، بس زرار بيفتح الفورم ---- */
    infoRow("كلمة المرور", "••••••••", "تغيير", function (rowEl) {
      panelFor(rowEl, function (p) {
        var curIn = input("password", "", "كلمة المرور الحالية", { autocomplete: "current-password" });
        var newIn = input("password", "", "كلمة المرور الجديدة (8 أحرف+)", { autocomplete: "new-password", minlength: "8" });
        var confIn = input("password", "", "أكّد كلمة المرور الجديدة", { autocomplete: "new-password", minlength: "8" });
        var save = btn("حفظ", true), cancel = btn("إلغاء");
        var acts = h("div", "acc2-actions"); acts.append(save, cancel);
        p.append(fld("كلمة المرور الحالية", curIn), fld("كلمة المرور الجديدة", newIn), fld("تأكيد كلمة المرور", confIn), acts);
        curIn.focus();
        cancel.addEventListener("click", closePanel);
        save.addEventListener("click", async function () {
          var cur = String(curIn.value || "");
          var next = String(newIn.value || "");
          var conf = String(confIn.value || "");
          if (cur.length < 1) return say("اكتب كلمة المرور الحالية الأول.");
          if (next.length < 8) return say("كلمة المرور الجديدة لازم 8 أحرف على الأقل.");
          if (next !== conf) return say("تأكيد كلمة المرور مش مطابق.");
          if (next === cur) return say("كلمة المرور الجديدة هي نفسها القديمة.");
          save.disabled = true;
          say("بتأكد من كلمة المرور الحالية...");
          var emailLogin = (user.email || "");
          var check;
          try { check = await client.auth.signInWithPassword({ email: emailLogin, password: cur }); }
          catch (e) { save.disabled = false; return say("تعذر الاتصال أثناء التحقق. جرّب تاني."); }
          if (check.error) { save.disabled = false; return say("كلمة المرور الحالية غلط."); }
          var upd;
          try { upd = await client.auth.updateUser({ password: next }); }
          catch (e) { save.disabled = false; return say("تعذر الاتصال. كلمة المرور ما اتغيرتش؛ جرّب تاني."); }
          save.disabled = false;
          if (upd.error) {
            var m = String(upd.error.message || "");
            if (/password should be|weak/i.test(m)) return say("كلمة المرور ضعيفة. جرّب واحدة أقوى (8 أحرف على الأقل).");
            return say("ماتغيرتش: " + friendly(m));
          }
          curIn.value = ""; newIn.value = ""; confIn.value = "";
          closePanel();
          say("اتغيرت كلمة المرور ✓", true);
        });
      });
    });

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
