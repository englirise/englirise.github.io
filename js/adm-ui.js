/* أدوات مشتركة لشاشات لوحة التحكم المستقلة: عناصر، توست، شيت تأكيد، شارات. */
(function () {
  "use strict";
  var GRADE = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات" };
  var U = {};

  U.grade = function (g) { return GRADE[g] || g || ""; };
  U.el = function (t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  U.shortDate = function (ts) { try { return new Date(ts).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); } catch (e) { return ""; } };

  U.chip = function (text, kind) {
    return U.el("span", "adm-chip" + (kind ? " " + kind : ""), text);
  };

  U.toastHost = function (host) {
    var t = U.el("div", "adm-toast");
    host.appendChild(t);
    return function (text, bad) {
      t.textContent = text;
      t.className = "adm-toast show" + (bad ? " bad" : " ok");
      clearTimeout(U.toastHost._t);
      U.toastHost._t = setTimeout(function () { t.className = "adm-toast"; }, 3200);
    };
  };

  U.confirm = function (opts) {
    var back = U.el("div", "adm-sheet-back");
    var sheet = U.el("div", "adm-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.appendChild(U.el("h3", null, opts.title || "متأكد؟"));
    if (opts.body) sheet.appendChild(U.el("p", null, opts.body));
    var row = U.el("div", "adm-sheet-actions");
    var no = U.el("button", "adm-btn ghost", opts.cancelLabel || "إلغاء");
    var yes = U.el("button", "adm-btn " + (opts.danger === false ? "" : "danger"), opts.yesLabel || "احذف نهائيًا");
    no.type = "button"; yes.type = "button";
    no.addEventListener("click", function () { back.remove(); });
    yes.addEventListener("click", function () { back.remove(); if (opts.onYes) opts.onYes(); });
    row.appendChild(no); row.appendChild(yes);
    sheet.appendChild(row);
    back.appendChild(sheet);
    back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
    document.body.appendChild(back);
    return back;
  };

  U.field = function (label, input) {
    var wrap = U.el("label", "adm-field");
    wrap.appendChild(U.el("span", "adm-label", label));
    wrap.appendChild(input);
    return wrap;
  };

  U.input = function (opts) {
    opts = opts || {};
    var i = document.createElement(opts.tag || "input");
    i.className = opts.className || "adm-search";
    if (opts.type) i.type = opts.type;
    if (opts.value != null) i.value = opts.value;
    if (opts.placeholder) i.placeholder = opts.placeholder;
    if (opts.min != null) i.min = opts.min;
    if (opts.max != null) i.max = opts.max;
    if (opts.step != null) i.step = opts.step;
    return i;
  };

  U.button = function (text, kind, onclick) {
    var b = U.el("button", "adm-btn" + (kind ? " " + kind : ""), text);
    b.type = "button";
    if (onclick) b.addEventListener("click", onclick);
    return b;
  };

  /* حقل ملف بشكل عربي مصمم: زرار «اختار صورة» + اسم الملف. الإدخال الأصلي مخفي بصريًا
     لكنه موجود (مش display:none) عشان الكيبورد والـscreen readers يشتغلوا. */
  U.fileField = function (opts) {
    opts = opts || {};
    var wrap = U.el("div", "adm-filewrap");
    var input = document.createElement("input");
    input.type = "file";
    input.className = "adm-sr";
    if (opts.accept) input.accept = opts.accept;
    var btn = U.button(opts.label || "اختار صورة", "ghost", function () { input.click(); });
    var name = U.el("span", "adm-file-name", opts.empty || "مفيش صورة مختارة");
    input.addEventListener("change", function () {
      var f = input.files && input.files[0];
      name.textContent = f ? f.name : (opts.empty || "مفيش صورة مختارة");
      name.classList.toggle("has", !!f);
    });
    wrap.appendChild(input);
    wrap.appendChild(btn);
    wrap.appendChild(name);
    return {
      wrap: wrap, input: input, button: btn,
      reset: function () { input.value = ""; name.textContent = opts.empty || "مفيش صورة مختارة"; name.classList.remove("has"); }
    };
  };

  window.ADM_UI = U;
  window.ADM_SCREENS = window.ADM_SCREENS || {};
})();
