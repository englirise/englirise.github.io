/* شاشة «القواعد» — تحرير جدول grammar_ref اللي صفحة grammar.html بتقراه.
   إضافة/تعديل/ترتيب/إخفاء، وأقسام القاعدة (نص أو أمثلة) من محرّر الأقسام. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [["", "كل الصفوف"], ["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];

  function client() { return window.__sb; }

  window.ADM_SCREENS.grammar = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var list = el("div", "adm-list");
    host.appendChild(el("p", "adm-hint", "دي القواعد اللي بتظهر للطالب في صفحة القواعد. الترتيب هنا هو ترتيب ظهورها، و«إخفاء» بيشيلها من غير ما تمسحها."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ قاعدة جديدة", "", function () { sheet(null); }));
    host.appendChild(bar);
    host.appendChild(list);

    var rows = [];

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب القواعد…"));
      client().from("grammar_ref").select("slug,title,grade,summary,body,position,published").order("position").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب القواعد: " + r.error.message)); return; }
        rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش قواعد لسه.")); return; }
        rows.forEach(function (g) { list.appendChild(card(g)); });
      });
    }

    function card(g) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, g.title || g.slug));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (g.published ? "ok" : "off"), g.published ? "ظاهرة" : "مخفية"));
      var gr = GRADES.filter(function (x) { return x[0] === (g.grade || ""); })[0];
      chips.appendChild(el("span", "adm-chip", gr ? gr[1] : (g.grade || "كل الصفوف")));
      chips.appendChild(el("span", "adm-chip", (Array.isArray(g.body) ? g.body.length : 0) + " قسم"));
      chips.appendChild(el("span", "adm-chip", "ترتيب " + (g.position == null ? "—" : g.position)));
      head.appendChild(chips);
      box.appendChild(head);
      if (g.summary) box.appendChild(el("p", "adm-sub", g.summary));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("تحرير", "ghost", function () { sheet(g); }));
      acts.appendChild(U.button(g.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("grammar_ref").update({ published: !g.published, updated_at: new Date().toISOString() }).eq("slug", g.slug).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          g.published = !g.published;
          toast(g.published ? "القاعدة بقت ظاهرة" : "القاعدة اتخفت");
          load();
        });
      }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف «" + (g.title || g.slug) + "»؟",
          body: "هتتشال من صفحة القواعد نهائي. لو عايز تخبيها مؤقتًا استخدم «إخفاء».",
          onYes: function () {
            client().from("grammar_ref").delete().eq("slug", g.slug).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("القاعدة اتمسحت");
              load();
            });
          }
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function sheet(g) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, g ? "تحرير القاعدة" : "قاعدة جديدة"));

      var title = U.input({ value: g ? g.title || "" : "", placeholder: "اسم القاعدة (مثال: المضارع البسيط)" });
      var slug = U.input({ value: g ? g.slug : "", placeholder: "المعرّف بالإنجليزي (present-simple)" });
      slug.dir = "ltr";
      if (g) slug.disabled = true;
      var summary = document.createElement("textarea");
      summary.className = "adm-search"; summary.rows = 2;
      summary.placeholder = "شرح مختصر في سطر";
      summary.value = g ? g.summary || "" : "";
      var grade = document.createElement("select");
      grade.className = "adm-search";
      GRADES.forEach(function (x) { var o = document.createElement("option"); o.value = x[0]; o.textContent = x[1]; grade.appendChild(o); });
      grade.value = g ? (g.grade || "") : "";
      var pos = U.input({ type: "number", value: g && g.position != null ? String(g.position) : "100", placeholder: "الترتيب" });
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = g ? !!g.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهرة للطلبة"));

      sheetEl.appendChild(U.field("الاسم", title));
      sheetEl.appendChild(U.field("المعرّف", slug));
      sheetEl.appendChild(U.field("الشرح المختصر", summary));
      sheetEl.appendChild(U.field("الصف", grade));
      sheetEl.appendChild(U.field("الترتيب", pos));
      sheetEl.appendChild(pubRow);

      sheetEl.appendChild(el("h4", null, "أقسام القاعدة"));
      var secHost = el("div");
      sheetEl.appendChild(secHost);
      var editor = window.ADM_SECTIONS.build(secHost, g && Array.isArray(g.body) ? g.body : [], U);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button(g ? "احفظ التعديلات" : "أضف القاعدة", "go", function () { save(); }));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (ev) { if (ev.target === back) back.remove(); });
      document.body.appendChild(back);

      function save() {
        var t = title.value.trim();
        var sl = (g ? g.slug : slug.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-")).replace(/^-+|-+$/g, "");
        if (!t) { toast("اكتب اسم القاعدة", 1); return; }
        if (!sl) { toast("اكتب المعرّف بالإنجليزي", 1); return; }
        var row = {
          slug: sl,
          title: t,
          summary: summary.value.trim() || null,
          grade: grade.value || null,
          body: editor.get(),
          position: pos.value ? Number(pos.value) : 100,
          published: pub.checked,
          updated_at: new Date().toISOString()
        };
        var q = g ? client().from("grammar_ref").update(row).eq("slug", g.slug)
                  : client().from("grammar_ref").insert(row);
        q.then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast(g ? "القاعدة اتحدّثت" : "القاعدة اتضافت");
          load();
        });
      }
    }

    load();
  };
})();
