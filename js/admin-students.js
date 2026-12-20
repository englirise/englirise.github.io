/* شاشة الطلبة — تصميم مستقل للوحة التحكم.
   نفس الجداول والصلاحيات (profiles + RPC admin_delete_student)، بس بتأكيد واضح
   قبل الحذف ورسالة نجاح بعد كل عملية. */
(function () {
  "use strict";
  var GRADE = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات" };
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
    search.placeholder = "دوّر باسم الطالب أو الإيميل";
    var list = el("div", "adm-list");

    host.appendChild(el("p", "adm-hint", "تفعيل الحساب بيفتح له المنصة. الحذف بيشيل حسابه وكل تقدّمه نهائيًا."));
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

    /* شيت التجديد: بيمد تاريخ الاشتراك في كورس الصف. */
    function renewSheet(p, access) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "تجديد اشتراك «" + (p.full_name || "الطالب") + "»"));
      var days = document.createElement("input");
      days.type = "number"; days.min = "1"; days.max = "400"; days.value = "30";
      days.className = "adm-search";
      sheet.appendChild(el("p", "adm-hint", "عدد الأيام اللي هتتضاف على اشتراكه في كورس صفه. لو اشتراكه لسه شغال، الأيام بتتضاف على آخر تاريخ."));
      var f1 = el("label", "adm-field"); f1.appendChild(el("span", "adm-label", "الأيام")); f1.appendChild(days);
      sheet.appendChild(f1);
      var row = el("div", "adm-sheet-actions");
      row.appendChild(el("button", "adm-btn ghost", "إلغاء")).addEventListener("click", function () { back.remove(); });
      var go = el("button", "adm-btn go", "جدّد");
      go.type = "button";
      row.appendChild(go);
      sheet.appendChild(row);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);

      go.addEventListener("click", function () {
        var n = Number(days.value);
        if (!n || n < 1) { say("اكتب عدد أيام صحيح", 1); return; }
        go.disabled = true;
        c.from("courses").select("id").eq("grade", p.grade).limit(1).then(function (cr) {
          var course = ((cr && cr.data) || [])[0];
          if (!course) { go.disabled = false; say("مفيش كورس للصف ده", 1); return; }
          var key = p.id + "|" + course.id;
          var current = access[key] ? new Date(access[key]).getTime() : 0;
          var base = Math.max(Date.now(), current);
          var next = new Date(base + n * 864e5).toISOString();
          c.from("course_access").upsert({ user_id: p.id, course_id: course.id, granted_at: next }, { onConflict: "user_id,course_id" }).then(function (x) {
            go.disabled = false;
            if (x.error) { say("مقدرتش أجدّد: " + x.error.message, 1); return; }
            back.remove();
            say("الاشتراك اتجدّد لـ " + n + " يوم ✓");
            draw();
          });
        });
      });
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

    function draw() {
      var q = (search.value || "").trim().toLowerCase();
      list.innerHTML = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الطلبة…"));
      var devices = {}, optout = {}, access = {};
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
      devReady.then(function () { return c.from("profiles").select("id,full_name,grade,approved,contact_email,created_at").order("created_at", { ascending: false }).limit(500); }).then(function (r) {
        list.innerHTML = "";
        list.appendChild(deviceLimitCard());
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الطلبة: " + r.error.message)); return; }
        var rows = (r.data || []).filter(function (p) {
          if (!q) return true;
          return ((p.full_name || "") + " " + (p.contact_email || "")).toLowerCase().indexOf(q) >= 0;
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

          var acts = el("div", "adm-actions");
          /* تغيير صف طالب موجود: بيتأكد الأول لأنه بيغيّر اللي الطالب بيشوفه. */
          var gBtn = el("button", "adm-btn ghost", p.grade ? "تغيير الصف" : "تعيين الصف");
          gBtn.type = "button";
          gBtn.addEventListener("click", function () { gradeSheet(p); });
          acts.appendChild(gBtn);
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
          var renew = el("button", "adm-btn ghost", "تجديد الاشتراك");
          renew.type = "button";
          renew.addEventListener("click", function () { renewSheet(p, access); });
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
              if (!rs.length) scoreBox.appendChild(el("p", "adm-hint", "مفيش محاولات تسميع لسه."));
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
