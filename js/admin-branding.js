/* صور الموقع — البانر وصورة المستر في الصفحة الرئيسية.
   المستر بيختار صورة من جهازه، بنقصها على المقاس الصح، بنرفعها على
   course-covers بنفس الاسم كل مرة (استبدال مش تراكم)، وبنسجّل رابطها في
   جدول site_images عشان الصفحة الرئيسية تقراه. لو مفيش صورة مرفوعة، الصفحة
   بتستخدم الصورة الأصلية اللي في الريبو زي ما هي. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  /* سلوتس الصور: كل سلوت ليه مفتاحه واسم ملفه الثابت على الستوريج.
     البانر اتشال من الصفحة الرئيسية (2026-12-17) فالكارت بتاعه اتشال.
     عايز تضيف سلوت جديد؟ زوّد سطر هنا، وحُط قرايته في js/course-cover.js. */
  var ITEMS = [
    { key: "teacher", label: "صورة المستر", w: 600, h: 600, path: "site-teacher.jpg",
      fallback: "hero-photo.webp",
      hint: "الصورة الدائرية في أول الصفحة الرئيسية. أفضل مقاس مربّع 600×600 (الوش في النص)." },
    { key: "logo", label: "اللوجو (EK)", w: 512, h: 512, path: "site-logo.png", raw: true,
      fallback: "ek-logo.webp",
      hint: "اللوجو الصغير اللي في شريط الصفحات. الأفضل صورة مربّعة بخلفية شفافة (PNG) 512×512. بيتحفظ زي ما هو من غير قص." },
  ];
  var MAX = 8 * 1024 * 1024;

  function crop(file, W, H, cb) {
    var url = null;
    try { url = URL.createObjectURL(file); } catch (e) { return cb(null, e); }
    var im = new Image();
    im.onload = function () {
      try {
        var cv = document.createElement("canvas");
        cv.width = W; cv.height = H;
        var ctx = cv.getContext("2d");
        var scale = Math.max(W / im.naturalWidth, H / im.naturalHeight);
        var w = im.naturalWidth * scale, h = im.naturalHeight * scale;
        ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
        if (url) URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? cb(b) : cb(null, new Error("toBlob")); }, "image/jpeg", 0.88);
      } catch (e) {
        if (url) URL.revokeObjectURL(url);
        cb(null, e);
      }
    };
    im.onerror = function () { if (url) URL.revokeObjectURL(url); cb(null, new Error("decode")); };
    im.src = url;
  }

  window.ADM_SCREENS.branding = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "الصور دي هي اللي بتظهر لكل زائر في الصفحة الرئيسية. اللي ترفعه بيحل محل الصورة الأصلية، ولو مسحته الصفحة بترجع للأصلية لوحدها."));
    var list = U.el("div", "adm-list");
    host.appendChild(list);

    c.from("site_images").select("key,url").then(function (r) {
      var rows = (r && r.data) || {};
      var byKey = {};
      rows.forEach(function (x) { byKey[x.key] = x.url; });
      list.innerHTML = "";

      ITEMS.forEach(function (it) {
        var card = U.el("article", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, it.label));
        var chips = U.el("div", "adm-chips");
        var chip = U.chip(byKey[it.key] ? "مرفوعة" : "الأصلية", byKey[it.key] ? "ok" : "off");
        chips.appendChild(chip);
        head.appendChild(chips);
        card.appendChild(head);

        var prev = U.el("div", "adm-cover");
        prev.style.aspectRatio = it.w + " / " + it.h;
        prev.style.maxWidth = (it.w >= it.h ? "520px" : "300px");
        prev.style.width = "100%";
        var img = document.createElement("img");
        img.alt = "";
        var empty = U.el("span", "adm-cover-empty", "الصورة الأصلية");
        prev.appendChild(img);
        prev.appendChild(empty);
        /* الكادر كان بيفضل فاضي (أسود) لو مفيش صورة مرفوعة، فكريم يفتكر الموقع
           بايظ. دلوقتي بيعرض الصورة الأصلية اللي في الريبو نفسها — اللي الزوار
           شايفينها فعلاً — وشارة صغيرة تقول إن دي الأصلية. */
        empty.style.position = "absolute";
        empty.style.bottom = "8px";
        empty.style.insetInlineStart = "8px";
        empty.style.background = "rgba(4,12,20,.62)";
        empty.style.color = "#fff";
        empty.style.padding = "2px 9px";
        empty.style.borderRadius = "999px";
        empty.style.fontSize = "11.5px";
        empty.style.fontWeight = "800";
        empty.style.display = "block";
        function paint(url) {
          if (url) {
            img.src = url;
            img.style.display = "block";
            img.style.opacity = "1";
            empty.style.display = "none";
            return;
          }
          img.src = it.fallback || "";
          img.style.display = it.fallback ? "block" : "none";
          img.style.opacity = ".92";
          empty.style.display = "block";
        }
        paint(byKey[it.key]);
        card.appendChild(prev);
        card.appendChild(U.el("p", "adm-hint", it.hint));

        var picker = U.fileField({ accept: "image/*", label: "اختار صورة (المقاس المطلوب: " + it.w + "×" + it.h + ")" });
        card.appendChild(picker.wrap);

        var acts = U.el("div", "adm-actions");
        acts.appendChild(U.button("حفظ الصورة", "go", function () {
          var f = picker.input.files && picker.input.files[0];
          if (!f) return say("اختار صورة من جهازك الأول", 1);
          if (f.size > MAX) return say("الصورة كبيرة — لازم أقل من 8 ميجا", 1);
          if (f.type && f.type.indexOf("image/") !== 0) return say("ده مش ملف صورة", 1);
          say("بنجهّز الصورة…");
          if (it.raw) {
            var type = (f.type && f.type.indexOf("image/") === 0) ? f.type : "image/png";
            c.storage.from("course-covers").upload(it.path, f, { contentType: type, upsert: true, cacheControl: "31536000" }).then(function (u) {
              if (u.error) return say("الرفع مقدرش يكمل: " + u.error.message, 1);
              var url = c.storage.from("course-covers").getPublicUrl(it.path).data.publicUrl + "?v=" + Date.now();
              c.from("site_images").upsert({ key: it.key, url: url, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
                if (w.error) return say("مقدرتش أحفظ: " + w.error.message, 1);
                byKey[it.key] = url;
                paint(url);
                chip.textContent = "مرفوعة";
                chip.className = "adm-chip ok";
                picker.reset();
                say("اللوجو اتحدّث — هيظهر في الصفحات على طول ✓");
              });
            });
            return;
          }
          crop(f, it.w, it.h, function (blob, err) {
            if (err || !blob) return say("مقدرتش أقرا الصورة دي — جرّب JPG أو PNG", 1);
            /* كاش سنة للصورة: الرابط بياخد ?v= جديد مع كل رفعة، فالمتصفح
               بيحتفظ بالصورة ومش بيرجع يطلبها من سوبابيز غير لو الصورة اتغيرت. */
            c.storage.from("course-covers").upload(it.path, blob, { contentType: "image/jpeg", upsert: true, cacheControl: "31536000" }).then(function (u) {
              if (u.error) return say("الرفع مقدرش يكمل: " + u.error.message, 1);
              /* الرقم اللي في الآخر بيتغير وقت الرفع بس — مش مع كل فتح صفحة */
              var url = c.storage.from("course-covers").getPublicUrl(it.path).data.publicUrl + "?v=" + Date.now();
              c.from("site_images").upsert({ key: it.key, url: url, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
                if (w.error) return say("مقدرتش أحفظ: " + w.error.message, 1);
                byKey[it.key] = url;
                paint(url);
                chip.textContent = "مرفوعة";
                chip.className = "adm-chip ok";
                picker.reset();
                say("اتحفظت — هتظهر في الرئيسية على طول ✓");
              });
            });
          });
        }));
        acts.appendChild(U.button("رجّع الأصلية", "danger", function () {
          U.confirm({
            title: "ترجّع الصورة الأصلية؟",
            body: "الصورة اللي رفعتها هتتشال، والصفحة هتستخدم الأصلية اللي في الريبو.",
            yesLabel: "رجّع الأصلية",
            onYes: function () {
              c.from("site_images").delete().eq("key", it.key).then(function (w) {
                if (w.error) return say("مقدرتش أشيلها: " + w.error.message, 1);
                c.storage.from("course-covers").remove([it.path]);
                delete byKey[it.key];
                paint(null);
                chip.textContent = "الأصلية";
                chip.className = "adm-chip off";
                say("رجعت للأصلية");
              });
            }
          });
        }));
        card.appendChild(acts);
        list.appendChild(card);
      });
    });
  };
})();
