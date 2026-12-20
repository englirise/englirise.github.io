/* شاشة «الإعلانات» — نشر/إخفاء/حذف الإعلانات اللي بتظهر للطلبة في المنصة.
   التخزين في جدول announcements (body, published)، والكتابة للأدمن بس في الداتابيز. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.announcements = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "أي إعلان هنا بيظهر للطلبة في المنصة على طول. تقدر تخفيه من غير ما تمسحه."));

    var box = el("div", "adm-card");
    box.appendChild(el("b", "", "إعلان جديد"));
    var ta = el("textarea");
    ta.rows = 4;
    ta.style.cssText = "width:100%;font:inherit;line-height:1.7;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;margin:8px 0";
    ta.placeholder = "مثال: امتحان الوحدة ٣ يوم الخميس الساعة ٨ بالليل.";
    box.appendChild(ta);
    var bar = el("div", "adm-bar");
    var pub = U.button("انشر الإعلان", "", function () {
      var body = String(ta.value || "").trim();
      if (!body) { toast("اكتب نص الإعلان الأول", 1); return; }
      pub.disabled = true;
      client().from("announcements").insert({ body: body, published: true }).then(function (r) {
        pub.disabled = false;
        if (r && r.error) { toast("مش اتنشر: " + r.error.message, 1); return; }
        ta.value = "";
        toast("اتنشر");
        load();
      }, function () { pub.disabled = false; toast("مش اتنشر: مشكلة اتصال", 1); });
    });
    bar.appendChild(pub);
    box.appendChild(bar);
    host.appendChild(box);

    var list = el("div", "adm-list");
    host.appendChild(list);
    load();

    function load() {
      list.textContent = "بنجيب الإعلانات…";
      client().from("announcements").select("id,body,published,created_at").order("created_at", { ascending: false }).limit(50).then(function (r) {
        list.innerHTML = "";
        if (r && r.error) { list.appendChild(el("p", "adm-hint", "مش قادرين نجيب الإعلانات: " + r.error.message)); return; }
        var rows = (r && r.data) || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش إعلانات لسه.")); return; }
        rows.forEach(function (a) {
          var card = el("div", "adm-card");
          var top = el("div", "adm-row");
          top.appendChild(el("b", "", String(a.body || "").slice(0, 70)));
          top.appendChild(U.chip(a.published ? "ظاهر" : "مخفي", a.published ? "ok" : "off"));
          card.appendChild(top);
          card.appendChild(el("p", "adm-sub", U.shortDate ? U.shortDate(a.created_at) : String(a.created_at || "").slice(0, 10)));
          var b = el("div", "adm-bar");
          b.appendChild(U.button("عدّل", "ghost", function () {
            var back = el("div", "adm-sheet-back");
            var sbox = el("div", "adm-sheet");
            sbox.appendChild(el("h3", "", "تعديل الإعلان"));
            var t2 = el("textarea");
            t2.rows = 5;
            t2.value = a.body || "";
            t2.style.cssText = "width:100%;font:inherit;line-height:1.7;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit";
            sbox.appendChild(t2);
            var acts = el("div", "adm-sheet-actions");
            acts.appendChild(U.button("احفظ", "", function () {
              var body = String(t2.value || "").trim();
              if (!body) { toast("النص فاضي", 1); return; }
              client().from("announcements").update({ body: body }).eq("id", a.id).then(function (res) {
                if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
                toast("اتحفظ"); close(); load();
              });
            }));
            acts.appendChild(U.button("إلغاء", "ghost", close));
            sbox.appendChild(acts);
            back.appendChild(sbox);
            back.addEventListener("click", function (e) { if (e.target === back) close(); });
            host.appendChild(back);
            function close() { if (back.parentNode) back.parentNode.removeChild(back); }
          }));
          b.appendChild(U.button(a.published ? "اخفيه" : "اظهره", "", function () {
            client().from("announcements").update({ published: !a.published }).eq("id", a.id).then(function (res) {
              if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
              toast("اتحدّث"); load();
            });
          }));
          b.appendChild(U.button("امسح", "ghost", function () {
            U.confirm({ title: "مسح الإعلان؟", body: "هيختفي من المنصة نهائي.", yesLabel: "امسح", onYes: function () {
              client().from("announcements").delete().eq("id", a.id).then(function (res) {
                if (res && res.error) { toast("مش اتمسح: " + res.error.message, 1); return; }
                toast("اتمسح"); load();
              });
            } });
          }));
          card.appendChild(b);
          list.appendChild(card);
        });
      });
    }
  };
})();
