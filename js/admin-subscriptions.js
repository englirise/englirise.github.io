/* شاشة «طلبات الاشتراك» (كريم، ٢ يناير ٢٠٢٧): كل طالب بيبعت صورة تحويل
   فودافون كاش بيظهر هنا. زرار واحد «فعّل» بيفتح الشهر ويبعت كود وإشعار،
   وزرار «ارفض» بسبب. الصور في bucket خاص، واللينك بيتولد مؤقت للأدمن بس. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var PLANS = { month1: "شهر", twoMonths: "شهرين", threeMonths: "٣ شهور", term1: "ترم", year: "سنة", skills: "مهارات" };

  window.ADM_SCREENS.subs = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    /* الفراغ الكبير اللي كان بين الوصف والكارت: الشبكة بتوزّع المساحة الزيادة
       على الصفوف، فبنخلي الصفوف تبدأ من فوق. */
    host.style.alignContent = "start";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint",
      "طلبات الاشتراك اللي الطلبة بعتوها بصور تحويل فودافون كاش. «فعّل» بيفتح الشهر على حساب الطالب ويبعتله كود وإشعار جوه المنصة. «ارفض» بيسأل عن السبب."));
    var list = el("div", "adm-list");
    host.appendChild(list);
    load();

    function chip(txt, cls) { return U.chip(txt, cls); }

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب الطلبات…"));
      client().from("subscription_requests")
        .select("id,user_id,grade,plan,amount_text,phone,proof_path,status,created_at,admin_note")
        .order("created_at", { ascending: false }).limit(80)
        .then(function (r) {
          if (r.error) { list.textContent = ""; list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الطلبات: " + r.error.message)); return; }
          var rows = r.data || [];
          list.textContent = "";
          var pending = rows.filter(function (x) { return x.status === "pending"; }).length;
          var head = el("section", "adm-card");
          head.appendChild(el("strong", null, "طلبات مستنية: " + pending));
          head.appendChild(el("p", "adm-hint", "الأقدم فوق. الطلبات المتفعّلة والمرفوضة تحت."));
          list.appendChild(head);
          if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش طلبات لسه.")); return; }

          var ids = rows.map(function (x) { return x.user_id; });
          client().from("profiles").select("id,full_name,phone,grade").in("id", ids).then(function (p) {
            var prof = {};
            ((p && p.data) || []).forEach(function (x) { prof[x.id] = x; });
            rows.forEach(function (row) { list.appendChild(card(row, prof[row.user_id] || {})); });
          });
        });
    }

    function card(row, p) {
      var sec = el("section", "adm-card");
      var head = el("div", "adm-actions");
      head.appendChild(el("strong", null, (p.full_name || "طالب") + " — " + (PLANS[row.plan] || row.plan)));
      head.appendChild(chip(row.status === "pending" ? "مستني" : (row.status === "approved" ? "اتفعّل" : "مرفوض"),
        row.status === "pending" ? "" : (row.status === "approved" ? "ok" : "bad")));
      sec.appendChild(head);

      var meta = el("p", "adm-hint",
        "الصف: " + (row.grade || p.grade || "—") +
        " · الموبايل: " + (row.phone || p.phone || "—") +
        " · المبلغ: " + (row.amount_text || "—") +
        " · " + new Date(row.created_at).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
      sec.appendChild(meta);
      if (row.admin_note) sec.appendChild(el("p", "adm-hint", "ملاحظة: " + row.admin_note));

      if (row.proof_path) {
        var img = U.button("شوف صورة التحويل", "ghost", function () {
          client().storage.from("payment-proofs").createSignedUrl(row.proof_path, 300).then(function (s) {
            if (s.error || !s.data) return toast("مش قادر أفتح الصورة: " + (s.error ? s.error.message : "خطأ"), 1);
            window.open(s.data.signedUrl, "_blank", "noopener");
          });
        });
        sec.appendChild(img);
      }

      if (row.status === "pending") {
        var acts = el("div", "adm-actions");
        acts.appendChild(U.button("فعّل", "", function () {
          acts.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
          client().rpc("admin_activate_subscription", { p_request_id: row.id }).then(function (r2) {
            if (r2.error) { acts.querySelectorAll("button").forEach(function (b) { b.disabled = false; }); return toast("مش قادر أفعّل: " + r2.error.message, 1); }
            toast("اتفعّل ✓ الكود: " + ((r2.data && r2.data.code) || ""));
            load();
          });
        }));
        acts.appendChild(U.button("ارفض", "danger", function () {
          var why = window.prompt("سبب الرفض (هيوصل للطالب):", "");
          if (why === null) return;
          client().from("subscription_requests").update({
            status: "rejected", admin_note: why, decided_at: new Date().toISOString()
          }).eq("id", row.id).then(function (r3) {
            if (r3.error) return toast("مش قادر أرفض: " + r3.error.message, 1);
            client().from("student_notifications").insert({
              user_id: row.user_id, kind: "subscription", title: "طلب الاشتراك اترفض",
              body: why || "كلّم مستر كريم للتفاصيل."
            });
            toast("اترفض");
            load();
          });
        }));
        sec.appendChild(acts);
      } else if (row.activation_code) {
        sec.appendChild(el("p", "adm-hint", "كود التفعيل: " + row.activation_code));
      }
      return sec;
    }
  };
})();
