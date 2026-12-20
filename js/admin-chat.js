/* شاشة «الدردشة» في لوحة التحكم: كل شاتات الطلبة، والرد من هنا بيظهر للطالب
   في نفس الشات جوه المنصة. وكمان تعديل الردود الجاهزة اللي بتظهر للطالب فوق
   خانة الكتابة. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.chat = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "كل رسالة من طالب في المنصة بتوصل هنا. ردّك بيظهر للطالب في نفس الشات. الردود الجاهزة بتظهر له فوق خانة الكتابة."));

    var bar = el("div", "adm-bar");
    var repliesBtn = U.button("الردود الجاهزة", "ghost", function () { repliesSheet(); });
    var refresh = U.button("تحديث", "ghost", function () { load(); });
    bar.appendChild(repliesBtn);
    bar.appendChild(refresh);
    host.appendChild(bar);

    var list = el("div", "adm-list");
    host.appendChild(list);

    load();

    function load() {
      list.textContent = "بنجيب الشاتات…";
      client().rpc("support_admin_threads", {}).then(function (r) {
        var d = (r && r.data) || {};
        list.innerHTML = "";
        if (!d.ok) { list.appendChild(el("p", "adm-hint", "مش قادر أجيب الشاتات: " + (d.reason || "خطأ"))); return; }
        /* عدّاد على زرار «الدردشة» في القايمة الجانبية */
        try {
          var nb = document.querySelector('.adm-navbtn[data-screen="chat"]');
          if (nb) {
            var old = nb.querySelector('.sc-nb');
            if (old) old.remove();
            if (d.unread) {
              var bdg = document.createElement("span");
              bdg.className = "sc-nb";
              bdg.textContent = d.unread > 9 ? "9+" : String(d.unread);
              bdg.style.cssText = "margin-inline-start:6px;background:#e8453c;color:#fff;border-radius:999px;padding:1px 7px;font-size:.72rem;font-weight:700";
              nb.appendChild(bdg);
            }
          }
        } catch (e) {}
        var rows = d.threads || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش رسايل من الطلبة لسه.")); return; }
        rows.forEach(function (t) {
          var card = el("div", "adm-card");
          var top = el("div", "adm-row");
          top.appendChild(el("b", null, t.name + (t.grade ? " · " + t.grade : "")));
          if (t.unread) top.appendChild(U.chip(t.unread + " جديد", "warn"));
          card.appendChild(top);
          card.appendChild(el("p", "adm-sub", (t.last_sender === "admin" ? "أنت: " : "") + String(t.last || "").slice(0, 90)));
          var b = el("div", "adm-bar");
          b.appendChild(U.button("افتح الشات", "", function () { threadSheet(t); }));
          card.appendChild(b);
          list.appendChild(card);
        });
      }, function () { list.textContent = "مش قادر أجيب الشاتات دلوقتي."; });
    }

    function threadSheet(t) {
      var back = el("div", "adm-sheet-back");
      var box = el("div", "adm-sheet");
      box.style.maxHeight = "86vh";
      box.appendChild(el("h3", null, "شات " + t.name));
      var ms = el("div", null);
      ms.style.cssText = "max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:8px;margin:8px 0";
      box.appendChild(ms);
      var ta = el("textarea");
      ta.rows = 2;
      ta.placeholder = "اكتب ردك…";
      ta.style.cssText = "width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit";
      box.appendChild(ta);
      var acts = el("div", "adm-sheet-actions");
      var send = U.button("ابعت الرد", "", function () {
        var body = String(ta.value || "").trim();
        if (!body) { toast("اكتب الرد الأول", 1); return; }
        send.disabled = true;
        client().rpc("support_reply", { p_thread: t.id, p_body: body }).then(function (r) {
          send.disabled = false;
          var d = (r && r.data) || {};
          if (!d.ok) { toast("مش اتبعت: " + (d.reason || "خطأ"), 1); return; }
          ta.value = "";
          toast("اتبعت");
          draw();
          load();
        }, function () { send.disabled = false; toast("مش اتبعت: مشكلة اتصال", 1); });
      });
      acts.appendChild(send);
      acts.appendChild(U.button("إغلاق", "ghost", close));
      box.appendChild(acts);
      back.appendChild(box);
      back.addEventListener("click", function (e) { if (e.target === back) close(); });
      host.appendChild(back);
      function close() { if (back.parentNode) back.parentNode.removeChild(back); }
      draw();

      function draw() {
        client().rpc("support_admin_messages", { p_thread: t.id }).then(function (r) {
          var d = (r && r.data) || {};
          ms.innerHTML = "";
          (d.messages || []).forEach(function (m) {
            var b = el("div", null, m.body);
            b.style.cssText = "max-width:82%;padding:8px 12px;border-radius:14px;font-size:.9rem;line-height:1.7;white-space:pre-wrap;"
              + (m.sender === "admin" ? "align-self:flex-end;background:#0a93a6;color:#04222a" : "align-self:flex-start;background:rgba(255,255,255,.06);border:1px solid var(--line)");
            ms.appendChild(b);
          });
          ms.scrollTop = ms.scrollHeight;
        });
      }
    }

    function repliesSheet() {
      var back = el("div", "adm-sheet-back");
      var box = el("div", "adm-sheet");
      box.style.maxHeight = "86vh";
      box.appendChild(el("h3", null, "الردود الجاهزة"));
      box.appendChild(el("p", "adm-sub", "دي اللي بتظهر للطالب كأزرار سريعة فوق خانة الكتابة. لو ضغط عليها بتتحط في الخانة وهو يقدر يعدّلها قبل ما يبعت."));
      var list2 = el("div", null);
      list2.style.cssText = "max-height:44vh;overflow:auto";
      box.appendChild(list2);
      var addBar = el("div", "adm-sheet-actions");
      addBar.appendChild(U.button("+ رد جديد", "", function () { editReply(null); }));
      addBar.appendChild(U.button("إغلاق", "ghost", close));
      box.appendChild(addBar);
      back.appendChild(box);
      back.addEventListener("click", function (e) { if (e.target === back) close(); });
      host.appendChild(back);
      function close() { if (back.parentNode) back.parentNode.removeChild(back); }
      draw();

      function draw() {
        client().from("support_replies").select("id,label,body,position,published").order("position").then(function (r) {
          list2.innerHTML = "";
          ((r && r.data) || []).forEach(function (q) {
            var row = el("div", "adm-card");
            var top = el("div", "adm-row");
            top.appendChild(el("b", null, q.label));
            top.appendChild(U.chip(q.published ? "ظاهر" : "مخفي", q.published ? "ok" : "off"));
            row.appendChild(top);
            row.appendChild(el("p", "adm-sub", String(q.body || "").slice(0, 90)));
            var b = el("div", "adm-bar");
            b.appendChild(U.button("عدّل", "ghost", function () { editReply(q); }));
            b.appendChild(U.button("امسح", "ghost", function () {
              U.confirm({ title: "مسح الرد؟", yesLabel: "امسح", onYes: function () {
                client().from("support_replies").delete().eq("id", q.id).then(function () { toast("اتمسح"); draw(); });
              } });
            }));
            row.appendChild(b);
            list2.appendChild(row);
          });
        });
      }

      function editReply(q) {
        var b2 = el("div", "adm-sheet-back");
        var s2 = el("div", "adm-sheet");
        s2.appendChild(el("h3", null, q ? "تعديل الرد" : "رد جديد"));
        var lab = document.createElement("input");
        lab.placeholder = "العنوان اللي الطالب يشوفه (مثال: الاشتراك بيتفعل إزاي)";
        lab.value = q ? q.label : "";
        lab.style.cssText = "width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit;margin:6px 0";
        var bod = document.createElement("textarea");
        bod.rows = 3;
        bod.placeholder = "نص الرد";
        bod.value = q ? q.body : "";
        bod.style.cssText = "width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:inherit";
        s2.appendChild(lab);
        s2.appendChild(bod);
        var acts2 = el("div", "adm-sheet-actions");
        acts2.appendChild(U.button("احفظ", "", function () {
          var label = String(lab.value || "").trim(), body = String(bod.value || "").trim();
          if (!label || !body) { toast("العنوان والنص مطلوبين", 1); return; }
          var payload = { label: label, body: body, published: true };
          var q2 = q ? client().from("support_replies").update(payload).eq("id", q.id)
                      : client().from("support_replies").insert(payload);
          q2.then(function (res) {
            if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
            toast("اتحفظ");
            if (b2.parentNode) b2.parentNode.removeChild(b2);
            draw();
          });
        }));
        acts2.appendChild(U.button("إلغاء", "ghost", function () { if (b2.parentNode) b2.parentNode.removeChild(b2); }));
        s2.appendChild(acts2);
        b2.appendChild(s2);
        host.appendChild(b2);
      }
    }
  };
})();
