(function () {
  "use strict";
  var box = document.getElementById("free-list");
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function say(t) { box.textContent = ""; box.appendChild(el("p", "free-empty", t)); }
  /* الدرس المجاني كان بيشاور على فيديو مش بتاعه (مراجعة كلمات تالتة ثانوي أزهر).
     بنستبعده في كل المسارات، مش في المسار القديم بس. */
  var WRONG_VIDEO = "303OOgQwc_A";
  function isWrong(u) { return String(u || "").indexOf(WRONG_VIDEO) >= 0; }
  function safeVideo(u) {
    if (isWrong(u)) return "";
    try {
      var x = new URL(String(u || "").trim());
      if (x.protocol !== "https:") return "";
      if (!/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(x.hostname)) return "";
      return x.href;
    } catch (e) { return ""; }
  }
  /* 3 أسئلة عيّنة من كويز الدرس: السؤال والاختيارات بس — مفيش مفاتيح إجابة
     ولا باقي الأسئلة، والدالة على السيرفر بترجّع 3 كحد أقصى. */
  function samples(list) {
    if (!Array.isArray(list) || !list.length) return null;
    var box = el("div", "free-samples");
    box.appendChild(el("h3", "", "جرّب 3 أسئلة من كويز الدرس"));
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

  /* نص المقدمة بيتظبط على عدد الدروس الفعلي. الافتراضي في الصفحة مفرد،
     ولو الدروس أكتر من واحد بنحوّله لجمع — من غير ما نلمس نص كتبه كريم من اللوحة. */
  var SING_INTRO = "جرّب الشرح قبل ما تسجّل. الدرس ده مفتوح لأي حد من غير حساب.";
  var PLUR_INTRO = "جرّب الشرح قبل ما تسجّل. الدروس دي مفتوحة لأي حد من غير حساب.";
  function introFor(n) {
    var p = document.querySelector('[data-txt="free.t2"]');
    if (!p) return;
    var cur = String(p.textContent || "").trim();
    if (n > 1 && (cur === SING_INTRO || cur === "")) {
      p.removeAttribute("data-txt");
      p.textContent = PLUR_INTRO;
    } else if (n === 1 && cur === PLUR_INTRO) {
      p.removeAttribute("data-txt");
      p.textContent = SING_INTRO;
    }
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
    rows = rows.filter(function (l) { return !isWrong(l.video_url); });
    if (!rows.length) return say("مفيش درس مجاني متاح دلوقتي. اعمل حساب مجاني واختار صفك، وابدأ من كورسات صفك.");
    box.textContent = "";
    introFor(rows.length);
    rows.forEach(function (l) {
      var c = el("article", "free-card");
      c.appendChild(el("span", "free-tag", "مجاني"));
      c.appendChild(el("h2", "", l.title));
      if (l.description) c.appendChild(el("p", "", l.description));
      var v = safeVideo(l.video_url);
      if (v) { var a = el("a", "btn", "شاهد الفيديو"); a.href = v; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.alignSelf = "flex-start"; c.appendChild(a); }
      box.appendChild(c);
    });
  }
  function renderKit(db, rows) {
    box.textContent = "";
    introFor(rows.length);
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
      /* المذكرة للطلبة المسجلين بس (قرار كريم): الزائر بيشوف العنوان والوصف
         والأسئلة العيّنة، ولما يدوس على المذكرة بيودوه يعمل حساب. */
      if (l.has_memo) {
        var login = el("a", "btn btn-outline", "سجّل حسابك لتحميل المذكرة");
        login.href = "login.html?signup=1";
        login.style.alignSelf = "flex-start";
        c.appendChild(login);
      }
      var s = samples(l.samples);
      if (s) c.appendChild(s);
      box.appendChild(c);
    });
  }

  load();
})();
