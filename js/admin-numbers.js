/* شاشة الأرقام — نظرة سريعة على الطلبة والنشاط آخر ٧ أيام. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  window.ADM_SCREENS.numbers = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "أرقام آخر ٧ أيام: مين نشط، مين لسه مستني تفعيل، ومتوسط التسميع لكل درس."));

    var tiles = U.el("div", "adm-tiles");
    host.appendChild(tiles);
    var avgHost = U.el("div", "adm-tablewrap");
    host.appendChild(avgHost);
    var note = U.el("p", "adm-hint", "");
    host.appendChild(note);

    tiles.appendChild(U.el("p", "adm-hint", "بنجهّز الأرقام…"));

    var since7 = new Date(Date.now() - 7 * 864e5).toISOString();
    Promise.all([
      c.from("profiles").select("id,full_name,approved,grade").limit(2000),
      c.from("lesson_dictation_results").select("user_id,lesson_id,correct,total,pct,created_at").gte("created_at", since7),
      c.from("lesson_progress").select("user_id,completed_at").gte("completed_at", since7),
      c.from("lessons").select("id,title")
    ]).then(function (rs) {
      var bad = rs.filter(function (r) { return r && r.error; })[0];
      tiles.innerHTML = "";
      if (bad) { tiles.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأرقام: " + bad.error.message)); return; }
      var profiles = rs[0].data || [], dict = rs[1].data || [], prog = rs[2].data || [], lessons = rs[3].data || [];
      var activeIds = {};
      dict.forEach(function (d) { activeIds[d.user_id] = 1; });
      prog.forEach(function (p) { activeIds[p.user_id] = 1; });
      var approved = profiles.filter(function (p) { return p.approved; });
      var waiting = profiles.filter(function (p) { return !p.approved; });
      var stopped = approved.filter(function (p) { return !activeIds[p.id]; });

      [
        [profiles.length, "الطلبة", "c-blue"],
        [approved.length, "متفعلين", "c-green"],
        [Object.keys(activeIds).length, "نشطين آخر ٧ أيام", "c-teal"],
        [waiting.length, "بانتظار التفعيل", "c-amber"],
        [dict.length, "محاولات تسميع", "c-pink"]
      ].forEach(function (x) {
        var t = U.el("div", "adm-tile " + x[2]);
        t.appendChild(U.el("b", null, String(x[0])));
        t.appendChild(U.el("span", null, x[1]));
        tiles.appendChild(t);
      });

      var per = {};
      dict.forEach(function (d) {
        var p = per[d.lesson_id] || (per[d.lesson_id] = { n: 0, sum: 0 });
        p.n++;
        p.sum += Number(d.pct || (d.total ? d.correct * 100 / d.total : 0));
      });
      var ids = Object.keys(per);
      avgHost.innerHTML = "";
      if (!ids.length) {
        avgHost.style.border = "0";
        avgHost.appendChild(U.el("p", "adm-hint", "مفيش محاولات تسميع في آخر ٧ أيام."));
      } else {
        avgHost.style.border = "";
        var titles = {};
        lessons.forEach(function (l) { titles[l.id] = l.title || "درس"; });
        var tbl = U.el("table", "adm-tbl");
        var thead = U.el("thead");
        var hr = U.el("tr");
        ["الدرس", "محاولات", "المتوسط"].forEach(function (h) { hr.appendChild(U.el("th", null, h)); });
        thead.appendChild(hr); tbl.appendChild(thead);
        var tb = U.el("tbody");
        ids.sort(function (a, b) { return per[b].n - per[a].n; }).slice(0, 12).forEach(function (id) {
          var tr = U.el("tr");
          tr.appendChild(U.el("td", "adm-td-name", titles[id] || "—"));
          tr.appendChild(U.el("td", null, String(per[id].n)));
          tr.appendChild(U.el("td", null, Math.round(per[id].sum / per[id].n) + "٪"));
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
        avgHost.appendChild(tbl);
      }
      note.textContent = stopped.length
        ? "متفعلين ومش نشطين آخر ٧ أيام: " + stopped.length + " طالب."
        : "كل الطلبة المتفعلين نشطين آخر ٧ أيام.";
    }).catch(function (e) { tiles.innerHTML = ""; tiles.appendChild(U.el("p", "adm-hint bad", e.message || String(e))); });
  };
})();
