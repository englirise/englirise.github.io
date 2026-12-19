/* شاشة «مهارات اللغة» — تحرير جدول skill_lessons اللي صفحة الكورس (#skills) بتقراه.
   المستر يقدر يغيّر اسم المقطع أو مدته أو ترتيبه، يخفيه، يضيف مقطع جديد، أو يحذفه.
   نصوص التمارين نفسها لسه في الكود لأنها مربوطة بملفات الصوت. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var LEVELS = ["A1", "A2", "B1", "B2", "C1"];
  function client() { return window.__sb; }

  window.ADM_SCREENS.skills = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var rows = [];

    host.appendChild(el("p", "adm-hint", "قايمة مقاطع الاستماع بالأكسنت البريطاني في صفحة «مهارات اللغة». اللي بتغيّره بيظهر للطالب على طول، واللي بتخفيه بيختفي من الصفحة."));

    var bar = el("div", "adm-actions");
    bar.appendChild(U.button("مقطع جديد", "go", function () { sheet(null); }));
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);

    var list = el("div", "adm-list");
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب المقاطع…"));
      client().from("skill_lessons").select("id,level,position,title,duration,slug,published").order("level").order("position").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب المقاطع: " + r.error.message)); return; }
        rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش مقاطع لسه.")); return; }
        LEVELS.forEach(function (lv) {
          var group = rows.filter(function (x) { return x.level === lv; });
          if (!group.length) return;
          list.appendChild(el("h3", "adm-sub", lv + " — " + group.length + " مقطع"));
          group.forEach(function (x) { list.appendChild(card(x)); });
        });
      });
    }

    function card(x) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, x.position + ". " + x.title));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (x.published ? "ok" : "off"), x.published ? "ظاهر" : "مخفي"));
      if (x.duration) chips.appendChild(el("span", "adm-chip", x.duration));
      head.appendChild(chips);
      box.appendChild(head);
      box.appendChild(el("p", "adm-sub", x.slug));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(x); }));
      acts.appendChild(U.button(x.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("skill_lessons").update({ published: !x.published }).eq("id", x.id).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          toast(x.published ? "المقطع اتخفي" : "المقطع بقى ظاهر");
          load();
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function sheet(x) {
      var back = el("div", "adm-sheet-back");
      var sh = el("div", "adm-sheet");
      sh.appendChild(el("h3", null, x ? "تحرير مقطع" : "مقطع جديد"));

      var lv = document.createElement("select"); lv.className = "adm-search";
      LEVELS.forEach(function (l) { var o = document.createElement("option"); o.value = l; o.textContent = l; lv.appendChild(o); });
      lv.value = x ? x.level : "B1";
      var title = U.input({ value: x ? x.title || "" : "", placeholder: "اسم المقطع" });
      var dur = U.input({ value: x ? x.duration || "" : "", placeholder: "المدة (مثال: 2:26)" });
      var slug = U.input({ value: x ? x.slug || "" : "", placeholder: "الملف الصوتي (مثال: b1-01-a-phone-call-from-a-customer)" });
      var pos = document.createElement("input"); pos.type = "number"; pos.className = "adm-search"; pos.min = "1";
      pos.value = x ? x.position : (rows.filter(function (r) { return r.level === lv.value; }).length + 1);
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = x ? !!x.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهر للطلبة"));

      sh.appendChild(U.field("المستوى", lv));
      sh.appendChild(U.field("اسم المقطع", title));
      sh.appendChild(U.field("المدة", dur));
      sh.appendChild(U.field("ملف الصوت", slug));
      sh.appendChild(U.field("الترتيب", pos));
      sh.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      if (x) {
        acts.appendChild(U.button("احذف", "ghost", function () {
          if (!confirm("تحذف المقطع ده؟")) return;
          client().from("skill_lessons").delete().eq("id", x.id).then(function (r) {
            if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
            back.remove(); toast("المقطع اتحذف"); load();
          });
        }));
      }
      acts.appendChild(U.button("احفظ", "go", function () {
        var payload = {
          level: lv.value,
          title: title.value.trim(),
          duration: dur.value.trim(),
          slug: slug.value.trim(),
          position: Number(pos.value) || 1,
          published: pub.checked
        };
        if (!payload.title || !payload.slug) { toast("الاسم وملف الصوت مطلوبين", 1); return; }
        var q = x ? client().from("skill_lessons").update(payload).eq("id", x.id)
                  : client().from("skill_lessons").insert(payload);
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove(); toast("اتحفظ"); load();
        });
      }));
      sh.appendChild(acts);
      back.appendChild(sh);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      host.appendChild(back);
    }

    load();
  };
})();
