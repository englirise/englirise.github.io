/* شاشة الطلبة — تصميم مستقل للوحة التحكم.
   نفس الجداول والصلاحيات (profiles + RPC admin_delete_student)، بس بتأكيد واضح
   قبل الحذف ورسالة نجاح بعد كل عملية. */
(function () {
  "use strict";
  var GRADE = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات" };
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function client() { return window.__sb; }
  function shortDate(ts) { try { return new Date(ts).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); } catch (e) { return ""; } }

  window.ADM_SCREENS.students = function (host) {
    var c = client();
    host.innerHTML = "";

    var toast = el("div", "adm-toast");
    var search = el("input", "adm-search");
    search.type = "search";
    search.placeholder = "دوّر بالاسم أو الموبايل أو الإيميل";
    var list = el("div", "adm-list");

    host.appendChild(el("p", "adm-hint", "تفعيل الحساب بيفتح له المنصة. الحذف بيشيل حسابه وكل تقدّمه نهائيًا."));

    /* إضافة طالب من غير ما يسجّل بنفسه (٣١ ديسمبر): بنعمل الحساب من نفس مسار
       التسجيل (GoTrue signup) بنداء مباشر — مش من عميل supabase — عشان جلسة
       الأدمن ما تتلمسش. بعدين بنظبط الصف والتفعيل ومنحة كورس الصف. */
    var addCard = el("div", "adm-card");
    addCard.appendChild(el("h3", null, "إضافة طالب"));
    addCard.appendChild(el("p", "adm-sub", "اكتب بيانات الطالب وهو يدخل على طول برقمه وكلمة المرور دي. الحساب بياخد كورس صفه تلقائيًا."));
    function field(ph, type) {
      var i = el("input", "adm-input");
      i.type = type || "text";
      i.placeholder = ph;
      addCard.appendChild(i);
      return i;
    }
    var aPhone = field("رقم الموبايل (01xxxxxxxxx)", "tel");
    var aName = field("اسم الطالب");
    var aPass = field("كلمة مرور مبدئية (٦ حروف على الأقل)");
    var aGrade = document.createElement("select");
    aGrade.className = "adm-input";
    Object.keys(GRADE).forEach(function (g) {
      if (g === "skills") return;
      var o = el("option", null, GRADE[g]);
      o.value = g;
      aGrade.appendChild(o);
    });
    addCard.appendChild(aGrade);
    var aBtn = el("button", "adm-btn", "أضف الطالب");
    aBtn.type = "button";
    addCard.appendChild(aBtn);
    host.appendChild(addCard);

    function normPhone(v) {
      var d = String(v || "").replace(/[\u0660-\u0669]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 1632 + 48); })
        .replace(/[\u06F0-\u06F9]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 1776 + 48); })
        .replace(/\D/g, "");
      if (d.indexOf("0020") === 0) d = d.slice(4);
      if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
      if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
      return d;
    }

    aBtn.addEventListener("click", function () {
      var phone = normPhone(aPhone.value);
      if (!/^01[0125][0-9]{8}$/.test(phone)) return say("رقم الموبايل مش مظبوط (١١ رقم يبدأ بـ01).", true);
      var name = (aName.value || "").trim();
      if (name.length < 3) return say("اكتب اسم الطالب.", true);
      var pw = aPass.value || "";
      if (pw.length < 6) return say("كلمة المرور ٦ حروف على الأقل.", true);
      var grade = aGrade.value;
      var email = "englirise." + phone + "@gmail.com";
      var base = String(c.supabaseUrl || "").replace(/\/$/, "");
      var key = c.supabaseKey || "";
      if (!base || !key) return say("مش قادر أوصل لإعدادات الدخول.", true);
      aBtn.disabled = true;
      say("جارٍ إنشاء الحساب…");
      fetch(base + "/auth/v1/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key },
        body: JSON.stringify({ email: email, password: pw, data: { full_name: name, grade: grade, phone: phone, policy_version: "2026-12-31" } })
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j || {} }; }, function () { return { ok: r.ok, status: r.status, j: {} }; });
      }).then(function (res) {
        if (!res.ok) {
          var msg = res.j.msg || res.j.message || res.j.error_description || ("خطأ " + res.status);
          if (/already|exists|مسجل/i.test(msg)) msg = "الرقم ده مسجّل بالفعل.";
          if (res.status === 429) msg = "التسجيل مشغول دلوقتي — استنى دقيقة وجرّب تاني.";
          aBtn.disabled = false;
          return say("تعذر إنشاء الحساب: " + msg, true);
        }
        var uid = res.j.id || (res.j.user && res.j.user.id);
        if (!uid) { aBtn.disabled = false; return say("الحساب اتعمل بس محتاج تفعيل يدوي — دوّر عليه في القايمة.", true); }
        return c.from("profiles").update({ full_name: name, grade: grade, approved: true, policy_version: "2026-12-31", policy_accepted_at: new Date().toISOString() }).eq("id", uid).then(function () {
          return c.from("courses").select("id").eq("grade", grade).eq("published", true).order("position").limit(1);
        }).then(function (cr) {
          var courseId = ((cr && cr.data) || [])[0] && cr.data[0].id;
          var after = courseId ? c.from("course_access").insert({ user_id: uid, course_id: courseId }) : Promise.resolve(null);
          return after.then(function (ar) {
            aBtn.disabled = false;
            aPhone.value = ""; aName.value = ""; aPass.value = "";
            if (ar && ar.error) say("الحساب اتعمل بس منحة الكورس فشلت: " + ar.error.message, true);
            else say("تم: " + name + " — يدخل برقم " + phone + (courseId ? " وكورس صفه متفعّل." : " (مفيش كورس منشور للصف ده)."), false);
            draw();
          });
        });
      }, function () {
        aBtn.disabled = false;
        say("مش قادر أوصل للسيرفر. جرّب تاني.", true);
      });
    });
    host.appendChild(search);
    host.appendChild(list);
    host.appendChild(toast);

    function say(text, bad) {
      toast.textContent = text;
      toast.className = "adm-toast show" + (bad ? " bad" : " ok");
      clearTimeout(say._t);
      say._t = setTimeout(function () { toast.className = "adm-toast"; }, 3200);
    }

    function confirmSheet(title, bodyText, onYes, yesLabel) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, title));
      sheet.appendChild(el("p", null, bodyText));
      var row = el("div", "adm-sheet-actions");
      var no = el("button", "adm-btn ghost", "إلغاء");
      var yes = el("button", "adm-btn danger", yesLabel || "احذف نهائيًا");
      no.type = "button"; yes.type = "button";
      no.addEventListener("click", function () { back.remove(); });
      yes.addEventListener("click", function () { back.remove(); onYes(); });
      row.appendChild(no); row.appendChild(yes);
      sheet.appendChild(row);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    /* شيت الاشتراك: تجديد شهر محدد / إلغاء شهر / مدّ الكورس كامل + سجل.
       الشهور بتتقرأ من admin_month_access والكتابة من admin_grant_month_access
       وadmin_revoke_month_access — نفس الدوال اللي المنصة بتستخدمها في القفل. */
    var MONTH_NAME = ["الأول", "الثاني", "الثالث"];
    var MONTH_UNITS = ["وحدات 1 و2", "وحدات 3 و4", "وحدات 5 و6"];

    function dateOf(ts) {
      try { return new Date(ts).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; }
    }

    function subSheet(p, access) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "اشتراك «" + (p.full_name || "الطالب") + "»"));
      sheet.appendChild(el("p", "adm-hint", "الشهور بتفتح وحدات الشهر بس. الإلغاء بيقفل المحتوى فورًا — الطالب وحسابه ودرجاته مابيتأثروش."));
      var body = el("div", "adm-sub-body");
      sheet.appendChild(body);
      var row0 = el("div", "adm-sheet-actions");
      row0.style.gridTemplateColumns = "1fr";
      var close = el("button", "adm-btn ghost", "إغلاق");
      close.type = "button";
      close.addEventListener("click", function () { back.remove(); });
      row0.appendChild(close);
      sheet.appendChild(row0);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);

      var course = null, months = [], log = [];

      function monthRow(n) {
        for (var i = 0; i < months.length; i++) { if (Number(months[i].month_no) === n) return months[i]; }
        return null;
      }

      function render() {
        body.innerHTML = "";
        if (!course) { body.appendChild(el("p", "adm-hint bad", "مفيش كورس منشور للصف ده.")); return; }

        body.appendChild(el("b", null, "الشهور"));
        for (var n = 1; n <= 3; n++) {
          (function (n) {
            var m = monthRow(n);
            var row = el("div", "adm-row sub-row");
            var who = el("div", "grade-who");
            who.appendChild(el("b", null, "الشهر " + MONTH_NAME[n - 1]));
            who.appendChild(el("span", "adm-sub", MONTH_UNITS[n - 1]));
            row.appendChild(who);
            var chip;
            if (!m) chip = el("span", "adm-chip", "مش مفعّل");
            else if (m.is_active) chip = el("span", "adm-chip ok", "نشط لحد " + dateOf(m.expires_at));
            else chip = el("span", "adm-chip off", "منتهي " + dateOf(m.expires_at));
            row.appendChild(chip);
            var acts = el("div", "adm-row-acts");
            var rn = el("button", "adm-btn go", m ? "جدّد شهر " + MONTH_NAME[n - 1] : "فعّل شهر " + MONTH_NAME[n - 1]);
            rn.type = "button";
            rn.addEventListener("click", function () { renewForm(n); });
            acts.appendChild(rn);
            if (m) {
              var off = el("button", "adm-btn ghost", "إلغاء");
              off.type = "button";
              off.addEventListener("click", function () {
                confirmSheet("إلغاء اشتراك «الشهر " + MONTH_NAME[n - 1] + "»",
                  "هيقفل محتوى الشهر " + MONTH_NAME[n - 1] + " للطالب فورًا. حسابه ودرجاته وتقدّمه مابيتأثروش — ده إلغاء اشتراك، مش حذف طالب.",
                  function () {
                    c.rpc("admin_revoke_month_access", { p_user_id: p.id, p_course_id: course.id, p_month_no: n }).then(function (r) {
                      if (r && r.error) { say("مقدرتش ألغي: " + r.error.message, 1); return; }
                      var d = (r && r.data) || {};
                      say(d.revoked ? ("اشتراك الشهر " + MONTH_NAME[n - 1] + " اتلغى") : "مفيش اشتراك متسجل للشهر ده");
                      load();
                    }, function () { say("مشكلة اتصال", 1); });
                  }, "ألغِ الاشتراك");
              });
              acts.appendChild(off);
            }
            row.appendChild(acts);
            body.appendChild(row);
          })(n);
        }

        body.appendChild(el("b", null, "تجديد شهر"));
        var form = el("div", "sub-form");
        var sel = document.createElement("select");
        sel.className = "adm-search";
        for (var k = 1; k <= 3; k++) {
          var o = document.createElement("option"); o.value = String(k); o.textContent = "الشهر " + MONTH_NAME[k - 1] + " · " + MONTH_UNITS[k - 1];
          sel.appendChild(o);
        }
        var days = document.createElement("input");
        days.type = "number"; days.min = "1"; days.max = "365"; days.value = "30";
        days.className = "adm-search";
        var preview = el("p", "adm-hint sub-preview", "");
        function paintPreview() {
          var n = Number(sel.value), d = Number(days.value) || 0;
          var m = monthRow(n);
          var base = (m && m.is_active) ? new Date(m.expires_at).getTime() : Date.now();
          if (!d) { preview.textContent = ""; return; }
          preview.textContent = (m && m.is_active)
            ? "هيتضاف على آخر تاريخ (" + dateOf(m.expires_at) + ") ويخلص " + dateOf(new Date(base + d * 864e5))
            : "هيبدأ من النهاردة ويخلص " + dateOf(new Date(base + d * 864e5));
        }
        sel.addEventListener("change", paintPreview);
        days.addEventListener("input", paintPreview);
        var f1 = el("label", "adm-field"); f1.appendChild(el("span", "adm-label", "الشهر")); f1.appendChild(sel);
        var f2 = el("label", "adm-field"); f2.appendChild(el("span", "adm-label", "المدة (أيام)")); f2.appendChild(days);
        var presets = el("div", "adm-chips");
        [30, 60, 90].forEach(function (d) {
          var b = el("button", "adm-btn ghost", d + " يوم");
          b.type = "button";
          b.addEventListener("click", function () { days.value = String(d); paintPreview(); });
          presets.appendChild(b);
        });
        var go = el("button", "adm-btn go", "جدّد الشهر");
        go.type = "button";
        form.appendChild(f1); form.appendChild(f2); form.appendChild(presets); form.appendChild(preview); form.appendChild(go);
        body.appendChild(form);
        paintPreview();

        go.addEventListener("click", function () {
          var n = Number(sel.value), d = Number(days.value);
          if (!d || d < 1 || d > 365) { say("المدة لازم تكون بين 1 و365 يوم", 1); return; }
          var m = monthRow(n);
          var base = (m && m.is_active) ? new Date(m.expires_at).getTime() : Date.now();
          confirmSheet("تجديد «الشهر " + MONTH_NAME[n - 1] + "»",
            "هيتفتح للطالب من " + ((m && m.is_active) ? dateOf(m.expires_at) : dateOf(new Date())) + " لحد " + dateOf(new Date(base + d * 864e5)) + ".",
            function () {
              go.disabled = true;
              c.rpc("admin_grant_month_access", { p_user_id: p.id, p_course_id: course.id, p_month_no: n, p_days: d }).then(function (r) {
                go.disabled = false;
                if (r && r.error) {
                  var msg = (r.error && r.error.message) || "";
                  if (/grade12|not_configured/.test(msg)) say("الشهور مفعّلة لتالتة ثانوي بس حاليًا. استخدم «الكورس كامل» تحت.", 1);
                  else if (/both_published_units/.test(msg)) say("الشهر ده مش جاهز: لازم تكون وحداته الاتنين منشورة.", 1);
                  else say("مش قادر أجدّد: " + msg, 1);
                  return;
                }
                var d2 = (r && r.data) || {};
                say("الشهر " + MONTH_NAME[n - 1] + " اتجدّد لحد " + dateOf(d2.expires_at) + " ✓");
                load();
              }, function () { go.disabled = false; say("مشكلة اتصال", 1); });
            }, "جدّد");
        });

        /* فتح الكورس كامل (course_access) بيفتح كل الشهور — ده اللي كان بيخلي
           التفعيل يفتح الشهور كلها. هنا بنعرضه لو موجود قديم، وبنقدر نقفله بس. */
        var key = p.id + "|" + course.id;
        var granted = access[key];
        if (granted) {
          body.appendChild(el("b", null, "فتح الكورس كامل (قديم)"));
          var fullRow = el("div", "adm-row sub-row");
          var fullWho = el("div", "grade-who");
          fullWho.appendChild(el("b", null, "مفعّل لحد " + dateOf(granted)));
          fullWho.appendChild(el("span", "adm-sub", "ده بيفتح كل الشهور، مش شهر واحد."));
          fullRow.appendChild(fullWho);
          fullRow.appendChild(el("span", "adm-chip off", "بيفتح كل الشهور"));
          var fullBtn = el("button", "adm-btn ghost", "اقفل الفتح الكامل");
          fullBtn.type = "button";
          fullBtn.addEventListener("click", function () { closeFull(); });
          fullRow.appendChild(fullBtn);
          body.appendChild(fullRow);
        }

        body.appendChild(el("b", null, "آخر التجديدات"));
        if (!log.length) body.appendChild(el("p", "adm-hint", "مفيش تجديدات متسجلة للطالب ده."));
        else log.forEach(function (l) {
          var txt = dateOf(l.renewed_at) + " · ";
          if (l.action === "revoke") {
            txt += "إلغاء الشهر " + (MONTH_NAME[Number(l.month_no) - 1] || "") + (l.previous_granted_at ? " (كان لحد " + dateOf(l.previous_granted_at) + ")" : "");
          } else {
            txt += "تجديد الشهر " + (MONTH_NAME[Number(l.month_no) - 1] || "") + " · " + (l.days || 0) + " يوم · لحد " + dateOf(l.new_granted_at);
          }
          var line = el("div", "adm-row sub-log");
          line.appendChild(el("span", "sub-log-txt", txt));
          var x = el("button", "sub-log-x", "×");
          x.type = "button";
          x.title = "شيل السطر من السجل";
          x.setAttribute("aria-label", "شيل السطر من السجل");
          x.addEventListener("click", function () {
            confirmSheet("شيل السطر من السجل",
              "هيتشال من سجل التجديدات بس. الاشتراك نفسه مابيتأثرش — لو عايز تلغي اشتراك، استخدم «إلغاء» جنب الشهر فوق.",
              function () {
                c.from("access_renewals").delete().eq("id", l.id).eq("user_id", p.id).then(function (x2) {
                  if (x2 && x2.error) { say("مقدرتش أشيله: " + x2.error.message, 1); return; }
                  var keep = body.scrollTop;
                  log = log.filter(function (z) { return z.id !== l.id; });
                  render();
                  body.scrollTop = keep;
                  say("السطر اتشال من السجل ✓");
                }, function () { say("مشكلة اتصال — جرّب تاني", 1); });
              }, "شيل السطر");
          });
          line.appendChild(x);
          body.appendChild(line);
        });
      }

      function renewForm(n) {
        var form = body.querySelector(".sub-form");
        if (!form) return;
        var sel = form.querySelector("select");
        if (sel) { sel.value = String(n); sel.dispatchEvent(new Event("change")); }
        try { form.scrollIntoView({ block: "center" }); } catch (e) {}
      }

      /* قفل الفتح الكامل: بيشيل صف course_access، فالطالب يفضل على شهوره بس. */
      function closeFull() {
        /* key هنا محلي: كان مستخدم من نطاق render وكان بيعمل ReferenceError بعد
           ما الحذف ينجح، فالشيت ماكانش بيتحدث والزرار يبان كأنه ماعملش حاجة. */
        var fkey = p.id + "|" + course.id;
        confirmSheet("قفل الفتح الكامل",
          "هيشيل فتح الكورس كامل، والطالب هيرجع يشوف الشهور المتفعلة بس. اللي مش متفعل هيتقفل. تقدّمه مابيتأثرش.",
          function () {
            c.from("course_access").delete().eq("user_id", p.id).eq("course_id", course.id).then(function (x) {
              if (x.error) { say("مقدرتش أقفل: " + x.error.message, 1); return; }
              delete access[fkey];
              say("الفتح الكامل اتقفل — بقى على الشهور بس ✓");
              load();
            }, function () { say("مشكلة اتصال — جرّب تاني", 1); });
          }, "اقفل الفتح الكامل");
      }

      function load() {
        body.innerHTML = "";
        body.appendChild(el("p", "adm-hint", "بنجهّز بيانات الاشتراك…"));
        c.from("courses").select("id,title,grade,monthly_access_enabled").eq("grade", p.grade).eq("published", true).limit(1).then(function (cr) {
          course = ((cr && cr.data) || [])[0] || null;
          if (!course) { render(); return; }
          Promise.all([
            c.rpc("admin_month_access", { p_user_id: p.id, p_course_id: course.id }),
            c.from("access_renewals").select("id,days,previous_granted_at,new_granted_at,renewed_at,month_no,action").eq("user_id", p.id).order("renewed_at", { ascending: false }).limit(8)
          ]).then(function (res) {
            months = (res[0] && res[0].data) || [];
            log = (res[1] && res[1].data) || [];
            render();
          }, function () { months = []; log = []; render(); });
        });
      }

      load();
    }

    function gradeSheet(p) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "صف «" + (p.full_name || "الطالب") + "»"));
      sheet.appendChild(el("p", null, "الصف هو اللي بيحدد الكورسات والامتحانات والواجبات اللي الطالب بيشوفها. لو غيّرته، الطالب هيلاقي محتوى صفه الجديد."));
      var sel = document.createElement("select");
      sel.className = "adm-search";
      [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]].forEach(function (g) {
        var o = document.createElement("option"); o.value = g[0]; o.textContent = g[1];
        if (p.grade === g[0]) o.selected = true;
        sel.appendChild(o);
      });
      sheet.appendChild(sel);
      var row = el("div", "adm-sheet-actions");
      var no = el("button", "adm-btn ghost", "إلغاء");
      var yes = el("button", "adm-btn go", "غيّر الصف");
      no.type = "button"; yes.type = "button";
      no.addEventListener("click", function () { back.remove(); });
      yes.addEventListener("click", function () {
        if (sel.value === p.grade) { back.remove(); return; }
        yes.disabled = true;
        c.from("profiles").update({ grade: sel.value }).eq("id", p.id).then(function (x) {
          back.remove();
          if (x.error) { say("مش قادر أغيّر: " + x.error.message, 1); return; }
          say("بقى في " + (GRADE[sel.value] || sel.value));
          draw();
        });
      });
      row.appendChild(no); row.appendChild(yes);
      sheet.appendChild(row);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    /* شاشة أجهزة الطالب: كل جهاز لوحده + فصل جهاز أو فصل الكل. */
    function deviceSheet(p, devs) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "أجهزة " + (p.full_name || "الطالب")));
      devs.forEach(function (d) {
        var row = el("div", "adm-row");
        var who = el("div", "grade-who");
        who.appendChild(el("b", null, d.label || "جهاز"));
        who.appendChild(el("span", "adm-sub", "اتربط " + (d.created_at ? String(d.created_at).slice(0, 10) : "")));
        row.appendChild(who);
        var rm = el("button", "adm-btn ghost", "افصل");
        rm.type = "button";
        rm.addEventListener("click", function () {
          rm.disabled = true;
          c.rpc("admin_remove_device", { p_user_id: p.id, p_device_id: d.device_id }).then(function (x) {
            rm.disabled = false;
            if (x.error) return say("مقدرتش أفصل الجهاز: " + x.error.message, 1);
            say("الجهاز اتفصل ✓");
            back.remove();
            draw();
          });
        });
        row.appendChild(rm);
        sheet.appendChild(row);
      });
      var acts = el("div", "adm-sheet-actions");
      var all = el("button", "adm-btn danger", "افصل كل الأجهزة");
      all.type = "button";
      all.addEventListener("click", function () {
        all.disabled = true;
        c.rpc("admin_reset_device", { p_user_id: p.id }).then(function (x) {
          all.disabled = false;
          if (x.error) return say("مقدرتش أفصل: " + x.error.message, 1);
          say("كل الأجهزة اتفصلت ✓");
          back.remove();
          draw();
        });
      });
      var close = el("button", "adm-btn ghost", "إغلاق");
      close.type = "button";
      close.addEventListener("click", function () { back.remove(); });
      acts.appendChild(all); acts.appendChild(close);
      sheet.appendChild(acts);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    /* إعداد عدد الأجهزة المسموح للطالب — الافتراضي 2، والكتابة للأدمن بس في الداتابيز. */
    function deviceLimitCard() {
      var card = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "عدد الأجهزة المسموح للطالب"));
      card.appendChild(head);
      card.appendChild(el("p", "adm-hint", "الطالب يقدر يدخل من العدد ده من الأجهزة. لو زاد، بتظهرله شاشة «الحساب مفتوح على جهاز تاني» ويطلب فتح منك. الأدمن مش بيتقفل."));
      var bar = el("div", "adm-bar");
      var sel = document.createElement("select");
      sel.className = "adm-search";
      sel.style.maxWidth = "220px";
      [["1", "جهاز واحد"], ["2", "جهازين"], ["3", "3 أجهزة"], ["unlimited", "مفتوح (من غير حد)"]].forEach(function (o) {
        var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
      });
      bar.appendChild(sel);
      var save = el("button", "adm-btn", "احفظ");
      save.type = "button";
      bar.appendChild(save);
      card.appendChild(bar);
      c.rpc("device_limit").then(function (r) {
        var v = (r && r.data);
        if (v === 0) sel.value = "unlimited"; else sel.value = String(v || 2);
      });
      save.addEventListener("click", function () {
        save.disabled = true;
        c.rpc("admin_set_device_limit", { p_limit: sel.value }).then(function (r) {
          save.disabled = false;
          var d = (r && r.data) || {};
          if (r && r.error) return say("مش اتحفظ: " + r.error.message, 1);
          if (!d.ok) return say("مش اتحفظ: " + (d.reason || "خطأ"), 1);
          say("اتحفظ — " + (d.limit === 0 ? "من غير حد" : d.limit + " جهاز") + " ✓");
        }, function () { save.disabled = false; say("مش اتحفظ: مشكلة اتصال", 1); });
      });
      return card;
    }

    /* رقم الطالب: الرقم ظاهر بنفسه، وجنبه اتصال وواتساب بضغطة واحدة. */
    function phoneDigits(raw) {
      var d = String(raw || "").replace(/\D/g, "");
      if (!d) return "";
      if (d.indexOf("0020") === 0) d = "0" + d.slice(4);
      else if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
      else if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
      return d;
    }
    function phoneRow(raw) {
      var local = phoneDigits(raw);
      var intl = local.charAt(0) === "0" ? "20" + local.slice(1) : local;
      var row = el("div", "adm-phone-row");
      row.appendChild(el("span", "adm-phone-num", local || raw));
      var call = document.createElement("a");
      call.className = "adm-phone-btn";
      call.href = "tel:+" + intl;
      call.textContent = "اتصال";
      row.appendChild(call);
      var wa = document.createElement("a");
      wa.className = "adm-phone-btn wa";
      wa.href = "https://wa.me/" + intl;
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.textContent = "واتساب";
      row.appendChild(wa);
      return row;
    }

    function draw() {
      var q = (search.value || "").trim().toLowerCase();
      list.innerHTML = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الطلبة…"));
      var devices = {}, optout = {}, access = {};
      /* أرقام الطلبة: دالة الأدمن بترجّع صفر صفوف لأي حد مش أدمن، فالأرقام
         مش بتوصل للطالب حتى لو نادى الدالة بنفسه. */
      var phones = {}, phonesReady = c.rpc("admin_student_phones").then(function (pr) {
        ((pr && pr.data) || []).forEach(function (x) { if (x && x.user_id && x.phone) phones[x.user_id] = x.phone; });
      }, function () {});
      /* بنستنى الأجهزة الأول عشان كارت الطالب يطلع وفيه عدد أجهزته من أول رسم. */
      var devReady = c.from("student_devices").select("user_id,label,created_at,last_seen_at").limit(1000).then(function (dr) {
        ((dr && dr.data) || []).forEach(function (d) { (devices[d.user_id] = devices[d.user_id] || []).push(d); });
      }, function () {});
      c.from("leaderboard_optout").select("student_id").limit(2000).then(function (or) {
        ((or && or.data) || []).forEach(function (o) { optout[o.student_id] = true; });
      });
      c.from("course_access").select("user_id,course_id,granted_at").limit(2000).then(function (ar) {
        ((ar && ar.data) || []).forEach(function (a) { access[a.user_id + "|" + a.course_id] = a.granted_at; });
      });
      Promise.all([devReady, phonesReady]).then(function () { return c.from("profiles").select("id,full_name,grade,approved,contact_email,created_at").order("created_at", { ascending: false }).limit(500); }).then(function (r) {
        list.innerHTML = "";
        list.appendChild(deviceLimitCard());
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الطلبة: " + r.error.message)); return; }
        var rows = (r.data || []).filter(function (p) {
          if (!q) return true;
          return ((p.full_name || "") + " " + (p.contact_email || "") + " " + (phones[p.id] || "")).toLowerCase().indexOf(q) >= 0;
        });
        /* قسم «طلاب من غير صف» فوق: الطالب اللي سجّل من غير صف (أو بصف غلط)
           كان بيتظبط من الداتابيز، دلوقتي من هنا باختيار الصف وزرار واحد. */
        var noGrade = (r.data || []).filter(function (p) { return !p.grade; });
        if (noGrade.length && !q) {
          var fix = el("section", "adm-card grade-fix");
          var fh = el("div", "adm-card-head");
          fh.appendChild(el("strong", null, "طلاب من غير صف"));
          var fc = el("div", "adm-chips");
          fc.appendChild(el("span", "adm-chip warn", String(noGrade.length)));
          fh.appendChild(fc);
          fix.appendChild(fh);
          fix.appendChild(el("p", "adm-hint", "اختار الصف لكل طالب واحفظ — الصف هو اللي بيحدد الكورسات والامتحانات اللي بيشوفها."));
          noGrade.forEach(function (p) {
            var row = el("div", "grade-row");
            var who = el("div", "grade-who");
            who.appendChild(el("b", null, p.full_name || "بدون اسم"));
            if (p.contact_email) who.appendChild(el("span", "adm-sub", p.contact_email));
            row.appendChild(who);
            var sel = document.createElement("select");
            sel.className = "adm-search grade-sel";
            [["", "اختار الصف"], ["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]].forEach(function (g) {
              var o = document.createElement("option"); o.value = g[0]; o.textContent = g[1]; sel.appendChild(o);
            });
            row.appendChild(sel);
            var save = el("button", "adm-btn go", "احفظ");
            save.type = "button";
            save.addEventListener("click", function () {
              if (!sel.value) { say("اختار الصف الأول", 1); return; }
              save.disabled = true;
              c.from("profiles").update({ grade: sel.value }).eq("id", p.id).then(function (x) {
                save.disabled = false;
                if (x.error) { say("مش قادر أحفظ: " + x.error.message, 1); return; }
                say("اتحفظ: " + (p.full_name || "الطالب") + " — " + (GRADE[sel.value] || sel.value));
                draw();
              });
            });
            row.appendChild(save);
            fix.appendChild(row);
          });
          list.appendChild(fix);
        }
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش نتايج.")); return; }
        rows.forEach(function (p) {
          var card = el("article", "adm-card");
          var head = el("div", "adm-card-head");
          head.appendChild(el("strong", null, p.full_name || "بدون اسم"));
          var chips = el("div", "adm-chips");
          chips.appendChild(el("span", "adm-chip " + (p.approved ? "ok" : "off"), p.approved ? "متفعل" : "بانتظار التفعيل"));
          if (p.grade) chips.appendChild(el("span", "adm-chip", GRADE[p.grade] || p.grade));
          if (p.created_at) chips.appendChild(el("span", "adm-chip", shortDate(p.created_at)));
          head.appendChild(chips);
          card.appendChild(head);
          if (p.contact_email) card.appendChild(el("p", "adm-sub", p.contact_email));
          if (phones[p.id]) card.appendChild(phoneRow(phones[p.id]));

          var acts = el("div", "adm-actions");
          /* تغيير صف طالب موجود: بيتأكد الأول لأنه بيغيّر اللي الطالب بيشوفه. */
          var gBtn = el("button", "adm-btn ghost", p.grade ? "تغيير الصف" : "تعيين الصف");
          gBtn.type = "button";
          gBtn.addEventListener("click", function () { gradeSheet(p); });
          acts.appendChild(gBtn);
          /* إعادة تعيين كلمة المرور: admin_set_student_password على السيرفر
             (SECURITY DEFINER + تحقق أدمن)، فكريم مش محتاج مطوّر لو طالب نسيها. */
          var pwBtn = el("button", "adm-btn ghost", "كلمة مرور جديدة");
          pwBtn.type = "button";
          pwBtn.addEventListener("click", function () {
            var back = el("div", "adm-sheet-back");
            var sheet = el("div", "adm-sheet");
            sheet.appendChild(el("h3", null, "كلمة مرور جديدة"));
            sheet.appendChild(el("p", null, "كلمة مرور جديدة لـ" + (p.full_name || "الطالب") + " (٨ حروف على الأقل). هيدخل بيها من المرة الجاية."));
            var inp = el("input", "adm-input");
            inp.type = "text";
            inp.placeholder = "كلمة المرور الجديدة";
            sheet.appendChild(inp);
            var rowB = el("div", "adm-sheet-actions");
            var no = el("button", "adm-btn ghost", "إلغاء");
            var yes = el("button", "adm-btn go", "احفظ");
            no.type = "button"; yes.type = "button";
            no.addEventListener("click", function () { back.remove(); });
            yes.addEventListener("click", function () {
              var pw = inp.value || "";
              if (pw.length < 8) { inp.style.borderColor = "#e74c3c"; return; }
              yes.disabled = true;
              c.rpc("admin_set_student_password", { p_user_id: p.id, p_password: pw }).then(function (r) {
                yes.disabled = false;
                var d2 = (r && r.data) || {};
                if (r.error || d2.ok === false) { say("مقدرتش أغيّر كلمة المرور: " + (r.error ? r.error.message : d2.reason), 1); return; }
                back.remove();
                say("كلمة المرور اتغيرت لـ" + (p.full_name || "الطالب") + " ✓");
              });
            });
            rowB.appendChild(no); rowB.appendChild(yes);
            sheet.appendChild(rowB);
            back.appendChild(sheet);
            document.body.appendChild(back);
          });
          acts.appendChild(pwBtn);
          if (!p.approved) {
            var on = el("button", "adm-btn go", "تفعيل الحساب");
            on.type = "button";
            on.addEventListener("click", function () {
              on.disabled = true;
              c.from("profiles").update({ approved: true }).eq("id", p.id).then(function (x) {
                if (x.error) { on.disabled = false; return say("مقدرتش أفعّل: " + x.error.message, 1); }
                say("الحساب اتفعّل ✓"); draw();
              });
            });
            acts.appendChild(on);
          }
          /* الأجهزة المرتبطة: بنعدّهم، والمدرس يشوف كل جهاز ويفصله لوحده. */
          var devs = devices[p.id] || [];
          if (devs.length) {
            chips.appendChild(el("span", "adm-chip ok", devs.length === 1 ? "جهاز واحد" : devs.length + " أجهزة"));
            var devBtn = el("button", "adm-btn ghost", "الأجهزة (" + devs.length + ")");
            devBtn.type = "button";
            devBtn.addEventListener("click", function () { deviceSheet(p, devs); });
            acts.appendChild(devBtn);
          }

          /* إيقاف/إرجاع الحساب: approved = false بيمنع الدخول بصلاحيات المنصة نفسها. */
          if (p.approved) {
            var off = el("button", "adm-btn ghost", "إيقاف الحساب");
            off.type = "button";
            off.addEventListener("click", function () {
              confirmSheet("إيقاف «" + (p.full_name || "الطالب") + "»", "هيتقفل دخوله للمنصة لحد ما ترجّعه. بياناته ودرجاته بتفضل زي ما هي.", function () {
                off.disabled = true;
                c.from("profiles").update({ approved: false }).eq("id", p.id).then(function (x) {
                  off.disabled = false;
                  if (x.error) return say("مقدرتش أوقفه: " + x.error.message, 1);
                  say("الحساب اتوقف — مش هيقدر يدخل لحد ما ترجّعه");
                  draw();
                });
              }, "أوقف الحساب");
            });
            acts.appendChild(off);
          }

          /* تجديد الاشتراك: بيمدّ granted_at للكورس بتاع صفه. */
          var renew = el("button", "adm-btn ghost", "الاشتراك");
          renew.type = "button";
          renew.addEventListener("click", function () { subSheet(p, access); });
          acts.appendChild(renew);

          /* إخفاء/إرجاع الاسم في لوحة الشرف */
          var hidden = !!optout[p.id];
          var hideBtn = el("button", "adm-btn ghost", hidden ? "إرجاع للوحة الشرف" : "إخفاء من لوحة الشرف");
          hideBtn.type = "button";
          hideBtn.addEventListener("click", function () {
            hideBtn.disabled = true;
            var q = hidden
              ? c.from("leaderboard_optout").delete().eq("student_id", p.id)
              : c.from("leaderboard_optout").insert({ student_id: p.id });
            q.then(function (x) {
              hideBtn.disabled = false;
              if (x.error) return say("مقدرتش: " + x.error.message, 1);
              say(hidden ? "اسمه رجع للوحة الشرف" : "اسمه اتخبّى من لوحة الشرف");
              draw();
            });
          });
          acts.appendChild(hideBtn);

          var scores = el("button", "adm-btn ghost", "درجات التسميع");
          scores.type = "button";
          var scoreBox = el("div", "adm-scores");
          scores.addEventListener("click", function () {
            if (scoreBox.dataset.open === "1") { scoreBox.innerHTML = ""; scoreBox.dataset.open = "0"; return; }
            scoreBox.dataset.open = "1";
            scoreBox.innerHTML = "";
            scoreBox.appendChild(el("p", "adm-hint", "بنجيب الدرجات…"));
            c.from("lesson_dictation_results").select("correct,total,pct,created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(10).then(function (sr) {
              scoreBox.innerHTML = "";
              var rs = (sr && sr.data) || [];
              if (!rs.length) scoreBox.appendChild(el("p", "adm-hint", "مفيش محاولات تسميع."));
              rs.forEach(function (s) {
                scoreBox.appendChild(el("div", "adm-score-row", (Math.round(s.pct || 0) + "٪ · " + s.correct + "/" + s.total + " · " + shortDate(s.created_at))));
              });
              /* تسجيلات صوت التسميع: زرار تشغيل جنب الدرجات، بياخد رابط موقّع
                 مؤقت من الستوريج (bucket خاص) عشان المدرس يسمع ويصحح. */
              c.from("recitation_recordings").select("storage_path,created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(10).then(function (vr) {
                var rows = (vr && vr.data) || [];
                if (!rows.length) return;
                scoreBox.appendChild(el("p", "adm-hint", "تسجيلات الصوت:"));
                rows.forEach(function (v) {
                  var rowEl = el("div", "adm-score-row");
                  var b = el("button", "adm-btn ghost", "▶ اسمع التسجيل · " + shortDate(v.created_at));
                  b.type = "button";
                  b.addEventListener("click", function () {
                    b.disabled = true;
                    c.storage.from("voice-recordings").createSignedUrl(v.storage_path, 600).then(function (u) {
                      b.disabled = false;
                      if (!u || u.error || !u.data) return say("مقدرتش أفتح التسجيل: " + ((u && u.error && u.error.message) || "خطأ"), 1);
                      try { new Audio(u.data.signedUrl).play(); } catch (e) {}
                    }, function (e2) { b.disabled = false; say("مقدرتش أفتح التسجيل", 1); });
                  });
                  rowEl.appendChild(b);
                  scoreBox.appendChild(rowEl);
                });
              });
            });
          });
          acts.appendChild(scores);

          var del = el("button", "adm-btn danger", "حذف");
          del.type = "button";
          del.addEventListener("click", function () {
            confirmSheet(
              "حذف «" + (p.full_name || "الطالب") + "»",
              "هيتشال حسابه نهائيًا مع كل تقدّمه ودرجاته وتسجيلاته. مفيش رجوع في الخطوة دي.",
              function () {
                del.disabled = true;
                c.rpc("admin_delete_student", { p_user_id: p.id }).then(function (x) {
                  if (x.error) { del.disabled = false; return say("مقدرتش أحذف: " + x.error.message, 1); }
                  say("الطالب اتحذف"); draw();
                });
              }
            );
          });
          acts.appendChild(del);

          card.appendChild(acts);
          card.appendChild(scoreBox);
          list.appendChild(card);
        });
      });
    }

    var t = null;
    search.addEventListener("input", function () { clearTimeout(t); t = setTimeout(draw, 220); });
    draw();
  };
})();
