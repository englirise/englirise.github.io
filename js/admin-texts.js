/* شاشة «نصوص الموقع» — كل كلام الصفحات القابلة للتعديل من مكان واحد.
   التخزين في site_images بمفاتيح بادئتها «text.» (نفس جدول صور الموقع، وقراءته
   متاحة للزوار)، والصفحات بتقراها من js/site-text.js فالتعديل يظهر على طول.
   «رجّع الأصلي» بيمسح الصف المحفوظ، فالصفحة ترجع للنص الأصلي اللي في الكود. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var PREFIX = "text.";

  var GROUPS = [
    { id: "home", label: "الرئيسية", fields: [
      { k: "home.hero.title", label: "العنوان الرئيسي", type: "title" },
      { k: "home.hero.lead", label: "الجملة اللي تحت العنوان", type: "lead" },
      { k: "home.hero.note", label: "سطر الأسعار تحت الأزرار (الأرقام بتتحدّث لوحدها من الباقات — استخدم {month1} و{twoMonths} و{term1} و{year})", type: "lead" },
      { k: "home.cta.primary", label: "زرار «اعمل حساب وابدأ»", type: "short" },
      { k: "home.cta.secondary", label: "زرار «دخول الطالب»", type: "short" },
      { k: "home.courses.title", label: "عنوان قسم المسارات", type: "title" },
      { k: "home.start.title", label: "عنوان قسم «ابدأ معانا»", type: "title" }
    ]},
    { id: "pricing", label: "الأسعار", fields: [
      { k: "pricing.title", label: "عنوان الصفحة", type: "short" },
      { k: "pricing.lead", label: "الجملة التوضيحية", type: "lead" },
      { k: "pricing.bundles.title", label: "عنوان قسم الباقات", type: "short" },
      { k: "pricing.bundles.sub", label: "شرح قسم الباقات", type: "lead" },
      { k: "pricing.extras.title", label: "عنوان «باقات تانية»", type: "short" },
      { k: "pricing.note1.title", label: "ملاحظة ١ — العنوان", type: "short" },
      { k: "pricing.note1.body", label: "ملاحظة ١ — النص", type: "lead" },
      { k: "pricing.note2.title", label: "ملاحظة ٢ — العنوان", type: "short" },
      { k: "pricing.note2.body", label: "ملاحظة ٢ — النص", type: "lead" },
      { k: "pricing.note3.title", label: "ملاحظة ٣ — العنوان", type: "short" },
      { k: "pricing.note3.body", label: "ملاحظة ٣ — النص", type: "lead" }
    ]},
    { id: "faq", label: "الأسئلة الشائعة", fields: [
      { k: "faq.title", label: "عنوان الصفحة", type: "short" },
      { k: "faq.lead", label: "الجملة التوضيحية", type: "lead" },
      { k: "faq.q1", label: "سؤال ١", type: "short" },
      { k: "faq.a1", label: "جواب ١", type: "lead" },
      { k: "faq.q2", label: "سؤال ٢", type: "short" },
      { k: "faq.a2", label: "جواب ٢", type: "lead" },
      { k: "faq.q3", label: "سؤال ٣", type: "short" },
      { k: "faq.a3", label: "جواب ٣", type: "lead" },
      { k: "faq.q4", label: "سؤال ٤", type: "short" },
      { k: "faq.a4", label: "جواب ٤", type: "lead" },
      { k: "faq.q5", label: "سؤال ٥", type: "short" },
      { k: "faq.a5", label: "جواب ٥", type: "lead" },
      { k: "faq.q6", label: "سؤال ٦", type: "short" },
      { k: "faq.a6", label: "جواب ٦", type: "lead" },
      { k: "faq.q7", label: "سؤال ٧", type: "short" },
      { k: "faq.a7", label: "جواب ٧", type: "lead" },
      { k: "faq.contact.title", label: "عنوان صندوق التواصل", type: "short" },
      { k: "faq.contact.text", label: "نص صندوق التواصل", type: "lead" }
    ]},
    { id: "login", label: "الدخول والتسجيل", fields: [
      { k: "login.hub", label: "عنوان البوابة", type: "short" },
      { k: "login.copy.title", label: "عنوان صندوق الدخول", type: "short" },
      { k: "login.copy.text", label: "نص صندوق الدخول", type: "lead" },
      { k: "login.submit", label: "زرار الدخول", type: "short" },
      { k: "login.forgot", label: "«نسيت كلمة المرور؟»", type: "short" },
      { k: "login.google", label: "زرار الدخول بجوجل", type: "short" }
    ]},
    { id: "profile", label: "ملف الطالب", fields: [
      { k: "profile.exams", label: "عنوان قسم الدرجات", type: "short" },
      { k: "profile.lessons", label: "عنوان قسم آخر الحصص", type: "short" },
      { k: "profile.points", label: "عنوان قسم النقاط", type: "short" },
      { k: "profile.push.title", label: "عنوان كارت الإشعارات", type: "short" },
      { k: "profile.push.intro", label: "شرح كارت الإشعارات", type: "lead" }
    ]},
    { id: "contact", label: "التواصل", fields: [
      { k: "contact.whatsapp", label: "رقم واتساب (أرقام بس، بكود الدولة)", type: "short" },
      { k: "contact.msg", label: "الرسالة الجاهزة في واتساب", type: "lead" },
      { k: "contact.youtube", label: "رابط يوتيوب", type: "short" },
      { k: "contact.facebook", label: "رابط فيسبوك", type: "short" },
      { k: "contact.instagram", label: "رابط إنستجرام", type: "short" }
    ]}
  ];

  function client() { return window.__sb; }
  function defaults() { return window.ENG_TEXT_DEFAULTS || {}; }

  window.ADM_SCREENS.texts = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var saved = {};
    var active = GROUPS[0].id;

    host.appendChild(el("p", "adm-hint", "كل الكلام اللي هنا بيظهر على الموقع على طول بعد الحفظ، من غير كود. المعاينة تحت كل خانة بتوريك شكل النص قبل ما تحفظ. «رجّع الأصلي» بيرجّع النص القديم."));

    var tabs = el("div", "adm-tabs");
    var body = el("div", "adm-list");
    host.appendChild(tabs);
    host.appendChild(body);

    function paintTabs() {
      tabs.textContent = "";
      GROUPS.forEach(function (g) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "adm-tab" + (g.id === active ? " on" : "");
        b.textContent = g.label;
        b.addEventListener("click", function () { active = g.id; paintTabs(); paintBody(); });
        tabs.appendChild(b);
      });
    }

    function paintBody() {
      body.textContent = "";
      var g = GROUPS.filter(function (x) { return x.id === active; })[0];
      if (!g) return;
      var draft = {};

      g.fields.forEach(function (f) {
        var box = el("section", "adm-card");
        box.appendChild(el("strong", null, f.label));
        var ta = document.createElement(f.type === "short" ? "input" : "textarea");
        ta.className = "adm-search";
        if (f.type !== "short") { ta.rows = f.type === "title" ? 2 : 3; }
        ta.dir = /contact\.(youtube|facebook|instagram|whatsapp|msg)/.test(f.k) ? "ltr" : "rtl";
        ta.value = saved[f.k] != null ? saved[f.k] : (defaults()[f.k] || "");
        box.appendChild(ta);

        var prev = el("div", "adm-preview");
        var ptxt = el("p", null, ta.value);
        if (f.type === "title") ptxt.style.fontSize = "1.15rem", ptxt.style.fontWeight = "700";
        prev.appendChild(ptxt);
        box.appendChild(prev);

        var acts = el("div", "adm-actions");
        acts.appendChild(U.button("رجّع الأصلي", "ghost", function () {
          var def = defaults()[f.k] || "";
          ta.value = def;
          ptxt.textContent = def;
          delete draft[f.k];
          client().from("site_images").delete().eq("key", PREFIX + f.k).then(function (r) {
            if (r.error) { toast("مش قادر أرجّع: " + r.error.message, 1); return; }
            saved[f.k] = def;
            toast("رجّع للأصلي: " + f.label);
          });
        }));
        box.appendChild(acts);

        ta.addEventListener("input", function () {
          ptxt.textContent = ta.value;
          draft[f.k] = ta.value;
        });
        body.appendChild(box);
      });

      var bar = el("div", "adm-bar");
      bar.appendChild(U.button("احفظ التعديلات", "", function () {
        var keys = Object.keys(draft);
        if (!keys.length) { toast("مفيش تعديل لتحفظه"); return; }
        var rows = keys.map(function (k) {
          return { key: PREFIX + k, url: String(draft[k]).trim(), updated_at: new Date().toISOString() };
        });
        client().from("site_images").upsert(rows, { onConflict: "key" }).then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          rows.forEach(function (x) { saved[x.key.slice(PREFIX.length)] = x.url; });
          toast("اتحفظ — التعديل ظاهر على الموقع دلوقتي");
          paintBody();
        });
      }));
      body.appendChild(bar);
    }

    function load() {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب النصوص…"));
      client().from("site_images").select("key,url").like("key", PREFIX + "%").then(function (r) {
        if (r.error) { body.textContent = ""; body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب النصوص: " + r.error.message)); return; }
        saved = {};
        (r.data || []).forEach(function (x) { saved[String(x.key).slice(PREFIX.length)] = x.url; });
        paintTabs();
        paintBody();
      });
    }

    load();
  };
})();
