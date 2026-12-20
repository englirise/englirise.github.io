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

    /* إعدادات الشات: الظهور، نصوص الهيدر والزرار والترحيب، وصورة مستر كريم.
       كلها متخزنة في site_images (مفتاح chat.enabled للظهور، text.chat.* للنصوص،
       و teacher للصورة) فبتتقرا في الويدجت على طول ومن غير أي نص ثابت في الكود. */
    var cfgCard = el("div", "adm-card");
    cfgCard.appendChild(el("b", null, "إعدادات الدردشة"));
    cfgCard.appendChild(el("p", "adm-sub", "الظهور، نصوص الشات، وصورة مستر كريم — من هنا ومن غير كود."));
    var cfgBox = el("div", null);
    cfgCard.appendChild(cfgBox);
    host.appendChild(cfgCard);
    host.appendChild(list);

    var TEXT_FIELDS = [
      { k: "chat.title", label: "اسم الشات في الهيدر" },
      { k: "chat.status", label: "وعد وقت الرد (بيتم الرد عادة خلال…)" },
      { k: "chat.btn", label: "نص الزرار العائم" },
      { k: "chat.empty", label: "رسالة الترحيب جوه الشات" }
    ];

    function loadCfg() {
      cfgBox.textContent = "بنجيب الإعدادات…";
      client().from("site_images").select("key,url").or("key.eq.chat.enabled,key.eq.chat.lang,key.eq.teacher,key.like.text.chat.%")
        .then(function (r) {
          var saved = {}, teacher = "", enabled = true, lang = "en";
          ((r && r.data) || []).forEach(function (x) {
            if (x.key === "teacher") teacher = x.url || "";
            else if (x.key === "chat.enabled") enabled = String(x.url) !== "0";
            else if (x.key === "chat.lang") lang = String(x.url) === "ar" ? "ar" : "en";
            else if (String(x.key).indexOf("text.") === 0) saved[String(x.key).slice(5)] = x.url;
          });
          draw(enabled, saved, teacher, lang);
        }, function () { cfgBox.textContent = "مش قادر أجيب الإعدادات دلوقتي."; });
    }

    function draw(enabled, saved, teacher, lang) {
      lang = lang === "ar" ? "ar" : "en";
      cfgBox.innerHTML = "";
      var on = el("button", "", enabled ? "ظاهر في الموقع ✓" : "مخفي من الموقع");
      on.type = "button";
      on.style.cssText = "min-height:40px;padding:8px 14px;border-radius:9px;font:inherit;font-weight:700;cursor:pointer;"
        + (enabled ? "background:#16a34a;color:#fff;border:1px solid #16a34a" : "background:transparent;color:inherit;border:1px solid var(--line)");
      var state = enabled;
      on.addEventListener("click", function () {
        var next = state ? "0" : "1";
        client().from("site_images").upsert([{ key: "chat.enabled", url: next, updated_at: new Date().toISOString() }], { onConflict: "key" })
          .then(function (res) {
            if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
            state = !state; enabled = state; toast(state ? "الشات ظاهر" : "الشات اتخفي"); draw(enabled, saved, teacher, lang);
          });
      });
      var row0 = el("div", "adm-row");
      row0.appendChild(on);
      cfgBox.appendChild(row0);

      /* لغة الشات: إنجليزي أو عربي — بتتخزن في site_images مفتاح chat.lang
         والويدجت بيقراها، فالتغيير بيمشي على طول من غير كود. */
      var langRow = el("div", "adm-row");
      langRow.style.cssText = "margin-top:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap";
      langRow.appendChild(el("span", "adm-sub", "لغة الشات:"));
      [["en", "English"], ["ar", "عربي"]].forEach(function (p) {
        var on_ = lang === p[0];
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = p[1];
        b.style.cssText = "min-height:36px;padding:6px 14px;border-radius:9px;font:inherit;font-weight:700;cursor:pointer;"
          + (on_ ? "background:#0a93a6;color:#fff;border:1px solid #0a93a6" : "background:transparent;color:inherit;border:1px solid var(--line)");
        b.addEventListener("click", function () {
          client().from("site_images").upsert([{ key: "chat.lang", url: p[0], updated_at: new Date().toISOString() }], { onConflict: "key" })
            .then(function (res) {
              if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
              toast(p[0] === "ar" ? "الشات بقى عربي" : "الشات بقى إنجليزي");
              loadCfg();
            });
        });
        langRow.appendChild(b);
      });
      cfgBox.appendChild(langRow);

      var inputs = {};
      TEXT_FIELDS.forEach(function (f) {
        var lab = el("label", null, f.label);
        lab.style.cssText = "display:block;font-size:.85rem;margin:10px 0 4px";
        var inp = document.createElement("textarea");
        inp.rows = 1;
        inp.value = saved[f.k] != null ? saved[f.k] : "";
        inp.placeholder = "سيبه فاضي لترجع للنص الأصلي";
        inp.style.cssText = "width:100%;font:inherit;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit";
        inputs[f.k] = inp;
        cfgBox.appendChild(lab);
        cfgBox.appendChild(inp);
      });

      var photoRow = el("div", "adm-row");
      photoRow.style.cssText = "margin-top:12px;display:flex;align-items:center;gap:10px";
      var av = el("div", null, teacher ? "" : "MK");
      av.style.cssText = "width:44px;height:44px;border-radius:50%;background:#0a93a6;color:#04222a;display:grid;place-items:center;font-weight:800;background-size:cover;background-position:center"
        + (teacher ? ";background-image:url('" + teacher + "')" : "");
      photoRow.appendChild(av);
      photoRow.appendChild(el("span", "adm-sub", teacher ? "صورة مستر كريم" : "مفيش صورة — بيظهر الحرفين MK"));
      var ph = U.button("غيّر الصورة", "ghost", function () {
        var b = document.querySelector('.adm-navbtn[data-screen="images"]') || document.querySelector('.adm-navbtn[data-screen="site"]');
        if (b) b.click(); else toast("الصورة بتتغير من «صور الموقع»", 1);
      });
      photoRow.appendChild(ph);
      cfgBox.appendChild(photoRow);

      var saveRow = el("div", "adm-bar");
      saveRow.appendChild(U.button("احفظ الإعدادات", "", function () {
        var rows = [];
        Object.keys(inputs).forEach(function (k) {
          var v = String(inputs[k].value || "").trim();
          rows.push({ key: "text." + k, url: v, updated_at: new Date().toISOString() });
        });
        client().from("site_images").upsert(rows, { onConflict: "key" }).then(function (res) {
          if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
          toast("اتحفظ");
          try { if (window.engTextReload) window.engTextReload(); } catch (e) {}
          loadCfg();
        });
      }));
      cfgBox.appendChild(saveRow);
    }

    loadCfg();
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
      box.appendChild(el("p", "adm-sub", "دي اللي بتظهر للطالب كأزرار سريعة فوق خانة الكتابة. لو ضغط على أي سؤال بيتبعت على طول كرسالة منه وبيجيله الرد فورًا. غيّر النص أو الترتيب أو اخفي أي سؤال من هنا."));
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
            row.setAttribute("data-id", q.id);
            var top = el("div", "adm-row");
            top.appendChild(el("b", null, q.label));
            top.appendChild(U.chip(q.published ? "ظاهر" : "مخفي", q.published ? "ok" : "off"));
            row.appendChild(top);
            row.appendChild(el("p", "adm-sub", String(q.body || "").slice(0, 90)));
            var b = el("div", "adm-bar");
            b.appendChild(U.button("▲", "ghost", function () { move(q, -1); }));
            b.appendChild(U.button("▼", "ghost", function () { move(q, 1); }));
            b.appendChild(U.button("عدّل", "ghost", function () { editReply(q); }));
            b.appendChild(U.button(q.published ? "اخفي" : "اظهر", "ghost", function () {
              client().from("support_replies").update({ published: !q.published }).eq("id", q.id).then(function (res) {
                if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
                toast(q.published ? "اتخفي" : "ظهر"); draw();
              });
            }));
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

      /* ترتيب الردود الجاهزة: بيتبدّل مكان الرد مع اللي قبله/بعده وبيتكتب
         position لكل الصفوف بالترتيب الجديد. */
      function move(q, dir) {
        var rows = [].slice.call(list2.querySelectorAll(".adm-card"));
        var idx = -1;
        rows.forEach(function (n, i) { if (n.getAttribute("data-id") === String(q.id)) idx = i; });
        var target = idx + dir;
        if (idx < 0 || target < 0 || target >= rows.length) return;
        var order = rows.map(function (n) { return n.getAttribute("data-id"); });
        var tmp = order[idx]; order[idx] = order[target]; order[target] = tmp;
        var chain = Promise.resolve();
        order.forEach(function (id, i) {
          chain = chain.then(function () {
            return client().from("support_replies").update({ position: i + 1 }).eq("id", id);
          });
        });
        chain.then(function () { draw(); });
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
