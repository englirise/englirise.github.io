/* ticket-unread.js - شارة «جديد» على التذاكر والرسايل، للطالب والمدرس.
   بتقرأ حالة القراءة من ticket_messages.read_by_admin_at / read_by_student_at،
   وبتعلّم الرسايل مقروءة لما التذكرة تتفتح. ومبتعملش أي جدول جديد. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var isAdminPage = /\/admin\.html$/.test(location.pathname);
  var isCoursePage = /\/course\.html$/.test(location.pathname);
  var isProfilePage = /\/profile\.html$/.test(location.pathname);
  if (!isAdminPage && !isCoursePage && !isProfilePage) return;

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }
  function api(path, init) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    var opts = init || {};
    var headers = { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + s.token };
    if (opts.prefer) headers.Prefer = opts.prefer;
    return fetch(URL + "/rest/v1/" + path, {
      method: opts.method || "GET", headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* شارة التاب لازم تبقى بـ::after مش عنصر جوه الزر، لأن كود التابات في
     course.html بيقارن نص الزر نفسه («المزيد») وبيخفي أي تاب نصّه مختلف. */
  (function () {
    if (document.getElementById("eg-unread-css")) return;
    var st = document.createElement("style");
    st.id = "eg-unread-css";
    st.textContent =
      "#app .ctab.eg-unread{position:relative;padding-inline-end:26px!important}" +
      "#app .ctab.eg-unread.eg-unread::after{content:attr(data-eg-unread)!important;" +
      "position:absolute;top:50%;transform:translateY(-50%);inset-inline-end:6px;" +
      "min-width:16px;height:16px;line-height:16px;padding:0 4px;border-radius:999px;" +
      "background:#FF4D4F;color:#fff;font-size:10px;font-weight:800;text-align:center}" +
      "#adm-nav .adm-navbtn[data-eg-unread]::after,#adm-menu-btn[data-eg-unread]::after{" +
      "content:attr(data-eg-unread)!important;display:inline-block;min-width:18px;height:18px;" +
      "line-height:18px;padding:0 5px;margin-inline-start:6px;border-radius:999px;background:#FF4D4F;" +
      "color:#fff;font-size:11px;font-weight:800;text-align:center}";
    (document.head || document.documentElement).appendChild(st);
  })();
  /* وسم الدرس #L:<uuid> بيتخزن في نص الرسالة عشان نعرف السؤال جاي من أي درس،
     بس مش لازم يظهر للطالب ولا للمدرس. */
  var LESSON_TAG = /#L:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\s*/gi;
  window.__egCleanBody = function (s) {
    return String(s == null ? "" : s).replace(LESSON_TAG, "").trim();
  };
  function dot() {
    var d = el("span", "eg-unread-dot", "");
    d.style.cssText = "display:inline-block;min-width:18px;height:18px;line-height:18px;padding:0 5px;border-radius:999px;" +
      "background:#FF4D4F;color:#fff;font-size:11px;font-weight:800;text-align:center;margin-inline-start:6px";
    return d;
  }

  /* ---------- الطالب ---------- */
  function studentRefresh() {
    var s = session();
    if (!s) return;
    api("ticket_messages?select=id,ticket_id&sender=eq.teacher&read_by_student_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintStudentTab(n);
      paintTicketCard(n);
      paintFab(n);
    });
    /* الأدمن بيفتح صفحة الكورس كمان، وكارت «تذاكر الطلاب» موجود هناك. */
    api("ticket_messages?select=id&sender=eq.student&read_by_admin_at=is.null&limit=200").then(function (r2) {
      paintAdminCard((!r2.error && r2.data) ? r2.data.length : 0);
    });
    api("student_messages?select=id&read_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintDirect(n);
    });
  }

  function moreTab() {
    var tabs = document.querySelectorAll("#app button, #app a, .tabs button, .tab, [data-tab]");
    for (var i = 0; i < tabs.length; i++) {
      if ((tabs[i].textContent || "").trim().indexOf("المزيد") === 0) return tabs[i];
    }
    return null;
  }
  function paintStudentTab(n) {
    var tab = moreTab();
    if (!tab) return;
    if (n) {
      tab.setAttribute("data-eg-unread", String(n));
      tab.classList.add("eg-unread");
    } else {
      tab.removeAttribute("data-eg-unread");
      tab.classList.remove("eg-unread");
    }
  }
  /* زرار «اسأل عن الدرس» في صفحة الدرس الجديدة: نقطة حمراء بعدد الردود
     اللي الطالب ماشفهاش. التاب القديم («المزيد») مش موجود في الصفحة الجديدة. */
  function paintFab(n) {
    var fab = document.getElementById("ls-ask-fab");
    if (!fab) return;
    var b = fab.querySelector(".eg-fab-badge");
    if (!b) {
      b = el("span", "eg-fab-badge", "");
      b.style.cssText = "position:absolute;top:-5px;inset-inline-start:-5px;min-width:18px;height:18px;line-height:18px;padding:0 5px;border-radius:999px;background:#FF4D4F;color:#fff;font-size:11px;font-weight:800;text-align:center";
      fab.style.position = "fixed";
      fab.appendChild(b);
    }
    b.textContent = n ? String(n) : "";
    b.style.display = n ? "inline-block" : "none";
  }

  function ticketCard() {
    var all = document.querySelectorAll("h2,h3,h4,b,strong");
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || "").indexOf("تذاكر الدعم") >= 0) return all[i].closest(".card,section,article,div");
    }
    return null;
  }
  var cardBadge = null;
  function paintTicketCard(n) {
    var card = ticketCard();
    if (!card) return;
    var head = card.querySelector("h2,h3,h4,b,strong");
    if (!head) return;
    if (!cardBadge || !cardBadge.parentNode) { cardBadge = dot(); head.appendChild(cardBadge); }
    cardBadge.textContent = n ? String(n) : "";
    cardBadge.style.display = n ? "inline-block" : "none";
  }

  /* ---------- رسايل مستر كريم المباشرة ---------- */
  var directCard = null;
  function paintDirect(unreadCount) {
    if (!directCard) buildDirectCard();
    if (!directCard) return;
    var badge = directCard.querySelector(".eg-dm-badge");
    if (badge) {
      badge.textContent = unreadCount ? String(unreadCount) : "";
      badge.style.display = unreadCount ? "inline-block" : "none";
    }
    directCard.style.display = "";
  }
  /* الطالب بيرد على رسالة مباشرة: بنفتح تذكرة عادية فيها ردّه + الرسالة
     الأصلية، فالسؤال يظهر للمدرس في «أسئلة الطلبة» بنفس نظام التذاكر. */
  function replyForm(row, msg, acts) {
    if (row.querySelector(".eg-dm-reply")) return;
    acts.style.display = "none";
    var box = el("div", "eg-dm-reply");
    box.style.cssText = "margin-top:8px;display:grid;gap:8px";
    var ta = document.createElement("textarea");
    ta.rows = 3;
    ta.placeholder = "اكتب ردك لمستر كريم…";
    ta.style.cssText = "width:100%;box-sizing:border-box;border-radius:12px;padding:10px 12px;font:inherit;" +
      "font-size:.88rem;background:#08161F;color:#F2F7FB;border:1px solid var(--edge);resize:vertical";
    var send = el("button", "", "ابعت الرد");
    send.type = "button";
    send.style.cssText = "background:linear-gradient(135deg,#12C8DC,#0A93A6);color:#04222B;border:0;" +
      "border-radius:12px;padding:10px;font:inherit;font-size:.85rem;font-weight:800;cursor:pointer";
    var status = el("p", "", "");
    status.style.cssText = "margin:0;font-size:.75rem;color:var(--muted)";
    box.appendChild(ta); box.appendChild(send); box.appendChild(status);
    row.appendChild(box);
    ta.focus();

    send.addEventListener("click", function () {
      var text = String(ta.value || "").trim();
      if (!text) { status.textContent = "اكتب ردك الأول."; return; }
      if (!session()) { status.textContent = "سجّل دخولك الأول."; return; }
      send.disabled = true;
      status.textContent = "بنبعت…";
      var original = String(msg.body || "").replace(/\s+/g, " ").trim();
      if (original.length > 300) original = original.slice(0, 300) + "…";
      var subject = "رد على رسالة مستر كريم — " +
        new Date(msg.created_at).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
      api("tickets", {
        method: "POST", body: { subject: subject.slice(0, 120) }, prefer: "return=representation"
      }).then(function (r) {
        if (r.error || !Array.isArray(r.data) || !r.data.length) {
          send.disabled = false;
          status.textContent = "مش قادر أبعت دلوقتي، جرّب تاني.";
          return;
        }
        var tid = r.data[0].id;
        var body = text + "\n\n— ردًّا على رسالتك: «" + original + "»";
        api("ticket_messages", {
          method: "POST", body: { ticket_id: tid, sender: "student", body: body }
        }).then(function (m) {
          send.disabled = false;
          if (m.error) { status.textContent = "التذكرة اتفتحت بس الرد ما اتبعتش، جرّب تاني."; return; }
          api("student_messages?id=eq." + encodeURIComponent(msg.id), {
            method: "PATCH", body: { read_at: new Date().toISOString() }
          }).then(function () { if (window.__egRefreshTicketBadges) window.__egRefreshTicketBadges(); });
          box.textContent = "";
          var ok = el("p", "", "وصل لمستر كريم ✓ — هتلاقي ردّه في «تذاكر الدعم» تحت.");
          ok.style.cssText = "margin:0;font-size:.8rem;color:#5EE0F5;font-weight:700";
          box.appendChild(ok);
          row.style.background = "";
          row.style.borderColor = "var(--edge)";
          var bd = directCard.querySelector(".eg-dm-badge");
          if (bd) bd.style.display = "none";
        });
      });
    });
  }

  function buildDirectCard() {
    var host = null;
    var card = ticketCard();
    if (card && card.parentNode) host = card.parentNode;
    if (!host) {
      var box = document.getElementById("extras5-box");
      if (box) host = box;
    }
    if (!host) return;
    directCard = el("div", "card");
    directCard.id = "eg-direct-messages";
    var h = el("h3", "", "📩 رسايل من مستر كريم");
    var badge = dot(); badge.className = "eg-unread-dot eg-dm-badge";
    h.appendChild(badge);
    directCard.appendChild(h);
    var list = el("div", "");
    list.style.cssText = "display:grid;gap:8px;margin-top:8px";
    directCard.appendChild(list);
    var empty = el("p", "", "مفيش رسايل جديدة.");
    empty.style.cssText = "font-size:.85rem;color:var(--muted);margin:0";
    list.appendChild(empty);
    directCard.style.display = "none";
    if (card && card.parentNode) card.parentNode.insertBefore(directCard, card.nextSibling);
    else host.appendChild(directCard);

    api("student_messages?select=id,body,created_at,read_at&order=created_at.desc&limit=30").then(function (r) {
      list.textContent = "";
      var rows = (!r.error && r.data) || [];
      if (!rows.length) {
        var p = el("p", "", "مفيش رسايل من مستر كريم.");
        p.style.cssText = "font-size:.85rem;color:var(--muted);margin:0";
        list.appendChild(p);
        return;
      }
      rows.forEach(function (m) {
        var row = el("div", "");
        row.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:10px 12px;" + (m.read_at ? "" : "background:rgba(18,200,220,.07);border-color:rgba(18,200,220,.35)");
        var b = el("p", "", m.body);
        b.style.cssText = "margin:0;font-size:.9rem;line-height:1.75;white-space:pre-wrap";
        var t = el("div", "", new Date(m.created_at).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }));
        t.style.cssText = "font-size:.7rem;color:var(--muted);margin-top:4px";
        var acts = el("div", "");
        acts.style.cssText = "display:flex;justify-content:flex-start;margin-top:6px";
        var rb = el("button", "", "رد على الرسالة");
        rb.type = "button";
        rb.style.cssText = "background:none;border:1px solid rgba(94,224,245,.45);color:#5EE0F5;" +
          "border-radius:999px;padding:6px 12px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer";
        rb.addEventListener("click", function () { replyForm(row, m, acts); });
        acts.appendChild(rb);
        row.appendChild(b); row.appendChild(t); row.appendChild(acts);
        list.appendChild(row);
      });
      /* مش بنعلّمها مقروءة غير لما الطالب يضغط على الكارت، عشان الشارة تفضل
         ظاهرة لحد ما يشوف الرسالة فعلاً. */
      var unread = rows.filter(function (m) { return !m.read_at; });
      var head = directCard.querySelector("h3");
      if (head && unread.length && !head.dataset.wired) {
        head.dataset.wired = "1";
        head.style.cursor = "pointer";
        head.addEventListener("click", function () {
          api("student_messages?id=in.(" + unread.map(function (m) { return m.id; }).join(",") + ")", {
            method: "PATCH", body: { read_at: new Date().toISOString() }
          }).then(function () {
            var badge = directCard.querySelector(".eg-dm-badge");
            if (badge) badge.style.display = "none";
            unread.forEach(function (m) { m.read_at = new Date().toISOString(); });
          });
        });
      }
    });
  }

  /* extras5 بينادي الدالة دي لما الطالب يفتح تذكرة. */
  window.__egMarkTicketRead = function (ticketId) {
    if (!ticketId) return;
    api("ticket_messages?ticket_id=eq." + encodeURIComponent(ticketId) + "&sender=eq.teacher&read_by_student_at=is.null", {
      method: "PATCH", body: { read_by_student_at: new Date().toISOString() }
    }).then(function () { studentRefresh(); });
  };
  /* extras6 بينادي الدالة دي لما المدرس يفتح تذكرة. */
  window.__egMarkTicketReadAdmin = function (ticketId) {
    if (!ticketId) return;
    api("ticket_messages?ticket_id=eq." + encodeURIComponent(ticketId) + "&sender=eq.student&read_by_admin_at=is.null", {
      method: "PATCH", body: { read_by_admin_at: new Date().toISOString() }
    }).then(function () { adminRefresh(); });
  };

  /* ---------- المدرس ---------- */
  /* الشارة على زر «أسئلة الطلبة» وعلى عنوان الشاشة في الهيدر (الموبايل).
     بـ attribute + ::after عشان نص الزر يفضل زي ما هو — admin-app بياخد نص
     الزر ويعرضه في الهيدر. */
  function paintNavBadge(n) {
    var targets = [document.getElementById("adm-nav-tickets"), document.getElementById("adm-menu-btn")];
    for (var i = 0; i < targets.length; i++) {
      var b = targets[i];
      if (!b) continue;
      if (n) b.setAttribute("data-eg-unread", String(n));
      else b.removeAttribute("data-eg-unread");
    }
  }
  function adminRefresh() {
    var s = session();
    if (!s) return;
    api("ticket_messages?select=id,ticket_id&sender=eq.student&read_by_admin_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintNavBadge(n);
      paintAdminCard(n);
      messagesBanner(n);
    });
    messagesRefresh();
  }

  /* ---------- «الرسائل» المباشرة: رقم المدرس ----------
     الرقم بيعد الرسايل اللي الطلبة مقروهاش (read_at = null)، مش اللي
     المدرس شافها — دي الحاجة اللي بتهمه فعلاً. */
  function paintMessagesNav(n) {
    var btn = document.querySelector('#adm-nav .adm-navbtn[data-screen="messages"]');
    if (!btn) return;
    if (n) btn.setAttribute("data-eg-unread", String(n));
    else btn.removeAttribute("data-eg-unread");
  }
  function messagesRefresh() {
    api("student_messages?select=id&read_at=is.null&limit=500").then(function (r) {
      paintMessagesNav((!r.error && r.data) ? r.data.length : 0);
    });
  }
  function paintAdminCard(n) {
    var all = document.querySelectorAll("h2,h3,h4,b,strong");
    for (var i = 0; i < all.length; i++) {
      if ((all[i].textContent || "").indexOf("تذاكر الطلاب") >= 0) {
        var head = all[i];
        var b = head.querySelector(".eg-unread-dot");
        if (!b) { b = dot(); b.className = "eg-unread-dot"; head.appendChild(b); }
        b.textContent = n ? String(n) : "";
        b.style.display = n ? "inline-block" : "none";
        return;
      }
    }
  }

  function messagesBanner(n) {
    var host = document.getElementById("adm-screen");
    if (!host) return;
    var old = document.getElementById("eg-tickets-banner");
    var visible = host.textContent && host.textContent.indexOf("الرسالة بتظهر في حساب الطالب") >= 0;
    if (!visible) { if (old) old.remove(); return; }
    if (!n) { if (old) old.remove(); return; }
    var box = old || document.createElement("div");
    box.id = "eg-tickets-banner";
    box.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#FFFAEB;border:1px solid #FEC84B;" +
      "border-radius:12px;padding:10px 12px;margin:0 0 12px;font-size:13px;color:#7A2E0E;font-weight:600";
    box.textContent = "";
    var txt = document.createElement("span");
    txt.textContent = "عندك " + n + " رسالة جديدة من طلبة في «تذاكر الطلاب» — التذاكر والرد بتظهر في صفحة الكورس.";
    var a = document.createElement("a");
    a.href = "course.html";
    a.textContent = "افتح صفحة الكورس";
    a.style.cssText = "background:#B54708;color:#fff;text-decoration:none;border-radius:8px;padding:6px 12px;font-weight:700";
    box.appendChild(txt); box.appendChild(a);
    if (!old) host.insertBefore(box, host.firstChild);
  }

  window.__egRefreshTicketBadges = function () { if (isAdminPage) adminRefresh(); else studentRefresh(); };

  function tick() {
    if (!session()) return;
    if (isAdminPage) adminRefresh(); else studentRefresh();
  }
  var obs = new MutationObserver(function () { clearTimeout(obs._t); obs._t = setTimeout(tick, 600); });
  function start() {
    tick();
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(tick, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else setTimeout(start, 800);
})();
