/* فيديوهات «خطة الأسبوع» — كل أسبوع (وحدة × أسبوع) ليه فيديو قصير بيظهر أول حاجة
   في الأسبوع في صفحة الكورس. قبل كده كانت مربوطة بأسمائها في الكود (WEEK_VIDEOS)،
   ودلوقتي كريم يغيّر الفيديو من هنا: يرفع ملف جديد أو يكتب اسم ملف موجود.
   التخزين: site_images بمفاتيح weekplan.<الاسم> والقيمة اسم الملف في مخزن
   lesson-files (مثال: week-plan/g12-u1-w1.mp4). صفحة الكورس بتوقّع رابط الملف
   وقت التشغيل، فالقفل على المشتركين زي ما هو. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var SLOTS = [];
  for (var u = 1; u <= 6; u++) {
    SLOTS.push({ key: "weekplan.g12-u" + u + "-w1", label: "الوحدة " + u + " — الأسبوع الأول", def: "week-plan/g12-u" + u + "-w1.mp4" });
    SLOTS.push({ key: "weekplan.g12-u" + u + "-w2", label: "الوحدة " + u + " — الأسبوع الثاني", def: "week-plan/g12-u" + u + "-w2.mp4" });
  }
  var DEFAULTS = {};
  SLOTS.forEach(function (s) { DEFAULTS[s.key] = s.def; });

  window.ADM_SCREENS.weekplan = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "كل أسبوع في تالتة ثانوي ليه فيديو قصير بيظهر أول حاجة في الأسبوع. ارفع ملف فيديو جديد، أو اكتب اسم ملف موجود في مخزن الدروس، أو رجّع الفيديو الأصلي. الطلبة غير المشتركين مش بيقدروا يشغّلوه."));
    var list = el("div", "adm-list");
    host.appendChild(list);

    function draw() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الإعدادات…"));
      client().from("site_images").select("key,url").like("key", "weekplan.%").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب البيانات: " + r.error.message)); return; }
        var saved = {};
        (r.data || []).forEach(function (x) { saved[x.key] = x.url; });
        SLOTS.forEach(function (s) {
          var card = el("section", "adm-card");
          var head = el("div", "adm-card-head");
          head.appendChild(el("strong", null, s.label));
          var chips = el("div", "adm-chips");
          chips.appendChild(el("span", "adm-chip " + (saved[s.key] ? "ok" : "off"), saved[s.key] ? "متغيّر" : "الأصلي"));
          head.appendChild(chips);
          card.appendChild(head);

          var inp = U.input({ value: saved[s.key] || s.def, placeholder: "week-plan/g12-u1-w1.mp4" });
          card.appendChild(inp);
          card.appendChild(el("p", "adm-sub", "الأصلي: " + s.def));

          var acts = el("div", "adm-actions");
          acts.appendChild(U.button("احفظ", "", function () {
            var v = String(inp.value || "").trim();
            if (!v) { toast("اكتب اسم الملف الأول", 1); return; }
            client().from("site_images").upsert({ key: s.key, url: v, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
              if (w.error) { toast("مش قادر أحفظ: " + w.error.message, 1); return; }
              toast("اتحفظ"); draw();
            });
          }));
          var file = document.createElement("input");
          file.type = "file";
          file.accept = "video/*";
          file.style.display = "none";
          file.addEventListener("change", function () {
            var f = file.files && file.files[0];
            if (!f) return;
            var path = "week-plan/custom-" + s.key.replace("weekplan.", "") + ".mp4";
            toast("برفع الفيديو…");
            client().storage.from("lesson-files").upload(path, f, { contentType: f.type || "video/mp4", upsert: true }).then(function (up) {
              if (up.error) { toast("مش قادر أرفع: " + up.error.message, 1); return; }
              client().from("site_images").upsert({ key: s.key, url: path, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
                if (w.error) { toast("مش قادر أحفظ: " + w.error.message, 1); return; }
                toast("الفيديو اترفع واتربط"); draw();
              });
            });
          });
          acts.appendChild(U.button("ارفع فيديو", "ghost", function () { file.click(); }));
          acts.appendChild(U.button("رجّع الأصلي", "ghost", function () {
            client().from("site_images").delete().eq("key", s.key).then(function () { toast("رجع الأصلي"); draw(); });
          }));
          card.appendChild(acts);
          card.appendChild(file);
          list.appendChild(card);
        });
      });
    }
    draw();
  };
})();
