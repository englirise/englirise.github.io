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
    var cfgCardRef = null;
    var repliesBtn = U.button("الردود الجاهزة", "ghost", function () { repliesSheet(); });
    var refresh = U.button("تحديث", "ghost", function () { load(); });
    var cfgToggle = U.button("إعدادات الدردشة", "ghost", function () {
      if (!cfgCardRef) return;
      var on = cfgCardRef.hidden;
      cfgCardRef.hidden = !on;
      cfgToggle.textContent = on ? "إغلاق الإعدادات" : "إعدادات الدردشة";
    });
    bar.appendChild(repliesBtn);
    bar.appendChild(cfgToggle);
    bar.appendChild(refresh);
    host.appendChild(bar);

    var list = el("div", "adm-list");

    /* إعدادات الشات: الظهور، نصوص الهيدر والزرار والترحيب، وصورة مستر كريم.
       كلها متخزنة في site_images (مفتاح chat.enabled للظهور، text.chat.* للنصوص،
       و teacher للصورة) فبتتقرا في الويدجت على طول ومن غير أي نص ثابت في الكود. */
    var cfgCard = el("div", "adm-card");
    cfgCard.hidden = true;
    cfgCard.appendChild(el("b", null, "إعدادات الدردشة"));
    cfgCard.appendChild(el("p", "adm-sub", "الظهور، نصوص الشات، وصورة مستر كريم — من هنا ومن غير كود."));
    var cfgBox = el("div", null);
    cfgCard.appendChild(cfgBox);
    cfgCardRef = cfgCard;
    host.appendChild(cfgCard);

    /* ---------- بنية الشات ---------- */
    var wrap = el("div", "ac-wrap");
    var side = el("div", "ac-side");
    var search = U.input({ type: "search", placeholder: "دوّر باسم الطالب أو بالرسالة" });
    side.appendChild(search);
    var filters = el("div", "ac-filters");
    [["all", "الكل"], ["unread", "غير مقروء"], ["archived", "المؤرشفة"]].forEach(function (f) {
      var b = el("button", "ac-filter" + (f[0] === "all" ? " on" : ""), f[1]);
      b.type = "button";
      b.addEventListener("click", function () {
        FILTER = f[0];
        Array.prototype.forEach.call(filters.children, function (x) { x.classList.toggle("on", x === b); });
        drawConvs();
      });
      filters.appendChild(b);
    });
    side.appendChild(filters);
    var convList = el("div", "ac-convs");
    side.appendChild(convList);
    var pane = el("div", "ac-thread");
    var threadHead = el("div", "ac-th-head");
    threadHead.appendChild(el("span", "adm-sub", "اختار محادثة من القايمة"));
    pane.appendChild(threadHead);
    var msBox = el("div", "ac-msgs");
    pane.appendChild(msBox);
    var composer = el("div", "ac-composer");
    var ta = el("textarea");
    ta.rows = 2;
    ta.placeholder = "اكتب ردك…";
    composer.appendChild(ta);
    var send = U.button("ابعت", "", function () {
      var body = String(ta.value || "").trim();
      if (!OPEN) { toast("اختار محادثة الأول", 1); return; }
      if (!body) { toast("اكتب الرد الأول", 1); return; }
      send.disabled = true;
      client().rpc("support_reply", { p_thread: OPEN.id, p_body: body }).then(function (r) {
        send.disabled = false;
        var d = (r && r.data) || {};
        if (!d.ok) { toast("مش اتبعت: " + (d.reason || "خطأ"), 1); return; }
        ta.value = "";
        toast("اتبعت");
        drawThread();
        load();
      }, function () { send.disabled = false; toast("مش اتبعت: مشكلة اتصال", 1); });
    });
    composer.appendChild(send);
    pane.appendChild(composer);
    wrap.appendChild(side);
    wrap.appendChild(pane);
    host.appendChild(wrap);
    search.addEventListener("input", drawConvs);

    var TEXT_FIELDS = [
      { k: "chat.title", label: "اسم الشات في الهيدر" },
      { k: "chat.status", label: "وعد وقت الرد (بيتم الرد عادة خلال…)" },
      { k: "chat.btn", label: "نص الزرار العائم" },
      { k: "chat.empty", label: "رسالة الترحيب جوه الشات" }
    ];

    function loadCfg() {
      cfgBox.textContent = "بنجيب الإعدادات…";
      client().from("site_images").select("key,url").or("key.eq.chat.enabled,key.eq.teacher,key.like.text.chat.%")
        .then(function (r) {
          var saved = {}, teacher = "", enabled = true;
          ((r && r.data) || []).forEach(function (x) {
            if (x.key === "teacher") teacher = x.url || "";
            else if (x.key === "chat.enabled") enabled = String(x.url) !== "0";
            else if (String(x.key).indexOf("text.") === 0) saved[String(x.key).slice(5)] = x.url;
          });
          draw(enabled, saved, teacher);
        }, function () { cfgBox.textContent = "مش قادر أجيب الإعدادات دلوقتي."; });
    }

    function draw(enabled, saved, teacher) {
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
            state = !state; enabled = state; toast(state ? "الشات ظاهر" : "الشات اتخفي"); draw(enabled, saved, teacher);
          });
      });
      var row0 = el("div", "adm-row");
      row0.appendChild(on);
      cfgBox.appendChild(row0);

      /* لغة الشات بقت تتبع لغة الموقع نفسها — مفيش إعداد منفصل هنا. */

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

    /* ---------- الشات بشكل ماسنجر: قايمة محادثات + محادثة مفتوحة ---------- */
    var FILTER = "all";      // all | unread | archived
    var THREADS = [];
    var OPEN = null;

    function load() {
      convList.textContent = "بنجيب المحادثات…";
      client().rpc("support_admin_threads", {}).then(function (r) {
        var d = (r && r.data) || {};
        if (!d.ok) { convList.textContent = "مش قادر أجيب المحادثات: " + (d.reason || "خطأ"); return; }
        THREADS = d.threads || [];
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
        drawConvs();
      }, function () { convList.textContent = "مش قادر أجيب المحادثات دلوقتي."; });
    }

    function convTime(ts) {
      if (!ts) return "";
      try {
        var d = new Date(ts), now = new Date();
        var sameDay = d.toDateString() === now.toDateString();
        return sameDay
          ? d.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "2-digit", minute: "2-digit" })
          : d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
      } catch (e) { return ""; }
    }

    function drawConvs() {
      convList.innerHTML = "";
      var q = String(search.value || "").trim().toLowerCase();
      var rows = THREADS.filter(function (t) {
        if (FILTER === "unread" && !(t.unread > 0)) return false;
        if (FILTER === "archived" && t.status !== "archived") return false;
        if (FILTER !== "archived" && t.status === "archived") return false;
        if (q && (String(t.name || "") + " " + String(t.last || "")).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      if (!rows.length) {
        convList.appendChild(el("p", "adm-hint", THREADS.length ? "مفيش محادثات في الفلتر ده." : "مفيش رسايل من الطلبة لسه."));
        return;
      }
      rows.forEach(function (t) {
        var row = el("button", "ac-conv" + (OPEN && OPEN.id === t.id ? " on" : ""));
        row.type = "button";
        var av = el("span", "ac-av", String(t.name || "؟").trim().charAt(0));
        row.appendChild(av);
        var mid = el("span", "ac-mid");
        var top = el("span", "ac-top");
        top.appendChild(el("b", null, t.name || "طالب"));
        top.appendChild(el("span", "ac-when", convTime(t.last_at)));
        mid.appendChild(top);
        var prev = el("span", "ac-prev", (t.last_sender === "admin" ? "أنت: " : "") + String(t.last || "").slice(0, 70));
        mid.appendChild(prev);
        row.appendChild(mid);
        if (t.unread) row.appendChild(el("span", "ac-badge", t.unread > 9 ? "9+" : String(t.unread)));
        row.addEventListener("click", function () { openThread(t); });
        convList.appendChild(row);
      });
    }

    function openThread(t) {
      OPEN = t;
      drawConvs();
      wrap.classList.add("thread-open");
      threadHead.textContent = "";
      threadHead.appendChild(el("b", null, t.name || "طالب"));
      if (t.grade) threadHead.appendChild(el("span", "adm-sub", t.grade));
      var acts = el("div", "ac-th-acts");
      var back = el("button", "adm-btn ghost", "→ القايمة");
      back.type = "button";
      back.addEventListener("click", function () { wrap.classList.remove("thread-open"); OPEN = null; drawConvs(); });
      acts.appendChild(back);
      acts.appendChild(U.button(t.status === "archived" ? "رجّعها للوارد" : "أرشفة", "ghost", function () {
        var next = t.status !== "archived";
        client().rpc("support_admin_archive_thread", { p_thread: t.id, p_archived: next }).then(function (r) {
          var d = (r && r.data) || {};
          if (!d.ok) { toast("مش قادر: " + (d.reason || "خطأ"), 1); return; }
          toast(next ? "اتأرشفت" : "رجعت للوارد");
          t.status = next ? "archived" : "open";
          load();
          if (next) { wrap.classList.remove("thread-open"); OPEN = null; }
          else openThread(t);
        });
      }));
      acts.appendChild(U.button("حذف المحادثة", "danger", function () {
        U.confirm({
          title: "حذف المحادثة كلها؟",
          body: "هتتشال المحادثة وكل رسايلها نهائيًا من عندك ومن عند الطالب. لو عايز تخفيها من غير ما تتمسح استخدم «أرشفة».",
          yesLabel: "امسح المحادثة",
          onYes: function () {
            client().rpc("support_admin_delete_thread", { p_thread: t.id }).then(function (r) {
              var d = (r && r.data) || {};
              if (!d.ok) { toast("مش قادر: " + (d.reason || "خطأ"), 1); return; }
              toast("المحادثة اتمسحت");
              wrap.classList.remove("thread-open");
              OPEN = null;
              load();
            });
          }
        });
      }));
      threadHead.appendChild(acts);
      drawThread();
    }

    function drawThread() {
      if (!OPEN) return;
      msBox.textContent = "بنجيب الرسايل…";
      client().rpc("support_admin_messages", { p_thread: OPEN.id }).then(function (r) {
        var d = (r && r.data) || {};
        msBox.innerHTML = "";
        var list2 = (d.messages || []);
        if (!list2.length) msBox.appendChild(el("p", "adm-hint", "مفيش رسايل في المحادثة دي."));
        list2.forEach(function (m) {
          var line = el("div", "ac-line " + (m.sender === "admin" ? "me" : "them"));
          var bubble = el("div", "ac-bubble", m.body);
          line.appendChild(bubble);
          var meta = el("div", "ac-meta");
          meta.appendChild(el("span", null, convTime(m.created_at)));
          var del = el("button", "ac-del", "امسح");
          del.type = "button";
          del.addEventListener("click", function () {
            U.confirm({
              title: "مسح الرسالة؟",
              body: "الرسالة هتتشال من المحادثة عندك وعند الطالب.",
              yesLabel: "امسح",
              onYes: function () {
                client().rpc("support_admin_delete_message", { p_id: m.id }).then(function (r2) {
                  var d2 = (r2 && r2.data) || {};
                  if (!d2.ok) { toast("مش قادر: " + (d2.reason || "خطأ"), 1); return; }
                  toast("الرسالة اتمسحت");
                  drawThread();
                  load();
                });
              }
            });
          });
          meta.appendChild(del);
          line.appendChild(meta);
          msBox.appendChild(line);
        });
        msBox.scrollTop = msBox.scrollHeight;
      });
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
