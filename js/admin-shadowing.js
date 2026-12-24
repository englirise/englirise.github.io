/* شاشة «الشادوينج» — دروس Shadowing وأسطرها من غير كود:
   المستوى، العنوان، الوصف، صورة الغلاف، الترتيب، الظهور، ونص كل سطر
   مع النطق (IPA) وملف الصوت (رفع أو رابط). نفس الجداول اللي صفحة shadow.html
   بتقرا منها: shadowing_lessons + shadowing_lines. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  var BUCKET = "site-assets";
  var MAX = 20 * 1024 * 1024;

  function client() { return window.__sb; }
  function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " ميجا" : Math.max(1, Math.round(n / 1024)) + " كيلو"; }

  window.ADM_SCREENS.shadowing = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var state = { lessons: [], lines: {}, open: null };

    host.appendChild(el("p", "adm-hint", "دروس الشادوينج اللي بتظهر في صفحة shadow.html: المستوى، العنوان، الغلاف، وكل سطر بنصه ونطقه وصوته. أي حفظ هنا بيظهر للطالب على طول."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ درس جديد", "", function () { addLesson(); }));
    host.appendChild(bar);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الدروس…"));
      var c = client();
      c.from("shadowing_lessons").select("id,level,title,subtitle,cover_url,position,published").order("position").then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الدروس: " + r.error.message)); return; }
        state.lessons = r.data || [];
        if (!state.lessons.length) { draw(); return; }
        c.from("shadowing_lines").select("id,lesson_id,position,text,ipa,ipa_ar,audio_url").order("position").then(function (lr) {
          state.lines = {};
          ((lr && lr.data) || []).forEach(function (x) { (state.lines[x.lesson_id] = state.lines[x.lesson_id] || []).push(x); });
          draw();
        }, function () { draw(); });
      });
    }

    function draw() {
      list.textContent = "";
      if (!state.lessons.length) { list.appendChild(el("p", "adm-hint", "مفيش دروس شادوينج لسه — ضيف أول درس.")); return; }
      state.lessons.forEach(function (l, i) { list.appendChild(lessonCard(l, i)); });
    }

    function lessonCard(l, idx) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, (l.level || "") + " · " + (l.title || "درس")));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (l.published ? "ok" : "off"), l.published ? "ظاهر" : "مخفي"));
      chips.appendChild(el("span", "adm-chip", ((state.lines[l.id] || []).length) + " سطر"));
      chips.appendChild(U.button("↑", "ghost", function () { move(idx, -1); }));
      chips.appendChild(U.button("↓", "ghost", function () { move(idx, 1); }));
      chips.appendChild(U.button(l.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("shadowing_lessons").update({ published: !l.published }).eq("id", l.id).then(function (r) {
          if (r.error) { toast("مش قادر أغيّر: " + r.error.message, 1); return; }
          l.published = !l.published; draw();
        });
      }));
      chips.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف درس «" + (l.title || "") + "»؟",
          body: "هيتشال هو وكل أسطره من صفحة الشادوينج.",
          onYes: function () {
            client().from("shadowing_lessons").delete().eq("id", l.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("الدرس اتمسح"); load();
            });
          }
        });
      }));
      head.appendChild(chips);
      box.appendChild(head);

      var level = U.input({ placeholder: "المستوى (A1 / A2 / B1)" });
      level.value = l.level || "A1";
      level.dir = "ltr";
      var title = U.input({ placeholder: "عنوان الدرس (بالإنجليزي)" });
      title.value = l.title || ""; title.dir = "ltr";
      var sub = U.input({ placeholder: "وصف قصير تحت العنوان" });
      sub.value = l.subtitle || ""; sub.dir = "ltr";
      box.appendChild(U.field("المستوى", level));
      box.appendChild(U.field("العنوان", title));
      box.appendChild(U.field("الوصف", sub));

      var cover = U.fileField({ label: "صورة الغلاف", empty: "مفيش صورة" });
      cover.input.accept = "image/*";
      box.appendChild(U.field("الغلاف", cover.wrap));
      if (l.cover_url) box.appendChild(el("p", "adm-hint", "فيه غلاف مرفوع بالفعل."));

      var acts = el("div", "adm-bar");
      acts.appendChild(U.button("احفظ بيانات الدرس", "go", function () {
        var f = cover.input.files && cover.input.files[0];
        var save = function (url) {
          var patch = { level: level.value.trim() || "A1", title: title.value.trim(), subtitle: sub.value.trim() || null };
          if (url) patch.cover_url = url;
          client().from("shadowing_lessons").update(patch).eq("id", l.id).then(function (r) {
            if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
            toast("اتحفظ ✓"); load();
          });
        };
        if (!f) { save(null); return; }
        if (f.size > MAX) { toast("الصورة أكبر من 20 ميجا", 1); return; }
        var path = "shadowing/" + Date.now() + "-" + f.name.replace(/[^\w.\-]+/g, "_");
        toast("بنرفع الصورة…");
        client().storage.from(BUCKET).upload(path, f, { contentType: f.type || "image/jpeg", upsert: false }).then(function (u) {
          if (u && u.error) { toast("الرفع فشل: " + u.error.message, 1); return; }
          var pub = client().storage.from(BUCKET).getPublicUrl(path);
          save(pub && pub.data ? pub.data.publicUrl : null);
        }, function (e) { toast("الرفع فشل: " + (e && e.message || e), 1); });
      }));
      acts.appendChild(U.button(state.open === l.id ? "اقفل الأسطر" : "أسطر الدرس (" + ((state.lines[l.id] || []).length) + ")", "ghost", function () {
        state.open = state.open === l.id ? null : l.id;
        draw();
      }));
      box.appendChild(acts);

      if (state.open === l.id) box.appendChild(linesEditor(l));
      return box;
    }

    function linesEditor(l) {
      var wrap = el("div", "adm-list");
      var rows = (state.lines[l.id] || []).slice();
      rows.forEach(function (ln, i) {
        var card = el("section", "adm-card");
        var head = el("div", "adm-card-head");
        head.appendChild(el("strong", null, "سطر " + (i + 1)));
        var chips = el("div", "adm-chips");
        chips.appendChild(U.button("↑", "ghost", function () { moveLine(l, i, -1); }));
        chips.appendChild(U.button("↓", "ghost", function () { moveLine(l, i, 1); }));
        chips.appendChild(U.button("حذف", "danger", function () {
          U.confirm({ title: "حذف السطر؟", onYes: function () {
            client().from("shadowing_lines").delete().eq("id", ln.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("السطر اتمسح"); load();
            });
          } });
        }));
        head.appendChild(chips);
        card.appendChild(head);

        var text = document.createElement("textarea");
        text.className = "adm-search"; text.rows = 2; text.dir = "ltr";
        text.placeholder = "نص الجملة بالإنجليزي";
        text.value = ln.text || "";
        card.appendChild(U.field("نص الجملة", text));

        var ipa = U.input({ placeholder: "/aɪ hæv ə kæt/" });
        ipa.value = ln.ipa || ""; ipa.dir = "ltr";
        card.appendChild(U.field("النطق (IPA) — اختياري", ipa));

        var ipaAr = U.input({ placeholder: "النطق بالحروف العربية (اختياري)" });
        ipaAr.value = ln.ipa_ar || "";
        card.appendChild(U.field("النطق بالعربي", ipaAr));

        var url = U.input({ placeholder: "رابط صوت السطر (اختياري)" });
        url.value = /^https?:/i.test(ln.audio_url || "") ? ln.audio_url : "";
        url.dir = "ltr";
        card.appendChild(U.field("رابط الصوت", url));

        var file = U.fileField({ label: "أو ارفع ملف صوت للسطر", empty: "مفيش ملف" });
        file.input.accept = "audio/*";
        card.appendChild(file.wrap);
        if (String(ln.audio_url || "").indexOf("http") === 0) card.appendChild(el("p", "adm-hint", "فيه صوت مربوط بالسطر ده بالفعل."));

        var save = U.button("احفظ السطر", "go", function () {
          var f = file.input.files && file.input.files[0];
          var apply = function (audioUrl) {
            var patch = { text: text.value.trim(), ipa: ipa.value.trim() || null, ipa_ar: ipaAr.value.trim() || null, audio_url: audioUrl };
            client().from("shadowing_lines").update(patch).eq("id", ln.id).then(function (r) {
              if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
              toast("السطر اتحفظ ✓"); load();
            });
          };
          if (!f) { apply(url.value.trim() || null); return; }
          if (f.size > MAX) { toast("الملف أكبر من 20 ميجا", 1); return; }
          var path = "shadowing/audio/" + Date.now() + "-" + f.name.replace(/[^\w.\-]+/g, "_");
          toast("بنرفع الصوت…");
          client().storage.from(BUCKET).upload(path, f, { contentType: f.type || "audio/mpeg", upsert: false }).then(function (u) {
            if (u && u.error) { toast("الرفع فشل: " + u.error.message, 1); return; }
            var pub = client().storage.from(BUCKET).getPublicUrl(path);
            apply(pub && pub.data ? pub.data.publicUrl : null);
          }, function (e) { toast("الرفع فشل: " + (e && e.message || e), 1); });
        });
        var bar2 = el("div", "adm-bar");
        bar2.appendChild(save);
        card.appendChild(bar2);
        wrap.appendChild(card);
      });

      wrap.appendChild(U.button("+ سطر جديد", "", function () {
        var pos = (state.lines[l.id] || []).length + 1;
        client().from("shadowing_lines").insert({ lesson_id: l.id, position: pos, text: "New line" }).then(function (r) {
          if (r.error) { toast("مش قادر أضيف: " + r.error.message, 1); return; }
          toast("السطر اتضاف — عدّل نصه"); load();
        });
      }));
      return wrap;
    }

    function addLesson() {
      var pos = state.lessons.reduce(function (m, l) { return Math.max(m, Number(l.position) || 0); }, 0) + 1;
      client().from("shadowing_lessons").insert({ level: "A1", title: "درس جديد", subtitle: "", position: pos, published: false }).then(function (r) {
        if (r.error) { toast("مش قادر أضيف: " + r.error.message, 1); return; }
        toast("الدرس اتضاف (مخفي) — عدّل بياناته وبعدين أظهره"); load();
      });
    }

    function move(idx, dir) {
      var j = idx + dir;
      if (j < 0 || j >= state.lessons.length) return;
      var a = state.lessons[idx], b = state.lessons[j];
      var pa = Number(a.position) || idx + 1, pb = Number(b.position) || j + 1;
      client().from("shadowing_lessons").update({ position: pb }).eq("id", a.id).then(function () {
        return client().from("shadowing_lessons").update({ position: pa }).eq("id", b.id);
      }).then(function () { load(); }, function (e) { toast("مش قادر أرتّب: " + (e && e.message || e), 1); });
    }

    function moveLine(l, idx, dir) {
      var rows = (state.lines[l.id] || []).slice();
      var j = idx + dir;
      if (j < 0 || j >= rows.length) return;
      var a = rows[idx], b = rows[j];
      var pa = Number(a.position) || idx + 1, pb = Number(b.position) || j + 1;
      client().from("shadowing_lines").update({ position: pb }).eq("id", a.id).then(function () {
        return client().from("shadowing_lines").update({ position: pa }).eq("id", b.id);
      }).then(function () { load(); }, function (e) { toast("مش قادر أرتّب: " + (e && e.message || e), 1); });
    }

    load();
  };
})();
