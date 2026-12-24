/* شاشة «النسخ الاحتياطي» — نسخة من محتوى المنصة ينزّلها كريم بنفسه في أي وقت.
   بتصدّر جداول المحتوى (كورسات، دروس، ملفات، امتحانات وأسئلتها، أسماء الوحدات،
   صفحات الوحدات، نصوص الموقع، إعدادات المنصة) في ملف JSON واحد.
   مش بتصدّر بيانات الطلبة ولا ملفات الـstorage — دي ليها نسخة يومية على جوجل درايف. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var TABLES = [
    ["courses", "الكورسات"],
    ["lessons", "الدروس"],
    ["lesson_files", "ملفات الدروس"],
    ["lesson_quiz_questions", "أسئلة كويز الدروس"],
    ["exams", "الامتحانات"],
    ["exam_questions", "أسئلة الامتحانات"],
    ["unit_titles", "أسماء الوحدات"],
    ["unit_pages", "صفحات الوحدات"],
    ["site_images", "نصوص وصور الموقع"],
    ["app_settings", "إعدادات المنصة"]
  ];

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }

  window.ADM_SCREENS.backup = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    var client = function () { return window.__sb; };
    host.innerHTML = "";

    host.appendChild(el("p", "adm-hint", "نسخة من محتوى المنصة في ملف واحد ينزل على جهازك في أي وقت. الملفات نفسها (PDF والفيديوهات) وبيانات الطلبة ليهم نسخة يومية تانية على جوجل درايف."));

    var card = el("section", "adm-card");
    card.appendChild(el("h3", null, "نسخة المحتوى دلوقتي"));
    var status = el("p", "adm-sub", "بنجهّز الأرقام…");
    card.appendChild(status);
    var list = el("div", "adm-list");
    card.appendChild(list);

    var actions = el("div", "adm-row");
    var btn = U.button ? U.button("نزّل نسخة المحتوى (JSON)", "go", run) : el("button", "adm-btn", "نزّل نسخة المحتوى (JSON)");
    actions.appendChild(btn);
    card.appendChild(actions);
    host.appendChild(card);

    function counts() {
      list.textContent = "";
      var left = TABLES.length;
      var bits = [];
      TABLES.forEach(function (t) {
        client().from(t[0]).select("*", { count: "exact", head: true }).then(function (r) {
          bits.push(t[1] + ": " + (r && r.count != null ? r.count : "—"));
          if (--left === 0) {
            status.textContent = "آخر قراءة: " + new Date().toLocaleString("ar-EG-u-nu-latn");
            list.textContent = "";
            var p = el("p", "adm-note", bits.join(" · "));
            list.appendChild(p);
          }
        }, function () {
          if (--left === 0) status.textContent = "تعذر قراءة الأرقام.";
        });
      });
    }

    function run() {
      btn.disabled = true;
      status.textContent = "بنعمل النسخة…";
      var out = { exported_at: new Date().toISOString(), tables: {} };
      var left = TABLES.length;
      TABLES.forEach(function (t) {
        client().from(t[0]).select("*").then(function (r) {
          out.tables[t[0]] = (r && r.data) || [];
          if (--left === 0) finish();
        }, function () {
          out.tables[t[0]] = [];
          if (--left === 0) finish();
        });
      });
      function finish() {
        try {
          var blob = new Blob([JSON.stringify(out, null, 1)], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "englirise-content-" + stamp() + ".json";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          status.textContent = "النسخة نزلت ✓ (" + new Date().toLocaleString("ar-EG-u-nu-latn") + ")";
        } catch (e) {
          status.textContent = "تعذر تنزيل الملف. جرّب تاني.";
        }
        btn.disabled = false;
      }
    }

    counts();
    settingsCard(host);
  };

  /* إعدادات المنصة اللي كانت ثابتة في الكود */
  function settingsCard(host) {
    var U = window.ADM_UI;
    var el = U.el;
    var client = function () { return window.__sb; };
    var card = el("section", "adm-card");
    card.appendChild(el("h3", null, "إعدادات المنصة"));
    card.appendChild(el("p", "adm-sub", "حاجات كانت متحكَّم فيها من الكود، بقت من هنا."));
    var row = el("div", "adm-row");
    var label = el("label", "adm-note");
    var box = el("input");
    box.type = "checkbox";
    box.checked = true;
    label.appendChild(box);
    label.appendChild(document.createTextNode(" إظهار المسار البريطاني في مهارات اللغة"));
    row.appendChild(label);
    card.appendChild(row);
    var status = el("p", "adm-note", "");
    card.appendChild(status);
    host.appendChild(card);

    /* الإعداد محفوظ في site_images (قراءته متاحة للزوار) بمفتاح flag.accent_uk */
    client().from("site_images").select("url").eq("key", "flag.accent_uk").maybeSingle().then(function (r) {
      var v = r && r.data ? String(r.data.url) : "";
      if (v === "false") box.checked = false;
    }, function () {});
    box.addEventListener("change", function () {
      var val = !!box.checked;
      client().from("site_images").upsert({ key: "flag.accent_uk", url: val ? "true" : "false", updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (r) {
        status.textContent = r.error ? "ماحفظش: " + r.error.message : (val ? "المسار البريطاني ظاهر ✓" : "المسار البريطاني مخفي ✓");
      });
    });

    /* حالة فتح الكورسات والشهور: مفتاح لكل كورس، وجوه كل كورس مفتاح لكل شهر.
       محفوظة في site_images بمفتاح flag.access_map (JSON) — نفس مكان الترم. */
    var accCard = el("section", "adm-card");
    accCard.appendChild(el("h3", null, "حالة فتح الكورسات والشهور"));
    accCard.appendChild(el("p", "adm-sub", "لكل كورس مفتاح، وجوه كل كورس مفتاح لكل شهر. الافتراضي «حسب الاشتراك»."));
    var accStatus = el("p", "adm-note", "");
    var bulk = el("div", "adm-row");
    bulk.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    var openAll = U.button("افتح الكل", "", function () { setAll("all"); });
    var closeAll = U.button("اقفل الكل", "ghost", function () { setAll("off"); });
    var resetAll = U.button("رجّع الافتراضي", "ghost", function () { setAll("sub"); });
    bulk.append(openAll, closeAll, resetAll);
    accCard.append(bulk, accStatus);
    var accList = el("div");
    accList.style.cssText = "display:grid;gap:10px;margin-top:12px";
    accCard.appendChild(accList);
    host.appendChild(accCard);

    var ACC_MODES = [["sub", "حسب الاشتراك"], ["all", "مفتوح للكل"], ["off", "مقفول"]];
    var accMap = { courses: {} };

    function accSel(value, onChange) {
      var sel = el("select");
      sel.style.cssText = "padding:7px 10px;border-radius:9px;border:1px solid var(--line,#243b53);background:transparent;color:inherit;font:inherit;font-size:13px";
      ACC_MODES.forEach(function (o) {
        var op = el("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
      });
      sel.value = value || "sub";
      sel.addEventListener("change", function () { onChange(sel.value); });
      return sel;
    }
    function accSave() {
      accStatus.textContent = "بحفظ...";
      client().from("site_images").upsert({ key: "flag.access_map", url: JSON.stringify(accMap), updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (r) {
        accStatus.textContent = r.error ? ("ماحفظش: " + r.error.message) : "اتحفظ ✓";
        accStatus.style.color = r.error ? "#B91C1C" : "";
      });
    }
    function courseNode(id) {
      if (!accMap.courses[id]) accMap.courses[id] = { mode: "sub", months: {} };
      return accMap.courses[id];
    }
    function setAll(v) {
      Object.keys(accMap.courses).forEach(function (id) {
        accMap.courses[id] = { mode: v, months: {} };
      });
      accSave();
      accRender();
    }
    function accRender(rows) {
      if (rows) accList.dataset.rows = "1";
      var list = rows || accRowsCache;
      accRowsCache = list || [];
      accList.textContent = "";
      (accRowsCache || []).forEach(function (c) {
        var box = el("div");
        box.style.cssText = "border:1px solid var(--line,#243b53);border-radius:14px;padding:12px;display:grid;gap:8px";
        var head = el("div");
        head.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap";
        var t = el("strong", null, (window.ADM_UI && ADM_UI.grade ? (ADM_UI.grade(c.grade) || c.grade) : c.grade) + " — " + c.title);
        t.style.cssText = "flex:1;min-width:160px;font-size:14px";
        head.append(t, accSel(courseNode(c.id).mode, function (v) {
          courseNode(c.id).mode = v; accSave();
        }));
        box.appendChild(head);
        var months = el("div");
        months.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
        [1, 2, 3].forEach(function (m) {
          var wrap = el("label");
          wrap.style.cssText = "display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted,#8aa0b4)";
          wrap.appendChild(document.createTextNode("الشهر " + m));
          wrap.appendChild(accSel(courseNode(c.id).months[m] || courseNode(c.id).mode || "sub", function (v) {
            courseNode(c.id).months[m] = v; accSave();
          }));
          months.appendChild(wrap);
        });
        box.appendChild(months);
        accList.appendChild(box);
      });
    }
    var accRowsCache = [];
    client().from("site_images").select("url").eq("key", "flag.access_map").maybeSingle().then(function (r) {
      if (r && r.data && r.data.url) {
        try {
          var j = JSON.parse(r.data.url);
          if (j && j.courses) accMap = { courses: j.courses };
        } catch (e) {}
      }
      return client().from("courses").select("id,grade,title").order("grade").order("position");
    }).then(function (r) {
      accRender((r && r.data) || []);
    }, function () { accRender([]); });
  }
})();
