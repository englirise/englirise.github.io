/* لوحة «طلاب محتاجين متابعة» (كريم، ٢ يناير ٢٠٢٧).
   بترتّب الطلبة في تلات حالات بالأولوية:
     1) محتاج تفعيل: عنده حساب وعنده كورس بس مفتحش ولا درس.
     2) متغيّب: آخر نشاط من ٧ أيام أو أكتر.
     3) متعثر: متوسط درجاته في الامتحانات تحت ٥٠٪.
   كل صف فيه اسم الطالب + سبب واضح + زرار واتساب جاهز برسالة.
   قراءة بس: مابتكتبش ومابتحذفش أي حاجة. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }
  var DAY = 86400000;

  function phoneIntl(raw) {
    var d = String(raw || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.indexOf("0020") === 0) d = "0" + d.slice(4);
    else if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
    else if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    return d.charAt(0) === "0" ? "20" + d.slice(1) : d;
  }

  window.ADM_SCREENS.followup = function (host) {
    var U = window.ADM_UI, el = U.el;
    var c = client();
    host.innerHTML = "";
    host.style.alignContent = "start";
    host.appendChild(el("p", "adm-hint",
      "مين محتاج تفعيل، مين غايب من ٧ أيام، ومين درجاته تحت ٥٠٪ — مرتبين بالأولوية، وكل واحد جنبه زرار واتساب برسالة جاهزة. الشاشة دي بتقرا بس."));

    var card = el("section", "adm-card");
    card.appendChild(el("h3", null, "طلاب محتاجين متابعة"));
    var body = el("div", "adm-list");
    body.appendChild(el("p", "adm-hint", "بيحمّل…"));
    card.appendChild(body);
    host.appendChild(card);

    if (!c) { body.innerHTML = ""; body.appendChild(el("p", "adm-hint", "مفيش اتصال بالسيرفر — حدّث الصفحة.")); return; }

    Promise.all([
      c.from("profiles").select("id,full_name,grade,approved"),
      c.from("course_access").select("user_id"),
      c.from("lesson_progress").select("user_id,completed_at").limit(20000),
      c.from("exam_results").select("user_id,score,total,created_at").limit(20000),
      c.rpc("admin_student_phones")
    ]).then(function (res) {
      var profs = (res[0] && res[0].data) || [];
      var access = (res[1] && res[1].data) || [];
      var prog = (res[2] && res[2].data) || [];
      var exams = (res[3] && res[3].data) || [];
      var phones = {};
      ((res[4] && res[4].data) || []).forEach(function (x) { if (x && x.user_id && x.phone) phones[x.user_id] = x.phone; });

      var hasCourse = {}, lastAt = {}, doneCount = {}, exSum = {}, exTotal = {}, exCount = {};
      access.forEach(function (a) { if (a && a.user_id) hasCourse[a.user_id] = 1; });
      prog.forEach(function (p) {
        if (!p || !p.user_id) return;
        if (p.completed_at) {
          doneCount[p.user_id] = (doneCount[p.user_id] || 0) + 1;
          var t = Date.parse(p.completed_at);
          if (t && (!lastAt[p.user_id] || t > lastAt[p.user_id])) lastAt[p.user_id] = t;
        }
      });
      exams.forEach(function (e) {
        if (!e || !e.user_id) return;
        var t = Date.parse(e.created_at || "");
        if (t && (!lastAt[e.user_id] || t > lastAt[e.user_id])) lastAt[e.user_id] = t;
        var total = Number(e.total || 0);
        if (total > 0) {
          exSum[e.user_id] = (exSum[e.user_id] || 0) + Number(e.score || 0);
          exTotal[e.user_id] = (exTotal[e.user_id] || 0) + total;
          exCount[e.user_id] = (exCount[e.user_id] || 0) + 1;
        }
      });

      var now = Date.now();
      var groups = [
        { key: "activate", title: "محتاج تفعيل", hint: "عنده كورس بس مفتحش ولا درس", chip: "off", rows: [] },
        { key: "idle", title: "متغيّب ٧ أيام أو أكتر", hint: "آخر نشاط ليه من أسبوع أو أكتر", chip: "muted", rows: [] },
        { key: "stuck", title: "متعثر", hint: "متوسط درجاته في الامتحانات تحت ٥٠٪", chip: "off", rows: [] }
      ];
      var byKey = { activate: groups[0], idle: groups[1], stuck: groups[2] };

      profs.forEach(function (p) {
        if (!p || !p.id) return;
        var uid = p.id;
        var name = p.full_name || "طالب";
        var days = lastAt[uid] ? Math.floor((now - lastAt[uid]) / DAY) : null;
        var avg = exTotal[uid] ? Math.round((exSum[uid] || 0) * 100 / exTotal[uid]) : null;

        if (hasCourse[uid] && !(doneCount[uid] > 0)) {
          byKey.activate.rows.push({ id: uid, name: name, why: "عنده كورس ومفتحش ولا درس" });
          return;
        }
        if (avg !== null && exCount[uid] > 0 && avg < 50) {
          byKey.stuck.rows.push({ id: uid, name: name, why: "متوسط درجاته " + avg + "٪ في " + exCount[uid] + " امتحان" });
          return;
        }
        if (days !== null && days >= 7) {
          byKey.idle.rows.push({ id: uid, name: name, why: "آخر نشاط من " + days + " يوم" });
        }
      });

      /* الأطول غياب الأول جوه «متغيّب»، والأقل درجة الأول جوه «متعثر». */
      byKey.idle.rows.sort(function (a, b) { return parseInt(b.why.replace(/\D/g, ""), 10) - parseInt(a.why.replace(/\D/g, ""), 10); });
      byKey.stuck.rows.sort(function (a, b) { return parseInt(a.why.replace(/\D/g, ""), 10) - parseInt(b.why.replace(/\D/g, ""), 10); });

      body.innerHTML = "";
      var total = 0;
      groups.forEach(function (g) { total += g.rows.length; });
      body.appendChild(el("p", "adm-hint", total ? ("إجمالي محتاجين متابعة: " + total + " من " + profs.length + " طالب") : ("مفيش حد محتاج متابعة دلوقتي — " + profs.length + " طالب")));

      groups.forEach(function (g) {
        var head = el("div", "adm-row");
        head.style.marginTop = "10px";
        head.appendChild(el("b", null, g.title));
        head.appendChild(el("span", "adm-chip " + g.chip, String(g.rows.length)));
        body.appendChild(head);
        if (!g.rows.length) { body.appendChild(el("p", "adm-hint", "مفيش حد في الحالة دي.")); return; }
        g.rows.forEach(function (row) {
          var line = el("div", "adm-row");
          line.style.alignItems = "center";
          line.style.gap = "10px";
          var info = el("span");
          info.style.cssText = "display:grid;gap:2px;min-width:0";
          var nm = el("b", null, row.name);
          nm.style.fontSize = ".92rem";
          info.appendChild(nm);
          var why = el("span", null, row.why);
          why.style.cssText = "font-size:.78rem;opacity:.75";
          info.appendChild(why);
          line.appendChild(info);
          var intl = phoneIntl(phones[row.id]);
          if (intl) {
            var wa = document.createElement("a");
            wa.className = "adm-btn";
            wa.target = "_blank";
            wa.rel = "noopener";
            wa.style.marginInlineStart = "auto";
            wa.href = "https://wa.me/" + intl + "?text=" + encodeURIComponent(
              "أهلًا " + row.name + " 👋\nلاحظنا إن " + row.why + ".\nتحب نساعدك تكمّل على المنصة؟"
            );
            wa.textContent = "واتساب";
            line.appendChild(wa);
          }
          body.appendChild(line);
        });
      });
    }).catch(function () {
      body.innerHTML = "";
      body.appendChild(el("p", "adm-hint", "مش قادرين نحمّل البيانات دلوقتي — جرّب تحديث الصفحة."));
    });
  };
})();
