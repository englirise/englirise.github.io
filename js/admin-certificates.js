/* شاشة «الشهادات» — كل الشهادات اللي اتصدرت: مين استلمها، رقمها، تاريخها، وإلغاؤها.
   القراءة والإلغاء بيتم على جدول certificates، وصفحة verify.html بتقرأ نفس الجدول،
   فالشهادة الملغية بتبان فورًا إنها مش صالحة لأي حد بيتحقق منها. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.certificates = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var rows = [];

    host.appendChild(el("p", "adm-hint", "كل شهادة إتمام كورس اتصدرت من المنصة. لو شهادة اتلغت، صفحة التحقق هتقول إنها ملغية."));

    var bar = el("div", "adm-actions");
    var q = U.input({ placeholder: "دوّر باسم الطالب أو رقم الشهادة" });
    bar.appendChild(q);
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);

    var list = el("div", "adm-list");
    host.appendChild(list);

    q.addEventListener("input", paint);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الشهادات…"));
      client().from("certificates").select("id,student_name,course_title,serial,lessons_total,issued_at,revoked,kind").order("issued_at", { ascending: false }).limit(300).then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الشهادات: " + r.error.message)); return; }
        rows = r.data || [];
        paint();
      });
    }

    function paint() {
      list.textContent = "";
      var term = (q.value || "").trim().toLowerCase();
      var shown = rows.filter(function (x) {
        if (!term) return true;
        return (x.student_name || "").toLowerCase().indexOf(term) >= 0 || (x.serial || "").toLowerCase().indexOf(term) >= 0;
      });
      if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش شهادات لسه.")); return; }
      if (!shown.length) { list.appendChild(el("p", "adm-hint", "مفيش نتايج بالبحث ده.")); return; }
      list.appendChild(el("p", "adm-hint", shown.length + " شهادة"));
      shown.forEach(function (x) { list.appendChild(card(x)); });
    }

    function card(x) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, x.student_name || "من غير اسم"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip", x.serial));
      chips.appendChild(el("span", "adm-chip " + (x.revoked ? "off" : "ok"), x.revoked ? "ملغية" : "صالحة"));
      head.appendChild(chips);
      box.appendChild(head);
      box.appendChild(el("p", "adm-sub", (x.course_title || "") + " · " + (x.lessons_total || 0) + " درس · " + String(x.issued_at || "").slice(0, 10)));
      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("افتح الشهادة", "ghost", function () { window.open("certificate.html?c=" + encodeURIComponent(x.serial), "_blank"); }));
      acts.appendChild(U.button(x.revoked ? "رجّعها صالحة" : "الغيها", "ghost", function () {
        if (!x.revoked && !confirm("تلغي الشهادة دي؟ صفحة التحقق هتقول إنها ملغية.")) return;
        client().from("certificates").update({ revoked: !x.revoked }).eq("id", x.id).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          toast(x.revoked ? "الشهادة رجعت صالحة" : "الشهادة اتلغت");
          load();
        });
      }));
      box.appendChild(acts);
      return box;
    }

    load();
  };
})();
