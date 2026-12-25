/* شاشة «المراحل والصفوف»: إظهار/إخفاء المرحلة، ترتيب المراحل، صورة لكل مرحلة،
   إظهار/إخفاء أي صف، ترتيب الصفوف، وتعديل النص اللي بيظهر على صفحة كل صف.
   التخزين في site_images (grade.cfg + text.gradestage.<id>.img +
   text.gradepage.<slug>.tag/.note) — نفس جدول «نصوص الموقع»، فالتعديل بيظهر
   على الموقع من غير نشر جديد. الصور بتترفع على نفس bucket صور الكورسات. */
(function () {
  "use strict";
  var SCREEN = "gradepages";
  var KEY = "grade.cfg";
  var GP = "text.gradepage.";
  var GS = "text.gradestage.";
  var BUCKET = "course-covers";
  /* مسارات مهارات اللغة (أمريكي/بريطاني): لكل واحد صورة كارت زي كروت الصفوف. */
  var TRACKS = [
    { key: "accent-us", name: "الأكسنت الأمريكي" },
    { key: "accent-uk", name: "الأكسنت البريطاني" }
  ];
  /* صورة لكل مستوى جوه كل مسار: accent-us-a1 … accent-uk-c2. */
  var LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

  function client() { return window.__sb; }

  function screen(host) {
    var U = window.ADM_UI;
    var G = window.EGGrade;
    if (!U || !G) return;
    var el = U.el, toast = U.toastHost(host);
    var cfg = { order: [], hidden: [], stages: { prep: 1, sec: 1 }, stageOrder: [] };
    var texts = {};
    var stageImgs = {};
    var gradeImgs = {};
    var body, stageRow;

    host.innerHTML = "";
    var head = el("div", "adm-card");
    head.appendChild(el("h2", null, "المراحل والصفوف"));
    head.appendChild(el("p", "adm-hint", "دي الصفحة اللي بتحدد شكل الرئيسية وصفحات المراحل: المراحل اللي تظهر وترتيبها وصورتها، وترتيب الصفوف جواها، والنص اللي بيتكتب على صفحة كل صف. أي تعديل بيظهر على الموقع بعد ما تحفظ (مفيش حاجة محتاجة نشر)."));
    host.appendChild(head);

    var stagesBox = el("div", "adm-card");
    stagesBox.appendChild(el("h3", null, "المراحل"));
    stagesBox.appendChild(el("p", "adm-hint", "صورة المرحلة بتظهر كخلفية للكارت الكبير في الرئيسية وصفحة المرحلة. لو مفيش صورة، الكارت بياخد التدرّج اللوني بتاع المنصة."));
    stageRow = el("div", "gp-adm-list");
    stagesBox.appendChild(stageRow);
    host.appendChild(stagesBox);

    var gradesBox = el("div", "adm-card");
    gradesBox.appendChild(el("h3", null, "الصفوف"));
    gradesBox.appendChild(el("p", "adm-hint", "«ظاهر» معناها إن كارت الصف بيظهر في صفحة مرحلته. السطر التعريفي والملاحظة بيظهروا على صفحة الصف نفسها. لو الصف لسه من غير دروس، الصفحة بتقول للطالب إن المحتوى جاي قريب."));
    body = el("div", "gp-adm-list");
    gradesBox.appendChild(body);
    host.appendChild(gradesBox);

    var tracksBox = el("div", "adm-card");
    tracksBox.appendChild(el("h3", null, "صور مسارات مهارات اللغة"));
    tracksBox.appendChild(el("p", "adm-hint", "صورة كارت المسار في صفحة «مهارات اللغة» (الأكسنت الأمريكي والبريطاني)، وصورة لكل مستوى A1–C2 جوه المسار. الصورة بتظهر بانر فوق الكارت، ولو مفيش صورة الكارت بيفضل شكله الحالي بتدرّج المنصة."));
    var tracksRow = el("div", "gp-adm-list");
    tracksBox.appendChild(tracksRow);
    host.appendChild(tracksBox);

    var bar = el("div", "adm-bar");
    var save = U.button("احفظ التعديلات", "", function () { persist(); });
    bar.appendChild(save);
    host.appendChild(bar);

    var style = el("style");
    style.textContent =
      "#adm-screen .gp-adm-list{display:grid;gap:10px;margin-top:6px}" +
      "#adm-screen .gp-adm-g{border:1px solid var(--edge,#33475b);border-radius:14px;padding:12px;display:grid;gap:8px;background:rgba(255,255,255,.02)}" +
      "#adm-screen .gp-adm-gtop{display:flex;flex-wrap:wrap;gap:8px;align-items:center}" +
      "#adm-screen .gp-adm-gname{font-weight:800;font-size:.95rem;min-width:110px}" +
      "#adm-screen .gp-adm-stage{font-size:.72rem;opacity:.75}" +
      "#adm-screen .gp-adm-grow{display:grid;grid-template-columns:1fr 1fr;gap:8px}" +
      "#adm-screen .gp-adm-thumb{width:74px;height:46px;border-radius:8px;object-fit:cover;border:1px solid var(--edge,#33475b);background:linear-gradient(135deg,#0B2230,#0A93A6)}" +
      "#adm-screen .gp-adm-lvs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}" +
      "#adm-screen .gp-adm-lv{display:flex;align-items:center;gap:6px;min-width:0;padding:6px;border:1px dashed var(--edge,#33475b);border-radius:10px}" +
      "#adm-screen .gp-adm-lvcode{font-weight:800;font-size:.78rem;min-width:26px;direction:ltr;unicode-bidi:isolate}" +
      "#adm-screen .gp-adm-thumb-s{width:52px;height:34px}" +
      "@media(max-width:640px){#adm-screen .gp-adm-lvs{grid-template-columns:1fr}}" +
      "@media(max-width:640px){#adm-screen .gp-adm-grow{grid-template-columns:1fr}}";
    host.appendChild(style);

    function stageUrlFor(id) { return G.stageUrl(id); }

    function uploadStageImage(id, file) {
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) { toast("الصورة كبيرة — خليها أقل من 4 ميجا", 1); return; }
      var ext = (String(file.name).split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var path = "stage-" + id + "." + ext;
      var st = client().storage.from(BUCKET);
      st.upload(path, file, { contentType: file.type || "image/jpeg", upsert: true }).then(function (u) {
        if (u.error) { toast("مش قادر أرفع الصورة: " + u.error.message, 1); return; }
        var url = st.getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
        stageImgs[id] = url;
        drawStages();
        toast("الصورة اترفعت — اضغط «احفظ التعديلات»");
      }, function (e) { toast("مش قادر أرفع الصورة: " + (e && e.message ? e.message : e), 1); });
    }

    function uploadTrackImage(key, file) {
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) { toast("الصورة كبيرة — خليها أقل من 4 ميجا", 1); return; }
      var ext = (String(file.name).split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var path = "track-" + key + "." + ext;
      var st = client().storage.from(BUCKET);
      st.upload(path, file, { contentType: file.type || "image/jpeg", upsert: true }).then(function (u) {
        if (u.error) { toast("مش قادر أرفع الصورة: " + u.error.message, 1); return; }
        gradeImgs[key] = st.getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
        drawTracks();
        toast("الصورة اترفعت — اضغط «احفظ التعديلات»");
      }, function (e) { toast("مش قادر أرفع الصورة: " + (e && e.message ? e.message : e), 1); });
    }

    function drawTracks() {
      if (!tracksRow) return;
      tracksRow.textContent = "";
      /* كارت «مهارات اللغة» نفسه (الكارت اللي بيفتح المسار من صفحة الكورسات). */
      (function () {
        var row = el("div", "gp-adm-g");
        var top = el("div", "gp-adm-gtop");
        top.appendChild(el("span", "gp-adm-gname", "كارت «مهارات اللغة»"));
        row.appendChild(top);
        var imgRow = el("div", "gp-adm-gtop");
        var thumb = document.createElement("img");
        thumb.className = "gp-adm-thumb";
        thumb.alt = "";
        if (gradeImgs.skills) thumb.src = gradeImgs.skills;
        imgRow.appendChild(thumb);
        var pick = document.createElement("input");
        pick.type = "file";
        pick.accept = "image/*";
        pick.className = "adm-search";
        pick.style.maxWidth = "230px";
        pick.addEventListener("change", function () {
          if (pick.files && pick.files[0]) uploadTrackImage("skills", pick.files[0]);
        });
        imgRow.appendChild(pick);
        if (gradeImgs.skills) {
          var clr = U.button("امسح الصورة", "ghost", function () {
            delete gradeImgs.skills;
            drawTracks();
            toast("الصورة اتشالت — اضغط «احفظ التعديلات»");
          });
          clr.type = "button";
          imgRow.appendChild(clr);
        }
        row.appendChild(imgRow);
        tracksRow.appendChild(row);
      })();
      TRACKS.forEach(function (t) {
        var row = el("div", "gp-adm-g");
        var top = el("div", "gp-adm-gtop");
        top.appendChild(el("span", "gp-adm-gname", t.name));
        row.appendChild(top);
        var imgRow = el("div", "gp-adm-gtop");
        var thumb = document.createElement("img");
        thumb.className = "gp-adm-thumb";
        thumb.alt = "";
        if (gradeImgs[t.key]) thumb.src = gradeImgs[t.key];
        imgRow.appendChild(thumb);
        var pick = document.createElement("input");
        pick.type = "file";
        pick.accept = "image/*";
        pick.className = "adm-search";
        pick.style.maxWidth = "230px";
        pick.addEventListener("change", function () {
          if (pick.files && pick.files[0]) uploadTrackImage(t.key, pick.files[0]);
        });
        imgRow.appendChild(pick);
        if (gradeImgs[t.key]) {
          var clr = U.button("امسح الصورة", "ghost", function () {
            delete gradeImgs[t.key];
            drawTracks();
            toast("الصورة اتشالت — اضغط «احفظ التعديلات»");
          });
          clr.type = "button";
          imgRow.appendChild(clr);
        }
        row.appendChild(imgRow);
        /* صورة كل مستوى جوه المسار */
        var lvBox = el("div", "gp-adm-lvs");
        LEVELS.forEach(function (lv) {
          var lk = t.key + "-" + lv.toLowerCase();
          var lrow = el("div", "gp-adm-lv");
          lrow.appendChild(el("span", "gp-adm-lvcode", lv));
          var lthumb = document.createElement("img");
          lthumb.className = "gp-adm-thumb gp-adm-thumb-s";
          lthumb.alt = "";
          if (gradeImgs[lk]) lthumb.src = gradeImgs[lk];
          lrow.appendChild(lthumb);
          var lpick = document.createElement("input");
          lpick.type = "file";
          lpick.accept = "image/*";
          lpick.className = "adm-search";
          lpick.style.maxWidth = "170px";
          lpick.addEventListener("change", function () {
            if (lpick.files && lpick.files[0]) uploadTrackImage(lk, lpick.files[0]);
          });
          lrow.appendChild(lpick);
          if (gradeImgs[lk]) {
            var lclr = U.button("امسح", "ghost", function () {
              delete gradeImgs[lk];
              drawTracks();
              toast("الصورة اتشالت — اضغط «احفظ التعديلات»");
            });
            lclr.type = "button";
            lrow.appendChild(lclr);
          }
          lvBox.appendChild(lrow);
        });
        row.appendChild(lvBox);
        tracksRow.appendChild(row);
      });
    }

    function uploadGradeImage(slug, file) {
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) { toast("الصورة كبيرة — خليها أقل من 4 ميجا", 1); return; }
      var ext = (String(file.name).split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      var path = "grade-" + slug + "." + ext;
      var st = client().storage.from(BUCKET);
      st.upload(path, file, { contentType: file.type || "image/jpeg", upsert: true }).then(function (u) {
        if (u.error) { toast("مش قادر أرفع الصورة: " + u.error.message, 1); return; }
        var url = st.getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
        gradeImgs[slug] = url;
        drawGrades();
        toast("الصورة اترفعت — اضغط «احفظ التعديلات»");
      }, function (e) { toast("مش قادر أرفع الصورة: " + (e && e.message ? e.message : e), 1); });
    }

    function stageCard(s) {
      var card = el("div", "gp-adm-g");
      var top = el("div", "gp-adm-gtop");
      var order = cfg.stageOrder && cfg.stageOrder.length ? cfg.stageOrder.slice() : G.STAGES.map(function (x) { return x.id; });
      var i = order.indexOf(s.id);
      var up = U.button("▲", "ghost", function () { moveStage(s.id, -1); });
      var dn = U.button("▼", "ghost", function () { moveStage(s.id, 1); });
      up.type = "button"; dn.type = "button"; up.title = "اطلع فوق"; dn.title = "انزل تحت";
      if (i <= 0) up.disabled = true;
      if (i === order.length - 1) dn.disabled = true;
      top.appendChild(up); top.appendChild(dn);
      top.appendChild(el("span", "gp-adm-gname", s.name));
      var on = !!cfg.stages[s.id];
      var tg = U.button(on ? "ظاهرة" : "مخفية", on ? "" : "ghost", function () {
        cfg.stages[s.id] = cfg.stages[s.id] ? 0 : 1;
        drawStages();
      });
      tg.type = "button";
      top.appendChild(tg);
      var open = el("a", "adm-btn ghost", "افتح الصفحة");
      open.href = stageUrlFor(s.id);
      open.target = "_blank";
      open.rel = "noopener";
      open.style.textDecoration = "none";
      top.appendChild(open);
      card.appendChild(top);

      var row = el("div", "gp-adm-gtop");
      var thumb = document.createElement("img");
      thumb.className = "gp-adm-thumb";
      thumb.alt = "";
      if (stageImgs[s.id]) thumb.src = stageImgs[s.id];
      row.appendChild(thumb);
      var pick = document.createElement("input");
      pick.type = "file";
      pick.accept = "image/*";
      pick.className = "adm-search";
      pick.style.maxWidth = "230px";
      pick.addEventListener("change", function () {
        if (pick.files && pick.files[0]) uploadStageImage(s.id, pick.files[0]);
      });
      row.appendChild(pick);
      if (stageImgs[s.id]) {
        var clr = U.button("امسح الصورة", "ghost", function () {
          delete stageImgs[s.id];
          drawStages();
          toast("الصورة اتشالت — اضغط «احفظ التعديلات»");
        });
        clr.type = "button";
        row.appendChild(clr);
      }
      card.appendChild(row);
      return card;
    }

    function moveStage(id, dir) {
      var order = cfg.stageOrder && cfg.stageOrder.length ? cfg.stageOrder.slice() : G.STAGES.map(function (x) { return x.id; });
      var i = order.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= order.length) return;
      var t = order[i]; order[i] = order[j]; order[j] = t;
      cfg.stageOrder = order;
      drawStages();
    }

    function drawStages() {
      stageRow.textContent = "";
      var order = cfg.stageOrder && cfg.stageOrder.length ? cfg.stageOrder.slice() : G.STAGES.map(function (x) { return x.id; });
      G.STAGES.forEach(function (s) { if (order.indexOf(s.id) < 0) order.push(s.id); });
      order.forEach(function (id) {
        var s = null;
        for (var k = 0; k < G.STAGES.length; k++) if (G.STAGES[k].id === id) s = G.STAGES[k];
        if (s) stageRow.appendChild(stageCard(s));
      });
    }

    function orderedSlugs() {
      var list = G.GRADES.map(function (g) { return g.slug; });
      var out = [];
      cfg.order.forEach(function (s) { if (list.indexOf(s) >= 0 && out.indexOf(s) < 0) out.push(s); });
      list.forEach(function (s) { if (out.indexOf(s) < 0) out.push(s); });
      return out;
    }
    function move(slug, dir) {
      var o = orderedSlugs();
      var i = o.indexOf(slug), j = i + dir;
      if (i < 0 || j < 0 || j >= o.length) return;
      var t = o[i]; o[i] = o[j]; o[j] = t;
      cfg.order = o;
      drawGrades();
    }
    function toggleHidden(slug) {
      var i = cfg.hidden.indexOf(slug);
      if (i >= 0) cfg.hidden.splice(i, 1); else cfg.hidden.push(slug);
      drawGrades();
    }
    function textRow(label, slug, field, ph) {
      var inp = document.createElement("input");
      inp.className = "adm-search";
      inp.type = "text";
      inp.value = texts[slug + "." + field] || "";
      inp.placeholder = ph;
      inp.addEventListener("input", function () {
        var v = inp.value.trim();
        if (v) texts[slug + "." + field] = v; else delete texts[slug + "." + field];
      });
      return U.field(label, inp);
    }
    function drawGrades() {
      body.textContent = "";
      var order = orderedSlugs();
      order.forEach(function (slug, idx) {
        var g = G.bySlug(slug);
        if (!g) return;
        var card = el("div", "gp-adm-g");
        var top = el("div", "gp-adm-gtop");
        var up = U.button("▲", "ghost", function () { move(slug, -1); });
        var dn = U.button("▼", "ghost", function () { move(slug, 1); });
        up.type = "button"; dn.type = "button";
        up.title = "اطلع فوق"; dn.title = "انزل تحت";
        if (idx === 0) up.disabled = true;
        if (idx === order.length - 1) dn.disabled = true;
        top.appendChild(up); top.appendChild(dn);
        top.appendChild(el("span", "gp-adm-gname", g.name));
        top.appendChild(el("span", "gp-adm-stage", G.stageName(g.stage)));
        var hidden = cfg.hidden.indexOf(slug) >= 0;
        var tg = U.button(hidden ? "مخفي" : "ظاهر", hidden ? "ghost" : "", function () { toggleHidden(slug); });
        tg.type = "button";
        top.appendChild(tg);
        var open = el("a", "adm-btn ghost", "افتح الصفحة");
        open.href = G.url(slug);
        open.target = "_blank";
        open.rel = "noopener";
        open.style.textDecoration = "none";
        top.appendChild(open);
        var terms = el("div", "gp-adm-gtop");
        [1, 2].forEach(function (n) {
          var hid = texts[slug + ".term" + n] === "0";
          var tb = U.button("الترم " + (n === 1 ? "الأول" : "الثاني") + ": " + (hid ? "مخفي" : "ظاهر"), hid ? "ghost" : "", function () {
            if (texts[slug + ".term" + n] === "0") delete texts[slug + ".term" + n];
            else texts[slug + ".term" + n] = "0";
            drawGrades();
          });
          tb.type = "button";
          terms.appendChild(tb);
        });
        card.appendChild(terms);
        card.appendChild(top);
        /* صورة كارت الصف: بتظهر كخلفية للكارت الكبير في صفحة المرحلة */
        var imgRow = el("div", "gp-adm-gtop");
        var thumb = document.createElement("img");
        thumb.className = "gp-adm-thumb";
        thumb.alt = "";
        if (gradeImgs[slug]) thumb.src = gradeImgs[slug];
        imgRow.appendChild(thumb);
        var pickImg = document.createElement("input");
        pickImg.type = "file";
        pickImg.accept = "image/*";
        pickImg.className = "adm-search";
        pickImg.style.maxWidth = "230px";
        pickImg.addEventListener("change", function () {
          if (pickImg.files && pickImg.files[0]) uploadGradeImage(slug, pickImg.files[0]);
        });
        imgRow.appendChild(pickImg);
        if (gradeImgs[slug]) {
          var clrImg = U.button("امسح الصورة", "ghost", function () {
            delete gradeImgs[slug];
            drawGrades();
            toast("الصورة اتشالت — اضغط «احفظ التعديلات»");
          });
          clrImg.type = "button";
          imgRow.appendChild(clrImg);
        }
        card.appendChild(imgRow);
        var row = el("div", "gp-adm-grow");
        row.appendChild(textRow("السطر التعريفي على صفحة الصف", slug, "tag", g.tag));
        row.appendChild(textRow("ملاحظة إضافية (اختياري)", slug, "note", "مثال: الدروس بتنزل أسبوعيًا"));
        var grow2 = el("div", "gp-adm-grow");
        grow2.appendChild(textRow("لينك جروب واتساب الصف (اختياري)", slug, "group", "https://chat.whatsapp.com/… — لو فاضي مش هيظهر"));
        card.appendChild(grow2);
        card.appendChild(row);
        body.appendChild(card);
      });
    }

    function persist() {
      var rows = [{
        key: KEY,
        url: JSON.stringify({
          order: orderedSlugs(),
          hidden: cfg.hidden,
          stages: cfg.stages,
          stageOrder: cfg.stageOrder && cfg.stageOrder.length ? cfg.stageOrder : G.STAGES.map(function (s) { return s.id; })
        }),
        updated_at: new Date().toISOString()
      }];
      var clears = [];
      G.STAGES.forEach(function (s) {
        var k = GS + s.id + ".img";
        if (stageImgs[s.id]) rows.push({ key: k, url: stageImgs[s.id], updated_at: new Date().toISOString() });
        else clears.push(k);
      });
      var skKey = GP + "skills.img";
      if (gradeImgs.skills) rows.push({ key: skKey, url: gradeImgs.skills, updated_at: new Date().toISOString() });
      else clears.push(skKey);
      TRACKS.forEach(function (t) {
        var tk = GP + t.key + ".img";
        if (gradeImgs[t.key]) rows.push({ key: tk, url: gradeImgs[t.key], updated_at: new Date().toISOString() });
        else clears.push(tk);
        LEVELS.forEach(function (lv) {
          var lk = t.key + "-" + lv.toLowerCase();
          var lkey = GP + lk + ".img";
          if (gradeImgs[lk]) rows.push({ key: lkey, url: gradeImgs[lk], updated_at: new Date().toISOString() });
          else clears.push(lkey);
        });
      });
      G.GRADES.forEach(function (g) {
        var ik = GP + g.slug + ".img";
        if (gradeImgs[g.slug]) rows.push({ key: ik, url: gradeImgs[g.slug], updated_at: new Date().toISOString() });
        else clears.push(ik);
        ["tag", "note", "group", "term1", "term2"].forEach(function (f) {
          var k = GP + g.slug + "." + f;
          var v = (texts[g.slug + "." + f] || "").trim();
          if (v) rows.push({ key: k, url: v, updated_at: new Date().toISOString() });
          else clears.push(k);
        });
      });
      save.disabled = true;
      var chain = Promise.resolve();
      if (clears.length) {
        chain = client().from("site_images").delete().in("key", clears).then(function (r) {
          if (r.error) throw r.error;
        });
      }
      chain.then(function () {
        return client().from("site_images").upsert(rows, { onConflict: "key" });
      }).then(function (r) {
        save.disabled = false;
        if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
        toast("اتحفظ — التعديل ظاهر على الموقع دلوقتي");
      }).catch(function (e) {
        save.disabled = false;
        toast("مش قادر أحفظ: " + (e && e.message ? e.message : e), 1);
      });
    }

    function applyCfgRow(row) {
      if (!row) return;
      try {
        var v = JSON.parse(row.url || "{}");
        if (Array.isArray(v.order)) cfg.order = v.order;
        if (Array.isArray(v.hidden)) cfg.hidden = v.hidden;
        if (Array.isArray(v.stageOrder)) cfg.stageOrder = v.stageOrder;
        if (v.stages) cfg.stages = { prep: v.stages.prep ? 1 : 0, sec: v.stages.sec ? 1 : 0 };
      } catch (e) {}
    }

    drawStages();
    drawGrades();
    drawTracks();
    if (!client()) { toast("مش قادر أوصل للداتابيز", 1); return; }
    client().from("site_images").select("key,url").eq("key", KEY).then(function (r) {
      applyCfgRow(r && r.data && r.data[0]);
      drawStages(); drawGrades();
      return client().from("site_images").select("key,url").like("key", "text.gradestage.%");
    }, function () { return { data: [] }; }).then(function (r) {
      ((r && r.data) || []).forEach(function (x) {
        if (x && x.key && String(x.key).indexOf(GS) === 0) stageImgs[String(x.key).slice(GS.length).replace(/\.img$/, "")] = x.url;
      });
      return client().from("site_images").select("key,url").like("key", "text.gradepage.%");
    }).then(function (r) {
      ((r && r.data) || []).forEach(function (x) {
        if (!x || !x.key || String(x.key).indexOf(GP) !== 0) return;
        var sub = String(x.key).slice(GP.length);
        if (/\.img$/.test(sub)) gradeImgs[sub.replace(/\.img$/, "")] = x.url;
        else texts[sub] = x.url;
      });
      drawStages(); drawGrades(); drawTracks();
    }, function () { drawStages(); drawGrades(); drawTracks(); });
  }

  function mount() {
    var nav = document.getElementById("adm-nav");
    if (!nav) { setTimeout(mount, 500); return; }
    if (document.getElementById("adm-nav-gradepages")) return;
    var btn = document.createElement("button");
    btn.className = "adm-navbtn";
    btn.type = "button";
    btn.id = "adm-nav-gradepages";
    btn.setAttribute("data-screen", SCREEN);
    btn.textContent = "المراحل والصفوف";
    nav.appendChild(btn);
    window.ADM_SCREENS = window.ADM_SCREENS || {};
    window.ADM_SCREENS[SCREEN] = screen;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
