/* شاشة «سجل الدخول» في اللوحة: كل دخول (الطالب، الوقت، الجهاز، المنطقة الزمنية)
   مع فلتر بالطالب والتاريخ، وعلامة حمراء لو نفس الحساب دخل من جهازين مختلفين
   في أقل من ٣٠ دقيقة. القراءة للأدمن بس (RLS). */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }
  var WINDOW_MS = 30 * 60 * 1000;

  window.ADM_SCREENS.logins = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint",
      "كل فتحة للصفحة بتتسجل هنا: الطالب، الوقت، الجهاز، والمنطقة الزمنية. العلامة الحمراء معناها إن نفس الحساب دخل من جهازين مختلفين في أقل من نص ساعة — يستاهل مراجعة."));

    var bar = el("div", "adm-actions");
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px";
    var sel = document.createElement("select");
    sel.className = "adm-input";
    sel.style.cssText = "width:auto;min-width:180px;min-height:38px;padding:6px 10px;font-size:13px";
    var optAll = document.createElement("option");
    optAll.value = ""; optAll.textContent = "كل الطلبة";
    sel.appendChild(optAll);
    var from = document.createElement("input");
    from.type = "date"; from.className = "adm-input"; from.style.cssText = "width:auto;min-height:38px;padding:6px 10px;font-size:13px";
    var to = document.createElement("input");
    to.type = "date"; to.className = "adm-input"; to.style.cssText = "width:auto;min-height:38px;padding:6px 10px;font-size:13px";
    bar.appendChild(sel); bar.appendChild(from); bar.appendChild(to);
    [["اعرض", "go"], ["تحديث", "ghost"]].forEach(function (b) {
      var btn = U.button(b[0], b[1], load);
      btn.style.cssText = "width:auto;min-height:38px;padding:6px 16px;font-size:13px";
      bar.appendChild(btn);
    });
    host.appendChild(bar);

    var list = el("div", "adm-list");
    host.appendChild(list);
    var students = [];

    client().from("profiles").select("id,full_name,grade").order("full_name").limit(2000).then(function (r) {
      students = (r && r.data) || [];
      var byId = {};
      students.forEach(function (p) {
        byId[p.id] = p;
        var o = document.createElement("option");
        o.value = p.id; o.textContent = (p.full_name || "طالب") + " — " + U.grade(p.grade);
        sel.appendChild(o);
      });
      load(byId);
    });

    function load(byId) {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب السجل…"));
      var q = client().from("login_events").select("user_id,at,label,tz,lang,device_id").order("at", { ascending: false }).limit(400);
      if (sel.value) q = q.eq("user_id", sel.value);
      if (from.value) q = q.gte("at", from.value + "T00:00:00");
      if (to.value) q = q.lte("at", to.value + "T23:59:59");
      q.then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب السجل: " + r.error.message)); return; }
        var rows = r.data || [];
        var names = {};
        students.forEach(function (p) { names[p.id] = p; });
        list.textContent = "";
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش دخول في الفترة دي.")); return; }
        /* علامة «أكتر من جهاز»: نفس الطالب، جهازين مختلفين، أقل من نص ساعة —
           إشارة للمراجعة بس، مش دليل إن حد تاني دخل الحساب. */
        var flagged = {};
        var byUser = {};
        rows.forEach(function (x) { (byUser[x.user_id] = byUser[x.user_id] || []).push(x); });
        Object.keys(byUser).forEach(function (uid) {
          var arr = byUser[uid].slice().sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
          for (var i = 1; i < arr.length; i++) {
            var d = new Date(arr[i].at) - new Date(arr[i - 1].at);
            if (d >= 0 && d <= WINDOW_MS && arr[i].device_id && arr[i - 1].device_id && arr[i].device_id !== arr[i - 1].device_id) {
              flagged[uid] = true;
              break;
            }
          }
        });
        var wrap = el("div", "adm-card");
        wrap.style.cssText = "display:block;padding:10px 14px";
        var head = el("div", "adm-card-head");
        head.style.cssText = "display:flex;align-items:center;gap:8px;margin:0 0 4px";
        head.appendChild(el("strong", null, "آخر " + rows.length + " دخول"));
        wrap.appendChild(head);
        wrap.appendChild(el("p", "adm-hint", "علامة «أكتر من جهاز» إشارة للمراجعة بس — مش دليل إن حد تاني دخل الحساب. السجل بيتمسح تلقائيًا بعد 90 يوم."));
        rows.forEach(function (x) {
          var p = names[x.user_id] || {};
          var row = el("div", "adm-row");
          row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;margin:0;border-bottom:1px solid var(--adm-edge)";
          row.appendChild(el("b", null, p.full_name || "طالب"));
          row.appendChild(U.chip(U.grade(p.grade)));
          row.appendChild(el("span", "adm-sub", U.shortDate(x.at)));
          row.appendChild(U.chip(x.label || "جهاز", "ok"));
          if (x.tz) row.appendChild(el("span", "adm-sub", x.tz));
          if (flagged[x.user_id]) row.appendChild(U.chip("أكتر من جهاز في نفس الوقت", "warn"));
          wrap.appendChild(row);
        });
        list.appendChild(wrap);
      });
    }
  };
})();
