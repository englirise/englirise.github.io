/* شاشة «الأسعار والباقات» — كل حاجة بتظهر في صفحة الأسعار للطالب، من مكان واحد.
   نفس الجداول اللي الصفحة بتقراها (pricing_plans)، فاللي بيتغيّر هنا بيظهر هناك
   على طول. الحذف وراه تأكيد، وكل كتابة محدودة بالصف اللي هو فاتحه. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var KINDS = [["plan", "باقة"], ["note", "ملاحظة"]];

  function client() { return window.__sb; }

  window.ADM_SCREENS.prices = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var list = el("div", "adm-list");
    host.appendChild(el("p", "adm-hint", "كل باقة هنا بتظهر في صفحة الأسعار بنفس العنوان والسعر والمميزات. غيّر السعر أو الشارة أو رتّب الباقات، أو خبّي باقة من غير ما تمسحها."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ باقة جديدة", "", function () { sheet(null); }));
    host.appendChild(bar);

    /* صور أغلفة بطاقات الشهور — بتترفع من هنا وبتتحفظ في site_images
       (month1.cover / month2.cover / month3.cover). صفحة الكورس بتقراها. */
    var COVER_SLOTS = [
      { key: "month1.cover", label: "غلاف الشهر الأول", path: "month-cover-1.jpg", def: "assets/7-cover-1.webp" },
      { key: "month2.cover", label: "غلاف الشهر الثاني", path: "month-cover-2.jpg", def: "assets/8-cover-2.webp" },
      { key: "month3.cover", label: "غلاف الشهر الثالث", path: "month-cover-3.jpg", def: "assets/9-cover-3.webp" }
    ];
    var coverBox = el("section", "adm-card");
    coverBox.appendChild(el("strong", null, "صور أغلفة الشهور"));
    coverBox.appendChild(el("p", "adm-hint", "الصورة اللي فوق بطاقة كل شهر في صفحة الكورس. الأفضل 1200×675. لو مسحت الصورة بيرجع الغلاف الأصلي."));
    var coverGrid = el("div");
    coverGrid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px";
    coverBox.appendChild(coverGrid);
    host.appendChild(coverBox);

    /* لينكات الكورسات: لينك ثابت لكل شهر في كل صف + مسار المهارات.
       الزرار بينسخ اللينك بس — مفيش أي صلاحية بتتفتح من هنا. */
    var linkBox = el("section", "adm-card");
    linkBox.appendChild(el("strong", null, "لينكات الكورسات"));
    linkBox.appendChild(el("p", "adm-hint", "لينك جاهز لكل كورس تبعته للطلبة. اللي يفتحه يشوف اسم الكورس والسعر واللي شامل وزرار الاشتراك — من غير أي محتوى محمي."));
    var LINK_GRADES = [["g10", "أولى ثانوي"], ["g11", "تانية ثانوي"], ["g12", "تالتة ثانوي"]];
    var LINK_MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
    var linkGrid = el("div");
    linkGrid.style.cssText = "display:grid;gap:8px";
    /* الدومين ثابت مش من window.location: اللوحة بتتفتح أحيانًا من نسخة تجريبية
       أو من الجهاز، ومينفعش اللينك المنسوخ يطلع localhost. */
    var SITE = "https://englirise.github.io";
    var base = SITE + "/course/";
    function linkRow(path, label) {
      var row = el("div");
      row.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--adm-line,#23384a);border-radius:10px;padding:8px 10px";
      var t = el("span", null, label);
      t.style.cssText = "flex:1 1 180px;font-weight:700;font-size:.9rem";
      row.appendChild(t);
      var code = el("code", null, base + path + "/");
      code.style.cssText = "flex:1 1 220px;font-size:.82rem;opacity:.85;direction:ltr;text-align:left;overflow-wrap:anywhere";
      row.appendChild(code);
      row.appendChild(U.button("انسخ اللينك", "", function () {
        var url = base + path + "/";
        var done = function () { toast("اتنسخ: " + url, "ok"); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done, function () { window.prompt("انسخ اللينك:", url); });
        } else { window.prompt("انسخ اللينك:", url); }
      }));
      return row;
    }
    LINK_GRADES.forEach(function (g) {
      LINK_MONTHS.forEach(function (m, i) {
        linkGrid.appendChild(linkRow(g[0] + "m" + (i + 1), g[1] + " — " + m));
      });
    });
    linkGrid.appendChild(linkRow("skills", "مسار المهارات"));
    linkBox.appendChild(linkGrid);
    host.appendChild(linkBox);
    host.appendChild(list);

    function drawCovers() {
      coverGrid.textContent = "";
      client().from("site_images").select("key,url").in("key", COVER_SLOTS.map(function (x) { return x.key; })).then(function (r) {
        var saved = {};
        ((r && r.data) || []).forEach(function (x) { saved[x.key] = x.url; });
        COVER_SLOTS.forEach(function (it) {
          var box = el("div");
          box.style.cssText = "border:1px solid var(--adm-line,#23384a);border-radius:12px;padding:10px";
          box.appendChild(el("strong", null, it.label));
          var img = document.createElement("img");
          img.alt = "";
          /* من غير صورة محفوظة، بنعرض الغلاف الافتراضي بدل مربع مكسور. */
          img.src = saved[it.key] || it.def;
          img.style.cssText = "width:100%;height:96px;object-fit:cover;border-radius:9px;display:block;margin:8px 0;background:#0b1620";
          box.appendChild(img);
          var pick = document.createElement("label");
          pick.style.cssText = "display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--adm-line,#23384a);font-weight:700;font-size:.86rem;cursor:pointer;position:relative;overflow:hidden";
          pick.appendChild(document.createTextNode("اختار صورة"));
          var inp = document.createElement("input");
          inp.type = "file";
          inp.accept = "image/*";
          inp.style.cssText = "position:absolute;inset:0;opacity:0;cursor:pointer";
          inp.addEventListener("change", function () {
            var f = inp.files && inp.files[0];
            if (!f) return;
            var c = client();
            c.storage.from("course-covers").upload(it.path, f, { contentType: f.type || "image/jpeg", upsert: true, cacheControl: "31536000" }).then(function (u) {
              if (u.error) { toast("مش قادر أرفع الصورة: " + u.error.message, 1); return; }
              var url = c.storage.from("course-covers").getPublicUrl(it.path).data.publicUrl + "?v=" + Date.now();
              c.from("site_images").upsert({ key: it.key, url: url, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
                if (w.error) { toast("مش قادر أحفظ: " + w.error.message, 1); return; }
                toast("الصورة اتحدثت");
                drawCovers();
              });
            });
          });
          pick.appendChild(inp);
          box.appendChild(pick);
          box.appendChild(U.button("رجّع الغلاف الأصلي", "ghost", function () {
            client().from("site_images").delete().eq("key", it.key).then(function () { toast("رجعت الأصلي"); drawCovers(); });
          }));
          coverGrid.appendChild(box);
        });
      });
    }
    drawCovers();

    var rows = [];

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الأسعار…"));
      client().from("pricing_plans").select("slug,kind,title,subtitle,features,price_text,body,badge,position,published").order("position").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الأسعار: " + r.error.message)); return; }
        rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش باقات لسه.")); return; }
        rows.forEach(function (p) { list.appendChild(card(p)); });
      });
    }

    function card(p) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, p.title || p.slug));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (p.published ? "ok" : "off"), p.published ? "ظاهرة" : "مخفية"));
      chips.appendChild(el("span", "adm-chip", p.kind === "note" ? "ملاحظة" : "باقة"));
      if (p.price_text) chips.appendChild(el("span", "adm-chip", p.price_text));
      if (p.badge) chips.appendChild(el("span", "adm-chip", p.badge));
      chips.appendChild(el("span", "adm-chip", "ترتيب " + (p.position == null ? "—" : p.position)));
      head.appendChild(chips);
      box.appendChild(head);
      if (p.subtitle) box.appendChild(el("p", "adm-sub", p.subtitle));
      var feats = Array.isArray(p.features) ? p.features : [];
      if (feats.length) box.appendChild(el("p", "adm-sub", feats.length + " مميزة"));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(p); }));
      acts.appendChild(U.button(p.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("pricing_plans").update({ published: !p.published, updated_at: new Date().toISOString() }).eq("slug", p.slug).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          p.published = !p.published;
          toast(p.published ? "الباقة بقت ظاهرة" : "الباقة اتخفت");
          load();
        });
      }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف «" + (p.title || p.slug) + "»؟",
          body: "هتتشال من صفحة الأسعار خالص. لو عايز تخبيها مؤقتًا استخدم «إخفاء».",
          onYes: function () {
            client().from("pricing_plans").delete().eq("slug", p.slug).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("الباقة اتمسحت");
              load();
            });
          }
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function sheet(p) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, p ? "تحرير الباقة" : "باقة جديدة"));
      sheetEl.appendChild(el("p", "adm-sub", "السعر نص حر عشان تقدر تكتب «125 جنيه» أو «مجانًا» أو «من 230 لـ 350»."));

      var title = U.input({ value: p ? p.title || "" : "", placeholder: "اسم الباقة" });
      var sub = U.input({ value: p ? p.subtitle || "" : "", placeholder: "سطر توضيحي (اختياري)" });
      var price = U.input({ value: p ? p.price_text || "" : "", placeholder: "السعر — مثال: 125 جنيه" });
      var badge = U.input({ value: p ? p.badge || "" : "", placeholder: "شارة صغيرة — مثال: الأوفر" });
      var pos = U.input({ type: "number", value: String(p && p.position != null ? p.position : 100), min: 0, step: 10 });
      var feats = document.createElement("textarea");
      feats.className = "adm-search";
      feats.rows = 5;
      feats.placeholder = "المميزات — كل واحدة في سطر";
      feats.value = (Array.isArray(p && p.features) ? p.features : []).join("\n");
      var kind = document.createElement("select");
      kind.className = "adm-search";
      KINDS.forEach(function (k) {
        var o = document.createElement("option");
        o.value = k[0]; o.textContent = k[1];
        if ((p ? p.kind : "plan") === k[0]) o.selected = true;
        kind.appendChild(o);
      });
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = p ? !!p.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهرة في صفحة الأسعار"));

      sheetEl.appendChild(U.field("الاسم", title));
      sheetEl.appendChild(U.field("سطر توضيحي", sub));
      sheetEl.appendChild(U.field("السعر", price));
      sheetEl.appendChild(U.field("الشارة", badge));
      sheetEl.appendChild(U.field("النوع", kind));
      sheetEl.appendChild(U.field("الترتيب", pos));
      sheetEl.appendChild(U.field("المميزات", feats));
      sheetEl.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button(p ? "احفظ التعديلات" : "أضف الباقة", "go", function () { save(); }));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);

      function slugFrom(t) {
        var base = String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        return (base || "plan") + "-" + Date.now().toString(36).slice(-4);
      }

      function save() {
        var t = title.value.trim();
        if (!t) { toast("اكتب اسم الباقة", 1); return; }
        var row = {
          kind: kind.value,
          title: t,
          subtitle: sub.value.trim() || null,
          price_text: price.value.trim() || null,
          badge: badge.value.trim() || null,
          position: Number(pos.value) || 100,
          published: pub.checked,
          features: feats.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean),
          updated_at: new Date().toISOString()
        };
        var q = p
          ? client().from("pricing_plans").update(row).eq("slug", p.slug)
          : client().from("pricing_plans").insert(Object.assign({ slug: slugFrom(t) }, row));
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast(p ? "الباقة اتحدّثت" : "الباقة اتضافت");
          load();
        });
      }
    }

    load();
  };
})();
