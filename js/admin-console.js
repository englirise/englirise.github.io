/* Englirise: لوحة التحكم — كارت واحد جوه #admin-panel فيه كل اللي المدرس محتاجه
   عشان يدير المنصة لوحده: الدروس (ترتيب وإخفاء)، كلمات الوحدة اللي منها التسميع،
   فتح وقفل الدروس لطالب، الطلبة ودرجات التسميع، أكواد فودافون كاش، أرقام سريعة،
   ورسالة لطالب أو للكل.

   كل الكتابة بتحصل بالصلاحيات الموجودة أصلًا (lessons / vocab_words / lesson_unlocks /
   course_access / payment_codes / student_messages — كلها admin-only في قاعدة البيانات)،
   فمفيش أي دور جديد ولا خطوة إعداد. الطالب بيستخدم redeem_payment_code بس. */
(function () {
  "use strict";
  /* بيشتغل في صفحة الكورس وفي صفحة لوحة التحكم المستقلة (admin.html) */
  if (!/(course|admin)\.html$/.test(location.pathname)) return;
  if (window.__acConsoleLoaded) return;
  window.__acConsoleLoaded = 1;

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"]];
  var GRADE_NAME = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات" };
  var TABS = [
    ["lessons", "الدروس"],
    ["covers", "صور الكورسات"],
    ["voice", "التسميع الصوتي"],
    ["words", "كلمات الوحدة"],
    ["unlock", "فتح وقفل"],
    ["students", "الطلبة"],
    ["codes", "أكواد فودافون"],
    ["numbers", "أرقام"],
    ["messages", "رسائل"]
  ];
  var CSS =
    "#ac-console{margin:18px 0;padding:0;border:1px solid var(--edge,#22323f);border-radius:18px;background:var(--panel,#0f1b25);overflow:hidden}" +
    "#ac-console .ac-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--edge,#22323f);flex-wrap:wrap}" +
    "#ac-console .ac-head b{font-size:1.05rem}" +
    "#ac-console .ac-head span{font-size:.8rem;color:var(--muted,#8aa0b2)}" +
    "#ac-console .ac-tabs{display:flex;gap:6px;padding:10px 12px;overflow-x:auto;border-bottom:1px solid var(--edge,#22323f);-webkit-overflow-scrolling:touch}" +
    "#ac-console .ac-tab{flex:0 0 auto;padding:9px 14px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:var(--ink,#e8f1f8);font:600 .86rem/1.1 system-ui,'Segoe UI',Tahoma,sans-serif;cursor:pointer}" +
    "#ac-console .ac-tab.on{background:var(--cyan,var(--brand-500));border-color:var(--cyan,var(--brand-500));color:#04141a}" +
    "#ac-console .ac-body{padding:14px 16px 18px;display:grid;gap:12px}" +
    "#ac-console .ac-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
    "#ac-console input,#ac-console select,#ac-console textarea{padding:10px 12px;border-radius:11px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#0a1620);color:var(--ink,#e8f1f8);font:inherit;font-size:.9rem;min-width:0}" +
    "#ac-console textarea{width:100%;box-sizing:border-box;min-height:84px;resize:vertical}" +
    "#ac-console .ac-btn{padding:10px 14px;border-radius:11px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:var(--ink,#e8f1f8);font:700 .86rem/1.1 system-ui,'Segoe UI',Tahoma,sans-serif;cursor:pointer;white-space:nowrap}" +
    "#ac-console .ac-btn.go{background:var(--accent,#1f8f7a);border-color:var(--accent,#1f8f7a);color:#fff}" +
    "#ac-console .ac-btn.warn{color:#f0b0a8;border-color:#5b3038}" +
    "#ac-console .ac-btn.danger{color:#f08c8c;border-color:#6b2f2f;background:rgba(240,140,140,.06)}" +
    "#ac-console .ac-btn:disabled{opacity:.5;cursor:default}" +
    "#ac-console .ac-list{display:grid;gap:8px}" +
    "#ac-console .ac-item{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--edge,#22323f);border-radius:12px;background:var(--bg,#0a1620)}" +
    "#ac-console .ac-item .ac-t{flex:1 1 200px;font-size:.92rem}" +
    "#ac-console .ac-chip{font-size:.72rem;padding:3px 8px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));color:var(--muted,#8aa0b2)}" +
    "#ac-console .ac-chip.ok{color:#7fe3c4;border-color:#1f6b58}" +
    "#ac-console .ac-chip.off{color:#f0b0a8;border-color:#5b3038}" +
    "#ac-console .ac-note{font-size:.82rem;color:var(--muted,#8aa0b2);margin:0}" +
    "#ac-console .ac-msg{font-size:.85rem;min-height:1.2em}" +
    "#ac-console .ac-msg.bad{color:#f0b0a8}" +
    "#ac-console .ac-msg.good{color:#7fe3c4}" +
    "#ac-console table.ac-tbl{width:100%;border-collapse:collapse;font-size:.84rem}" +
    "#ac-console table.ac-tbl th,#ac-console table.ac-tbl td{padding:7px 6px;border-bottom:1px solid var(--edge,#22323f);text-align:right}" +
    "#ac-console table.ac-tbl th{color:var(--muted,#8aa0b2);font-weight:600}" +
    "@media(max-width:600px){#ac-console .ac-body{padding:12px}#ac-console .ac-btn{padding:11px 12px}}";

  var client = null, card = null, bodyEl = null, tabBar = null, active = "lessons";
  var me = null, cache = { courses: null, lessons: null, profiles: null };

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    return null;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function input(attrs) {
    var n = document.createElement("input");
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function select(options, value) {
    var s = el("select");
    (options || []).forEach(function (o) {
      var op = el("option", null, o[1]);
      op.value = o[0];
      if (String(o[0]) === String(value)) op.selected = true;
      s.appendChild(op);
    });
    return s;
  }
  function btn(text, cls, onClick) {
    var b = el("button", "ac-btn" + (cls ? " " + cls : ""), text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  function note(text) { return el("p", "ac-note", text); }
  function msgHost() { return el("p", "ac-msg"); }
  function say(host, text, bad) {
    if (!host) return;
    host.textContent = text || "";
    host.className = "ac-msg" + (bad ? " bad" : " good");
  }
  function shortDate(ts) {
    if (!ts) return "";
    try { return new Date(ts).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); }
    catch (e) { return String(ts).slice(0, 10); }
  }
  /* رسائل قاعدة البيانات بتيجي إنجليزي خام، واللوحة دي بيتستخدمها مدرس مش مبرمج.
     بنترجم الحالات المعروفة وبنرجّع جملة عربي عامة لأي حاجة تانية (الخام بيتسجل في الكونسول). */
  function errText(r) {
    var m = (r && r.error && (r.error.message || r.error.details)) || "";
    if (r && r.error) { try { console.error(r.error); } catch (e) {} }
    if (/month_no_check|check constraint .*month_no/i.test(m)) return "الشهر ده مش متاح في الكورس.";
    if (/student_month_access_dates_check|expires_at > starts_at/i.test(m)) return "تاريخ النهاية لازم يكون بعد البداية.";
    if (/duplicate key|already exists|unique constraint/i.test(m)) return "الفتح ده موجود بالفعل.";
    if (/violates foreign key/i.test(m)) return "الطالب أو الكورس مش موجود.";
    if (/permission denied|row-level security/i.test(m)) return "مش مسموح بالعملية دي.";
    if (/null value in column/i.test(m)) return "في خانة مطلوبة فاضية.";
    if (/invalid input syntax|out of range/i.test(m)) return "القيمة اللي اتكتبت مش صح.";
    return "حصلت مشكلة، جرّب تاني.";
  }

  /* ---------- data ---------- */
  function loadCourses() {
    if (cache.courses) return Promise.resolve(cache.courses);
    return client.from("courses").select("id,title,grade,position,cover_url").order("grade").then(function (r) {
      if (r.error) throw new Error(errText(r));
      cache.courses = r.data || [];
      return cache.courses;
    });
  }
  function loadLessons(force) {
    if (cache.lessons && !force) return Promise.resolve(cache.lessons);
    return client.from("lessons").select("id,course_id,title,unit,position,published,requires_quiz_pass").order("position").then(function (r) {
      if (r.error) throw new Error(errText(r));
      cache.lessons = r.data || [];
      return cache.lessons;
    });
  }
  function loadProfiles(force) {
    if (cache.profiles && !force) return Promise.resolve(cache.profiles);
    return client.from("profiles").select("id,full_name,grade,approved,created_at,contact_email").order("created_at", { ascending: false }).limit(2000).then(function (r) {
      if (r.error) throw new Error(errText(r));
      cache.profiles = r.data || [];
      return cache.profiles;
    });
  }

  /* ---------- تحرير نص الدرس ---------- */
  /* نص الدرس الطويل (الشرح المكتوب) بيتحفظ في lessons.content، والصفحة بتقسمه
     فقرات عند كل سطر فاضي. المحرر بيوري ده للمدرس وبيحفظ زي ما هو. */
  function toggleBodyEditor(lesson, row, status) {
    var open = row.nextSibling && row.nextSibling.classList && row.nextSibling.classList.contains("ac-body-edit");
    if (open) { row.nextSibling.remove(); return; }
    var box = el("div", "ac-body-edit");
    box.style.cssText = "display:grid;gap:8px;padding:10px 12px;border:1px solid var(--edge,#22323f);border-radius:12px;background:var(--bg,#0a1620);margin:-4px 0 8px";
    var hint = note("ده الشرح المكتوب اللي الطالب بيقراه في خطوة «ملزمة». سيب سطر فاضي بين كل فقرة والتانية.");
    var ta = el("textarea");
    ta.style.cssText = "width:100%;box-sizing:border-box;min-height:180px;padding:10px 12px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--panel,#0f1b25);color:var(--ink,#e8f1f8);font:inherit;font-size:.92rem;line-height:1.9;resize:vertical";
    ta.value = "بنجيب الشرح…";
    ta.disabled = true;
    var save = btn("حفظ الشرح", "go", function () {
      save.disabled = true;
      client.from("lessons").update({ content: ta.value }).eq("id", lesson.id).then(function (r) {
        save.disabled = false;
        if (r.error) return say(status, errText(r), 1);
        say(status, "الشرح اتحفظ — الطالب هيشوفه على طول.", 0);
      });
    });
    save.disabled = true;
    box.appendChild(hint);
    box.appendChild(ta);
    box.appendChild(save);
    row.parentNode.insertBefore(box, row.nextSibling);
    client.from("lessons").select("content").eq("id", lesson.id).maybeSingle().then(function (r) {
      ta.disabled = false;
      save.disabled = false;
      ta.value = (r && r.data && r.data.content) || "";
      if (!ta.value) ta.placeholder = "لسه مفيش شرح مكتوب للدرس ده. اكتب هنا.";
    }, function () { ta.disabled = false; ta.value = ""; });
  }

  /* ---------- حذف درس ---------- */
  /* العدّاد والحذف الاتنين من السيرفر (admin_lesson_delete_info / admin_delete_lesson)
     لأن المدرس مش بيقرا جداول الطلبة من المتصفح، فحسابها في الصفحة كان بيقول
     "مفيش نشاط" وهو فيه. الدالة بتحذف الدرس بس، والباقي بيمشي بالـcascade. */
  function askDelete(lesson, status, redraw) {
    say(status, "بنجهّز تفاصيل الحذف…");
    client.rpc("admin_lesson_delete_info", { p_lesson: lesson.id }).then(function (r) {
      if (r.error) return say(status, "مقدرتش أجيب تفاصيل الدرس: " + errText(r), 1);
      var d = r.data || {};
      if (!d.ok) return say(status, "مش قادر أحذف الدرس ده (" + (d.reason || "سبب غير معروف") + ")", 1);
      var parts = [];
      if (d.files) parts.push(d.files + " ملف/ملزمة");
      if (d.quiz) parts.push("كويز الدرس (" + d.quiz + " سؤال)");
      if (d.progress) parts.push(d.progress + " سجل تقدّم للطلبة");
      if (d.quiz_results) parts.push(d.quiz_results + " محاولة كويز");
      if (d.dictation) parts.push(d.dictation + " محاولة تسميع");
      if (d.ratings) parts.push(d.ratings + " تقييم");
      if (d.unlocks) parts.push(d.unlocks + " فتح خاص لطالب");
      if (d.notes) parts.push(d.notes + " ملاحظة");
      var msg = "هتحذف الدرس «" + (d.title || lesson.title) + "» نهائي.\n\n";
      msg += parts.length ? ("هيمشي معاه: " + parts.join("، ") + ".\n") : "الدرس مفيهوش ملفات ولا كويز ولا سجل طلبة.\n";
      if (d.progress || d.quiz_results || d.dictation) {
        msg += "\n⚠️ فيه نشاط طلبة على الدرس ده: " + d.progress + " طالب فتحوه، " +
               (d.quiz_results + d.dictation) + " محاولة كويز/تسميع. السجل ده هيتشال ومش هيرجع.\n";
      }
      msg += "\nحسابات الطلبة نفسها مش بتتأثر.\nالحذف مفيش رجوع فيه — لو مش متأكد، استخدم «إخفاء» بدل الحذف.";
      if (!window.confirm(msg)) { say(status, "الحذف اتلغى. لو عايز تخفيه استخدم «إخفاء».", 0); return; }
      if (!window.confirm("تأكيد أخير: احذف «" + (d.title || lesson.title) + "» نهائي؟")) { say(status, "الحذف اتلغى.", 0); return; }
      client.rpc("admin_delete_lesson", { p_lesson: lesson.id }).then(function (x) {
        if (x.error) return say(status, "ماحصلش حذف: " + errText(x), 1);
        var res = x.data || {};
        if (!res.ok) return say(status, "ماحصلش حذف (" + (res.reason || "سبب غير معروف") + ")", 1);
        cache.lessons = (cache.lessons || []).filter(function (y) { return y.id !== lesson.id; });
        say(status, "الدرس «" + (res.title || lesson.title) + "» اتحذف" +
          (res.student_progress_rows ? "، ومعاه " + res.student_progress_rows + " سجل تقدّم" : "") + ".", 0);
        redraw();
      });
    });
  }

  /* ---------- tab: الدروس ---------- */
  function renderLessons(host) {
    var state = { course: null };
    var courseSel = select([["", "اختار الكورس"]], "");
    var list = el("div", "ac-list");
    var noteEl = note("الترتيب هنا هو ترتيب الحصص للطالب. السهم بيغيّر مكان الحصة، وزرار الإخفاء بيشيلها من الطالب من غير ما تتحذف.");
    var status = msgHost();
    host.appendChild(noteEl);
    host.appendChild(courseSel);
    host.appendChild(status);
    host.appendChild(list);

    function draw() {
      list.innerHTML = "";
      if (!state.course) return;
      var rows = (cache.lessons || []).filter(function (l) { return l.course_id === state.course; });
      if (!rows.length) { list.appendChild(note("مفيش دروس في الكورس ده.")); return; }
      rows.forEach(function (l, i) {
        var row = el("div", "ac-item");
        var t = el("div", "ac-t");
        t.appendChild(el("div", "ac-title", l.title));      /* العنوان سطر لوحده */
        var chips = el("div", "ac-chips");                  /* والشارات سطر تحته */
        if (l.unit) chips.appendChild(el("span", "ac-chip", "وحدة " + l.unit));
        chips.appendChild(el("span", "ac-chip " + (l.published ? "ok" : "off"), l.published ? "ظاهر" : "مخفي"));
        if (l.requires_quiz_pass) chips.appendChild(el("span", "ac-chip", "مقفول بالكويز"));
        t.appendChild(chips);
        row.appendChild(t);
        var up = btn("↑", "", function () { move(l, -1); });
        var down = btn("↓", "", function () { move(l, 1); });
        up.disabled = i === 0;
        down.disabled = i === rows.length - 1;
        row.appendChild(up);
        row.appendChild(down);
        row.appendChild(btn(l.published ? "إخفاء" : "إظهار", l.published ? "warn" : "go", function () {
          client.from("lessons").update({ published: !l.published }).eq("id", l.id).then(function (r) {
            if (r.error) return say(status, errText(r), 1);
            l.published = !l.published;
            say(status, l.published ? "الحصة بقت ظاهرة" : "الحصة اتخفت");
            draw();
          });
        }));
        row.appendChild(btn("تحرير الشرح", "", function () { toggleBodyEditor(l, row, status); }));
        /* الحذف آخر خيار وبعد تأكيد بيقول بالظبط إيه اللي هيمشي معاه. */
        row.appendChild(btn("حذف", "danger", function () { askDelete(l, status, draw); }));
        list.appendChild(row);
      });
    }

    function move(lesson, dir) {
      var rows = cache.lessons.filter(function (l) { return l.course_id === state.course; });
      var i = rows.indexOf(lesson);
      var j = i + dir;
      if (j < 0 || j >= rows.length) return;
      var other = rows[j];
      var a = lesson.position == null ? i + 1 : lesson.position;
      var b = other.position == null ? j + 1 : other.position;
      if (a === b) { a = i + 1; b = j + 1; }
      Promise.all([
        client.from("lessons").update({ position: b }).eq("id", lesson.id),
        client.from("lessons").update({ position: a }).eq("id", other.id)
      ]).then(function (rs) {
        var bad = rs.filter(function (r) { return r.error; })[0];
        if (bad) return say(status, errText(bad), 1);
        lesson.position = b; other.position = a;
        cache.lessons.sort(function (x, y) { return (x.position || 0) - (y.position || 0); });
        say(status, "الترتيب اتغيّر");
        draw();
      });
    }

    Promise.all([loadCourses(), loadLessons()]).then(function () {
      courseSel.innerHTML = "";
      courseSel.appendChild(el("option", null, "اختار الكورس")).value = "";
      cache.courses.forEach(function (c) {
        var o = el("option", null, (GRADE_NAME[c.grade] || c.grade) + " — " + c.title);
        o.value = c.id;
        courseSel.appendChild(o);
      });
      if (cache.courses.length) {
        /* نبدأ بالكورس اللي فيه دروس فعلًا، مش أول كورس في القايمة (ممكن يكون فاضي). */
        var withLessons = cache.courses.filter(function (c) {
          return (cache.lessons || []).some(function (l) { return l.course_id === c.id; });
        })[0];
        state.course = (withLessons || cache.courses[0]).id;
        courseSel.value = state.course;
        draw();
      }
      courseSel.addEventListener("change", function () { state.course = courseSel.value; draw(); });
    }).catch(function (e) { say(status, e.message || String(e), 1); });
  }

  /* ---------- tab: كلمات الوحدة ---------- */
  /* ---------- التسميع الصوتي ---------- */
  /* تسجيلات الطلبة في التسميع. الملفات في bucket خاص، فبنطلب رابط مؤقت (ساعة)
     لكل تسجيل وقت السماع — مفيش روابط دائمة. */
  function renderVoice(host) {
    var status = msgHost();
    var list = el("div", "ac-list");
    host.appendChild(note("تسجيلات الطلبة في التسميع، الأحدث الأول. دوس «اسمع» عشان تسمع التسجيل."));
    host.appendChild(status);
    host.appendChild(list);
    var audio = el("audio");
    audio.controls = true;
    audio.style.cssText = "width:100%;margin:8px 0 14px;display:none";
    host.insertBefore(audio, list);

    Promise.all([
      client.from("recitation_recordings").select("id,user_id,lesson_id,storage_path,created_at").order("created_at", { ascending: false }).limit(100),
      loadProfiles(),
      loadLessons()
    ]).then(function (rs) {
      var bad = rs.filter(function (r) { return r && r.error; })[0];
      if (bad) return say(status, errText(bad), 1);
      var rows = (rs[0] && rs[0].data) || [];
      if (!rows.length) { list.appendChild(note("مفيش تسجيلات لسه.")); return; }
      var names = {}, lessons = {};
      (cache.profiles || []).forEach(function (p) { names[p.id] = p.full_name || "طالب"; });
      (cache.lessons || []).forEach(function (l) { lessons[l.id] = l.title || ""; });
      rows.forEach(function (r) {
        var row = el("div", "ac-item");
        var t = el("div", "ac-t", (names[r.user_id] || "طالب") + " — " + (lessons[r.lesson_id] || "درس") + " · " + shortDate(r.created_at));
        row.appendChild(t);
        row.appendChild(btn("اسمع", "go", function () {
          say(status, "بنجهّز التسجيل…");
          client.storage.from("voice-recordings").createSignedUrl(r.storage_path, 3600).then(function (u) {
            if (u.error) return say(status, "مقدرتش أجيب التسجيل: " + errText(u), 1);
            audio.src = u.data.signedUrl;
            audio.style.display = "block";
            audio.play().catch(function () {});
            say(status, "شغّال — استخدم زرار التشغيل تحت لو مفيش صوت.", 0);
          });
        }));
        list.appendChild(row);
      });
    }).catch(function (e) { say(status, e.message || String(e), 1); });
  }

  /* ---------- صور الكورسات ---------- */
  /* الصورة بتتقص على السيرفر-سايد في المتصفح قبل الرفع: أي صورة طويلة أو عريضة
     بتتحول لمقاس 16:9 ثابت، فالبطاقة عمرها ما تتكسر. */
  var COVER_W = 1200, COVER_H = 675, COVER_MAX = 8 * 1024 * 1024;

  function coverCrop(file, cb) {
    var url = null;
    try { url = URL.createObjectURL(file); } catch (e) { return cb(null, e); }
    var im = new Image();
    im.onload = function () {
      try {
        var cv = document.createElement("canvas");
        cv.width = COVER_W; cv.height = COVER_H;
        var ctx = cv.getContext("2d");
        var scale = Math.max(COVER_W / im.naturalWidth, COVER_H / im.naturalHeight);
        var w = im.naturalWidth * scale, h = im.naturalHeight * scale;
        ctx.drawImage(im, (COVER_W - w) / 2, (COVER_H - h) / 2, w, h);
        if (url) URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? cb(b) : cb(null, new Error("toBlob")); }, "image/jpeg", 0.86);
      } catch (e) {
        if (url) URL.revokeObjectURL(url);
        cb(null, e);
      }
    };
    im.onerror = function () { if (url) URL.revokeObjectURL(url); cb(null, new Error("decode")); };
    im.src = url;
  }

  function renderCovers(host) {
    host.appendChild(note("صورة الكورس دي اللي بتظهر على البطاقة في الصفحة الرئيسية، وبتتغيّر في أي وقت."));
    host.appendChild(note("أفضل مقاس: صورة عرضية واضحة 16:9 — زي 1200×675 بكسل. الصورة بتتقص أوتوماتيك على المقاس ده، ولو طويلة أو عريضة زيادة اللي في نصّها هو اللي هيبان. أقصى حجم للملف 8 ميجا."));
    var status = msgHost();
    host.appendChild(status);
    loadCourses().then(function () {
      GRADES.forEach(function (g) {
        var course = (cache.courses || []).filter(function (c) { return c.grade === g[0]; })[0];
        if (!course) return;
        var box = el("div", "ac-item");
        box.style.cssText = "display:block;padding:14px;margin-bottom:10px";
        box.appendChild(el("div", "ac-t", g[1]));

        var prev = el("div");
        prev.style.cssText = "position:relative;margin:10px 0;aspect-ratio:16/9;max-width:420px;width:100%;border-radius:12px;overflow:hidden;background:#0a1620;border:1px dashed var(--edge,var(--navy-700));display:flex;align-items:center;justify-content:center";
        var img = el("img");
        img.style.cssText = "width:100%;height:100%;object-fit:cover;display:none";
        var empty = el("span", null, "مفيش صورة — البطاقة بشكلها الحالي");
        empty.style.cssText = "color:var(--muted,#8aa0b2);font-size:.85rem;padding:0 12px;text-align:center";
        prev.appendChild(img);
        prev.appendChild(empty);
        if (course.cover_url) { img.src = course.cover_url; img.style.display = "block"; empty.style.display = "none"; }
        box.appendChild(prev);

        var row = el("div", "ac-row");
        var file = input({ type: "file", accept: "image/*" });
        file.style.cssText = "flex:1 1 220px;min-width:0;padding:8px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#0a1620);color:var(--ink,#e8f1f8);font:inherit;font-size:.85rem";
        row.appendChild(file);
        row.appendChild(btn("حفظ الصورة", "go", function () {
          var f = file.files && file.files[0];
          if (!f) return say(status, "اختار صورة من جهازك الأول.", 1);
          if (f.size > COVER_MAX) return say(status, "الصورة كبيرة — لازم أقل من 8 ميجا. صغّرها وجرّب تاني.", 1);
          if (f.type && f.type.indexOf("image/") !== 0) return say(status, "ده مش ملف صورة.", 1);
          say(status, "بنجهّز الصورة…");
          coverCrop(f, function (blob, err) {
            if (err || !blob) return say(status, "مقدرتش أقرا الصورة دي — جرّب صورة تانية (JPG أو PNG).", 1);
            var path = course.grade + ".jpg";
            client.storage.from("course-covers").upload(path, blob, { contentType: "image/jpeg", upsert: true }).then(function (u) {
              if (u.error) return say(status, "الرفع مقدرش يكمل: " + errText(u), 1);
              var url = client.storage.from("course-covers").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
              client.from("courses").update({ cover_url: url }).eq("id", course.id).then(function (w) {
                if (w.error) return say(status, errText(w), 1);
                course.cover_url = url;
                img.src = url; img.style.display = "block"; empty.style.display = "none";
                file.value = "";
                say(status, "الصورة اتحفظت — هتظهر على بطاقة " + g[1] + " في الرئيسية.", 0);
              });
            });
          });
        }));
        row.appendChild(btn("شيل الصورة", "warn", function () {
          client.from("courses").update({ cover_url: null }).eq("id", course.id).then(function (w) {
            if (w.error) return say(status, errText(w), 1);
            course.cover_url = null;
            img.removeAttribute("src"); img.style.display = "none"; empty.style.display = "block";
            client.storage.from("course-covers").remove([course.grade + ".jpg"]);
            say(status, "الصورة اتشالت — البطاقة رجعت لشكلها الحالي.", 0);
          });
        }));
        box.appendChild(row);
        host.appendChild(box);
      });
    }).catch(function (e) { say(status, e.message || String(e), 1); });
  }

  function renderWords(host) {
    var state = { grade: "grade12", unit: 1 };
    var gradeSel = select(GRADES, state.grade);
    var unitSel = select([[1, "الوحدة 1"], [2, "الوحدة 2"], [3, "الوحدة 3"], [4, "الوحدة 4"], [5, "الوحدة 5"], [6, "الوحدة 6"]], 1);
    var counter = note("");
    var status = msgHost();
    var list = el("div", "ac-list");
    var addWord = input({ placeholder: "الكلمة بالإنجليزي" });
    var addMeaning = input({ placeholder: "المعنى بالعربي" });
    var addRow = el("div", "ac-row");
    addRow.appendChild(addWord);
    addRow.appendChild(addMeaning);
    addRow.appendChild(btn("إضافة كلمة", "go", function () { doAdd(); }));
    host.appendChild(note("التسميع والاختيارات بتتولد من كلمات الوحدة دي. أقل من 5 كلمات = الخطوة بتختفي والقفل بيتجاهلها."));
    var pick = el("div", "ac-row");
    pick.appendChild(gradeSel);
    pick.appendChild(unitSel);
    host.appendChild(pick);
    host.appendChild(counter);
    host.appendChild(status);
    host.appendChild(list);
    host.appendChild(addRow);

    function doAdd() {
      var w = (addWord.value || "").trim(), m = (addMeaning.value || "").trim();
      if (!w || !m) return say(status, "اكتب الكلمة والمعنى", 1);
      var pos = list.querySelectorAll(".ac-item").length + 1;
      client.from("vocab_words").insert({ grade: state.grade, unit: state.unit, word: w, meaning: m, position: pos }).then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        addWord.value = ""; addMeaning.value = "";
        say(status, "الكلمة اتضافت");
        draw();
      });
    }

    function draw() {
      list.innerHTML = "";
      client.from("vocab_words").select("id,word,meaning,position").eq("grade", state.grade).eq("unit", state.unit).order("position").then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        var rows = r.data || [];
        counter.textContent = rows.length
          ? "الوحدة فيها " + rows.length + " كلمة — التسميع هيعمل " + rows.length + " سؤال (اختيارات في الاتجاهين + تسميع مسموع)، والنجاح من 60٪."
          : "الوحدة فاضية — ضيف كلمات عشان التسميع يشتغل.";
        rows.forEach(function (w) {
          var row = el("div", "ac-item");
          var wi = input({ value: w.word || "" });
          var mi = input({ value: w.meaning || "" });
          wi.style.flex = "1 1 130px"; mi.style.flex = "1 1 130px";
          row.appendChild(wi);
          row.appendChild(mi);
          row.appendChild(btn("حفظ", "", function () {
            client.from("vocab_words").update({ word: (wi.value || "").trim(), meaning: (mi.value || "").trim() }).eq("id", w.id).then(function (x) {
              say(status, x.error ? errText(x) : "اتحفظت", !!x.error);
            });
          }));
          row.appendChild(btn("حذف", "warn", function () {
            if (!window.confirm("تحذف «" + w.word + "» من الوحدة؟")) return;
            client.from("vocab_words").delete().eq("id", w.id).then(function (x) {
              if (x.error) return say(status, errText(x), 1);
              say(status, "اتحذفت"); draw();
            });
          }));
          list.appendChild(row);
        });
      });
    }
    gradeSel.addEventListener("change", function () { state.grade = gradeSel.value; draw(); });
    unitSel.addEventListener("change", function () { state.unit = Number(unitSel.value); draw(); });
    draw();
  }

  /* ---------- tab: فتح وقفل ---------- */
  function renderUnlock(host) {
    var status = msgHost();
    var search = input({ placeholder: "دوّر باسم الطالب أو إيميله" });
    var results = el("div", "ac-list");
    var work = el("div", "ac-list");
    var chosen = null;
    host.appendChild(note("تختار الطالب، وبعدها تفتح له درس معيّن أو الكورس كله. الفتح بيسيب أثر باسمك ووقت الفتح."));
    host.appendChild(search);
    host.appendChild(results);
    host.appendChild(status);
    host.appendChild(work);

    function find() {
      var q = (search.value || "").trim();
      if (q.length < 2) { results.innerHTML = ""; return; }
      loadProfiles().then(function (all) {
        var hits = all.filter(function (p) { return (p.full_name || "").indexOf(q) >= 0; }).slice(0, 8);
        results.innerHTML = "";
        if (!hits.length) { results.appendChild(note("مفيش طالب بالاسم ده.")); return; }
        hits.forEach(function (p) {
          var row = el("div", "ac-item");
          var t = el("div", "ac-t", (p.full_name || "بدون اسم") + " — " + (GRADE_NAME[p.grade] || p.grade || "بدون صف"));
          if (!p.approved) t.appendChild(el("span", "ac-chip off", "مش متفعل"));
          if (p.contact_email) t.appendChild(el("span", "ac-chip", p.contact_email));
          row.appendChild(t);
          row.appendChild(btn("اختاره", "go", function () { chosen = p; drawWork(); }));
          results.appendChild(row);
        });
      });
    }

    function drawWork() {
      work.innerHTML = "";
      if (!chosen) return;
      work.appendChild(el("p", "ac-note", "الطالب: " + (chosen.full_name || chosen.id) + (chosen.contact_email ? " — " + chosen.contact_email : "")));
      Promise.all([loadCourses(), loadLessons()]).then(function () {
        var lessonSel = select([["", "اختار الدرس"]].concat(cache.lessons.map(function (l) {
          return [l.id, l.title + (l.unit ? " (وحدة " + l.unit + ")" : "")];
        })), "");
        var why = input({ placeholder: "سبب الفتح (مثال: دفع كاش / طلب من ولي الأمر)" });
        var openRow = el("div", "ac-row");
        openRow.appendChild(lessonSel); openRow.appendChild(why);
        openRow.appendChild(btn("افتح الدرس", "go", function () {
          if (!lessonSel.value) return say(status, "اختار الدرس الأول", 1);
          client.from("lesson_unlocks").insert({ lesson_id: lessonSel.value, user_id: chosen.id, granted_by: me, note: (why.value || "").trim() || null }).then(function (r) {
            if (r.error) return say(status, errText(r), 1);
            say(status, "الدرس اتفتح للطالب");
            listUnlocks();
            /* تأكيد تاني بعد لحظة: أحيانًا القراءة بترجع قبل ما الصف يتشاف */
            setTimeout(listUnlocks, 700);
          });
        }));
        work.appendChild(openRow);

        /* دعم سريع: تصفير كلمة المرور وفك قفل الأجهزة — من غير ما حد يلمس الداتابيز */
        var pwIn = input({ type: "text", placeholder: "كلمة مرور جديدة (8 حروف على الأقل)" });
        var supportRow = el("div", "ac-row");
        supportRow.appendChild(pwIn);
        supportRow.appendChild(btn("اعمل كلمة مرور جديدة", "go", function () {
          var pw = String(pwIn.value || "").trim();
          if (pw.length < 8) return say(status, "كلمة المرور لازم 8 حروف على الأقل", 1);
          client.rpc("admin_set_student_password", { p_user_id: chosen.id, p_password: pw }).then(function (r) {
            var d = r.data || {};
            if (r.error || d.ok === false) return say(status, r.error ? errText(r) : "ماحفظتش: " + (d.reason || "خطأ"), 1);
            pwIn.value = "";
            say(status, "كلمة المرور اتغيرت — ابعت للطالب الكلمة الجديدة وهو يدخل بيها");
          });
        }));
        supportRow.appendChild(btn("فك قفل الأجهزة", "", function () {
          client.rpc("admin_reset_device", { p_user_id: chosen.id }).then(function (r) {
            var d = r.data || {};
            if (r.error || d.ok === false) return say(status, r.error ? errText(r) : "مااتفكش: " + (d.reason || "خطأ"), 1);
            say(status, d.cleared ? "الأجهزة اتفكت — الطالب يقدر يدخل من جهاز جديد" : "مفيش أجهزة مربوطة بالحساب ده");
          });
        }));
        work.appendChild(supportRow);

        var courseSel = select(cache.courses.map(function (c) { return [c.id, (GRADE_NAME[c.grade] || c.grade) + " — " + c.title]; }), "");
        var allRow = el("div", "ac-row");
        allRow.appendChild(courseSel);
        allRow.appendChild(btn("افتح الكورس كله", "", function () {
          if (!courseSel.value) return;
          client.from("course_access").insert({ user_id: chosen.id, course_id: courseSel.value }).then(function (r) {
            if (r.error && !/duplicate|unique/i.test(r.error.message || "")) return say(status, errText(r), 1);
            say(status, "الكورس اتفتح للطالب");
          });
        }));
        work.appendChild(allRow);

        /* فتح شهر لطالب: بيكتب في student_month_access بنفس طريقة باقي المنصة */
        var monthSel = select([[1, "الشهر 1"], [2, "الشهر 2"], [3, "الشهر 3"]], 1);
        var daysIn = input({ type: "number", min: "1", max: "365", value: "30", placeholder: "عدد الأيام" });
        var monthRow = el("div", "ac-row");
        monthRow.appendChild(monthSel);
        monthRow.appendChild(daysIn);
        monthRow.appendChild(btn("افتح الشهر", "", function () {
          if (!courseSel.value) return say(status, "اختار الكورس الأول", 1);
          var days = Math.max(1, Math.min(365, Number(daysIn.value) || 30));
          var monthNo = Number(monthSel.value);
          if (!monthNo) return say(status, "اختار الشهر الأول", 1);
          client.from("student_month_access").insert({
            user_id: chosen.id,
            course_id: courseSel.value,
            month_no: monthNo,
            starts_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + days * 864e5).toISOString(),
            granted_by: me
          }).then(function (r) {
            if (r.error) {
              if (/duplicate|unique/i.test(r.error.message || "")) {
                return client.from("student_month_access")
                  .update({ expires_at: new Date(Date.now() + days * 864e5).toISOString(), updated_at: new Date().toISOString() })
                  .eq("user_id", chosen.id).eq("course_id", courseSel.value).eq("month_no", monthNo)
                  .then(function (x) {
                    if (x.error) return say(status, errText(x), 1);
                    say(status, "الشهر " + monthNo + " اتفتح للطالب لمدة " + days + " يوم.", 0);
                    listUnlocks();
                  });
              }
              return say(status, errText(r), 1);
            }
            say(status, "الشهر " + monthNo + " اتفتح للطالب لمدة " + days + " يوم.", 0);
            listUnlocks();
          });
        }));
        work.appendChild(monthRow);

        var ul = el("div", "ac-list");
        work.appendChild(el("p", "ac-note", "الفتوحات الحالية للطالب:"));
        work.appendChild(ul);

        /* الفتوحات الحالية: الكورس كله، والشهور، والدروس المفردة — كلها في قايمة واحدة
           عشان المدرس يشوف اللي فتحه ويلغيه من نفس المكان. */
        function courseLabel(id) {
          var c = (cache.courses || []).filter(function (x) { return x.id === id; })[0];
          return c ? (GRADE_NAME[c.grade] || c.grade) + " — " + c.title : id;
        }
        function listUnlocks() {
          ul.innerHTML = "";
          Promise.all([
            client.from("lesson_unlocks").select("id,lesson_id,note,granted_at").eq("user_id", chosen.id).order("granted_at", { ascending: false }),
            client.from("course_access").select("course_id,granted_at").eq("user_id", chosen.id),
            client.from("student_month_access").select("course_id,month_no,expires_at").eq("user_id", chosen.id).order("month_no")
          ]).then(function (rs) {
            var bad = rs.filter(function (r) { return r.error; })[0];
            if (bad) return say(status, errText(bad), 1);
            var rows = rs[0].data || [], courses = rs[1].data || [], months = rs[2].data || [];
            if (!rows.length && !courses.length && !months.length) { ul.appendChild(note("مفيش فتوحات خاصة.")); return; }
            courses.forEach(function (c) {
              var row = el("div", "ac-item");
              row.appendChild(el("div", "ac-t", "الكورس كله: " + courseLabel(c.course_id)));
              row.appendChild(btn("إلغاء الفتح", "warn", function () {
                client.from("course_access").delete().eq("user_id", chosen.id).eq("course_id", c.course_id).then(function (x) {
                  if (x.error) return say(status, errText(x), 1);
                  say(status, "الفتح اتلغى"); row.remove(); listUnlocks();
                });
              }));
              ul.appendChild(row);
            });
            months.forEach(function (m) {
              var row = el("div", "ac-item");
              row.appendChild(el("div", "ac-t", "الشهر " + m.month_no + " — " + courseLabel(m.course_id) + " — لحد " + shortDate(m.expires_at)));
              row.appendChild(btn("إلغاء الفتح", "warn", function () {
                client.from("student_month_access").delete().eq("user_id", chosen.id).eq("course_id", m.course_id).eq("month_no", m.month_no).then(function (x) {
                  if (x.error) return say(status, errText(x), 1);
                  say(status, "الفتح اتلغى"); row.remove(); listUnlocks();
                });
              }));
              ul.appendChild(row);
            });
            rows.forEach(function (u) {
              var lesson = (cache.lessons || []).filter(function (l) { return l.id === u.lesson_id; })[0];
              var row = el("div", "ac-item");
              var t = el("div", "ac-t", (lesson ? lesson.title : u.lesson_id) + " — " + shortDate(u.granted_at) + (u.note ? " · " + u.note : ""));
              row.appendChild(t);
              row.appendChild(btn("إلغاء الفتح", "warn", function () {
                client.from("lesson_unlocks").delete().eq("id", u.id).then(function (x) {
                  if (x.error) return say(status, errText(x), 1);
                  say(status, "الفتح اتلغى"); row.remove(); listUnlocks();
                });
              }));
              ul.appendChild(row);
            });
          });
        }
        listUnlocks();
      }).catch(function (e) { say(status, e.message || String(e), 1); });
    }

    search.addEventListener("input", find);
  }

  /* ---------- tab: الطلبة ---------- */
  function renderStudents(host) {
    var status = msgHost();
    var search = input({ placeholder: "دوّر باسم الطالب" });
    var list = el("div", "ac-list");
    host.appendChild(note("تفعيل الحساب بيفتح له المنصة، وحذف الطالب بيشيل حسابه وكل حاجة عليه نهائيًا."));
    host.appendChild(search);
    host.appendChild(status);
    host.appendChild(list);

    function draw() {
      var q = (search.value || "").trim();
      list.innerHTML = "";
      loadProfiles(true).then(function (all) {
        var rows = all.filter(function (p) { return !q || (p.full_name || "").indexOf(q) >= 0; }).slice(0, 40);
        if (!rows.length) { list.appendChild(note("مفيش نتايج.")); return; }
        rows.forEach(function (p) {
          var row = el("div", "ac-item");
          var t = el("div", "ac-t");
          t.appendChild(el("div", "ac-title", (p.full_name || "بدون اسم") + " — " + (GRADE_NAME[p.grade] || p.grade || "بدون صف")));
          var chips = el("div", "ac-chips");
          chips.appendChild(el("span", "ac-chip " + (p.approved ? "ok" : "off"), p.approved ? "متفعل" : "بانتظار التفعيل"));
          chips.appendChild(el("span", "ac-chip", shortDate(p.created_at)));
          t.appendChild(chips);
          row.appendChild(t);
          if (!p.approved) {
            row.appendChild(btn("تفعيل", "go", function () {
              client.from("profiles").update({ approved: true }).eq("id", p.id).then(function (r) {
                if (r.error) return say(status, errText(r), 1);
                p.approved = true; say(status, "الحساب اتفعّل"); draw();
              });
            }));
          }
          row.appendChild(btn("درجات التسميع", "", function () { showScores(p, list, status); }));
          row.appendChild(btn("حذف", "warn", function () {
            if (!window.confirm("تحذف حساب «" + (p.full_name || p.id) + "» نهائي؟")) return;
            if (!window.confirm("أكيد؟ الحذف مفيش رجوع فيه.")) return;
            client.rpc("admin_delete_student", { p_user_id: p.id }).then(function (r) {
              if (r.error) return say(status, errText(r), 1);
              say(status, "الطالب اتحذف"); cache.profiles = null; draw();
            });
          }));
          list.appendChild(row);
        });
      }).catch(function (e) { say(status, e.message || String(e), 1); });
    }

    function showScores(p, listHost, statusHost) {
      var box = el("div", "ac-list");
      listHost.insertBefore(box, listHost.firstChild);
      box.appendChild(el("p", "ac-note", "آخر محاولات التسميع لـ" + (p.full_name || "") + ":"));
      client.from("lesson_dictation_results").select("lesson_id,correct,total,pct,created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(12).then(function (r) {
        if (r.error) return say(statusHost, errText(r), 1);
        var rows = r.data || [];
        if (!rows.length) { box.appendChild(note("مفيش محاولات تسميع.")); return; }
        var tbl = el("table", "ac-tbl");
        var head = el("tr");
        ["الدرس", "الدرجة", "النسبة", "التاريخ"].forEach(function (h) { head.appendChild(el("th", null, h)); });
        tbl.appendChild(head);
        rows.forEach(function (s) {
          var lesson = (cache.lessons || []).filter(function (l) { return l.id === s.lesson_id; })[0];
          var tr = el("tr");
          tr.appendChild(el("td", null, lesson ? lesson.title.slice(0, 34) : "—"));
          tr.appendChild(el("td", null, s.correct + " / " + s.total));
          tr.appendChild(el("td", null, Math.round(s.pct || (s.total ? s.correct * 100 / s.total : 0)) + "٪"));
          tr.appendChild(el("td", null, shortDate(s.created_at)));
          tbl.appendChild(tr);
        });
        box.appendChild(tbl);
      });
    }

    search.addEventListener("input", function () {
      clearTimeout(draw._t);
      draw._t = setTimeout(draw, 250);
    });
    loadLessons().then(draw).catch(function () { draw(); });
  }

  /* ---------- tab: أكواد فودافون ---------- */
  function renderCodes(host) {
    var status = msgHost();
    var count = input({ type: "number", min: "1", max: "50", value: "1" });
    var kindSel = select([["course", "كورس كامل"], ["month", "شهر واحد"]], "course");
    var courseSel = select([["", "اختار الكورس"]], "");
    var monthSel = select([[1, "الشهر 1"], [2, "الشهر 2"], [3, "الشهر 3"]], 1);
    var amount = input({ type: "number", min: "0", step: "10", placeholder: "المبلغ (جنيه)" });
    var days = input({ type: "number", min: "1", max: "365", value: "30", placeholder: "أيام الصلاحية" });
    var expiry = input({ type: "date" });
    var list = el("div", "ac-list");

    host.appendChild(note("الكود بيتولد هنا وبيدخل في الداتابيز كـ«متاح». الطالب بيدخله في حسابه، وقتها بيتحول لـ«مستخدم» ويتفتح له اللي الكود بيفتحه."));
    var r1 = el("div", "ac-row");
    r1.appendChild(count); r1.appendChild(kindSel); r1.appendChild(courseSel); r1.appendChild(monthSel);
    var r2 = el("div", "ac-row");
    r2.appendChild(amount); r2.appendChild(days); r2.appendChild(expiry);
    r2.appendChild(btn("توليد الأكواد", "go", generate));
    host.appendChild(r1); host.appendChild(r2);
    host.appendChild(status);
    var tools = el("div", "ac-row");
    host.appendChild(tools);
    host.appendChild(list);

    function makeCode() {
      var abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
      var a = new Uint8Array(8);
      (window.crypto || window.msCrypto).getRandomValues(a);
      var s = "";
      for (var i = 0; i < a.length; i++) s += abc[a[i] % abc.length];
      return "VF-" + s;
    }

    function generate() {
      var n = Math.max(1, Math.min(50, Number(count.value) || 1));
      if (!courseSel.value) return say(status, "اختار الكورس الأول", 1);
      var rows = [];
      for (var i = 0; i < n; i++) {
        rows.push({
          code: makeCode(),
          kind: kindSel.value,
          course_id: courseSel.value,
          month_no: kindSel.value === "month" ? Number(monthSel.value) : null,
          amount: Number(amount.value) || 0,
          days: Number(days.value) || 30,
          expires_at: expiry.value ? new Date(expiry.value + "T23:59:59").toISOString() : null,
          created_by: me
        });
      }
      client.from("payment_codes").insert(rows).then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        say(status, n + " كود اتولّد");
        draw();
      });
    }

    function draw() {
      list.innerHTML = "";
      client.from("payment_codes").select("code,kind,course_id,month_no,amount,status,used_by,used_at,expires_at,created_at").order("created_at", { ascending: false }).limit(60).then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(note("مفيش أكواد لسه.")); return; }
        var tbl = el("table", "ac-tbl");
        var head = el("tr");
        ["الكود", "المبلغ", "بيفتح", "الحالة", "استخدمه", ""].forEach(function (h) { head.appendChild(el("th", null, h)); });
        tbl.appendChild(head);
        rows.forEach(function (c) {
          var course = (cache.courses || []).filter(function (x) { return x.id === c.course_id; })[0];
          var tr = el("tr");
          tr.appendChild(el("td", null, c.code));
          tr.appendChild(el("td", null, Number(c.amount || 0) + " ج"));
          tr.appendChild(el("td", null, (course ? (GRADE_NAME[course.grade] || "") + " " + course.title : "—") + (c.kind === "month" ? " · شهر " + c.month_no : "")));
          var st = el("td");
          st.appendChild(el("span", "ac-chip " + (c.status === "available" ? "ok" : (c.status === "used" ? "" : "off")),
            c.status === "available" ? "متاح" : (c.status === "used" ? "مستخدم" : "ملغي")));
          tr.appendChild(st);
          tr.appendChild(el("td", null, c.used_by ? shortDate(c.used_at) : "—"));
          var act = el("td");
          if (c.status === "available") {
            act.appendChild(btn("إلغاء", "warn", function () {
              client.from("payment_codes").update({ status: "void" }).eq("code", c.code).then(function (x) {
                if (x.error) return say(status, errText(x), 1);
                say(status, "الكود اتلغى"); draw();
              });
            }));
          }
          tr.appendChild(act);
          tbl.appendChild(tr);
        });
        list.appendChild(tbl);
        var free = rows.filter(function (c) { return c.status === "available"; }).map(function (c) { return c.code; });
        tools.innerHTML = "";
        if (free.length) {
          tools.appendChild(btn("انسخ الأكواد المتاحة (" + free.length + ")", "", function () {
            var text = free.join("\n");
            if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { say(status, "اتنقلت للحافظة"); }, function () { window.prompt("انسخ من هنا:", text); });
            else window.prompt("انسخ من هنا:", text);
          }));
        }
      });
    }

    loadCourses().then(function () {
      courseSel.innerHTML = "";
      courseSel.appendChild(el("option", null, "اختار الكورس")).value = "";
      cache.courses.forEach(function (c) {
        var o = el("option", null, (GRADE_NAME[c.grade] || c.grade) + " — " + c.title);
        o.value = c.id;
        courseSel.appendChild(o);
      });
      draw();
    }).catch(function (e) { say(status, e.message || String(e), 1); });
    kindSel.addEventListener("change", function () { monthSel.style.display = kindSel.value === "month" ? "" : "none"; });
    monthSel.style.display = "none";
  }

  /* ---------- tab: أرقام ---------- */
  function renderNumbers(host) {
    var status = msgHost();
    var grid = el("div", "ac-list");
    host.appendChild(grid);
    host.appendChild(status);
    var since7 = new Date(Date.now() - 7 * 864e5).toISOString();
    var since14 = new Date(Date.now() - 14 * 864e5).toISOString();

    Promise.all([
      loadProfiles(true),
      client.from("lesson_dictation_results").select("user_id,lesson_id,correct,total,pct,created_at").gte("created_at", since7),
      client.from("lesson_progress").select("user_id,updated_at").gte("updated_at", since7)
    ]).then(function (res) {
      var profiles = res[0] || [];
      var dict = (res[1] && res[1].data) || [];
      var prog = (res[2] && res[2].data) || [];
      var activeIds = {};
      dict.forEach(function (d) { activeIds[d.user_id] = 1; });
      prog.forEach(function (p) { activeIds[p.user_id] = 1; });
      var cards = [
        ["الطلبة", String(profiles.length)],
        ["متفعلين", String(profiles.filter(function (p) { return p.approved; }).length)],
        ["نشطين آخر 7 أيام", String(Object.keys(activeIds).length)],
        ["بانتظار التفعيل", String(profiles.filter(function (p) { return !p.approved; }).length)],
        ["محاولات تسميع آخر 7 أيام", String(dict.length)]
      ];
      var row = el("div", "ac-row");
      cards.forEach(function (c) {
        var box = el("div", "ac-item");
        box.style.flex = "1 1 130px";
        box.style.display = "grid";
        var v = el("b", null, c[1]); v.style.fontSize = "1.4rem";
        box.appendChild(v);
        box.appendChild(el("span", "ac-chip", c[0]));
        row.appendChild(box);
      });
      grid.appendChild(row);

      var perLesson = {};
      dict.forEach(function (d) {
        var p = perLesson[d.lesson_id] || (perLesson[d.lesson_id] = { n: 0, sum: 0 });
        p.n++; p.sum += Number(d.pct || (d.total ? d.correct * 100 / d.total : 0));
      });
      var ids = Object.keys(perLesson);
      if (ids.length) {
        grid.appendChild(el("p", "ac-note", "متوسط التسميع لكل درس (آخر 7 أيام):"));
        var tbl = el("table", "ac-tbl");
        var head = el("tr");
        ["الدرس", "محاولات", "المتوسط"].forEach(function (h) { head.appendChild(el("th", null, h)); });
        tbl.appendChild(head);
        ids.sort(function (a, b) { return perLesson[b].n - perLesson[a].n; }).slice(0, 12).forEach(function (id) {
          var lesson = (cache.lessons || []).filter(function (l) { return l.id === id; })[0];
          var tr = el("tr");
          tr.appendChild(el("td", null, lesson ? lesson.title.slice(0, 34) : "—"));
          tr.appendChild(el("td", null, String(perLesson[id].n)));
          tr.appendChild(el("td", null, Math.round(perLesson[id].sum / perLesson[id].n) + "٪"));
          tbl.appendChild(tr);
        });
        grid.appendChild(tbl);
      }
      var stopped = profiles.filter(function (p) { return p.approved && !activeIds[p.id]; }).length;
      grid.appendChild(note("متفعلين ومش نشطين آخر 7 أيام: " + stopped + " طالب."));
    }).catch(function (e) { say(status, e.message || String(e), 1); });
  }

  /* ---------- tab: رسائل ---------- */
  function renderMessages(host) {
    var status = msgHost();
    var target = select([["all", "كل الطلبة"]], "all");
    var text = el("textarea");
    text.placeholder = "اكتب الرسالة اللي هتظهر للطالب في حسابه";
    var search = input({ placeholder: "دوّر على طالب لو هتبعتها لواحد" });
    var found = el("div", "ac-list");
    var list = el("div", "ac-list");
    var chosen = null;

    host.appendChild(note("الرسالة بتظهر في حساب الطالب. «كل الطلبة» بتظهر لأي طالب مسجّل."));
    var row = el("div", "ac-row");
    row.appendChild(target); row.appendChild(search);
    host.appendChild(row);
    host.appendChild(found);
    host.appendChild(text);
    host.appendChild(btn("إرسال", "go", function () {
      var b = (text.value || "").trim();
      if (!b) return say(status, "اكتب الرسالة", 1);
      var to = target.value === "all" ? null : chosen;
      if (target.value === "one" && !to) return say(status, "اختار الطالب", 1);
      client.from("student_messages").insert({ user_id: to ? to.id : null, body: b, created_by: me }).then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        text.value = "";
        say(status, "الرسالة اتبعتت");
        draw();
      });
    }));
    host.appendChild(status);
    host.appendChild(list);

    target.addEventListener("change", function () {
      if (target.value === "all") { chosen = null; found.innerHTML = ""; search.style.display = "none"; }
      else search.style.display = "";
    });
    search.style.display = "none";

    search.addEventListener("input", function () {
      var q = (search.value || "").trim();
      found.innerHTML = "";
      if (q.length < 2) return;
      loadProfiles().then(function (all) {
        all.filter(function (p) { return (p.full_name || "").indexOf(q) >= 0; }).slice(0, 6).forEach(function (p) {
          var r = el("div", "ac-item");
          r.appendChild(el("div", "ac-t", (p.full_name || "") + " — " + (GRADE_NAME[p.grade] || "")));
          r.appendChild(btn("ابعتها له", "", function () { chosen = p; say(status, "هتتبعت لـ" + p.full_name); }));
          found.appendChild(r);
        });
      });
    });

    function draw() {
      list.innerHTML = "";
      client.from("student_messages").select("id,user_id,body,created_at").order("created_at", { ascending: false }).limit(15).then(function (r) {
        if (r.error) return say(status, errText(r), 1);
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(note("مفيش رسائل لسه.")); return; }
        rows.forEach(function (m) {
          var prof = (cache.profiles || []).filter(function (p) { return p.id === m.user_id; })[0];
          var row = el("div", "ac-item");
          row.appendChild(el("div", "ac-t", (m.user_id ? (prof ? prof.full_name : "طالب") : "الكل") + ": " + m.body.slice(0, 90)));
          row.appendChild(el("span", "ac-chip", shortDate(m.created_at)));
          row.appendChild(btn("حذف", "warn", function () {
            client.from("student_messages").delete().eq("id", m.id).then(function (x) {
              if (x.error) return say(status, errText(x), 1);
              say(status, "اتحذفت"); draw();
            });
          }));
          list.appendChild(row);
        });
      });
    }
    loadProfiles().then(draw).catch(function () { draw(); });
  }

  var RENDER = {
    lessons: renderLessons,
    covers: renderCovers,
    voice: renderVoice,
    words: renderWords,
    unlock: renderUnlock,
    students: renderStudents,
    codes: renderCodes,
    numbers: renderNumbers,
    messages: renderMessages
  };

  function paint() {
    bodyEl.innerHTML = "";
    Array.prototype.forEach.call(tabBar.children, function (b) {
      b.classList.toggle("on", b.getAttribute("data-tab") === active);
    });
    try { RENDER[active](bodyEl); }
    catch (e) { bodyEl.appendChild(note("حصلت مشكلة في القسم ده: " + (e.message || e))); }
  }

  function build() {
    if (card || document.getElementById("ac-console")) return;
    var panel = document.getElementById("admin-panel");
    if (!panel) return;
    client = sb();
    if (!client) return;
    client.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      var uid = s && s.user && s.user.id;
      if (!uid) return;
      client.from("admins").select("user_id").eq("user_id", uid).maybeSingle().then(function (a) {
        if (!a || !a.data) return;
        me = uid;
        var style = document.getElementById("ac-console-css");
        if (!style) { style = el("style"); style.id = "ac-console-css"; style.textContent = CSS; document.head.appendChild(style); }
        card = el("section");
        card.id = "ac-console";
        var head = el("div", "ac-head");
        head.appendChild(el("b", null, "لوحة التحكم"));
        head.appendChild(el("span", null, "كل حاجة من هنا — من غير ما تحتاج حد"));
        card.appendChild(head);
        tabBar = el("div", "ac-tabs");
        TABS.forEach(function (t) {
          var b = el("button", "ac-tab", t[1]);
          b.type = "button";
          b.setAttribute("data-tab", t[0]);
          b.addEventListener("click", function () { active = t[0]; paint(); });
          tabBar.appendChild(b);
        });
        card.appendChild(tabBar);
        bodyEl = el("div", "ac-body");
        card.appendChild(bodyEl);
        panel.insertBefore(card, panel.firstChild);
        paint();
      });
    }).catch(function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(build, 900); });
  else setTimeout(build, 900);
  if (window.engOnChange) { try { window.engOnChange(function () { setTimeout(build, 400); }); } catch (e) {} }
})();
