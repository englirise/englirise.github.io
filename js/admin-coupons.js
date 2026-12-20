/* شاشة «كوبونات الخصم»: كريم يعمل كود بنسبة أو مبلغ، بتاريخ انتهاء وحد أقصى
   للاستخدام. الطالب بيكتبه في صفحة الفاتورة، والتحقق النهائي على السيرفر. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.coupons = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint",
      "الكوبون: كود بنسبة أو مبلغ ثابت، مع تاريخ انتهاء وحد أقصى للاستخدام. الطالب بيكتبه في صفحة الفاتورة والخصم بيتحسب ويتخزن على الفاتورة."));

    /* فورم الإنشاء */
    var form = el("div", "adm-card");
    form.style.cssText = "display:block;padding:14px";
    form.appendChild(el("strong", null, "كوبون جديد"));
    var row = el("div", "");
    row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 0";
    function inp(type, ph, w) {
      var i = document.createElement("input");
      i.type = type; i.placeholder = ph; i.className = "adm-input";
      i.style.cssText = "width:auto;min-width:" + (w || 120) + "px;min-height:38px;padding:6px 10px;font-size:13px";
      return i;
    }
    var fCode = inp("text", "الكود (مثال: EID50)", 150);
    var fKind = document.createElement("select");
    fKind.className = "adm-input";
    fKind.style.cssText = "width:auto;min-height:38px;padding:6px 10px;font-size:13px";
    [["percent", "نسبة %"], ["amount", "مبلغ ثابت"]].forEach(function (o) {
      var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; fKind.appendChild(op);
    });
    var fVal = inp("number", "القيمة", 90);
    var fExp = inp("date", "", 140);
    var fMax = inp("number", "أقصى استخدام", 120);
    [fCode, fKind, fVal, fExp, fMax].forEach(function (x) { row.appendChild(x); });
    var addBtn = U.button("أضف الكوبون", "go", save);
    addBtn.style.cssText = "width:auto;min-height:38px;padding:6px 16px;font-size:13px";
    row.appendChild(addBtn);
    form.appendChild(row);
    var msg = el("p", "adm-hint", "");
    form.appendChild(msg);
    host.appendChild(form);

    var list = el("div", "adm-list");
    host.appendChild(list);

    function save() {
      var code = (fCode.value || "").trim().toUpperCase();
      var val = Number(fVal.value || 0);
      if (!code) { msg.textContent = "اكتب الكود الأول"; return; }
      if (!(val > 0)) { msg.textContent = "القيمة لازم تكون أكبر من صفر"; return; }
      if (fKind.value === "percent" && val > 100) { msg.textContent = "النسبة لازم تكون 100 أو أقل"; return; }
      var payload = {
        code: code, kind: fKind.value, value: val,
        expires_at: fExp.value ? (fExp.value + "T23:59:59") : null,
        max_uses: fMax.value ? Number(fMax.value) : null,
        active: true
      };
      client().from("coupons").upsert(payload, { onConflict: "code" }).then(function (r) {
        if (r.error) { msg.textContent = "مش قادر: " + r.error.message; return; }
        msg.textContent = "اتضاف ✓";
        fCode.value = ""; fVal.value = ""; fExp.value = ""; fMax.value = "";
        load();
      });
    }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الكوبونات…"));
      client().from("coupons").select("code,kind,value,expires_at,max_uses,used,active,created_at").order("created_at", { ascending: false }).limit(200).then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر: " + r.error.message)); return; }
        var rows = r.data || [];
        list.textContent = "";
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش كوبونات لسه.")); return; }
        var wrap = el("div", "adm-card");
        wrap.style.cssText = "display:block;padding:10px 14px";
        var head = el("div", "adm-card-head");
        head.style.cssText = "display:flex;align-items:center;gap:8px;margin:0 0 4px";
        head.appendChild(el("strong", null, rows.length + " كوبون"));
        wrap.appendChild(head);
        rows.forEach(function (c) {
          var row = el("div", "");
          row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--adm-edge)";
          row.appendChild(el("b", null, c.code));
          row.appendChild(U.chip(c.kind === "percent" ? (c.value + "%") : (c.value + " جنيه"), "ok"));
          row.appendChild(el("span", "adm-sub", "استُخدم " + (c.used || 0) + (c.max_uses ? " / " + c.max_uses : "")));
          if (c.expires_at) row.appendChild(el("span", "adm-sub", "ينتهي " + U.shortDate(c.expires_at)));
          row.appendChild(U.chip(c.active ? "شغال" : "موقوف", c.active ? "ok" : "bad"));
          var t = U.button(c.active ? "وقّف" : "شغّل", "ghost", function () {
            client().from("coupons").update({ active: !c.active }).eq("code", c.code).then(function () { load(); });
          });
          t.style.cssText = "width:auto;min-height:32px;padding:4px 12px;font-size:12px";
          row.appendChild(t);
          wrap.appendChild(row);
        });
        list.appendChild(wrap);
      });
    }

    load();
  };
})();
