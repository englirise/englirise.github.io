/* شاشة «الإشعار اليومي» — عنوان الإشعار وقالب نصه.
   بيتحفظوا في app_settings بمفتاح push_daily، وسكريبت الإرسال بيقراهم قبل
   كل إرسال. لو مفيش حاجة محفوظة، بيستخدم النص الأصلي.
   المتغيرات المتاحة في القالب: {lesson} اسم الدرس، {course} اسم الكورس. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var KEY = "push_daily";
  var DEF = {
    title: "درس النهاردة على Englirise",
    body: "{lesson} — {course}"
  };

  function client() { return window.__sb; }

  window.ADM_SCREENS.dailyPush = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "ده الإشعار اللي بيوصل للطلبة مرة واحدة كل يوم (لو مفعّلين الإشعارات). تقدر تغيّر العنوان وصيغة النص، والمعاينة بتوريك الشكل قبل الحفظ."));

    var card = el("section", "adm-card");
    card.appendChild(el("strong", null, "الإشعار اليومي"));
    var title = U.input({ value: DEF.title, placeholder: "عنوان الإشعار" });
    var body = document.createElement("textarea");
    body.className = "adm-search";
    body.rows = 3;
    body.value = DEF.body;
    body.placeholder = "{lesson} — {course}";
    var preview = el("div", "adm-preview");
    var pTitle = el("b", null, "");
    var pBody = el("p", null, "");
    preview.appendChild(pTitle);
    preview.appendChild(pBody);

    function sample(t) {
      return String(t || "")
        .replace(/\{lesson\}/g, "جرامر الوحدة الثانية — شرح كامل")
        .replace(/\{course\}/g, "تانية ثانوي");
    }
    function paint() {
      pTitle.textContent = sample(title.value);
      pBody.textContent = sample(body.value);
    }
    title.addEventListener("input", paint);
    body.addEventListener("input", paint);

    card.appendChild(U.field("عنوان الإشعار", title));
    card.appendChild(U.field("قالب النص ({lesson} و{course})", body));
    card.appendChild(el("p", "adm-sub", "المعاينة (باسم درس تجريبي):"));
    card.appendChild(preview);

    var acts = el("div", "adm-actions");
    acts.appendChild(U.button("احفظ", "", function () {
      var row = { key: KEY, value: { title: title.value.trim() || DEF.title, body: body.value.trim() || DEF.body }, updated_at: new Date().toISOString() };
      client().from("app_settings").upsert(row, { onConflict: "key" }).then(function (r) {
        if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
        toast("اتحفظ — الإشعار الجاي هيطلع بالنص ده");
      });
    }));
    acts.appendChild(U.button("رجّع الأصلي", "ghost", function () {
      client().from("app_settings").delete().eq("key", KEY).then(function (r) {
        if (r.error) { toast("مش قادر أرجّع: " + r.error.message, 1); return; }
        title.value = DEF.title;
        body.value = DEF.body;
        paint();
        toast("رجّع للنص الأصلي");
      });
    }));
    card.appendChild(acts);

    host.appendChild(card);

    client().from("app_settings").select("key,value").eq("key", KEY).then(function (r) {
      var v = r && r.data && r.data[0] && r.data[0].value;
      if (v && typeof v === "object") {
        title.value = v.title || DEF.title;
        body.value = v.body || DEF.body;
      }
      paint();
    });
  };
})();
