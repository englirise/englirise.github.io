/* شاشة «صفحات الوحدات» — تحرير جدول unit_pages اللي صفحة unit.html بتقراه.
   لكل صف 6 وحدات: اسم الوحدة والنقط اللي الطالب بيتعلمها، وإظهار/إخفاء.
   نفس الجدول اللي التعديل السريع في صفحة الوحدة بيكتب فيه. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];
  var UNITS = [1, 2, 3, 4, 5, 6];

  function client() { return window.__sb; }

  window.ADM_SCREENS.units = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var grade = "grade12";
    var rows = {};

    host.appendChild(el("p", "adm-hint", "دي صفحة كل وحدة: اسمها والنقط اللي الطالب بيتعلمها في أول الوحدة. اللي بتخفيه بيختفي من صفحة الوحدة، والاسم والنقط بتظهر للطالب على طول بعد الحفظ."));

    var tabs = el("div", "adm-tabs");
    host.appendChild(tabs);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function paintTabs() {
      tabs.textContent = "";
      GRADES.forEach(function (g) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "adm-tab" + (g[0] === grade ? " on" : "");
        b.textContent = g[1];
        b.addEventListener("click", function () { grade = g[0]; paintTabs(); load(); });
        tabs.appendChild(b);
      });
    }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الوحدات…"));
      client().from("unit_pages").select("grade,unit,title,learnings,published,updated_at").eq("grade", grade).then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الوحدات: " + r.error.message)); return; }
        rows = {};
        (r.data || []).forEach(function (x) { rows[x.unit] = x; });
        UNITS.forEach(function (n) { list.appendChild(card(n)); });
      });
    }

    function card(n) {
      var row = rows[n] || null;
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "الوحدة " + n));
      var chips = el("div", "adm-chips");
      if (row) {
        chips.appendChild(el("span", "adm-chip " + (row.published ? "ok" : "off"), row.published ? "ظاهرة" : "مخفية"));
        chips.appendChild(el("span", "adm-chip", (Array.isArray(row.learnings) ? row.learnings.length : 0) + " نقطة"));
      } else {
        chips.appendChild(el("span", "adm-chip off", "لسه مفيش صفحة"));
      }
      head.appendChild(chips);
      box.appendChild(head);
      box.appendChild(el("p", "adm-sub", row && row.title ? row.title : "من غير عنوان"));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button(row ? "تحرير" : "أضف الصفحة", "ghost", function () { sheet(n, row); }));
      if (row) {
        acts.appendChild(U.button(row.published ? "إخفاء" : "إظهار", "ghost", function () {
          client().from("unit_pages").update({ published: !row.published, updated_at: new Date().toISOString() }).eq("grade", grade).eq("unit", n).then(function (r) {
            if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
            toast(row.published ? "الوحدة اتخفت" : "الوحدة بقت ظاهرة");
            load();
          });
        }));
      }
      box.appendChild(acts);
      return box;
    }

    function sheet(n, row) {
      var back = el("div", "adm-sheet-back");
      var sheetEl = el("div", "adm-sheet");
      sheetEl.appendChild(el("h3", null, "الوحدة " + n + " — " + (GRADES.filter(function (g) { return g[0] === grade; })[0][1])));
      var title = U.input({ value: row ? row.title || "" : "", placeholder: "اسم الوحدة (مثال: الوحدة 1 — Personal Identity)" });
      var learn = document.createElement("textarea");
      learn.className = "adm-search";
      learn.rows = 6;
      learn.placeholder = "كل نقطة في سطر";
      learn.value = row && Array.isArray(row.learnings) ? row.learnings.join("\n") : "";
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = row ? !!row.published : true;
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهرة للطلبة"));

      sheetEl.appendChild(U.field("اسم الوحدة", title));
      sheetEl.appendChild(U.field("بتتعلم إيه (كل نقطة في سطر)", learn));
      sheetEl.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button("احفظ", "go", function () {
        var lines = learn.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        var payload = { grade: grade, unit: n, title: title.value.trim() || null, learnings: lines, published: pub.checked, updated_at: new Date().toISOString() };
        client().from("unit_pages").upsert(payload, { onConflict: "grade,unit" }).then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          back.remove();
          toast("الوحدة اتحفظت");
          load();
        });
      }));
      sheetEl.appendChild(acts);
      back.appendChild(sheetEl);
      back.addEventListener("click", function (ev) { if (ev.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    paintTabs();
    load();
  };
})();
