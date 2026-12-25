/* شاشة «الكورسات» — كل حاجة على مستوى الكورس نفسه، من غير كود:
   الاسم، الوصف، الصف، الترتيب، الظهور في الواجهة، ومفاتيح الأقفال
   (قفل الحصص، الاشتراك الشهري، الكود).

   الدروس والملفات بتتعدل من شاشة «المحتوى» — الكارت هنا بيعرض عدد الدروس
   وبيوديك عليها بضغطة.

   مفيش حذف بالقصد: «إخفاء من الواجهة» بيسيب الدروس والاشتراكات زي ما هي،
   ويرجّع الكورس بضغطة تانية. كل كتابة محدودة بالكورس اللي في الكارت
   (.eq("id", id)) فمستحيل تلمس صف تاني. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var GRADES = [
    ["grade9", "تالتة إعدادي"],
    ["grade10", "أولى ثانوي"],
    ["grade11", "تانية ثانوي"],
    ["grade12", "تالتة ثانوي"],
    ["azhar3", "ثالثة ثانوي أزهر"],
    ["skills", "مهارات اللغة"],
    ["business", "Business English"]
  ];
  var COLS = "id,title,grade,description,position,published,requires_code,gate_lessons,monthly_access_enabled,access_days,cover_url";

  function gradeName(g) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i][0] === g) return GRADES[i][1];
    return g || "";
  }
  function goScreen(screen) {
    var b = document.querySelector('#adm-nav .adm-navbtn[data-screen="' + screen + '"]');
    if (b) { b.click(); return true; }
    return false;
  }

  window.ADM_SCREENS.courses = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var state = { grade: "grade12", list: [], counts: {} };
    var toast = U.toastHost(host);
    var tabs = el("div", "adm-tabs");
    var listHost = el("div", "adm-list");
    var bar = el("div", "adm-bar");

    host.appendChild(el("p", "adm-hint",
      "كل كورس هنا بتعدّل اسمه ووصفه وترتيبه وتخفيه من الواجهة من غير كود. " +
      "الإخفاء مش بيمسح حاجة — الدروس والاشتراكات بتفضل مكانها وترجع بضغطة. " +
      "الدروس والملفات نفسها في شاشة «المحتوى»."));
    host.appendChild(tabs);
    host.appendChild(bar);
    host.appendChild(listHost);

    bar.appendChild(U.button("+ كورس جديد", "", function () { newCourse(); }));

    GRADES.forEach(function (g) {
      var b = el("button", "adm-tab", g[1]);
      b.type = "button";
      b.dataset.grade = g[0];
      b.addEventListener("click", function () { state.grade = g[0]; paintTabs(); load(); });
      tabs.appendChild(b);
    });

    function paintTabs() {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.setAttribute("aria-pressed", b.dataset.grade === state.grade ? "true" : "false");
      });
      /* التاب المختار بيتزحزح للنص — الصفوف 7 فبتطلع بره الشاشة على الموبايل */
      var on = tabs.querySelector('[aria-pressed="true"]');
      if (on && on.scrollIntoView) { try { on.scrollIntoView({ inline: "center", block: "nearest" }); } catch (e) {} }
    }

    function client() { return window.__sb; }

    function load() {
      listHost.textContent = "";
      listHost.appendChild(el("p", "adm-hint", "بنجيب الكورسات…"));
      var c = client();
      c.from("courses").select(COLS).eq("grade", state.grade).order("position").then(function (r) {
        if (r && r.error) {
          listHost.textContent = "";
          listHost.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الكورسات: " + r.error.message));
          return;
        }
        state.list = (r && r.data) || [];
        state.counts = {};
        if (!state.list.length) { draw(); return; }
        var ids = state.list.map(function (x) { return x.id; });
        c.from("lessons").select("course_id").in("course_id", ids).then(function (lr) {
          ((lr && lr.data) || []).forEach(function (row) {
            state.counts[row.course_id] = (state.counts[row.course_id] || 0) + 1;
          });
          draw();
        }, function () { draw(); });
      });
    }

    /* نقل كورس لمكان جديد: بنعيد ترقيم الصف كله (10، 20، 30...) بالترتيب
       الجديد. الترقيم بيتكتب لكل كورس في الصف بشرط id بتاعه، والترتيب
       الظاهر بيتغيّر بس لما حد يعدّل خانة الترتيب بنفسه. */
    function reorder(moved, rank, done) {
      var ids = state.list.map(function (x) { return x.id; });
      var from = ids.indexOf(moved.id);
      if (from < 0) { done(false); return; }
      ids.splice(from, 1);
      ids.splice(rank - 1, 0, moved.id);
      var c = client();
      var chain = Promise.resolve(true);
      ids.forEach(function (id, k) {
        chain = chain.then(function (ok) {
          if (!ok) return false;
          return c.from("courses").update({ position: (k + 1) * 10 }).eq("id", id).then(function (r) {
            return !(r && r.error);
          }, function () { return false; });
        });
      });
      chain.then(function (ok) { done(ok); });
    }

    function draw() {
      listHost.textContent = "";
      if (!state.list.length) {
        listHost.appendChild(el("p", "adm-hint", "مفيش كورس في الصف ده. تقدر تضيف واحد من «+ كورس جديد»."));
        return;
      }
      state.list.forEach(function (c) { listHost.appendChild(card(c)); });
    }

    function card(c) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, c.title || "كورس من غير اسم"));
      var chips = el("div", "adm-chips");
      chips.appendChild(U.chip(c.published ? "ظاهر للطلبة" : "مخفي", c.published ? "ok" : "off"));
      var n = state.counts[c.id] || 0;
      chips.appendChild(U.chip(n + " درس", n ? "" : "off"));
      if (c.gate_lessons) chips.appendChild(U.chip("قفل الحصص", "ok"));
      if (c.monthly_access_enabled) chips.appendChild(U.chip("اشتراك شهري", "ok"));
      if (c.requires_code) chips.appendChild(U.chip("بكود فقط", "ok"));
      head.appendChild(chips);
      box.appendChild(head);

      var title = U.input({ value: c.title || "", placeholder: "اسم الكورس" });
      box.appendChild(U.field("اسم الكورس", title));

      var desc = document.createElement("textarea");
      desc.className = "adm-search";
      desc.rows = 3;
      desc.placeholder = "وصف قصير يظهر للطالب";
      desc.value = c.description || "";
      box.appendChild(U.field("الوصف", desc));

      var grid = el("div", "adm-form-grid");

      var gsel = document.createElement("select");
      gsel.className = "adm-search";
      GRADES.forEach(function (g) {
        var o = document.createElement("option");
        o.value = g[0];
        o.textContent = g[1];
        if (g[0] === c.grade) o.selected = true;
        gsel.appendChild(o);
      });
      grid.appendChild(U.field("الصف", gsel));

      /* الترتيب اللي بيشوفه رقم بسيط (١، ٢، ٣) مش قيمة position الخام
         (كانت بتطلع أرقام زي 1796233530). الرقم الخام بيتحسب من مكان
         الكورس في القايمة، ومابيتكتبش في الداتا غير لو الترتيب اتغيّر. */
      var idx = state.list.indexOf(c);
      var rank = U.input({ type: "number", value: idx + 1, min: 1, max: state.list.length });
      grid.appendChild(U.field("الترتيب (١ = الأول في القايمة)", rank));

      var days = U.input({ type: "number", value: c.access_days == null ? "" : c.access_days, placeholder: "مفتوح" });
      grid.appendChild(U.field("مدة الوصول بالأيام (فاضي = مفتوح)", days));

      box.appendChild(grid);

      function check(label, on) {
        var inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = !!on;
        var row = el("label", "adm-check");
        row.appendChild(inp);
        row.appendChild(el("span", null, label));
        box.appendChild(row);
        return inp;
      }
      var gl = check("قفل الحصص: الطالب يخلّص درس قبل اللي بعده", c.gate_lessons);
      var ma = check("اشتراك شهري: الكورس بيتفتح بالشهر", c.monthly_access_enabled);
      var rc = check("بكود فقط: مفتوح بكود دخول بس", c.requires_code);

      var acts = el("div", "adm-actions");

      var save = U.button("حفظ التعديلات", "", function () {
        var name = title.value.trim();
        if (!name) { toast("اكتب اسم الكورس", 1); return; }
        var wantRank = Math.max(1, Math.min(state.list.length, parseInt(rank.value, 10) || (idx + 1)));
        var patch = {
          title: name,
          description: desc.value,
          grade: gsel.value,
          access_days: String(days.value).trim() === "" ? null : (parseInt(days.value, 10) || null),
          gate_lessons: !!gl.checked,
          monthly_access_enabled: !!ma.checked,
          requires_code: !!rc.checked
        };
        save.disabled = true;
        client().from("courses").update(patch).eq("id", c.id).then(function (r) {
          if (r && r.error) { save.disabled = false; toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          if (patch.grade !== c.grade) { save.disabled = false; toast("الكورس اتحفظ ✓ — نقلته لصف " + gradeName(patch.grade)); load(); return; }
          c.title = patch.title; c.description = patch.description;
          c.access_days = patch.access_days;
          c.gate_lessons = patch.gate_lessons;
          c.monthly_access_enabled = patch.monthly_access_enabled;
          c.requires_code = patch.requires_code;
          if (wantRank === idx + 1) { save.disabled = false; toast("الكورس اتحفظ ✓"); draw(); return; }
          reorder(c, wantRank, function (ok) {
            save.disabled = false;
            toast(ok ? "الكورس اتحفظ ✓ وترتيبه بقى " + wantRank : "اتحفظ، بس الترتيب ماتغيّرش", !ok);
            load();
          });
        }, function (e) {
          save.disabled = false;
          toast("مش قادر أحفظ: " + (e && e.message || e), 1);
        });
      });
      acts.appendChild(save);

      acts.appendChild(U.button(c.published ? "إخفاء من الواجهة" : "إظهار في الواجهة", "ghost", function () {
        var next = !c.published;
        client().from("courses").update({ published: next }).eq("id", c.id).then(function (r) {
          if (r && r.error) { toast("مش قادر أغيّر الظهور: " + r.error.message, 1); return; }
          toast(next ? "الكورس بقى ظاهر للطلبة ✓" : "الكورس اتخفي من الواجهة — دروسه زي ما هي");
          load();
        }, function (e) { toast("مش قادر أغيّر الظهور: " + (e && e.message || e), 1); });
      }));

      acts.appendChild(U.button("دروسه وملفاته (" + n + ")", "ghost", function () {
        if (!goScreen("content")) toast("افتح شاشة «المحتوى» من القايمة", 1);
      }));

      acts.appendChild(U.button("صورة الكورس", "ghost", function () {
        if (!goScreen("covers")) toast("افتح شاشة «صور الكورسات» من القايمة", 1);
      }));

      box.appendChild(acts);
      return box;
    }

    function newCourse() {
      listHost.textContent = "";
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "كورس جديد في " + gradeName(state.grade)));
      box.appendChild(head);

      var title = U.input({ placeholder: "اسم الكورس" });
      box.appendChild(U.field("اسم الكورس", title));

      var desc = document.createElement("textarea");
      desc.className = "adm-search";
      desc.rows = 2;
      desc.placeholder = "وصف قصير (اختياري)";
      box.appendChild(U.field("الوصف", desc));

      var pub = document.createElement("input");
      pub.type = "checkbox";
      var pubRow = el("label", "adm-check");
      pubRow.appendChild(pub);
      pubRow.appendChild(el("span", null, "ظاهر للطلبة على طول"));
      box.appendChild(pubRow);

      box.appendChild(el("p", "adm-hint", "بيتضاف مخفي وفي آخر القايمة — تفادًا إن حد يشوف كورس فاضي. تظهره وتغيّر ترتيبه من الكارت بعد ما تحط دروسه."));

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("أضف الكورس", "", function () {
        var name = title.value.trim();
        if (!name) { toast("اكتب اسم الكورس", 1); return; }
        var c = client();
        c.from("courses").select("position").eq("grade", state.grade).order("position", { ascending: false }).limit(1).then(function (r) {
          var max = ((r && r.data && r.data[0] && r.data[0].position) || 0) + 10;
          c.from("courses").insert({
            title: name,
            description: desc.value,
            grade: state.grade,
            position: max,
            published: !!pub.checked,
            requires_code: false,
            gate_lessons: false,
            monthly_access_enabled: false
          }).then(function (w) {
            if (w && w.error) { toast("مش قادر أضيف: " + w.error.message, 1); return; }
            toast("الكورس اتضاف ✓ — ضيف دروسه من شاشة «المحتوى»");
            load();
          }, function (e) { toast("مش قادر أضيف: " + (e && e.message || e), 1); });
        });
      }));
      acts.appendChild(U.button("إلغاء", "ghost", function () { load(); }));
      box.appendChild(acts);

      listHost.appendChild(box);
      try { title.focus(); } catch (e) {}
    }

    paintTabs();
    load();
  };
})();
