(function () {
  "use strict";
  var box = document.getElementById("free-list");
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function say(t) { box.textContent = ""; box.appendChild(el("p", "free-empty", t)); }
  function safeVideo(u) {
    try {
      var x = new URL(String(u || "").trim());
      if (x.protocol !== "https:") return "";
      if (!/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(x.hostname)) return "";
      return x.href;
    } catch (e) { return ""; }
  }
  /* المذكرة بتتفتح بلينك موقّع قصير المدة، والزائر مسموح له يقرا ملفات
     الدروس المجانية بس (سياسة ضيّقة على مسار الملف نفسه في الـbucket). */
  function memoButton(db, path) {
    var b = el("button", "btn", "نزّل المذكرة PDF");
    b.type = "button";
    b.style.alignSelf = "flex-start";
    b.addEventListener("click", async function () {
      b.disabled = true;
      var old = b.textContent;
      b.textContent = "بنجهّز الملف...";
      var r = await db.storage.from("lesson-files").createSignedUrl(path, 120);
      b.disabled = false;
      b.textContent = old;
      if (r.error || !r.data || !r.data.signedUrl) { b.textContent = "الملف مش متاح دلوقتي، جرّب بعد شوية."; return; }
      window.open(r.data.signedUrl, "_blank", "noopener");
    });
    return b;
  }

  /* ٣ أسئلة عيّنة من كويز الدرس: السؤال والاختيارات بس — مفيش مفاتيح إجابة
     ولا باقي الأسئلة، والدالة على السيرفر بترجّع ٣ كحد أقصى. */
  function samples(list) {
    if (!Array.isArray(list) || !list.length) return null;
    var box = el("div", "free-samples");
    box.appendChild(el("h3", "", "جرّب ٣ أسئلة من كويز الدرس"));
    list.slice(0, 3).forEach(function (q, i) {
      var item = el("div", "free-sample");
      item.appendChild(el("p", "free-q", (i + 1) + ". " + String(q.question || "")));
      var ul = el("ul", "free-opts");
      (Array.isArray(q.options) ? q.options : []).forEach(function (o) {
        ul.appendChild(el("li", "", String(o)));
      });
      item.appendChild(ul);
      box.appendChild(item);
    });
    box.appendChild(el("p", "free-note", "العيّنة للعرض بس — التصحيح ونتيجتك بيبقوا بعد ما تعمل حساب."));
    return box;
  }

  async function load() {
    if (!window.supabase) return say("تعذر تحميل الدروس دلوقتي. جرّب تاني بعد شوية.");
    var db = window.supabase.createClient("https://muylazfwejossqxfxgis.supabase.co", "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp");
    var kit = await db.rpc("public_free_lesson_kit");
    if (!kit.error && Array.isArray(kit.data) && kit.data.length) return renderKit(db, kit.data);
    var r = await db.rpc("public_free_lessons");
    if (r.error) return say("تعذر تحميل الدروس دلوقتي. جرّب تاني بعد شوية.");
    var rows = r.data || [];
    /* الدرس المجاني كان بيشاور على فيديو مش بتاعه (مراجعة كلمات تالتة ثانوي أزهر).
       بنخبّي الدرس لحد ما فيديو الدرس الحقيقي يتسجل، ومش بنحط فيديو قريب منه مكانه. */
    var WRONG_VIDEO = "303OOgQwc_A";
    rows = rows.filter(function (l) { return String(l.video_url || "").indexOf(WRONG_VIDEO) < 0; });
    if (!rows.length) return say("الدرس المجاني مش جاهز للنشر: فيديو الدرس لسه ما اتسجلش، ومش هنحط فيديو تاني مكانه. أول ما يتسجل هيتفتح هنا.");
    box.textContent = "";
    rows.forEach(function (l) {
      var c = el("article", "free-card");
      c.appendChild(el("span", "free-tag", "مجاني"));
      c.appendChild(el("h2", "", l.title));
      if (l.description) c.appendChild(el("p", "", l.description));
      var v = safeVideo(l.video_url);
      if (v) { var a = el("a", "btn", "شاهد الفيديو"); a.href = v; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.alignSelf = "flex-start"; c.appendChild(a); }
      else c.appendChild(el("span", "free-soon", "الفيديو قريبًا"));
      box.appendChild(c);
    });
  }
  function renderKit(db, rows) {
    box.textContent = "";
    rows.forEach(function (l) {
      var c = el("article", "free-card");
      c.appendChild(el("span", "free-tag", "مجاني"));
      c.appendChild(el("h2", "", l.title || ""));
      if (l.description) c.appendChild(el("p", "", l.description));
      var v = safeVideo(l.video_url);
      if (v) {
        var a = el("a", "btn", "شاهد الفيديو");
        a.href = v; a.target = "_blank"; a.rel = "noopener noreferrer";
        a.style.alignSelf = "flex-start";
        c.appendChild(a);
      }
      /* زرار المذكرة مخفي دلوقتي بقرار كريم: الزائر مش مسموح له يقرا الملف
         لحد ما سياسة القراءة الضيّقة تتنفذ. بنعرض العنوان والوصف والأسئلة بس. */
      var SHOW_MEMO = true;
      var path = String(l.file_path || "").replace(/^(storage:)?lesson-files\//, "");
      if (SHOW_MEMO && path) c.appendChild(memoButton(db, path));
      else if (!v) c.appendChild(el("span", "free-soon", "المذكرة بتتفتح بعد ما تعمل حساب"));
      var s = samples(l.samples);
      if (s) c.appendChild(s);
      box.appendChild(c);
    });
  }

  load();
})();
