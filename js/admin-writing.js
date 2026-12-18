/* شاشة «نماذج الكتابة» — تحرير جدول writing_models اللي صفحة writing.html بتقراه.
   إضافة/تعديل/ترتيب/إخفاء، مع السؤال والنموذج والنصائح وأقسام المصحح. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [["", "كل الصفوف"], ["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];
  var KINDS = [["email", "إيميل"], ["paragraph", "فقرة"], ["story", "قصة"], ["letter", "خطاب"], ["article", "مقال"], ["other", "تاني"]];

  function client() { return window.__sb; }

  window.ADM_SCREENS.writing = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var list = el("div", "adm-list");
    host.appendChild(el("p", "adm-hint", "نماذج الكتابة اللي الطالب بيشوفها في صفحة الكتابة: السؤال، النموذج، النصائح، وملاحظات المصحح. الترتيب هنا هو ترتيب ظهورها."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ نموذج جديد", "", function () { sheet(null); }));
    host.appendChild(bar);
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب النماذج…"));
      client().from("writing_models").select("slug,title,grade,kind,prompt,model,words,marker,tips,position,published").order("position").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب النماذج: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش نماذج لسه.")); return; }
        rows.forEach(function (w) { list.appendChild(card(w)); });
      });
    }

    function kindLabel(k) {
      var f = KINDS.filter(function (x) { return x[0] === k; })[0];
      return f ? f[1] : (k || "—");
    }

    function card(w) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, w.title || w.slug));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (w.published ? "ok" : "off"), w.published ? "ظاهر" : "مخفي"));
      chips.appendChild(el("span", "adm-chip", kindLabel(w.kind)));
      var gr = GRADES.filter(function (x) { return x[0] === (w.grade || ""); })[0];
      chips.appendChild(el("span", "adm-chip", gr ? gr[1] : (w.grade || "كل الصفوف")));
      if (w.words) chips.appendChild(el("span", "adm-chip", w.words + " كلمة"));
      chips.appendChild(el("span", "adm-chip", "ترتيب " + (w.position == null ? "—" : w.position)));
      head.appendChild(chips);
      box.appendChild(head);
      if (w.prompt) box.appendChild(el("p", "adm-sub", String(w.prompt).slice(0, 120)));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(w); }));
      acts.appendChild(U.button(w.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("writing_models").update({ published: !w.published, updated_at: new Date().toISOString() }).eq("slug", w.slug).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          w.published = !w.published;
          toast(w.published ? "النموذج بقى ظاهر" : "النموذج اتخفي");
          load();
        });
      }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف «" + (w.title || w.slug) + "»؟",
          body: "هيتشال من صفحة الكتابة نهائي. لو عايز تخبيه مؤقتًا استخدم «إخفاء».",
          onYes: function () {
            client().from("writing_models").delete().eq("slug", w.slug).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("النموذج اتمسح");
              load();
            });
          }
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function sheet(w) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, w ? "تحرير النموذج" : "نموذج جديد"));

      var title = U.input({ value: w ? w.title || "" : "", placeholder: "اسم النموذج (مثال: إيميل غير رسمي لصاحبك)" });
      var slug = U.input({ value: w ? w.slug : "", placeholder: "المعرّف بالإنجليزي (informal-email)" });
      slug.dir = "ltr";
      if (w) slug.disabled = true;
      var kind = document.createElement("select");
      kind.className = "adm-search";
      KINDS.forEach(function (k) { var o = document.createElement("option"); o.value = k[0]; o.textContent = k[1]; kind.appendChild(o); });
      kind.value = w ? (w.kind || "other") : "email";
      var grade = document.createElement("select");
      grade.className = "adm-search";
      GRADES.forEach(function (x) { var o = document.createElement("option"); o.value = x[0]; o.textContent = x[1]; grade.appendChild(o); });
      grade.value = w ? (w.grade || "") : "";
      var words = U.input({ type: "number", value: w && w.words ? String(w.words) : "", placeholder: "عدد الكلمات المطلوب" });
      var pos = U.input({ type: "number", value: w && w.position != null ? String(w.position) : "100", placeholder: "الترتيب" });
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = w ? !!w.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهر للطلبة"));

      var prompt = document.createElement("textarea");
      prompt.className = "adm-search"; prompt.rows = 3;
      prompt.placeholder = "السؤال اللي الطالب بيجاوب عليه";
      prompt.value = w ? w.prompt || "" : "";
      var model = document.createElement("textarea");
      model.className = "adm-search"; model.rows = 6;
      model.placeholder = "النموذج الكامل";
      model.value = w ? w.model || "" : "";
      var tips = document.createElement("textarea");
      tips.className = "adm-search"; tips.rows = 3;
      tips.placeholder = "نصيحة في كل سطر";
      tips.value = w && Array.isArray(w.tips) ? w.tips.join("\n") : "";

      sheetEl.appendChild(U.field("الاسم", title));
      sheetEl.appendChild(U.field("المعرّف", slug));
      sheetEl.appendChild(U.field("النوع", kind));
      sheetEl.appendChild(U.field("الصف", grade));
      sheetEl.appendChild(U.field("عدد الكلمات", words));
      sheetEl.appendChild(U.field("الترتيب", pos));
      sheetEl.appendChild(pubRow);
      sheetEl.appendChild(U.field("السؤال", prompt));
      sheetEl.appendChild(U.field("النموذج", model));
      sheetEl.appendChild(U.field("النصائح (كل نصيحة في سطر)", tips));

      sheetEl.appendChild(el("h4", null, "ملاحظات المصحح"));
      var secHost = el("div");
      sheetEl.appendChild(secHost);
      var editor = window.ADM_SECTIONS.build(secHost, w && Array.isArray(w.marker) ? w.marker : [], U);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button(w ? "احفظ التعديلات" : "أضف النموذج", "go", function () { save(); }));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (ev) { if (ev.target === back) back.remove(); });
      document.body.appendChild(back);

      function save() {
        var t = title.value.trim();
        var sl = (w ? w.slug : slug.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-")).replace(/^-+|-+$/g, "");
        if (!t) { toast("اكتب اسم النموذج", 1); return; }
        if (!sl) { toast("اكتب المعرّف بالإنجليزي", 1); return; }
        if (!prompt.value.trim() || !model.value.trim()) { toast("السؤال والنموذج مطلوبين", 1); return; }
        var row = {
          slug: sl,
          title: t,
          grade: grade.value || null,
          kind: kind.value || null,
          prompt: prompt.value.trim(),
          model: model.value.trim(),
          words: words.value ? Number(words.value) : null,
          marker: editor.get(),
          tips: tips.value.split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x; }),
          position: pos.value ? Number(pos.value) : 100,
          published: pub.checked,
          updated_at: new Date().toISOString()
        };
        var q = w ? client().from("writing_models").update(row).eq("slug", w.slug)
                  : client().from("writing_models").insert(row);
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast(w ? "النموذج اتحدّث" : "النموذج اتضاف");
          load();
        });
      }
    }

    load();
  };
})();
