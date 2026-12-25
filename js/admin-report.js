/* شاشة «تقرير المتابعة» في لوحة التحكم.
   كانت كارت جوّا صفحة الكورس (واجهة الطالب) وبيتسمّك في تاب «أدواتي»، فاتشال
   من هناك وبقى شاشة لوحة تحكم لوحدها. بيجاوب على سؤالين:
     1. مين مش بيدخل من مدة؟
     2. الطلبة متعثرين في أنهي دروس (كويزات الدروس + الامتحانات + الإملاء)؟
   قراءة بس: مابيكتبش ومابيحذفش أي حاجة. «آخر نشاط» = إكمال درس أو تسليم
   امتحان أو جلسة مذاكرة، لأن المنصة مش بتسجّل وقت الدخول نفسه. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات" };

  window.ADM_SCREENS.report = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    host.appendChild(el("p", "adm-hint",
      "مين مش بيدخل، ومين متعثر في أنهي درس. «آخر نشاط» = إكمال درس أو تسليم امتحان أو وقت مذاكرة بيتسجل لوحده وانت فاتح الدرس. الشاشة دي بتقرا بس."));

    var top = el("section", "adm-card");
    top.appendChild(el("h3", null, "تقرير المتابعة"));
    var row = el("div", "adm-row");

    var gradeSel = document.createElement("select");
    gradeSel.className = "adm-search";
    gradeSel.appendChild(new Option("كل الصفوف", ""));
    Object.keys(GRADES).forEach(function (g) { gradeSel.appendChild(new Option(GRADES[g], g)); });

    var idleSel = document.createElement("select");
    idleSel.className = "adm-search";
    [["3", "متغيّب 3 أيام أو أكتر"], ["7", "متغيّب 7 أيام أو أكتر"], ["14", "متغيّب 14 يوم أو أكتر"], ["30", "متغيّب 30 يوم أو أكتر"]].forEach(function (o) {
      idleSel.appendChild(new Option(o[1], o[0]));
    });
    idleSel.value = "7";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "adm-btn";
    btn.textContent = "اعرض التقرير";

    row.appendChild(gradeSel);
    row.appendChild(idleSel);
    row.appendChild(btn);
    top.appendChild(row);
    host.appendChild(top);

    var out = el("div");
    host.appendChild(out);

    function all(table, cols, build) {
      var client = window.__sb, acc = [], from = 0, step = 1000;
      function page() {
        var q = client.from(table).select(cols);
        if (build) { try { q = build(q) || q; } catch (e) {} }
        return q.range(from, from + step - 1).then(function (r) {
          if (r && r.error) return acc;
          var rows = (r && r.data) || [];
          acc = acc.concat(rows);
          if (rows.length < step || from > 40000) return acc;
          from += step;
          return page();
        });
      }
      return page();
    }
    /* التقرير كان بيقرا الجداول الكبيرة كلها (تقدّم الدروس، جلسات المذاكرة،
       نتايج الإملاء) ويصفّيها في المتصفح، فكان بياخد ٣٠–٤٥ ثانية. بنقرا الأول
       الحاجات الصغيرة (الطلبة/الكورسات/الدروس/الأدمنة)، ونجيب بيانات النشاط
       لطلبة الصف المختار بس، على دفعات. نفس الأرقام بالظبط، بس صفوف أقل بكتير. */
    function byUsers(table, cols, ids) {
      if (!ids || !ids.length) return Promise.resolve([]);
      /* عدد طلبة كبير؟ قراءة الجدول مرة واحدة أرخص من عشرات الطلبات. */
      if (ids.length > 400) return all(table, cols);
      var out = [], CH = 120, chunks = [], i;
      for (i = 0; i < ids.length; i += CH) chunks.push(ids.slice(i, i + CH));
      var at = 0;
      function next() {
        if (at >= chunks.length) return Promise.resolve(out);
        var part = chunks[at++];
        return all(table, cols, function (q) { return q.in("user_id", part); }).then(function (rows) {
          out = out.concat(rows || []);
          return next();
        });
      }
      return next();
    }
    function isTest(id) {
      try { if (typeof isTestAccount === "function") return !!isTestAccount(id); } catch (e) {}
      return false;
    }
    function days(ts) { return Math.floor((Date.now() - ts) / 86400000); }
    function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }

    /* تنزيل الجدول CSV: المدرس بياخد «مين غايب» و«مين متعثر» على إكسل
       بدل ما يفضل ينقل من الشاشة. UTF-8 مع BOM عشان العربي يفتح مظبوط. */
    function csvBtn(name, headers, rows) {
      var b = el("button", "adm-btn ghost", "⬇️ نزّل " + name + " (CSV)");
      b.type = "button";
      b.style.marginInlineStart = "8px";
      b.addEventListener("click", function () {
        var esc = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
        var lines = [headers.map(esc).join(",")].concat(rows.map(function (r) { return r.map(esc).join(","); }));
        var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name.replace(/\s+/g, "-") + ".csv";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      });
      return b;
    }
    function table(headers, rows) {
      var wrap = el("div", "adm-tablewrap");
      var t = el("table", "adm-tbl");
      var tr = document.createElement("tr");
      headers.forEach(function (h) { tr.appendChild(el("th", null, h)); });
      var thead = document.createElement("thead");
      thead.appendChild(tr);
      t.appendChild(thead);
      var tb = document.createElement("tbody");
      rows.forEach(function (cells) {
        var r = document.createElement("tr");
        cells.forEach(function (c, i) {
          var td = el("td", i === 0 ? "adm-td-name" : null, String(c == null ? "" : c));
          r.appendChild(td);
        });
        tb.appendChild(r);
      });
      t.appendChild(tb);
      wrap.appendChild(t);
      return wrap;
    }
    function head2(text, sub) {
      var h = el("div", "adm-head2");
      h.appendChild(el("b", null, text));
      if (sub) h.appendChild(el("p", "adm-sub", sub));
      return h;
    }
    function note(text) { return el("p", "adm-sub", text); }

    function run() {
      var client = window.__sb;
      if (!client) { out.replaceChildren(note("مفيش اتصال بقاعدة البيانات.")); return; }
      btn.disabled = true;
      btn.textContent = "بيجهّز…";
      out.replaceChildren(note("بنقرأ البيانات…"));
      var grade = gradeSel.value;
      var idleDays = Number(idleSel.value) || 7;
      client.auth.getSession().then(function (s) {
        var uid = s && s.data && s.data.session && s.data.session.user.id;
        return Promise.all([
          all("profiles", "id,full_name,grade", grade ? function (q) { return q.eq("grade", grade); } : null),
          all("courses", "id,grade,title,published"),
          all("lessons", "id,course_id,title,unit,published"),
          all("admins", "user_id")
        ]).then(function (base) {
          var p0 = base[0] || [], c0 = base[1] || [], l0 = base[2] || [], a0 = base[3] || [];
          var adm = {};
          a0.forEach(function (a) { adm[a.user_id] = 1; });
          var ids = p0.filter(function (p) {
            return p.id !== uid && !adm[p.id] && !isTest(p.id) && p.grade && (!grade || p.grade === grade);
          }).map(function (p) { return p.id; });
          return Promise.all([
            byUsers("lesson_progress", "user_id,lesson_id,completed_at", ids),
            byUsers("exam_results", "user_id,exam_id,score,total,created_at", ids),
            byUsers("lesson_quiz_results", "user_id,lesson_id,score,total,created_at", ids),
            byUsers("study_sessions", "user_id,created_at", ids),
            byUsers("lesson_dictation_results", "user_id,lesson_id,correct,total,pct,created_at", ids)
          ]).then(function (act) {
            return [p0, c0, l0, act[0], act[1], act[2], act[3], a0, act[4]];
          });
        }).then(function (d) {
          var profiles = d[0], courses = d[1], lessons = d[2], progress = d[3],
              results = d[4], quiz = d[5], study = d[6], admins = d[7], dictation = d[8];

          var adminIds = {};
          admins.forEach(function (a) { adminIds[a.user_id] = 1; });
          var courseGrade = {}, courseTitle = {};
          courses.forEach(function (c) {
            if (!c.published) return;
            courseGrade[c.id] = c.grade;
            courseTitle[c.id] = c.title;
          });
          var lessonInfo = {};
          lessons.forEach(function (l) {
            if (!l.published) return;
            var g = courseGrade[l.course_id];
            if (!g) return;
            lessonInfo[l.id] = { title: l.title, unit: l.unit, grade: g, course: courseTitle[l.course_id] || "" };
          });
          var students = profiles.filter(function (p) {
            return p.id !== uid && !adminIds[p.id] && !isTest(p.id) && p.grade && (!grade || p.grade === grade);
          });
          var byId = {};
          students.forEach(function (p) { byId[p.id] = p; });

          var lastBy = {}, doneBy = {}, examCount = {}, examPct = {};
          progress.forEach(function (p) {
            if (!byId[p.user_id]) return;
            var ts = Date.parse(p.completed_at || "");
            if (!Number.isNaN(ts) && ts > (lastBy[p.user_id] || 0)) lastBy[p.user_id] = ts;
            if (lessonInfo[p.lesson_id]) doneBy[p.user_id] = (doneBy[p.user_id] || 0) + 1;
          });
          results.forEach(function (r) {
            if (!byId[r.user_id]) return;
            var ts = Date.parse(r.created_at || "");
            if (!Number.isNaN(ts) && ts > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = ts;
            examCount[r.user_id] = (examCount[r.user_id] || 0) + 1;
            if (r.total > 0) { examPct[r.user_id] = examPct[r.user_id] || []; examPct[r.user_id].push(r.score / r.total * 100); }
          });
          study.forEach(function (x) {
            if (!byId[x.user_id]) return;
            var ts = Date.parse(x.created_at || "");
            if (!Number.isNaN(ts) && ts > (lastBy[x.user_id] || 0)) lastBy[x.user_id] = ts;
          });

          var idle = students.map(function (p) {
            var last = lastBy[p.id] || 0;
            var avg = examPct[p.id] || [];
            return {
              name: p.full_name || "طالب",
              grade: GRADES[p.grade] || p.grade,
              days: last ? days(last) : null,
              last: last ? new Date(last).toISOString().slice(0, 10) : "مفيش نشاط خالص",
              done: doneBy[p.id] || 0,
              exams: examCount[p.id] || 0,
              avg: avg.length ? Math.round(avg.reduce(function (a, b) { return a + b; }, 0) / avg.length) : null
            };
          }).sort(function (a, b) { return (b.days == null ? 9999 : b.days) - (a.days == null ? 9999 : a.days); });
          var idleRows = idle.filter(function (s) { return s.days == null || s.days >= idleDays; });

          var perLesson = {};
          quiz.forEach(function (q) {
            var info = lessonInfo[q.lesson_id];
            if (!info || (grade && info.grade !== grade)) return;
            if (!byId[q.user_id]) return;
            var k = q.lesson_id;
            var r0 = perLesson[k] = perLesson[k] || { info: info, n: 0, sum: 0, fail: 0 };
            var p = q.total > 0 ? q.score / q.total * 100 : 0;
            r0.n++;
            r0.sum += p;
            if (p < 60) r0.fail++;
          });
          var stuck = Object.keys(perLesson).map(function (k) {
            var r0 = perLesson[k];
            return { title: r0.info.title, unit: r0.info.unit, course: r0.info.course, n: r0.n, avg: Math.round(r0.sum / r0.n), failPct: pct(r0.fail, r0.n) };
          }).sort(function (a, b) { return a.avg - b.avg; }).slice(0, 12);

          var untouched = Object.keys(lessonInfo).filter(function (id) {
            return !perLesson[id] && (!grade || lessonInfo[id].grade === grade);
          });

          var dictBy = {};
          dictation.forEach(function (dd) {
            var info = lessonInfo[dd.lesson_id];
            if (!info || !byId[dd.user_id] || (grade && info.grade !== grade)) return;
            if (Number(dd.pct) >= 60) return;
            var k = dd.user_id + "|" + dd.lesson_id;
            var prev = dictBy[k];
            if (!prev || Number(dd.pct) > Number(prev.pct)) {
              dictBy[k] = {
                name: byId[dd.user_id].full_name || "طالب",
                lesson: info.title,
                unit: info.unit,
                correct: dd.correct,
                total: dd.total,
                pct: Number(dd.pct),
                at: String(dd.created_at || "").slice(0, 10)
              };
            }
          });
          var dictList = Object.keys(dictBy).map(function (k) { return dictBy[k]; }).sort(function (a, b) { return a.pct - b.pct; });

          var cards = [];
          var c1 = el("section", "adm-card");
          c1.appendChild(head2("مش داخلين من " + idleDays + " يوم", idleRows.length ? idleRows.length + " طالب من " + students.length : "مفيش حد غايب " + idleDays + " يوم — " + students.length + " طالب"));
          if (idleRows.length) {
            var idleHead = ["الطالب", "الصف", "غايب من", "آخر نشاط", "دروس خلّصها", "امتحانات", "متوسط %"];
            var idleCells = idleRows.map(function (s) { return [s.name, s.grade, s.days == null ? "لسه مبدأش" : s.days + " يوم", s.last, s.done, s.exams, s.avg == null ? "—" : s.avg]; });
            c1.appendChild(table(idleHead, idleCells));
            c1.appendChild(csvBtn("مش-داخلين", idleHead, idleCells));
          }
          cards.push(c1);

          var c2 = el("section", "adm-card");
          c2.appendChild(head2("دروس الطلبة متعثرين فيها", "مرتبة من الأقل متوسط في كويز الدرس"));
          if (stuck.length) {
            var stuckHead = ["الدرس", "الوحدة", "الكورس", "محاولات", "متوسط %", "أقل من 60%"];
            var stuckCells = stuck.map(function (s) { return [s.title, s.unit ? "الوحدة " + s.unit : "—", s.course, s.n, s.avg, s.failPct + "%"]; });
            c2.appendChild(table(stuckHead, stuckCells));
            c2.appendChild(csvBtn("دروس-متعثرة", stuckHead, stuckCells));
          } else {
            c2.appendChild(note("لسه محدش حل كويزات دروس، فمفيش بيانات تعثّر لحد دلوقتي."));
          }
          if (untouched.length) c2.appendChild(note("فيه " + untouched.length + " درس لسه محدش حل كويزهم خالص."));
          cards.push(c2);

          var c3 = el("section", "adm-card");
          c3.appendChild(head2("إملاء الكلمات: أقل من 60%", "أفضل محاولة لكل طالب في إملاء كلمات كل درس"));
          if (dictList.length) {
            c3.appendChild(table(["الطالب", "الدرس", "الوحدة", "النتيجة", "%", "آخر محاولة"],
              dictList.slice(0, 30).map(function (x) { return [x.name, x.lesson, x.unit ? "الوحدة " + x.unit : "—", x.correct + " / " + x.total, x.pct + "%", x.at]; })));
          } else {
            c3.appendChild(note("مفيش حد تحت 60% في إملاء الكلمات لحد دلوقتي."));
          }
          cards.push(c3);

          out.replaceChildren.apply(out, cards);
          btn.textContent = "حدّث التقرير";
        });
      }).catch(function (e) {
        out.replaceChildren(note("تعذر تجهيز التقرير: " + (e && e.message ? e.message : "")));
        btn.textContent = "جرّب تاني";
      }).then(function () { btn.disabled = false; });
    }

    btn.addEventListener("click", run);
    gradeSel.addEventListener("change", function () { if (btn.textContent.indexOf("حدّث") === 0) run(); });
    idleSel.addEventListener("change", function () { if (btn.textContent.indexOf("حدّث") === 0) run(); });
  };
})();
