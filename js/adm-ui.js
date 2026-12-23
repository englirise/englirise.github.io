/* أدوات مشتركة لشاشات لوحة التحكم المستقلة: عناصر، توست، شيت تأكيد، شارات. */
(function () {
  "use strict";
  var GRADE = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات" };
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

  /* حقل صورة موحّد: بيقول المقاس المطلوب، ولو الصورة اللي اترفعت بنسبة
     مختلفة بيحذّر بالمقاس اللي اختاره والمقاس المطلوب قبل الحفظ. */
  U.imageField = function (opts) {
    var o = opts || {};
    var wrap = U.el("div");
    var lab = U.el("label", "adm-sub", o.label || "صورة");
    wrap.appendChild(lab);
    var need = (o.w && o.h) ? (o.w + "×" + o.h) : "";
    var hint = U.el("p", "adm-hint", need ? ("المقاس المطلوب: " + need + " بكسل" + (o.note ? " — " + o.note : "")) : (o.note || ""));
    wrap.appendChild(hint);
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.style.cssText = "display:block;margin:8px 0";
    wrap.appendChild(inp);
    var warn = U.el("p", "adm-hint bad");
    warn.style.display = "none";
    wrap.appendChild(warn);
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      if (o.maxMB && f.size > o.maxMB * 1024 * 1024) {
        warn.style.display = "";
        warn.textContent = "الصورة " + (Math.round(f.size / 1024 / 10) / 100) + " ميجا — الحد " + o.maxMB + " ميجا.";
        return;
      }
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () {
        var got = img.naturalWidth + "×" + img.naturalHeight;
        var off = false;
        if (o.w && o.h) {
          var want = o.w / o.h, have = img.naturalWidth / img.naturalHeight;
          off = Math.abs(have - want) / want > 0.06;
        }
        if (off) {
          warn.style.display = "";
          warn.textContent = "تنبيه: مقاس الصورة اللي اخترتها " + got + " والمطلوب " + need + " — هتتقص تلقائيًا، الأفضل ترفع بالمقاس المطلوب.";
        } else {
          warn.style.display = "none";
        }
        if (o.onPick) o.onPick(f, { w: img.naturalWidth, h: img.naturalHeight, mismatch: off });
      };
      img.src = url;
    });
    wrap.input = inp;
    return wrap;
  };

  window.ADM_UI = U;
  window.ADM_SCREENS = window.ADM_SCREENS || {};
})();
