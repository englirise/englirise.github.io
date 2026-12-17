/* شاشة أكواد فودافون — توليد أكواد الاشتراك ومتابعتها وإلغاؤها. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  function makeCode() {
    var abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    var a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    var s = "";
    for (var i = 0; i < a.length; i++) s += abc[a[i] % abc.length];
    return "VF-" + s;
  }

  window.ADM_SCREENS.codes = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);

    var count = U.input({ type: "number", min: "1", max: "50", value: "1" });
    var kind = U.input({ tag: "select" });
    kind.appendChild(U.el("option", null, "كورس كامل")).value = "course";
    kind.appendChild(U.el("option", null, "شهر واحد")).value = "month";
    var course = U.input({ tag: "select" });
    var month = U.input({ tag: "select" });
    [1, 2, 3].forEach(function (n) { var o = U.el("option", null, "الشهر " + n); o.value = n; month.appendChild(o); });
    var amount = U.input({ type: "number", min: "0", step: "10", placeholder: "المبلغ (جنيه)" });
    var days = U.input({ type: "number", min: "1", max: "365", value: "30" });
    var expiry = U.input({ type: "date" });

    var form = U.el("div", "adm-card");
    var grid = U.el("div", "adm-form-grid");
    grid.appendChild(U.field("عدد الأكواد", count));
    grid.appendChild(U.field("نوع الكود", kind));
    grid.appendChild(U.field("الكورس", course));
    grid.appendChild(U.field("الشهر", month));
    grid.appendChild(U.field("المبلغ (جنيه)", amount));
    grid.appendChild(U.field("أيام الصلاحية", days));
    grid.appendChild(U.field("آخر يوم للاستخدام (اختياري)", expiry));
    form.appendChild(grid);
    var formActs = U.el("div", "adm-actions");
    formActs.appendChild(U.button("توليد الأكواد", "go", generate));
    formActs.appendChild(U.button("انسخ الأكواد المتاحة", "ghost", copyFree));
    form.appendChild(formActs);
    host.appendChild(U.el("p", "adm-hint", "الكود بيتولد هنا ويدخل الداتابيز «متاح». الطالب بيدخله في حسابه، وقتها يتحول «مستخدم» ويتفتح له اللي الكود بيفتحه."));
    host.appendChild(form);

    var list = U.el("div", "adm-list");
    host.appendChild(list);
    var freeCodes = [];

    month.parentNode.style.display = "none";
    kind.addEventListener("change", function () {
      month.parentNode.style.display = kind.value === "month" ? "" : "none";
    });

    function generate() {
      var n = Math.max(1, Math.min(50, Number(count.value) || 1));
      if (!course.value) return say("اختار الكورس الأول", 1);
      var rows = [];
      for (var i = 0; i < n; i++) {
        rows.push({
          code: makeCode(),
          kind: kind.value,
          course_id: course.value,
          month_no: kind.value === "month" ? Number(month.value) : null,
          amount: Number(amount.value) || 0,
          days: Number(days.value) || 30,
          expires_at: expiry.value ? new Date(expiry.value + "T23:59:59").toISOString() : null
        });
      }
      c.from("payment_codes").insert(rows).then(function (r) {
        if (r.error) return say("مقدرتش أولّد: " + r.error.message, 1);
        say(n + " كود اتولّد ✓");
        draw();
      });
    }

    function copyFree() {
      if (!freeCodes.length) return say("مفيش أكواد متاحة تنسخها", 1);
      var text = freeCodes.join("\n");
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { say("اتنقلت للحافظة ✓"); }, function () { window.prompt("انسخ من هنا:", text); });
      else window.prompt("انسخ من هنا:", text);
    }

    function draw() {
      list.innerHTML = "";
      list.appendChild(U.el("p", "adm-hint", "بنجيب الأكواد…"));
      Promise.all([
        c.from("payment_codes").select("code,kind,course_id,month_no,amount,status,used_by,used_at,expires_at,created_at").order("created_at", { ascending: false }).limit(60),
        c.from("courses").select("id,title,grade")
      ]).then(function (res) {
        var r = res[0], cr = res[1];
        list.innerHTML = "";
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأكواد: " + r.error.message)); return; }
        var courses = (cr && cr.data) || [];
        var rows = r.data || [];
        freeCodes = rows.filter(function (x) { return x.status === "available"; }).map(function (x) { return x.code; });
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أكواد لسه.")); return; }
        rows.forEach(function (x) {
          var co = courses.filter(function (y) { return y.id === x.course_id; })[0];
          var card = U.el("article", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", "adm-code", x.code));
          var chips = U.el("div", "adm-chips");
          chips.appendChild(U.chip(x.status === "available" ? "متاح" : (x.status === "used" ? "مستخدم" : "ملغي"), x.status === "available" ? "ok" : (x.status === "used" ? "" : "off")));
          chips.appendChild(U.chip(Number(x.amount || 0) + " ج"));
          chips.appendChild(U.chip(co ? U.grade(co.grade) + " " + co.title : "—"));
          if (x.kind === "month") chips.appendChild(U.chip("شهر " + x.month_no));
          if (x.used_at) chips.appendChild(U.chip("اتستخدم " + U.shortDate(x.used_at)));
          head.appendChild(chips);
          card.appendChild(head);
          if (x.status === "available") {
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button("إلغاء الكود", "danger", function () {
              U.confirm({
                title: "إلغاء «" + x.code + "»",
                body: "الكود هيتشال من المتاح ومش هينفع حد يستخدمه بعد كده.",
                yesLabel: "الغي الكود",
                onYes: function () {
                  c.from("payment_codes").update({ status: "void" }).eq("code", x.code).then(function (w) {
                    if (w.error) return say("مقدرتش ألغي: " + w.error.message, 1);
                    say("الكود اتلغى"); draw();
                  });
                }
              });
            }));
            card.appendChild(acts);
          }
          list.appendChild(card);
        });
      });
    }

    c.from("courses").select("id,title,grade").order("grade").then(function (r) {
      course.appendChild(U.el("option", null, "اختار الكورس")).value = "";
      ((r && r.data) || []).forEach(function (x) {
        var o = U.el("option", null, U.grade(x.grade) + " — " + x.title);
        o.value = x.id;
        course.appendChild(o);
      });
      draw();
    });
  };
})();
