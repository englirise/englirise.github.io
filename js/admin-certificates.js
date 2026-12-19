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

    /* ===== نصوص الشهادة والخلفية (بتتحفظ في site_images بمفاتيح cert.*) ===== */
    /* النصوص مقسومة مجموعات زي ما هي على الشهادة من فوق لتحت، عشان كريم يلاقي
       الخانة اللي عايزها على طول. كل خانة معاها سطر «معاينة» مسمّى تحتها. */
    var GROUPS = [
      { id: "brand", label: "اسم المنصة", fields: [
        { k: "brand", label: "اسم المنصة (أعلى الشهادة)", type: "short" },
        { k: "tagline", label: "السطر الصغير تحته (RAISE YOUR ENGLISH)", type: "short" }
      ]},
      { id: "title", label: "عنوان الشهادة", fields: [
        { k: "title", label: "العنوان الكبير (CERTIFICATE)", type: "short" },
        { k: "subtitle", label: "العنوان الفرعي (OF ACHIEVEMENT)", type: "short" },
        { k: "lead", label: "سطر «THIS IS TO CERTIFY THAT»", type: "short" }
      ]},
      { id: "body", label: "كلام الشهادة", fields: [
        { k: "body", label: "الجملة تحت اسم الطالب (سطرين: افصل بينهم بـ |)", type: "lead" }
      ]},
      { id: "sign", label: "التوقيع", fields: [
        { k: "signature", label: "التوقيع بخط اليد (فوق اسم الموقّع)", type: "short" },
        { k: "signer", label: "اسم الموقّع المطبوع (تحت التوقيع)", type: "short" },
        { k: "signer_role", label: "المسمى الوظيفي تحت الاسم", type: "short" }
      ]}
    ];
    var CFIELDS = [];
    GROUPS.forEach(function (g) { g.fields.forEach(function (f) { f.g = g.id; CFIELDS.push(f); }); });
    var CDEFAULTS = {
      brand: "Englirise Kareem Farrag",
      tagline: "RAISE YOUR ENGLISH",
      title: "CERTIFICATE",
      subtitle: "OF ACHIEVEMENT",
      lead: "THIS IS TO CERTIFY THAT",
      body: "We truly appreciate your efforts. Keep going and never give up|hope all your dreams come true one day.",
      signature: "Mr.Kareem Farrag",
      signer: "Mr.Kareem Farrag",
      signer_role: "Founder & Instructor, Englirise"
    };

    var textBox = el("div", "adm-list");
    host.appendChild(el("h3", null, "نصوص الشهادة والخلفية"));
    host.appendChild(el("p", "adm-hint", "أي تعديل هنا يظهر في صفحة الشهادة والـPDF على طول. لو الخانة اتفضّت بيرجع النص الأصلي."));
    host.appendChild(textBox);
    var saved = {};
    var draft = {};
    var bgDraft = null;

    function paintTexts() {
      textBox.textContent = "";

      /* معاينة حية للشهادة: نفس صفحة الشهادة في وضع preview، وبتتحدث وأنت بتكتب. */
      var pvCard = el("section", "adm-card");
      pvCard.appendChild(el("strong", null, "معاينة الشهادة"));
      pvCard.appendChild(el("p", "adm-hint", "دي نفس شكل الشهادة — بتتحدّث أول ما تكتب. الاسم هنا تجريبي."));
      var frame = document.createElement("iframe");
      frame.src = "certificate.html?preview=1";
      frame.style.cssText = "width:100%;height:230px;border:1px solid var(--adm-edge,#33475b);border-radius:12px;background:#0d1b2a";
      frame.setAttribute("loading", "lazy");
      pvCard.appendChild(frame);
      textBox.appendChild(pvCard);
      function pushPreview(key, value) {
        try {
          if (frame.contentWindow) frame.contentWindow.postMessage({ type: "cert-text", key: key, value: value }, location.origin);
        } catch (e) {}
      }
      function pushBg(value) {
        try {
          if (frame.contentWindow) frame.contentWindow.postMessage({ type: "cert-bg", value: value }, location.origin);
        } catch (e) {}
      }
      var bgCard = el("section", "adm-card");
      bgCard.appendChild(el("strong", null, "خلفية الشهادة"));
      var bgPrev = document.createElement("img");
      bgPrev.style.cssText = "max-width:100%;border-radius:10px;margin:8px 0;border:1px solid var(--edge,#1B2D42)";
      bgPrev.src = bgDraft != null ? bgDraft : (saved["cert.bg"] || "assets/cert/cert-bg.png");
      bgCard.appendChild(bgPrev);
      var bgIn = U.input({ placeholder: "رابط صورة الخلفية (أو ارفع صورة)" });
      bgIn.value = saved["cert.bg"] || "";
      bgCard.appendChild(bgIn);
      var bgAct = el("div", "adm-actions");
      bgAct.appendChild(U.button("ارفع صورة", "ghost", function () {
        var inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*";
        inp.addEventListener("change", function () {
          var f = inp.files && inp.files[0];
          if (!f) return;
          var name = "cert-bg-" + Date.now() + "." + (f.name.split(".").pop() || "png");
          client().storage.from("site-assets").upload(name, f, { upsert: true }).then(function (r) {
            if (r.error) { toast("مش قادر أرفع: " + r.error.message, 1); return; }
            var pub = client().storage.from("site-assets").getPublicUrl(name);
            bgIn.value = pub.data.publicUrl;
            draft["cert.bg"] = pub.data.publicUrl;
            bgPrev.src = pub.data.publicUrl;
            toast("الصورة اترفعت — اضغط احفظ");
          });
        });
        inp.click();
      }));
      bgAct.appendChild(U.button("رجّع الخلفية الأصلية", "ghost", function () {
        client().from("site_images").delete().eq("key", "cert.bg").then(function () {
          delete saved["cert.bg"];
          bgIn.value = "";
          bgPrev.src = "assets/cert/cert-bg.png";
          toast("رجعت للخلفية الأصلية");
        });
      }));
      bgCard.appendChild(bgAct);
      bgIn.addEventListener("input", function () {
        draft["cert.bg"] = bgIn.value.trim();
        bgPrev.src = bgIn.value.trim() || "assets/cert/cert-bg.png";
        pushBg(bgIn.value.trim());
      });
      frame.addEventListener("load", function () {
        CFIELDS.forEach(function (f) {
          var v = saved["cert." + f.k] != null ? saved["cert." + f.k] : (CDEFAULTS[f.k] || "");
          pushPreview(f.k, v);
        });
        pushBg(saved["cert.bg"] || "");
      });
      textBox.appendChild(bgCard);

      var lastGroup = null;
      CFIELDS.forEach(function (f) {
        if (f.g !== lastGroup) {
          lastGroup = f.g;
          var gi = 0;
          GROUPS.forEach(function (g, idx) { if (g.id === f.g) gi = idx; });
          textBox.appendChild(el("h3", null, GROUPS[gi].label));
        }
        var card = el("section", "adm-card");
        card.appendChild(el("strong", null, f.label));
        var inp = document.createElement(f.type === "short" ? "input" : "textarea");
        inp.className = "adm-search";
        if (f.type !== "short") inp.rows = 3;
        inp.dir = "ltr";
        inp.value = saved["cert." + f.k] != null ? saved["cert." + f.k] : (CDEFAULTS[f.k] || "");
        card.appendChild(inp);
        /* المعاينة تحت الحقل كانت بتبان كأنها خانة تانية بنفس القيمة، فبنسميها
           بوضوح «معاينة على الشهادة» وبنفرّق شكلها عن خانة الكتابة. */
        var prevBox = el("div", "adm-preview");
        prevBox.appendChild(el("span", "adm-preview-tag", "معاينة على الشهادة"));
        var prev = el("p", null, inp.value);
        prev.dir = "ltr";
        prevBox.appendChild(prev);
        card.appendChild(prevBox);
        inp.addEventListener("input", function () {
          prev.textContent = inp.value;
          draft["cert." + f.k] = inp.value;
          pushPreview(f.k, inp.value);
        });
        textBox.appendChild(card);
      });

      var bar2 = el("div", "adm-bar");
      bar2.appendChild(U.button("احفظ نصوص الشهادة", "", function () {
        var keys = Object.keys(draft);
        if (!keys.length) { toast("مفيش تعديل"); return; }
        var rows2 = keys.filter(function (k) { return String(draft[k]).trim(); }).map(function (k) {
          return { key: k, url: String(draft[k]).trim(), updated_at: new Date().toISOString() };
        });
        var clears = keys.filter(function (k) { return !String(draft[k]).trim(); });
        var chain = Promise.resolve();
        if (clears.length) chain = client().from("site_images").delete().in("key", clears);
        chain.then(function () {
          if (!rows2.length) return null;
          return client().from("site_images").upsert(rows2, { onConflict: "key" });
        }).then(function (r) {
          if (r && r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          rows2.forEach(function (x) { saved[x.key] = x.url; });
          clears.forEach(function (k) { delete saved[k]; });
          draft = {};
          toast("اتحفظ — الشهادات الجديدة هتطلع بالنصوص دي");
          paintTexts();
        }).catch(function (e) { toast("مش قادر أحفظ: " + (e && e.message ? e.message : "خطأ"), 1); });
      }));
      textBox.appendChild(bar2);
    }

    client().from("site_images").select("key,url").like("key", "cert.%").then(function (r) {
      (r && r.data ? r.data : []).forEach(function (x) { saved[String(x.key)] = x.url; });
      paintTexts();
    });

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
