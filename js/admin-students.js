/* شاشة الطلبة — تصميم مستقل للوحة التحكم.
   نفس الجداول والصلاحيات (profiles + RPC admin_delete_student)، بس بتأكيد واضح
   قبل الحذف ورسالة نجاح بعد كل عملية. */
(function () {
  "use strict";
  var GRADE = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات" };
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function client() { return window.__sb; }
  function shortDate(ts) { try { return new Date(ts).toLocaleDateString("ar-EG", { day: "numeric", month: "short" }); } catch (e) { return ""; } }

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

    function confirmSheet(title, bodyText, onYes) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, title));
      sheet.appendChild(el("p", null, bodyText));
      var row = el("div", "adm-sheet-actions");
      var no = el("button", "adm-btn ghost", "إلغاء");
      var yes = el("button", "adm-btn danger", "احذف نهائيًا");
      no.type = "button"; yes.type = "button";
      no.addEventListener("click", function () { back.remove(); });
      yes.addEventListener("click", function () { back.remove(); onYes(); });
      row.appendChild(no); row.appendChild(yes);
      sheet.appendChild(row);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    function draw() {
      var q = (search.value || "").trim().toLowerCase();
      list.innerHTML = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الطلبة…"));
      var devices = {};
      c.from("student_devices").select("user_id,label,created_at,last_seen_at").limit(1000).then(function (dr) {
        ((dr && dr.data) || []).forEach(function (d) { devices[d.user_id] = d; });
      });
      c.from("profiles").select("id,full_name,grade,approved,contact_email,created_at").order("created_at", { ascending: false }).limit(500).then(function (r) {
        list.innerHTML = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الطلبة: " + r.error.message)); return; }
        var rows = (r.data || []).filter(function (p) {
          if (!q) return true;
          return ((p.full_name || "") + " " + (p.contact_email || "")).toLowerCase().indexOf(q) >= 0;
        });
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
          /* قفل الجهاز: بنوضّح الجهاز المربوط ونعطي المدرس زرار فك الربط. */
          var dev = devices[p.id];
          if (dev) {
            chips.appendChild(el("span", "adm-chip ok", "جهاز: " + (dev.label || "مربوط")));
            var reset = el("button", "adm-btn ghost", "إعادة تعيين الجهاز");
            reset.type = "button";
            reset.addEventListener("click", function () {
              reset.disabled = true;
              c.rpc("admin_reset_device", { p_user_id: p.id }).then(function (x) {
                reset.disabled = false;
                if (x.error) return say("مقدرتش أفتح الجهاز: " + x.error.message, 1);
                say("الجهاز اتفك — الطالب يدخل من أي جهاز دلوقتي ✓");
                draw();
              });
            });
            acts.appendChild(reset);
          }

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
              if (!rs.length) { scoreBox.appendChild(el("p", "adm-hint", "مفيش محاولات تسميع لسه.")); return; }
              rs.forEach(function (s) {
                scoreBox.appendChild(el("div", "adm-score-row", (Math.round(s.pct || 0) + "٪ · " + s.correct + "/" + s.total + " · " + shortDate(s.created_at))));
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
