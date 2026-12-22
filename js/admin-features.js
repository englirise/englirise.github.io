/* شاشة «المميزات» — مفاتيح تشغيل/إيقاف لكل حاجة جديدة في المنصة، من غير كود.
   التخزين في app_settings (قراءتها للأدمن بس)، والصفحات بتقرا من feature_flags().
   القاعدة: أي ميزة جديدة لازم يبقى ليها مفتاح هنا. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var FLAGS = [
    { key: "tour_enabled", label: "جولة الطالب الجديد", hint: "4 خطوات أول ما الطالب يدخل صفحة الكورس: كورس صفك، ابدأ درس، امتحن، حدد مستواك. بتظهر مرة واحدة لكل حساب وبتتخطى.", def: true },
    { key: "notify_grade10", label: "تنبيه الدروس — أولى ثانوي", hint: "جرس التنبيهات في المنصة بينبّه طلبة أولى ثانوي لما ينزل درس أو امتحان جديد.", def: true },
    { key: "notify_grade11", label: "تنبيه الدروس — تانية ثانوي", hint: "نفس التنبيه لطلبة تانية ثانوي.", def: true },
    { key: "notify_grade12", label: "تنبيه الدروس — تالتة ثانوي", hint: "نفس التنبيه لطلبة تالتة ثانوي.", def: true },
    { key: "device_lock_enabled", label: "قفل الجهاز (جهاز واحد لكل حساب)", hint: "لو قفلته، مفيش أي قفل خالص — مفيد وقت الاختبارات أو لو حصلت مشكلة. لو شغال، الطالب اللي يدخل من جهاز جديد بيبعت طلب وبيوافق عليه من تاب «طلبات فتح جهاز».", def: true },
    { key: "weekly_summary_enabled", label: "ملخص الأسبوع", hint: "صفحة «ملخص الأسبوع» في اللوحة. مفيش أي إرسال تلقائي من غير ما تفعّلها.", def: false },
    { key: "snow_home", label: "تلج الصفحة الرئيسية", hint: "تلج خفيف (نجوم سداسية) على الصفحة الرئيسية بس. لو قفلته، السكربت مش بيتحمّل خالص ومفيش أي كانفس. التغيير بيبان للزوار في أقل من دقيقة من غير تحديث نسخة.", def: true }
  ];

  window.ADM_SCREENS.features = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "كل مفتاح هنا بيشتغل أو بيقفل حاجة على الموقع على طول. لو المفتاح مقفول، الحاجة متظهرش للطلبة خالص."));

    var list = el("div", "adm-list");
    host.appendChild(list);
    var state = {};

    load();

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب المفاتيح…"));
      client().from("app_settings").select("key,value").in("key", FLAGS.map(function (f) { return f.key; })).then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب المفاتيح: " + r.error.message)); return; }
        state = {};
        (r.data || []).forEach(function (x) { state[x.key] = x.value === true || x.value === "true"; });
        paint();
      });
    }

    function paint() {
      list.textContent = "";
      FLAGS.forEach(function (f) {
        var on = Object.prototype.hasOwnProperty.call(state, f.key) ? state[f.key] : f.def;
        var card = el("section", "adm-card");
        var head = el("div", "adm-actions");
        head.appendChild(el("strong", null, f.label));
        head.appendChild(U.chip(on ? "شغال" : "مقفول", on ? "ok" : ""));
        var sw = U.button(on ? "اقفله" : "شغّله", on ? "ghost" : "go", function () {
          var next = !on;
          client().from("app_settings").upsert({ key: f.key, value: next, updated_at: new Date().toISOString() }).then(function (r) {
            if (r.error) return toast("مش قادر أحفظ: " + r.error.message, 1);
            toast(next ? "اتشغّل" : "اتقفل");
            load();
          });
        });
        head.appendChild(sw);
        card.appendChild(head);
        card.appendChild(el("p", "adm-hint", f.hint));
        list.appendChild(card);
      });
    }
  };
})();
