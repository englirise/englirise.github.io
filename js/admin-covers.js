/* شاشة صور الكورسات — صورة كل كورس اللي بتظهر على البطاقة في الرئيسية. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;
  var W = 1200, H = 675, MAX = 8 * 1024 * 1024;
  /* مهارات اللغة كورس في نفس الجدول (grade = skills)، فغلافه بيتظبط من هنا
     زي أي كورس تاني — مصدر واحد للصور، مش شاشة تانية. */
  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"], ["skills", "مهارات اللغة"]];

  function crop(file, cb) {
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
        cv.toBlob(function (b) { b ? cb(b) : cb(null, new Error("toBlob")); }, "image/jpeg", 0.86);
      } catch (e) {
        if (url) URL.revokeObjectURL(url);
        cb(null, e);
      }
    };
    im.onerror = function () { if (url) URL.revokeObjectURL(url); cb(null, new Error("decode")); };
    im.src = url;
  }

  window.ADM_SCREENS.covers = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "صورة الكورس هي اللي بتظهر على بطاقته في الصفحة الرئيسية، وتقدر تغيّرها في أي وقت. أفضل مقاس 1200×675 (16:9) — الصورة بتتقص من نصّها أوتوماتيك، وأقصى حجم 8 ميجا."));
    var list = U.el("div", "adm-list");
    host.appendChild(list);

    c.from("courses").select("id,title,grade,cover_url").order("grade").then(function (r) {
      list.innerHTML = "";
      if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الكورسات: " + r.error.message)); return; }
      var courses = r.data || [];
      GRADES.forEach(function (g) {
        var course = courses.filter(function (x) { return x.grade === g[0]; })[0];
        if (!course) return;
        var card = U.el("article", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, course.title === g[1] ? g[1] : g[1] + " — " + course.title));
        var chips = U.el("div", "adm-chips");
        chips.appendChild(U.chip(course.cover_url ? "فيه صورة" : "مفيش صورة", course.cover_url ? "ok" : "off"));
        head.appendChild(chips);
        card.appendChild(head);

        var prev = U.el("div", "adm-cover");
        var img = document.createElement("img");
        img.alt = "";
        var empty = U.el("span", "adm-cover-empty", "مفيش صورة — البطاقة بشكلها الحالي");
        prev.appendChild(img);
        prev.appendChild(empty);
        function paint(url) {
          if (url) { img.src = url; img.style.display = "block"; empty.style.display = "none"; }
          else { img.removeAttribute("src"); img.style.display = "none"; empty.style.display = "block"; }
        }
        paint(course.cover_url);
        card.appendChild(prev);

        var picker = U.fileField({ accept: "image/*", label: "اختار صورة (المقاس المطلوب: 1200×675 بكسل — بتتقص تلقائيًا للنسبة دي)" });
        card.appendChild(picker.wrap);

        var acts = U.el("div", "adm-actions");
        acts.appendChild(U.button("حفظ الصورة", "go", function () {
          var f = picker.input.files && picker.input.files[0];
          if (!f) return say("اختار صورة من جهازك الأول", 1);
          if (f.size > MAX) return say("الصورة كبيرة — لازم أقل من 8 ميجا", 1);
          if (f.type && f.type.indexOf("image/") !== 0) return say("ده مش ملف صورة", 1);
          say("بنجهّز الصورة…");
          crop(f, function (blob, err) {
            if (err || !blob) return say("مقدرتش أقرا الصورة دي — جرّب JPG أو PNG", 1);
            var path = course.grade + ".jpg";
            c.storage.from("course-covers").upload(path, blob, { contentType: "image/jpeg", upsert: true }).then(function (u) {
              if (u.error) return say("الرفع مقدرش يكمل: " + u.error.message, 1);
              var url = c.storage.from("course-covers").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
              c.from("courses").update({ cover_url: url }).eq("id", course.id).then(function (w) {
                if (w.error) return say("مقدرتش أحفظ: " + w.error.message, 1);
                course.cover_url = url;
                paint(url);
                chips.firstChild.textContent = "فيه صورة";
                chips.firstChild.className = "adm-chip ok";
                picker.reset();
                say("الصورة اتحفظت — هتظهر على بطاقة " + g[1] + " ✓");
              });
            });
          });
        }));
        acts.appendChild(U.button("شيل الصورة", "danger", function () {
          U.confirm({
            title: "شيل صورة " + g[1] + "؟",
            body: "البطاقة هترجع لشكلها الافتراضي في الرئيسية.",
            yesLabel: "شيل الصورة",
            onYes: function () {
              c.from("courses").update({ cover_url: null }).eq("id", course.id).then(function (w) {
                if (w.error) return say("مقدرتش أشيلها: " + w.error.message, 1);
                course.cover_url = null;
                paint(null);
                chips.firstChild.textContent = "مفيش صورة";
                chips.firstChild.className = "adm-chip off";
                c.storage.from("course-covers").remove([course.grade + ".jpg"]);
                say("الصورة اتشالت");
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
