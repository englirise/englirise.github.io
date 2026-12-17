/* شاشة الرسائل — رسالة تظهر في حساب الطالب (لكل الطلبة أو لطالب واحد). */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  window.ADM_SCREENS.messages = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    var chosen = null;

    host.appendChild(U.el("p", "adm-hint", "الرسالة بتظهر في حساب الطالب. «كل الطلبة» بتظهر لأي طالب مسجّل، أو اختار طالب واحد بالاسم."));

    var form = U.el("div", "adm-card");
    var grid = U.el("div", "adm-form-grid");
    var target = U.input({ tag: "select" });
    [["all", "كل الطلبة"], ["one", "طالب واحد"]].forEach(function (o) { var op = U.el("option", null, o[1]); op.value = o[0]; target.appendChild(op); });
    var search = U.input({ type: "search", placeholder: "دوّر على طالب بالاسم" });
    grid.appendChild(U.field("تبعت لمين؟", target));
    grid.appendChild(U.field("الطالب", search));
    form.appendChild(grid);

    var found = U.el("div", "adm-chips");
    form.appendChild(found);
    var who = U.el("p", "adm-hint", "");
    form.appendChild(who);
    var text = document.createElement("textarea");
    text.className = "adm-search adm-textarea";
    text.placeholder = "اكتب الرسالة اللي هتظهر للطالب في حسابه";
    form.appendChild(text);
    var acts = U.el("div", "adm-actions");
    acts.appendChild(U.button("إرسال الرسالة", "go", send));
    form.appendChild(acts);
    host.appendChild(form);

    var list = U.el("div", "adm-list");
    host.appendChild(list);

    search.style.display = "none";
    target.addEventListener("change", function () {
      search.style.display = target.value === "one" ? "" : "none";
      if (target.value === "all") { chosen = null; found.innerHTML = ""; who.textContent = ""; }
    });

    var timer = null;
    search.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var q = (search.value || "").trim();
        found.innerHTML = "";
        if (q.length < 2) return;
        c.from("profiles").select("id,full_name,grade").ilike("full_name", "%" + q + "%").limit(6).then(function (r) {
          found.innerHTML = "";
          var rows = (r && r.data) || [];
          if (!rows.length) { found.appendChild(U.el("p", "adm-hint", "مفيش طالب بالاسم ده.")); return; }
          rows.forEach(function (p) {
            var b = U.button(p.full_name + " · " + U.grade(p.grade), "ghost", function () {
              chosen = p;
              who.textContent = "هتتبعت لـ" + p.full_name;
              say("اختارت " + p.full_name);
            });
            b.style.minHeight = "40px";
            found.appendChild(b);
          });
        });
      }, 220);
    });

    function send() {
      var body = (text.value || "").trim();
      if (!body) return say("اكتب الرسالة الأول", 1);
      if (target.value === "one" && !chosen) return say("اختار الطالب الأول", 1);
      c.from("student_messages").insert({ user_id: target.value === "all" ? null : chosen.id, body: body }).then(function (r) {
        if (r.error) return say("مقدرتش أبعت: " + r.error.message, 1);
        text.value = "";
        say("الرسالة اتبعتت ✓");
        draw();
      });
    }

    function draw() {
      list.innerHTML = "";
      list.appendChild(U.el("p", "adm-hint", "بنجيب الرسائل…"));
      Promise.all([
        c.from("student_messages").select("id,user_id,body,created_at").order("created_at", { ascending: false }).limit(15),
        c.from("profiles").select("id,full_name")
      ]).then(function (rs) {
        list.innerHTML = "";
        if (rs[0].error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الرسائل: " + rs[0].error.message)); return; }
        var names = {};
        ((rs[1] && rs[1].data) || []).forEach(function (p) { names[p.id] = p.full_name || "طالب"; });
        var rows = rs[0].data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش رسائل لسه.")); return; }
        rows.forEach(function (m) {
          var card = U.el("article", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, m.user_id ? (names[m.user_id] || "طالب") : "كل الطلبة"));
          var chips = U.el("div", "adm-chips");
          chips.appendChild(U.chip(U.shortDate(m.created_at)));
          head.appendChild(chips);
          card.appendChild(head);
          card.appendChild(U.el("p", "adm-sub", m.body));
          var acts2 = U.el("div", "adm-actions");
          acts2.appendChild(U.button("حذف الرسالة", "danger", function () {
            U.confirm({
              title: "حذف الرسالة؟",
              body: "هتتشال من حساب الطالب ومش هتظهر تاني.",
              yesLabel: "احذف",
              onYes: function () {
                c.from("student_messages").delete().eq("id", m.id).then(function (x) {
                  if (x.error) return say("مقدرتش أحذف: " + x.error.message, 1);
                  say("الرسالة اتحذفت");
                  draw();
                });
              }
            });
          }));
          card.appendChild(acts2);
          list.appendChild(card);
        });
      });
    }

    draw();
  };
})();
