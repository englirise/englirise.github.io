/* تاب «الفواتير»: كل فاتورة اتبعتت من الطلبة، مع تفعيل أو رفض بكود الفاتورة.
   التفعيل بيدي الشهر للطالب وبيقفل الفاتورة ويسجل مين فعّل وامتى — كله من الدالة
   invoice_activate اللي بتتأكد إن اللي بينادي أدمن. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  var MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
  var STATE = {
    awaiting: ["بانتظار المراجعة", "off"],
    activated: ["متفعّلة", "on"],
    rejected: ["مرفوضة", "off"],
    draft: ["مسودة", "muted"]
  };

  window.ADM_SCREENS.invoices = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "كل فاتورة بعتها طالب بتحوّل يدوي على فودافون كاش. راجع رقم العملية، وبعدها «تفعيل» بيفتح الشهر على حسابه — أو «رفض» بسبب واضح."));

    /* اسم صاحب المحفظة: خانة واحدة في الإعدادات، بتظهر في الفاتورة للطالب. */
    var setBox = U.el("section", "adm-card");
    setBox.appendChild(U.el("strong", null, "بيانات التحويل"));
    var nameInp = U.input({ type: "text", placeholder: "اسم صاحب محفظة فودافون كاش" });
    var numInp = U.input({ type: "text", placeholder: "رقم المحفظة" });
    var grid = U.el("div", "adm-form-grid");
    grid.appendChild(U.field("اسم صاحب المحفظة", nameInp));
    grid.appendChild(U.field("رقم المحفظة", numInp));
    setBox.appendChild(grid);
    var acts = U.el("div", "adm-actions");
    acts.appendChild(U.button("حفظ بيانات التحويل", "go", function () {
      var payload = [
        { key: "pay_wallet_name", value: JSON.stringify(nameInp.value || "") },
        { key: "pay_wallet_number", value: JSON.stringify(numInp.value || "") }
      ];
      Promise.all(payload.map(function (p) {
        return c.from("app_settings").upsert(p, { onConflict: "key" });
      })).then(function (rs) {
        var bad = rs.filter(function (r) { return r && r.error; })[0];
        say(bad ? ("مش حصل حفظ: " + bad.error.message) : "اتحفظت بيانات التحويل.", bad ? 1 : "ok");
      });
    }));
    setBox.appendChild(acts);
    host.appendChild(setBox);

    var list = U.el("div", "adm-list");
    host.appendChild(list);
    var filter = U.input({ tag: "select" });
    [["awaiting", "بانتظار المراجعة"], ["activated", "متفعّلة"], ["rejected", "مرفوضة"], ["all", "الكل"]].forEach(function (o) {
      var op = U.el("option", null, o[1]); op.value = o[0]; filter.appendChild(op);
    });
    var bar = U.el("div", "adm-bar");
    bar.appendChild(filter);
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);
    filter.onchange = load;

    function load() {
      var st = filter.value;
      var q = c.from("invoices").select("code,user_id,course_id,month_no,amount_text,status,payer_ref,method,submitted_at,reviewed_at,reject_reason").order("created_at", { ascending: false }).limit(100);
      if (st !== "all") q = q.eq("status", st);
      list.textContent = "بنجيب الفواتير…";
      q.then(function (r) {
        if (r.error) { list.textContent = "مش قادر أجيب الفواتير: " + r.error.message; return; }
        var rows = r.data || [];
        list.textContent = "";
        /* الإعدادات: الاسم والرقم */
        c.from("app_settings").select("key,value").in("key", ["pay_wallet_name", "pay_wallet_number"]).then(function (s) {
          var m = {};
          ((s && s.data) || []).forEach(function (x) { m[x.key] = x.value; });
          if (document.activeElement !== nameInp) nameInp.value = m.pay_wallet_name || "";
          if (document.activeElement !== numInp) numInp.value = m.pay_wallet_number || "";
        });
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش فواتير في القسم ده.")); return; }
        var ids = rows.map(function (x) { return x.user_id; }).filter(Boolean);
        var courseIds = rows.map(function (x) { return x.course_id; }).filter(Boolean);
        Promise.all([
          ids.length ? c.from("profiles").select("id,full_name,grade,contact_email").in("id", ids) : Promise.resolve({ data: [] }),
          courseIds.length ? c.from("courses").select("id,title,grade").in("id", courseIds) : Promise.resolve({ data: [] })
        ]).then(function (res) {
          var people = {}, courses = {};
          ((res[0] && res[0].data) || []).forEach(function (p) { people[p.id] = p; });
          ((res[1] && res[1].data) || []).forEach(function (x) { courses[x.id] = x; });
          rows.forEach(function (row) { list.appendChild(draw(row, people[row.user_id] || {}, courses[row.course_id] || {})); });
        });
      });
    }

    function draw(row, p, course) {
      var box = U.el("div", "adm-card");
      var head = U.el("div", "adm-row-head");
      head.appendChild(U.el("strong", null, row.code));
      head.appendChild(U.chip(STATE[row.status] ? STATE[row.status][0] : row.status, STATE[row.status] ? STATE[row.status][1] : "muted"));
      box.appendChild(head);
      var lines = [
        "الطالب: " + (p.full_name || "—") + (p.contact_email ? " · " + p.contact_email : "") + (p.grade ? " · " + p.grade : ""),
        "الكورس: " + (course.title || "—") + " — " + (MONTHS[row.month_no - 1] || row.month_no),
        "المبلغ: " + (row.amount_text || "—"),
        "رقم العملية: " + (row.payer_ref || "—"),
        "اتبعتت: " + (row.submitted_at ? new Date(row.submitted_at).toLocaleString("ar-EG") : "—")
      ];
      if (row.reviewed_at) lines.push("ات راجعها: " + new Date(row.reviewed_at).toLocaleString("ar-EG"));
      if (row.reject_reason) lines.push("سبب الرفض: " + row.reject_reason);
      lines.forEach(function (t) { box.appendChild(U.el("p", "adm-sub", t)); });
      if (row.status !== "activated") {
        var acts = U.el("div", "adm-actions");
        var days = U.input({ type: "number", min: "1", max: "365", value: "30" });
        days.style.maxWidth = "110px";
        acts.appendChild(U.field("أيام", days));
        acts.appendChild(U.button("تفعيل", "go", function () {
          if (!confirm("تفعيل الفاتورة " + row.code + " وفتح الشهر للطالب؟")) return;
          c.rpc("invoice_activate", { p_code: row.code, p_days: Number(days.value) || 30 }).then(function (r) {
            var d = r && r.data;
            if (r && r.error) { say("مش حصل تفعيل: " + r.error.message, 1); return; }
            if (!d || !d.ok) { say("مش حصل تفعيل: " + (d && d.error), 1); return; }
            say("اتفعّلت " + row.code, "ok"); load();
          });
        }));
        acts.appendChild(U.button("رفض", "ghost", function () {
          var why = prompt("سبب الرفض (هيظهر للطالب):");
          if (!why || !why.trim()) return;
          c.rpc("invoice_reject", { p_code: row.code, p_reason: why.trim() }).then(function (r) {
            var d = r && r.data;
            if (r && r.error) { say("مش حصل رفض: " + r.error.message, 1); return; }
            if (!d || !d.ok) { say("مش حصل رفض: " + (d && d.error), 1); return; }
            say("اترفضت " + row.code, "ok"); load();
          });
        }));
        box.appendChild(acts);
      }
      return box;
    }

    load();
  };
})();
