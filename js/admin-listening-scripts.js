/* شاشة «اسكريبت الاستماع» — النص اللي الطالب بيشوفه تحت مقطع الاستماع بعد ما يحل
   الأسئلة. التخزين في جدول listening_scripts: القراءة للزوار للمنشور بس،
   والكتابة للأدمن بس (سياسة RLS + دالة is_admin). الحفظ بيظهر على الموقع على طول. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  function client() { return window.__sb; }

  window.ADM_SCREENS.listenscripts = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "كل نص هنا هو اللي الطالب بيقراه تحت مقطع الاستماع بعد ما يحل الأسئلة. سطر في كل سطر، والحفظ بيظهر على الموقع على طول."));
    var list = el("div", "adm-list");
    host.appendChild(list);

    load();

    function load() {
      list.textContent = "بنجيب النصوص…";
      client().from("listening_scripts").select("slug,lines,published,updated_at").order("slug").then(function (r) {
        list.innerHTML = "";
        if (r && r.error) { list.appendChild(el("p", "adm-hint", "مش قادرين نجيب النصوص: " + r.error.message)); return; }
        var rows = (r && r.data) || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش نصوص استماع لسه.")); return; }
        rows.forEach(function (row) {
          var lines = Array.isArray(row.lines) ? row.lines : [];
          var card = el("div", "adm-card");
          var top = el("div", "adm-row");
          top.appendChild(el("b", "", row.slug));
          top.appendChild(U.chip(row.published ? "ظاهر" : "مخفي", row.published ? "ok" : "off"));
          card.appendChild(top);
          card.appendChild(el("p", "adm-sub", (lines[0] || "—").slice(0, 90) + (lines.length > 1 ? " …" : "")));
          card.appendChild(el("p", "adm-sub", lines.length + " سطر"));
          var bar = el("div", "adm-bar");
          bar.appendChild(U.button("عدّل النص", "", function () { sheet(row); }));
          bar.appendChild(U.button(row.published ? "اخفيه" : "اظهره", "ghost", function () {
            client().from("listening_scripts").update({ published: !row.published, updated_at: new Date().toISOString() }).eq("slug", row.slug).then(function (res) {
              if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
              toast("اتحدّث"); load();
            });
          }));
          card.appendChild(bar);
          list.appendChild(card);
        });
      });
    }

    function sheet(row) {
      var lines = Array.isArray(row.lines) ? row.lines : [];
      var back = el("div", "adm-sheet-back");
      var box = el("div", "adm-sheet");
      box.appendChild(el("h3", "", "نص: " + row.slug));
      var ta = el("textarea");
      ta.rows = 14;
      ta.value = lines.join("\n");
      ta.style.cssText = "width:100%;font:inherit;line-height:1.7;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;direction:ltr;text-align:left";
      box.appendChild(ta);
      var msg = el("p", "adm-sub", "سطر في كل سطر. السطور الفاضية بتتشال.");
      box.appendChild(msg);
      var bar = el("div", "adm-sheet-actions");
      var save = U.button("احفظ", "", function () {
        var arr = String(ta.value).split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x.length; });
        if (!arr.length) { msg.textContent = "النص فاضي — اكتب سطر واحد على الأقل."; return; }
        save.disabled = true;
        msg.textContent = "بيتحفظ…";
        client().from("listening_scripts").update({ lines: arr, updated_at: new Date().toISOString() }).eq("slug", row.slug).then(function (res) {
          save.disabled = false;
          if (res && res.error) { msg.textContent = "مش اتحفظ: " + res.error.message; return; }
          toast("اتحفظ — " + arr.length + " سطر");
          close(); load();
        }, function () { save.disabled = false; msg.textContent = "مش اتحفظ: مشكلة اتصال."; });
      });
      bar.appendChild(save);
      bar.appendChild(U.button("إلغاء", "ghost", close));
      box.appendChild(bar);
      back.appendChild(box);
      back.addEventListener("click", function (e) { if (e.target === back) close(); });
      host.appendChild(back);
      function close() { if (back.parentNode) back.parentNode.removeChild(back); }
    }
  };
})();
