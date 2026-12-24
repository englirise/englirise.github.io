/* شاشة «القراءة» — كتب وفصول قسم القراءة من غير كود:
   الكتاب (مستوى، عنوان، مؤلف، غلاف، وصف، ترتيب، ظهور) وفصوله
   (نص الفصل، كلماته، وتمارينه). نفس الجداول اللي read.html بتقرا منها. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  var BUCKET = "site-assets";
  var MAX = 20 * 1024 * 1024;

  function client() { return window.__sb; }

  window.ADM_SCREENS.reading = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var state = { books: [], chapters: {}, open: null, chapter: null };

    host.appendChild(el("p", "adm-hint", "كتب قسم القراءة: المستوى، الغلاف، وفصول كل كتاب بنصها وكلماتها وتمارينها. المحتوى بيظهر في read.html على طول بعد الحفظ."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("+ كتاب جديد", "", addBook));
    host.appendChild(bar);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الكتب…"));
      var c = client();
      c.from("reading_books").select("id,level,title,author,cover_url,description,position,published").order("position").then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الكتب: " + r.error.message)); return; }
        state.books = r.data || [];
        c.from("reading_chapters").select("id,book_id,position,title,body,words,questions").order("position").then(function (lr) {
          state.chapters = {};
          ((lr && lr.data) || []).forEach(function (x) { (state.chapters[x.book_id] = state.chapters[x.book_id] || []).push(x); });
          draw();
        }, function () { draw(); });
      });
    }

    function draw() {
      list.textContent = "";
      if (!state.books.length) { list.appendChild(el("p", "adm-hint", "مفيش كتب لسه — ضيف أول كتاب.")); return; }
      state.books.forEach(function (b, i) { list.appendChild(bookCard(b, i)); });
    }

    function bookCard(b, idx) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, (b.level || "") + " · " + (b.title || "كتاب")));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (b.published ? "ok" : "off"), b.published ? "ظاهر" : "مخفي"));
      chips.appendChild(el("span", "adm-chip", ((state.chapters[b.id] || []).length) + " فصل"));
      chips.appendChild(U.button("↑", "ghost", function () { move(idx, -1); }));
      chips.appendChild(U.button("↓", "ghost", function () { move(idx, 1); }));
      chips.appendChild(U.button(b.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("reading_books").update({ published: !b.published }).eq("id", b.id).then(function (r) {
          if (r.error) { toast("مش قادر أغيّر: " + r.error.message, 1); return; }
          b.published = !b.published; draw();
        });
      }));
      chips.appendChild(U.button("حذف", "danger", function () {
        U.confirm({ title: "حذف «" + (b.title || "") + "»؟", body: "هيتشال هو وكل فصوله.", onYes: function () {
          client().from("reading_books").delete().eq("id", b.id).then(function (r) {
            if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
            toast("الكتاب اتمسح"); load();
          });
        } });
      }));
      head.appendChild(chips);
      box.appendChild(head);

      var level = U.input({ placeholder: "المستوى (A1 / A2 / B1)" }); level.value = b.level || "A1"; level.dir = "ltr";
      var title = U.input({ placeholder: "عنوان الكتاب" }); title.value = b.title || "";
      var author = U.input({ placeholder: "المؤلف (اختياري)" }); author.value = b.author || "";
      var desc = document.createElement("textarea"); desc.className = "adm-search"; desc.rows = 2;
      desc.placeholder = "وصف قصير"; desc.value = b.description || "";
      box.appendChild(U.field("المستوى", level));
      box.appendChild(U.field("العنوان", title));
      box.appendChild(U.field("المؤلف", author));
      box.appendChild(U.field("الوصف", desc));

      var cover = U.fileField({ label: "غلاف الكتاب", empty: "مفيش غلاف" });
      cover.input.accept = "image/*";
      box.appendChild(U.field("الغلاف", cover.wrap));

      var acts = el("div", "adm-bar");
      acts.appendChild(U.button("احفظ بيانات الكتاب", "go", function () {
        var f = cover.input.files && cover.input.files[0];
        var save = function (url) {
          var patch = { level: level.value.trim() || "A1", title: title.value.trim(), author: author.value.trim() || null, description: desc.value.trim() || null };
          if (url) patch.cover_url = url;
          client().from("reading_books").update(patch).eq("id", b.id).then(function (r) {
            if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
            toast("اتحفظ ✓"); load();
          });
        };
        if (!f) { save(null); return; }
        if (f.size > MAX) { toast("الصورة أكبر من 20 ميجا", 1); return; }
        var path = "reading/" + Date.now() + "-" + f.name.replace(/[^\w.\-]+/g, "_");
        toast("بنرفع الغلاف…");
        client().storage.from(BUCKET).upload(path, f, { contentType: f.type || "image/jpeg", upsert: false }).then(function (u) {
          if (u && u.error) { toast("الرفع فشل: " + u.error.message, 1); return; }
          var pub = client().storage.from(BUCKET).getPublicUrl(path);
          save(pub && pub.data ? pub.data.publicUrl : null);
        }, function (e) { toast("الرفع فشل: " + (e && e.message || e), 1); });
      }));
      acts.appendChild(U.button(state.open === b.id ? "اقفل الفصول" : "الفصول (" + ((state.chapters[b.id] || []).length) + ")", "ghost", function () {
        state.open = state.open === b.id ? null : b.id;
        draw();
      }));
      box.appendChild(acts);

      if (state.open === b.id) box.appendChild(chaptersEditor(b));
      return box;
    }

    function chaptersEditor(b) {
      var wrap = el("div", "adm-list");
      (state.chapters[b.id] || []).forEach(function (c, i) {
        var card = el("section", "adm-card");
        var head = el("div", "adm-card-head");
        head.appendChild(el("strong", null, "فصل " + (i + 1) + " — " + (c.title || "")));
        var chips = el("div", "adm-chips");
        chips.appendChild(U.button("↑", "ghost", function () { moveChapter(b, i, -1); }));
        chips.appendChild(U.button("↓", "ghost", function () { moveChapter(b, i, 1); }));
        chips.appendChild(U.button("حذف", "danger", function () {
          U.confirm({ title: "حذف الفصل؟", onYes: function () {
            client().from("reading_chapters").delete().eq("id", c.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              toast("الفصل اتمسح"); load();
            });
          } });
        }));
        head.appendChild(chips);
        card.appendChild(head);

        var t = U.input({ placeholder: "عنوان الفصل" }); t.value = c.title || "";
        card.appendChild(U.field("عنوان الفصل", t));

        var body = document.createElement("textarea"); body.className = "adm-search"; body.rows = 8; body.dir = "ltr";
        body.placeholder = "نص الفصل. سطر فاضي بين كل فقرة وفقرة.";
        body.value = c.body || "";
        card.appendChild(U.field("نص الفصل", body));

        /* الكلمات: كل سطر «english | المعنى» */
        var wordsTa = document.createElement("textarea"); wordsTa.className = "adm-search"; wordsTa.rows = 4;
        wordsTa.placeholder = "word | المعنى\nكل كلمة في سطر";
        wordsTa.value = (Array.isArray(c.words) ? c.words : []).map(function (w) { return (w.en || "") + " | " + (w.ar || ""); }).join("\n");
        card.appendChild(U.field("كلمات الفصل (كلمة | المعنى في كل سطر)", wordsTa));

        /* التمارين: كل سؤال «السؤال | اختيار1 | اختيار2 | اختيار3 | رقم الصح من 1» */
        var qTa = document.createElement("textarea"); qTa.className = "adm-search"; qTa.rows = 4;
        qTa.placeholder = "السؤال | اختيار1 | اختيار2 | اختيار3 | رقم الإجابة الصح (1 أو 2 أو 3)";
        qTa.value = (Array.isArray(c.questions) ? c.questions : []).map(function (q) {
          var opts = Array.isArray(q.options) ? q.options : [];
          return [q.q || ""].concat(opts).concat([String(Number(q.correct) + 1)]).join(" | ");
        }).join("\n");
        card.appendChild(U.field("تمارين الفصل (سؤال | اختيارات | رقم الصح)", qTa));

        var save = U.button("احفظ الفصل", "go", function () {
          var words = wordsTa.value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
            var p = l.split("|");
            return { en: (p[0] || "").trim(), ar: (p[1] || "").trim() };
          });
          var questions = qTa.value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
            var p = l.split("|").map(function (x) { return x.trim(); });
            var correct = Math.max(0, (parseInt(p[p.length - 1], 10) || 1) - 1);
            var opts = p.slice(1, p.length - 1).filter(Boolean);
            return { q: p[0] || "", options: opts, correct: correct };
          });
          client().from("reading_chapters").update({ title: t.value.trim(), body: body.value, words: words, questions: questions }).eq("id", c.id).then(function (r) {
            if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
            toast("الفصل اتحفظ ✓"); load();
          });
        });
        var bar2 = el("div", "adm-bar"); bar2.appendChild(save); card.appendChild(bar2);
        wrap.appendChild(card);
      });
      wrap.appendChild(U.button("+ فصل جديد", "", function () {
        var pos = (state.chapters[b.id] || []).length + 1;
        client().from("reading_chapters").insert({ book_id: b.id, position: pos, title: "فصل جديد", body: "", words: [], questions: [] }).then(function (r) {
          if (r.error) { toast("مش قادر أضيف: " + r.error.message, 1); return; }
          toast("الفصل اتضاف — اكتب نصه"); load();
        });
      }));
      return wrap;
    }

    function addBook() {
      var pos = state.books.reduce(function (m, b) { return Math.max(m, Number(b.position) || 0); }, 0) + 1;
      client().from("reading_books").insert({ level: "A1", title: "كتاب جديد", position: pos, published: false }).then(function (r) {
        if (r.error) { toast("مش قادر أضيف: " + r.error.message, 1); return; }
        toast("الكتاب اتضاف (مخفي) — عدّل بياناته وأظهره"); load();
      });
    }

    function move(idx, dir) {
      var j = idx + dir;
      if (j < 0 || j >= state.books.length) return;
      var a = state.books[idx], b = state.books[j];
      var pa = Number(a.position) || idx + 1, pb = Number(b.position) || j + 1;
      client().from("reading_books").update({ position: pb }).eq("id", a.id).then(function () {
        return client().from("reading_books").update({ position: pa }).eq("id", b.id);
      }).then(function () { load(); }, function (e) { toast("مش قادر أرتّب: " + (e && e.message || e), 1); });
    }

    function moveChapter(b, idx, dir) {
      var rows = (state.chapters[b.id] || []).slice();
      var j = idx + dir;
      if (j < 0 || j >= rows.length) return;
      var a = rows[idx], c = rows[j];
      var pa = Number(a.position) || idx + 1, pb = Number(c.position) || j + 1;
      client().from("reading_chapters").update({ position: pb }).eq("id", a.id).then(function () {
        return client().from("reading_chapters").update({ position: pa }).eq("id", c.id);
      }).then(function () { load(); }, function (e) { toast("مش قادر أرتّب: " + (e && e.message || e), 1); });
    }

    load();
  };
})();
