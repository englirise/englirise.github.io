/* Englirise: صفحة «استكشف المنهج» للزائر.
   الزائر بيشوف وحدات المنهج وأسماء الدروس والسعر من غير ما يعمل حساب، ويختار
   الشهر اللي عايزه من البطاقات. مفيش أي قراءة من الجداول هنا: anon مالوش SELECT،
   والأرقام والأسماء جاية من PUBLIC_PREVIEW في course.html. الفيديو والملفات
   والامتحانات مقفولة — الاسم بس هو اللي ظاهر. */
(function () {
  "use strict";
  if (window.EngExplore) return;

  var MONTH_NAMES = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
  var COVERS = ["assets/7-cover-1.webp", "assets/8-cover-2.webp", "assets/9-cover-3.webp"];

  /* نص قابل للتعديل من لوحة التحكم: بنقرأ المفتاح من site-text، ولو مفيش
     قيمة محفوظة بنرجع النص الأصلي المكتوب هنا. */
  function TXT(key, fallback) {
    try { var v = window.engText && window.engText(key); return v || fallback; } catch (e) { return fallback; }
  }
  var lastOpts = null, lastRoot = null;
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  /* عربي سليم: 1 مفرد، 2 مثنى، 3-10 جمع، 11-99 مفرد منصوب */
  function arNoun(n, one, two, few, many) {
    n = Math.abs(Number(n) || 0);
    if (n === 0) return few;
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }
  function css() {
    if (document.getElementById("eg-explore-css")) return;
    var s = document.createElement("style");
    s.id = "eg-explore-css";
    s.textContent = [
      ".ex-sub{color:var(--muted);margin:0 0 18px;font-size:.95rem}",
      ".ex-vp{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px;margin:0 0 18px}",
      ".ex-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}",
      ".ex-stat{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 4px;text-align:center}",
      ".ex-stat b{display:block;font-size:1.35rem;color:var(--accent);line-height:1.2}",
      ".ex-stat span{font-size:.76rem;color:var(--muted)}",
      ".ex-note{margin:10px 0 0;color:var(--muted);font-size:.86rem;line-height:1.6}",
      ".ex-hint{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:.88rem;color:var(--muted);line-height:1.7}",
      ".ex-hint b{color:var(--accent)}",
      ".ex-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}",
      ".ex-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;position:relative;transition:border-color .15s,box-shadow .15s}",
      ".ex-card.sel{border-color:var(--accent);box-shadow:0 0 0 1px rgba(18,200,220,.55),0 10px 26px -14px rgba(0,0,0,.9)}",
      ".ex-cover{position:relative;aspect-ratio:16/9;background:linear-gradient(135deg,#12395e,var(--navy-900));overflow:hidden}",
      ".ex-cover img{width:100%;height:100%;object-fit:cover;display:block}",
      ".ex-ribbon{position:absolute;top:10px;inset-inline-start:10px;background:var(--accent);color:#04121C;font-weight:700;font-size:.75rem;padding:2px 10px;border-radius:7px}",
      ".ex-pick{position:absolute;top:10px;inset-inline-end:10px;background:rgba(5,12,20,.82);border:1px solid var(--line);color:var(--muted);font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:99px}",
      ".ex-card.sel .ex-pick{background:var(--accent);border-color:var(--accent);color:#04121C}",
      ".ex-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:4px;flex:1}",
      ".ex-title{margin:0;font-weight:700;font-size:1.02rem}",
      ".ex-meta{color:var(--muted);font-size:.82rem}",
      ".ex-names{list-style:none;margin:6px 0 2px;padding:0;display:flex;flex-direction:column;gap:4px}",
      ".ex-names li{direction:ltr;text-align:left;unicode-bidi:isolate;display:flex;justify-content:flex-start;gap:8px;align-items:baseline;font-weight:600;font-size:.92rem;line-height:1.45}",
      ".ex-names b{color:var(--accent);font-weight:700;min-width:1.1em}",
      ".ex-uh{display:flex;align-items:center;gap:7px;margin:12px 0 6px;font-size:.8rem;color:var(--muted);border-top:1px solid var(--line);padding-top:10px;line-height:1.5}",
      ".ex-uh b{color:var(--brand-300);font-size:.72rem;letter-spacing:.5px;direction:ltr;unicode-bidi:isolate;white-space:nowrap}",
      ".ex-list{list-style:none;margin:0;padding:0;display:grid;gap:5px}",
      ".ex-list li{display:flex;gap:8px;align-items:baseline;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:.82rem;line-height:1.5}",
      ".ex-list .n{color:var(--brand-300);font-weight:700;font-size:.72rem;min-width:1.3em;text-align:center}",
      ".ex-list li>span:nth-child(2){flex:1 1 auto;text-align:start}",
      ".ex-list .lk{margin-inline-start:auto;color:var(--muted);font-size:.7rem;white-space:nowrap}",
      ".ex-soon{margin:0;padding:8px 10px;border:1px dashed var(--line);border-radius:10px;color:var(--muted);font-size:.8rem;text-align:center}",
      ".ex-cta{display:block;margin-top:12px;text-align:center;border:1px solid rgba(94,224,245,.45);background:transparent;color:#BFEFFA;font-weight:700;border-radius:12px;padding:11px 12px;text-decoration:none;font-size:.9rem;min-height:44px}",
      ".ex-toggle{display:block;width:100%;margin-top:12px;padding:11px 12px;border-radius:12px;border:1px dashed rgba(94,224,245,.45);background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;min-height:44px}",
      ".ex-card.is-open .ex-toggle{border-style:solid}",
      ".ex-month-body{margin-top:10px;padding-top:6px;border-top:1px solid rgba(94,224,245,.18)}",

      ".ex-card.sel .ex-cta{background:linear-gradient(135deg,#22B8CF,var(--brand-600));border-color:transparent;color:#04141C}",
      ".ex-foot{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}",
      ".ex-foot a{flex:1 1 220px;display:flex;align-items:center;gap:8px;padding:12px 14px;border:1px solid rgba(94,224,245,.3);border-radius:12px;background:rgba(34,184,207,.07);color:var(--text);text-decoration:none;font-size:.88rem;min-height:44px}",
      ":root[data-theme=light] .ex-cover{background:linear-gradient(135deg,#BEE3EE,#EAF4F9)}",
      ":root[data-theme=light] .ex-uh b,:root[data-theme=light] .ex-list .n{color:var(--brand-600)}",
      ":root[data-theme=light] .ex-cta{color:#0B5A69}",
      ":root[data-theme=light] .ex-card.sel .ex-cta{color:#04141C}",
      ".ex-empty{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 18px}",
      ".ex-empty-h{margin:0 0 6px;font-weight:700;font-size:1.02rem}",
      ".ex-empty-p{margin:0 0 12px;color:var(--muted);font-size:.9rem;line-height:1.7}",
      ".ex-empty .ex-cta{margin-top:0}",
      ".ex-units{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:0 0 18px}",
      ".ex-units-h{margin:0 0 10px;font-weight:800;font-size:.95rem}",
      ".ex-unit-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)}",
      ".ex-unit-row:first-of-type{border-top:0}",
      ".ex-unit-n{flex:0 0 30px;height:30px;border-radius:50%;background:rgba(18,200,220,.14);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.85rem}",
      ".ex-unit-t{flex:1 1 auto;font-weight:700;font-size:.92rem;line-height:1.5}",
      ".ex-unit-soon{flex:0 0 auto;font-size:.75rem;color:var(--muted);font-weight:700}",
      "@media(max-width:760px){.ex-cards{grid-template-columns:1fr}.ex-stats{grid-template-columns:repeat(2,1fr)}}",
      ".ex-free{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:14px 0 0;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--bg)}",
      ".ex-free-tag{background:rgba(18,200,220,.14);color:var(--accent);font-size:.78rem;font-weight:700;padding:3px 10px;border-radius:999px}",
      ".ex-free-head{display:flex;flex-wrap:nowrap;align-items:flex-start;gap:8px;flex:1 1 100%}",
      ".ex-free-head b{font-size:.95rem;margin:0;flex:1 1 auto;min-width:0}",
      ".ex-free-head .ex-free-tag{flex:0 0 auto;margin-top:2px}",
      ".ex-free-sub{color:var(--muted);font-size:.82rem;flex:1 1 60%}",
      "".ex-free-btn{background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B !important;border-radius:10px;padding:8px 16px;font-size:.86rem;font-weight:800;text-decoration:none;white-space:nowrap}"
    ].join("\n");
    document.head.appendChild(s);
  }

  /* الزرار: الزائر بيروح يسجّل دخول، والطالب المسجّل بيروح يشترك على واتساب
     بنفس الرسالة اللي بيبعتها من تاب الشهور — من غير ما يسيب حسابه. */
  function ctaLabel(opts, monthNo) {
    var p = (opts.pairs || [])[monthNo - 1] || {};
    return (opts.signedIn ? "اشترك في " : "سجّل دخولك واشترك في") + (p.code || MONTH_NAMES[monthNo - 1]);
  }
  function ctaHref(opts, monthNo, units) {
    if (!opts.signedIn || !opts.joinHref) return opts.loginHref + "&month=" + monthNo;
    var p = (opts.pairs || [])[monthNo - 1] || {};
    var msg = "أهلاً، عايز أشترك في " + (opts.gradeName || "") + " — " + (p.code ? ("المستوى " + p.code) : ("الشهر " + monthNo)) +
      (units ? " (الوحدتين " + units[0] + " و" + units[1] + ")" : "");
    return opts.joinHref + encodeURIComponent(msg);
  }
  /* بطاقة شهر: الوحدتين، أسماء الدروس، وزرار الاشتراك. */
  function monthCard(monthNo, opts, selected, pick) {
    var pair = opts.pairs[monthNo - 1] || {};
    var units = pair.units || [];
    var d = opts.data || {};
    var perUnit = d.lessonsByUnit || {};
    var card = el("article", "ex-card");
    card.setAttribute("data-ex-month", String(monthNo));
    if (selected) card.classList.add("sel");

    var cover = el("div", "ex-cover");
    var img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = pair.img || COVERS[monthNo - 1] || COVERS[0];
    cover.appendChild(img);
    cover.appendChild(el("span", "ex-ribbon", pair.code || MONTH_NAMES[monthNo - 1]));
    var chip = el("span", "ex-pick", selected ? "مختار ✓" : "اختار");
    cover.appendChild(chip);
    card.appendChild(cover);

    var body = el("div", "ex-body");
    body.appendChild(el("p", "ex-title", pair.title || ("الوحدتان " + units[0] + " و" + units[1])));
    var count = units.reduce(function (a, u) { return a + ((perUnit[u] || []).length); }, 0);
    body.appendChild(el("p", "ex-meta", count
      ? count + " " + arNoun(count, "درس", "درسان", "دروس", "درسًا") + (pair.code ? "" : " في الشهر")
      : "الدروس بتترفع على المنهج دلوقتي"));

    var names = el("ul", "ex-names");
    units.forEach(function (u) {
      var nm = (opts.unitNames || [])[u - 1];
      if (!nm) return;
      var li = el("li");
      li.appendChild(el("b", "", String(u)));
      var sp = el("span", "", nm);
      sp.lang = "en";
      li.appendChild(sp);
      names.appendChild(li);
    });
    body.appendChild(names);

    var cta = el("a", "ex-cta", selected ? ctaLabel(opts, monthNo) : (pair.code ? "اختار المستوى ده" : "اختار الشهر ده"));
    cta.href = selected ? ctaHref(opts, monthNo, units) : "#";
    /* الشهر مش المختار: الزرار بيختاره بدل ما يكون لينك فاضي */
    if (!selected) cta.addEventListener("click", function (ev) { ev.preventDefault(); pick(monthNo); });
    cta.setAttribute("data-ex-cta", String(monthNo));
    body.appendChild(cta);
    card.appendChild(body);

    /* الضغط على الكارت بيفتح صفحة الشهر نفسها (دروس الشهر كاملة في صفحة
       مستقلة زي منصات تانية) — مش بيفتح جوه الكارت. */
    card.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
      if (a) return;                       /* الزرار بيمشي في مساره لوحده */
      if (pair.code) return;               /* كورس المستويات مالوش صفحة شهور */
      location.href = "month.html?grade=" + encodeURIComponent(opts.grade || "") + "&month=" + monthNo;
    });
    return card;
  }

  /* لينك يوتيوب بس، https بس — نفس القاعدة اللي في صفحة الدروس المجانية */
  function safeVideo(u) {
    try {
      var x = new URL(String(u || "").trim());
      if (x.protocol !== "https:") return "";
      if (!/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(x.hostname)) return "";
      return x.href;
    } catch (e) { return ""; }
  }

  function render(opts) {
    css();
    lastOpts = opts;
    var root = el("div", "ex-wrap");
    root.appendChild(el("h1", "", opts.gradeName || ""));
    root.appendChild(el("p", "ex-sub", opts.signedIn ? TXT("course.inside.sub.member", "اللي جوه الكورس، والسعر، قبل ما تشترك.") : TXT("course.inside.sub.guest", "اللي جوه الكورس، والسعر، قبل ما تعمل حساب.")));

    var d = opts.data || { units: 6, lessons: 0, questions: 0, files: 0 };
    var vp = el("div", "ex-vp");
    var stats = el("div", "ex-stats");
    /* البيانات ما وصلتش: منعرضش أصفار كاذبة، بنستنى الأرقام الحقيقية */
    if (d.ok === false) {
      vp.appendChild(el("p", "ex-sub", "بنجهّز أرقام الكورس…"));
    }
    [
      [d.units || 6, "وحدة", "وحدتان", "وحدات", "وحدةً"],
      [d.lessons || 0, "درس", "درسان", "دروس", "درسًا"],
      [d.questions || 0, "سؤال", "سؤالان", "أسئلة", "سؤالًا"],
      [d.files || 0, "ملف", "ملفان", "ملفات", "ملفًا"]
    ].filter(function (row) {
      if (d.ok === false) return false;
      /* الأصفار مش معلومة — بنعرض اللي موجود فعلاً بس */
      return Number(row[0]) > 0;
    }).forEach(function (row) {
      var s = el("div", "ex-stat");
      s.appendChild(el("b", "", String(row[0])));
      s.appendChild(el("span", "", arNoun(row[0], row[1], row[2], row[3], row[4])));
      stats.appendChild(s);
    });
    vp.appendChild(stats);
    /* الصف الفاضي بيشرح حالته في المربع اللي تحت، مش هنا. */
    /* الوعد ده بيظهر لما يبقى في محتوى فعلي (ملفات أو أسئلة)، مش لما الدروس فاضية */
    if (Number(d.files) > 0 || Number(d.questions) > 0) {
      vp.appendChild(el("p", "ex-note", TXT("course.inside.note", "كل درس فيه شرح وملف PDF وتدريب بتصحيح فوري — الدروس بتيجي بفيديو شرح أو بمذكرة مكتوبة وكويز، والامتحانات بتتصحح فورًا.")));
    }
    /* أول درس مجاني في الكورس: مفتوح لأي زائر من غير حساب، والباقي مقفول. */
    var firstVideo = d.first ? safeVideo(d.first.video) : "";
    if (firstVideo && d.first.title) {
      var fc = el("div", "ex-free");
      var fhead = el("div", "ex-free-head");
      fhead.appendChild(el("b", "", d.first.title));
      fhead.appendChild(el("span", "ex-free-tag", TXT("course.free.tag", "مجاني")));
      fc.appendChild(fhead);
      fc.appendChild(el("span", "ex-free-sub", TXT("course.free.sub", "أول درس في الكورس — بتشوفه من غير حساب، وباقي الدروس بعد الاشتراك.")));
      var fa = el("a", "ex-free-btn", TXT("course.free.btn", "شاهد الدرس"));
      fa.href = firstVideo;
      fa.target = "_blank";
      fa.rel = "noopener noreferrer";
      fc.appendChild(fa);
      vp.appendChild(fc);
    }
    if (opts.priceNode) vp.appendChild(opts.priceNode);
    root.appendChild(vp);

    /* صف مفيهوش دروس منشورة: بنقول كده بوضوح بدل تلات بطاقات فاضية. */
    if (!(Number(d.lessons) > 0)) {
      var empty = el("div", "ex-empty");
      empty.appendChild(el("p", "ex-empty-h", d.ok === false
        ? "مش قادرين نجيب بيانات المنهج دلوقتي."
        : "منهج " + (opts.gradeName || "") + " مفيش فيه دروس منشورة."));
      var hasNames = !!(opts.unitNames && opts.unitNames.length);
      if (d.ok === false) {
        empty.appendChild(el("p", "ex-empty-p", "جرّب تحديث الصفحة بعد شوية. ولو المشكلة فضلت، كلّم أ/ كريم على واتساب."));
      } else if (!hasNames) {
        empty.appendChild(el("p", "ex-empty-p", "المنهج " + (Number(d.units) || 6) + " وحدات، وأول ما الدروس تنزل هتظهر هنا بأسمائها على طول."));
      }
      var ask = el("a", "ex-cta", opts.signedIn ? "اسأل أ/ كريم على واتساب" : "سجّل دخولك واعمل حساب");
      ask.href = (opts.signedIn && opts.joinHref)
        ? opts.joinHref + encodeURIComponent("أهلاً، عايز أعرف إمتى دروس " + (opts.gradeName || "") + " هتنزل")
        : (opts.loginHref || "login.html");
      empty.appendChild(ask);
      root.appendChild(empty);
      /* الهيكل بيفضل ظاهر: أسماء وحدات المنهج موجودة، والدروس هتنزل جواها.
         صف من غير دروس كان بيطلع رسالة بس، والزائر مش شايف إن المنهج متقسّم
         وحدات ولا إيه أسماؤها. */
      var names = (opts.unitNames && opts.unitNames.length) ? opts.unitNames : [];
      if (names.length) {
        var ubox = el("div", "ex-units");
        ubox.appendChild(el("p", "ex-units-h", "هيكل المنهج — " + names.length + " " + arNoun(names.length, "وحدة", "وحدتين", "وحدات", "وحدة")));
        names.forEach(function (nm, i) {
          var row = el("div", "ex-unit-row");
          row.appendChild(el("span", "ex-unit-n", String(i + 1)));
          row.appendChild(el("span", "ex-unit-t", String(nm || "")));
          row.appendChild(el("span", "ex-unit-soon", "الدروس هتنزل هنا"));
          ubox.appendChild(row);
        });
        root.appendChild(ubox);
      }
      var footE = el("div", "ex-foot");
      var freeE = el("a", "", "جرّب دروس مجانية بدون تسجيل");
      freeE.href = opts.freeHref || "free.html";
      footE.appendChild(freeE);
      var loginE = el("a", "", "تسجيل الدخول / حساب جديد");
      loginE.href = opts.loginHref || "login.html";
      footE.appendChild(loginE);
      root.appendChild(footE);
      return root;
    }

    var hint = el("p", "ex-hint");
    var byLevel = !!((opts.pairs || [])[0] || {}).code;
    hint.appendChild(el("b", "", byLevel ? "اختار المستوى" : TXT("course.pick.title", "اختار الشهر")));
    hint.appendChild(document.createTextNode(byLevel
      ? " اللي تبدأ منه، وكل مستوى فيه وحدتين ودروسه مكتوبة تحته. الفيديوهات والملفات بتفتح بعد الاشتراك."
      : TXT("course.pick.lead", " من البطاقات، ودروس كل شهر مكتوبة تحت وحدتها. الفيديوهات والملفات بتفتح بعد الاشتراك.")));
    root.appendChild(hint);

    var grid = el("div", "ex-cards");
    root.appendChild(grid);

    var selected = Number(opts.selectedMonth) || 1;
    if (selected < 1 || selected > 3) selected = 1;

    function pick(monthNo) {
      selected = monthNo;
      var cards = grid.querySelectorAll(".ex-card");
      for (var i = 0; i < cards.length; i++) {
        var on = Number(cards[i].getAttribute("data-ex-month")) === monthNo;
        cards[i].classList.toggle("sel", on);
        var chip = cards[i].querySelector(".ex-pick");
        if (chip) chip.textContent = on ? "مختار ✓" : "اختار";
        var a = cards[i].querySelector(".ex-cta");
        if (a) {
          a.textContent = on ? ctaLabel(opts, monthNo) : (((opts.pairs || [])[monthNo - 1] || {}).code ? "اختار المستوى ده" : "اختار الشهر ده");
          a.href = on ? ctaHref(opts, monthNo, (opts.pairs[monthNo - 1] || {}).units) : "#";
        }
      }
      /* الاختيار بيفضل في اللينك: صفحة الدخول بترجع الطالب على نفس الشهر. */
      try {
        var u = new URL(location.href);
        u.searchParams.set("month", String(monthNo));
        history.replaceState(null, "", u.pathname + u.search + u.hash);
      } catch (e) {}
      var card = grid.querySelector('.ex-card[data-ex-month="' + monthNo + '"]');
      if (card && window.innerWidth <= 760 && card.scrollIntoView) {
        card.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    }

    (opts.pairs || []).forEach(function (p, i) {
      grid.appendChild(monthCard(i + 1, opts, i + 1 === selected, pick));
    });

    var foot = el("div", "ex-foot");
    var free = el("a", "", TXT("course.free.link", "جرّب دروس مجانية بدون تسجيل"));
    free.href = opts.freeHref || "free.html";
    foot.appendChild(free);
    var login = el("a", "", TXT("course.login.btn", "تسجيل الدخول / حساب جديد"));
    login.href = opts.loginHref || "login.html";
    foot.appendChild(login);
    root.appendChild(foot);

    lastRoot = root;
    return root;
  }

  /* النصوص المحفوظة من البانل بتوصل بعد رسم الصفحة، فبنعيد الرسم مرة واحدة. */
  document.addEventListener("eng-text-ready", function () {
    if (!lastOpts || !lastRoot || !lastRoot.parentNode) return;
    /* render() بيعيّن lastRoot للعقدة الجديدة اللي مش في الصفحة، فبنحفظ
       القديمة قبل الرسم — غير كده replaceChild بيتنادى على null. */
    var oldRoot = lastRoot;
    var fresh = render(lastOpts);
    if (oldRoot.parentNode) oldRoot.parentNode.replaceChild(fresh, oldRoot);
  });
  window.EngExplore = { render: render };
})();
