/* شاشة «طلبات فتح جهاز» — الطالب اللي بيدخل من جهاز جديد بيبعت طلب،
   وكريم بيوافق (الربط يتحول للجهاز الجديد) أو يرفض (الجهاز القديم يفضل شغال).
   القرار في دالة decide_device_unlock على السيرفر. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.deviceRequests = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var rows = [];

    host.appendChild(el("p", "adm-hint", "لما طالب يدخل من جهاز جديد بيبعت طلب من عنده. الموافقة بتحوّل حسابه على الجهاز الجديد، والرفض بيسيب الجهاز القديم زي ما هو."));

    var bar = el("div", "adm-actions");
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الطلبات…"));
      client().from("device_unlock_requests")
        .select("id,user_id,new_label,old_device_id,status,created_at,decided_at")
        .order("created_at", { ascending: false }).limit(60)
        .then(function (r) {
          if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الطلبات: " + r.error.message)); return; }
          rows = r.data || [];
          paint();
        });
    }

    function paint() {
      list.textContent = "";
      if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش طلبات.")); return; }
      var ids = rows.map(function (x) { return x.user_id; });
      client().from("profiles").select("id,full_name,grade,contact_email").in("id", ids).then(function (pr) {
        var byId = {};
        ((pr && pr.data) || []).forEach(function (p) { byId[p.id] = p; });
        list.textContent = "";
        rows.forEach(function (r) {
          var p = byId[r.user_id] || {};
          var card = el("section", "adm-card");
          var head = el("div", "adm-actions");
          head.appendChild(el("strong", null, p.full_name || "طالب"));
          head.appendChild(U.chip(U.grade(p.grade)));
          head.appendChild(U.chip(r.status === "pending" ? "مستني" : r.status === "approved" ? "اتوافق" : "اترفض", r.status === "pending" ? "" : "ok"));
          card.appendChild(head);
          card.appendChild(el("p", "adm-hint", (p.contact_email || "") + " · الجهاز الجديد: " + (r.new_label || "جهاز") + " · " + U.shortDate(r.created_at)));
          if (r.status === "pending") {
            var acts = el("div", "adm-actions");
            acts.appendChild(U.button("وافق وافتح", "go", function () { decide(r.id, true); }));
            acts.appendChild(U.button("ارفض", "ghost", function () { decide(r.id, false); }));
            card.appendChild(acts);
          }
          list.appendChild(card);
        });
      });
    }

    function decide(id, approve) {
      client().rpc("decide_device_unlock", { p_id: id, p_approve: approve }).then(function (r) {
        if (r.error) return toast("مش قادر: " + r.error.message, 1);
        var d = r.data || {};
        if (!d.ok) return toast("مش قادر: " + (d.reason || "خطأ"), 1);
        toast(approve ? "اتوافق على الجهاز الجديد" : "الطلب اترفض");
        load();
      });
    }

    load();
  };
})();
