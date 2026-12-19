/* شاشة «المساعدون والصلاحيات» — أول شاشة في اللوحة لإدارة المساعدين.
   المساعد = صف في جدول assistants، وصلاحياته = مناطق (دروس/امتحانات/واجبات/طلاب/تقارير)
   + صفوف (أولى/تانية/تالتة). الحفظ بيتم بدوال set_assistant_area و set_assistant_grade
   و my_permissions، والقواعد متطبّقة تاني على السيرفر (RLS) مش هنا بس. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var AREAS = [["lessons", "الدروس"], ["exams", "الامتحانات"], ["homework", "الواجبات"], ["students", "الطلاب"], ["reports", "التقارير"]];
  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];
  function client() { return window.__sb; }

  window.ADM_SCREENS.assistants = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var rows = [];

    host.appendChild(el("p", "adm-hint", "المساعد بيشوف من اللوحة المناطق والصفوف اللي بتفعّلها له بس. أي تغيير هنا بيتحفظ على طول وبيطبّق على حسابه في اللوحة."));

    var addBox = el("section", "adm-card");
    addBox.appendChild(el("strong", null, "أضف مساعد"));
    var q = U.input({ placeholder: "اكتب إيميل الطالب أو جزء من اسمه" });
    var res = el("div", "adm-list");
    var acts = el("div", "adm-actions");
    acts.appendChild(U.button("دوّر", "go", search));
    acts.appendChild(U.button("تحديث القايمة", "ghost", load));
    addBox.appendChild(U.field("بحث عن حساب", q));
    addBox.appendChild(acts);
    addBox.appendChild(res);
    host.appendChild(addBox);

    var list = el("div", "adm-list");
    host.appendChild(list);

    function search() {
      var term = q.value.trim();
      res.textContent = "";
      if (term.length < 3) { res.appendChild(el("p", "adm-hint", "اكتب ٣ حروف على الأقل.")); return; }
      client().from("profiles").select("id,full_name,grade,contact_email").or("contact_email.ilike.%" + term + "%,full_name.ilike.%" + term + "%").limit(8).then(function (r) {
        res.textContent = "";
        if (r.error) { res.appendChild(el("p", "adm-hint bad", "مش قادر أدوّر: " + r.error.message)); return; }
        if (!(r.data || []).length) { res.appendChild(el("p", "adm-hint", "مفيش حساب بالاسم أو الإيميل ده.")); return; }
        r.data.forEach(function (p) {
          var row = el("div", "adm-actions");
          row.appendChild(el("span", "adm-sub", (p.full_name || "من غير اسم") + " — " + (p.contact_email || "") + (p.grade ? " (" + p.grade + ")" : "")));
          row.appendChild(U.button("خليه مساعد", "ghost", function () { makeAssistant(p); }));
          res.appendChild(row);
        });
      });
    }

    function makeAssistant(p) {
      client().from("assistants").insert({ user_id: p.id }).then(function (r) {
        if (r.error && r.error.code !== "23505") { toast("مش قادر: " + r.error.message, 1); return; }
        toast("بقى مساعد — فعّل له الصلاحيات تحت");
        load();
      });
    }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب المساعدين…"));
      client().from("assistants").select("user_id,created_at").then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب المساعدين: " + r.error.message)); return; }
        var ids = (r.data || []).map(function (x) { return x.user_id; });
        if (!ids.length) { list.textContent = ""; list.appendChild(el("p", "adm-hint", "مفيش مساعدين لسه.")); return; }
        client().from("profiles").select("id,full_name,grade,contact_email").in("id", ids).then(function (p) {
          client().rpc("list_assistants").then(function (a) {
            var perms = {};
            ((a && a.data) || []).forEach(function (x) { perms[x.user_id] = x; });
            list.textContent = "";
            (p.data || []).forEach(function (u) {
              list.appendChild(card(u, perms[u.id] || { areas: [], grades: [] }));
            });
          });
        });
      });
    }

    function card(u, perm) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, u.full_name || "من غير اسم"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip", u.contact_email || ""));
      chips.appendChild(el("span", "adm-chip " + (perm.areas && perm.areas.length ? "ok" : "off"), (perm.areas || []).length + " منطقة"));
      head.appendChild(chips);
      box.appendChild(head);

      box.appendChild(el("p", "adm-sub", "المناطق"));
      var arow = el("div", "adm-chips");
      AREAS.forEach(function (a) {
        var on = (perm.areas || []).indexOf(a[0]) >= 0;
        var b = U.button((on ? "✓ " : "") + a[1], on ? "go" : "ghost", function () { grant(u.id, "area", a[0], !on); });
        arow.appendChild(b);
      });
      box.appendChild(arow);

      box.appendChild(el("p", "adm-sub", "الصفوف"));
      var grow = el("div", "adm-chips");
      GRADES.forEach(function (g) {
        var on = (perm.grades || []).indexOf(g[0]) >= 0;
        var b = U.button((on ? "✓ " : "") + g[1], on ? "go" : "ghost", function () { grant(u.id, "grade", g[0], !on); });
        grow.appendChild(b);
      });
      box.appendChild(grow);

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("شيله من المساعدين", "ghost", function () {
        if (!confirm("تشيل " + (u.full_name || "المساعد") + " من المساعدين؟")) return;
        var calls = [];
        (perm.areas || []).forEach(function (a) { calls.push(client().rpc("set_assistant_area", { p_user: u.id, p_area: a, p_on: false })); });
        (perm.grades || []).forEach(function (g) { calls.push(client().rpc("set_assistant_grade", { p_user: u.id, p_grade: g, p_on: false })); });
        Promise.all(calls).then(function () {
          client().from("assistants").delete().eq("user_id", u.id).then(function (r) {
            if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
            toast("اتشال من المساعدين"); load();
          });
        });
      }));
      box.appendChild(acts);
      return box;
    }

    function grant(uid, kind, key, on) {
      var p = kind === "area"
        ? client().rpc("set_assistant_area", { p_user: uid, p_area: key, p_on: on })
        : client().rpc("set_assistant_grade", { p_user: uid, p_grade: key, p_on: on });
      p.then(function (r) {
        if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
        toast(on ? "اتفعّلت" : "اتشالت");
        load();
      });
    }

    load();
  };
})();
