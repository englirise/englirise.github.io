/* شاشة كلمات الوحدة — الكلمات اللي التسميع والاختيارات بتتولد منها. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  window.ADM_SCREENS.words = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    var state = { grade: "grade12", unit: 1 };

    host.appendChild(U.el("p", "adm-hint", "التسميع والاختيارات بتتولد من كلمات الوحدة دي. أقل من 5 كلمات = الخطوة بتختفي والقفل بيتجاهلها."));

    var bar = U.el("div", "adm-card");
    var grid = U.el("div", "adm-form-grid");
    var gradeSel = U.input({ tag: "select" });
    [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]].forEach(function (g) {
      var o = U.el("option", null, g[1]); o.value = g[0]; gradeSel.appendChild(o);
    });
    gradeSel.value = state.grade;
    var unitSel = U.input({ tag: "select" });
    [1, 2, 3, 4, 5, 6].forEach(function (n) { var o = U.el("option", null, "الوحدة " + n); o.value = n; unitSel.appendChild(o); });
    grid.appendChild(U.field("الصف", gradeSel));
    grid.appendChild(U.field("الوحدة", unitSel));
    bar.appendChild(grid);

    var addGrid = U.el("div", "adm-form-grid");
    var addWord = U.input({ placeholder: "الكلمة بالإنجليزي" });
    var addMeaning = U.input({ placeholder: "المعنى بالعربي" });
    addGrid.appendChild(U.field("كلمة جديدة", addWord));
    addGrid.appendChild(U.field("معناها", addMeaning));
    bar.appendChild(addGrid);
    var acts = U.el("div", "adm-actions");
    acts.appendChild(U.button("إضافة كلمة", "go", doAdd));
    bar.appendChild(acts);
    host.appendChild(bar);

    var counter = U.el("p", "adm-hint", "");
    host.appendChild(counter);
    var list = U.el("div", "adm-list");
    host.appendChild(list);

    function doAdd() {
      var w = (addWord.value || "").trim(), m = (addMeaning.value || "").trim();
      if (!w || !m) return say("اكتب الكلمة والمعنى", 1);
      var pos = list.querySelectorAll(".adm-card").length + 1;
      c.from("vocab_words").insert({ grade: state.grade, unit: state.unit, word: w, meaning: m, position: pos }).then(function (r) {
        if (r.error) return say("مقدرتش أضيف: " + r.error.message, 1);
        addWord.value = ""; addMeaning.value = "";
        say("الكلمة اتضافت ✓");
        draw();
      });
    }

    function draw() {
      list.innerHTML = "";
      list.appendChild(U.el("p", "adm-hint", "بنجيب الكلمات…"));
      c.from("vocab_words").select("id,word,meaning,position").eq("grade", state.grade).eq("unit", state.unit).order("position").then(function (r) {
        list.innerHTML = "";
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الكلمات: " + r.error.message)); return; }
        var rows = r.data || [];
        counter.textContent = rows.length
          ? "الوحدة فيها " + rows.length + " كلمة — التسميع هيعمل " + rows.length + " سؤال (اختيارات في الاتجاهين + تسميع مسموع)، والنجاح من 60٪."
          : "الوحدة فاضية — ضيف كلمات عشان التسميع يشتغل.";
        if (!rows.length) return;
        rows.forEach(function (w, i) {
          var card = U.el("article", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, (i + 1) + ". " + (w.word || "")));
          head.appendChild(U.el("p", "adm-sub", w.meaning || ""));
          card.appendChild(head);
          var edit = U.el("div", "adm-form-grid");
          var wi = U.input({ value: w.word || "" });
          var mi = U.input({ value: w.meaning || "" });
          edit.appendChild(U.field("الكلمة", wi));
          edit.appendChild(U.field("المعنى", mi));
          card.appendChild(edit);
          var acts2 = U.el("div", "adm-actions");
          acts2.appendChild(U.button("حفظ", "go", function () {
            c.from("vocab_words").update({ word: (wi.value || "").trim(), meaning: (mi.value || "").trim() }).eq("id", w.id).then(function (x) {
              if (x.error) return say("مقدرتش أحفظ: " + x.error.message, 1);
              say("اتحفظت ✓");
              draw();
            });
          }));
          acts2.appendChild(U.button("حذف", "danger", function () {
            U.confirm({
              title: "تحذف «" + w.word + "»؟",
              body: "هتتشال من الوحدة ومش هتظهر في التسميع تاني.",
              yesLabel: "احذف",
              onYes: function () {
                c.from("vocab_words").delete().eq("id", w.id).then(function (x) {
                  if (x.error) return say("مقدرتش أحذف: " + x.error.message, 1);
                  say("اتحذفت");
                  draw();
                });
              }
            });
          }));
          card.appendChild(acts2);
          list.appendChild(card);
        });
      });
    }

    gradeSel.addEventListener("change", function () { state.grade = gradeSel.value; draw(); });
    unitSel.addEventListener("change", function () { state.unit = Number(unitSel.value); draw(); });
    draw();
  };
})();
