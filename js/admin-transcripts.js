/* شاشة «نسخة الدرس المكتوبة» — ترانسكريبت الفيديو لكل درس، يتعدّل ويتضاف من هنا
   من غير ما تفتح صفحة الدرس. الحفظ بيمر على دالة save_transcript اللي بتتحقق من
   الشكل وبترفض أي حد مش أدمن. السطور بتتكتب زي «0:45 النص» أو «45 النص». */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  function parseTime(tok) {
    var m = String(tok).trim().match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
    if (m) {
      if (m[3] != null) return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
      return (+m[1]) * 60 + (+m[2]);
    }
    if (/^\d+(\.\d+)?$/.test(String(tok).trim())) return Number(tok);
    return null;
  }
  function fmt(t) {
    t = Math.max(0, Math.round(Number(t) || 0));
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return h ? h + ":" + p(m) + ":" + p(s) : m + ":" + p(s);
  }

  window.ADM_SCREENS.transcripts = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "دي النسخة المكتوبة اللي بتظهر تحت فيديو الدرس. اكتب سطر في كل سطر، وابدأ السطر بالوقت (مثال: 0:45) لو عايز السطر ينقلك للحظة دي في الفيديو. الحفظ بيظهر للطالب على طول."));

    var state = { courses: [], course: null, lessons: [], tr: {} };

    var bar = el("div", "adm-bar");
    var sel = el("select", "adm-input");
    sel.style.maxWidth = "260px";
    bar.appendChild(sel);
    var q = U.input({ placeholder: "دوّر باسم الدرس…" });
    q.style.maxWidth = "260px";
    bar.appendChild(q);
    host.appendChild(bar);
    var list = el("div", "adm-list");
    host.appendChild(list);

    sel.addEventListener("change", function () { state.course = sel.value; loadLessons(); });
    q.addEventListener("input", function () { render(); });

    client().from("courses").select("id,grade,title").order("grade").then(function (r) {
      state.courses = (r && r.data) || [];
      if (!state.courses.length) { list.appendChild(el("p", "adm-hint", "مفيش كورسات.")); return; }
      state.courses.forEach(function (c) {
        var o = document.createElement("option");
        o.value = c.id; o.textContent = c.title + " — " + c.grade;
        sel.appendChild(o);
      });
      state.course = state.courses[0].id;
      sel.value = state.course;
      loadLessons();
    });

    function loadLessons() {
      list.textContent = "بنجيب الدروس…";
      Promise.all([
        client().from("lessons").select("id,title,unit,position,published").eq("course_id", state.course).order("unit").order("position"),
        client().from("lesson_transcripts").select("lesson_id,updated_at,content")
      ]).then(function (res) {
        var lessons = (res[0] && res[0].data) || [];
        var trs = (res[1] && res[1].data) || [];
        state.tr = {};
        trs.forEach(function (t) { state.tr[t.lesson_id] = t; });
        state.lessons = lessons;
        render();
      }, function () { list.textContent = "مش قادرين نجيب الدروس دلوقتي."; });
    }

    function render() {
      var term = String(q.value || "").trim();
      list.innerHTML = "";
      var rows = state.lessons.filter(function (l) { return !term || String(l.title).indexOf(term) >= 0; });
      if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش دروس بالاسم ده.")); return; }
      rows.forEach(function (l) {
        var has = !!state.tr[l.id];
        var card = el("div", "adm-card");
        var top = el("div", "adm-row");
        top.appendChild(el("b", "", l.title));
        top.appendChild(U.chip(has ? "فيه نص" : "مفيش نص", has ? "ok" : "off"));
        card.appendChild(top);
        card.appendChild(el("p", "adm-sub", "الوحدة " + l.unit + " · " + (l.published ? "منشور" : "مخفي")));
        var b = el("div", "adm-bar");
        b.appendChild(U.button(has ? "عدّل النص" : "ضيف نص", "", function () { edit(l); }));
        if (has) {
          b.appendChild(U.button("امسح النص", "ghost", function () {
            U.confirm({ title: "مسح نص الدرس؟", body: "النص هيختفي من تحت الفيديو.", yesLabel: "امسح", onYes: function () {
              client().from("lesson_transcripts").delete().eq("lesson_id", l.id).then(function (res) {
                if (res && res.error) { toast("مش اتمسح: " + res.error.message, 1); return; }
                toast("اتمسح"); loadLessons();
              });
            } });
          }));
        }
        card.appendChild(b);
        list.appendChild(card);
      });
    }

    function edit(lesson) {
      var row = state.tr[lesson.id];
      var segs = null;
      client().from("lesson_transcripts").select("segments,content").eq("lesson_id", lesson.id).maybeSingle().then(function (r) {
        var data = (r && r.data) || null;
        segs = (data && Array.isArray(data.segments)) ? data.segments : [];
        openSheet(lesson, segs, (data && data.content) || "");
      });
    }

    function openSheet(lesson, segs, content) {
      var back = el("div", "adm-sheet-back");
      var box = el("div", "adm-sheet");
      box.appendChild(el("h3", "", lesson.title));
      var ta = el("textarea");
      ta.rows = 14;
      ta.style.cssText = "width:100%;font:inherit;line-height:1.8;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit";
      ta.value = segs.length
        ? segs.map(function (s) { return fmt(s.t) + " " + String(s.text || ""); }).join("\n")
        : String(content || "");
      box.appendChild(ta);
      var msg = el("p", "adm-sub", "سطر في كل سطر. الوقت اختياري — لو سيبته، بنحسبه تلقائي.");
      box.appendChild(msg);
      var bar2 = el("div", "adm-sheet-actions");
      var save = U.button("احفظ", "", function () {
        var lines = String(ta.value).split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        if (!lines.length) { msg.textContent = "النص فاضي — اكتب سطر واحد على الأقل."; return; }
        var out = [], last = 0;
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i], t = null, text = line;
          var sp = line.indexOf(" ");
          if (sp > 0) {
            var cand = parseTime(line.slice(0, sp));
            if (cand != null) { t = cand; text = line.slice(sp + 1).trim(); }
          }
          if (t == null) t = last ? last + 5 : 0;
          last = t;
          if (!text) continue;
          out.push({ t: t, text: text });
        }
        if (!out.length) { msg.textContent = "مفيش سطور صالحة."; return; }
        save.disabled = true;
        msg.textContent = "بيتحفظ…";
        client().rpc("save_transcript", { p_lesson: lesson.id, p_segments: out, p_content: out.map(function (x) { return x.text; }).join(" ") }).then(function (res) {
          save.disabled = false;
          var d = (res && res.data) || {};
          if (!d.ok) { msg.textContent = "مش اتحفظ: " + (d.reason || "خطأ"); return; }
          toast("اتحفظ — " + d.lines + " سطر");
          close(); loadLessons();
        }, function () { save.disabled = false; msg.textContent = "مش اتحفظ: مشكلة اتصال."; });
      });
      bar2.appendChild(save);
      bar2.appendChild(U.button("إلغاء", "ghost", close));
      box.appendChild(bar2);
      back.appendChild(box);
      back.addEventListener("click", function (e) { if (e.target === back) close(); });
      host.appendChild(back);
      function close() { if (back.parentNode) back.parentNode.removeChild(back); }
    }
  };
})();
