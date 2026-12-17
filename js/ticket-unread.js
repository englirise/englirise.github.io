/* ticket-unread.js - شارة «جديد» على التذاكر والرسايل، للطالب والمدرس.
   بتقرأ حالة القراءة من ticket_messages.read_by_admin_at / read_by_student_at،
   وبتعلّم الرسايل مقروءة لما التذكرة تتفتح. ومبتعملش أي جدول جديد. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var isAdminPage = /\/admin\.html$/.test(location.pathname);
  var isCoursePage = /\/course\.html$/.test(location.pathname);
  if (!isAdminPage && !isCoursePage) return;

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
        var p = el("p", "", "مفيش رسايل من مستر كريم لسه.");
        p.style.cssText = "font-size:.85rem;color:var(--muted);margin:0";
        list.appendChild(p);
        return;
      }
      rows.forEach(function (m) {
        var row = el("div", "");
        row.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:10px 12px;" + (m.read_at ? "" : "background:rgba(18,200,220,.07);border-color:rgba(18,200,220,.35)");
        var b = el("p", "", m.body);
        b.style.cssText = "margin:0;font-size:.9rem;line-height:1.75;white-space:pre-wrap";
        var t = el("div", "", new Date(m.created_at).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }));
        t.style.cssText = "font-size:.7rem;color:var(--muted);margin-top:4px";
        row.appendChild(b); row.appendChild(t);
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
  function messagesNav() {
    var direct = document.getElementById("adm-nav-tickets");
    if (direct) return direct;
    var nav = document.getElementById("adm-nav");
    if (!nav) return null;
    var btns = nav.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || "").trim().indexOf("أسئلة الطلبة") === 0) return btns[i];
    }
    return null;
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

  /* ---------- «الرسائل» المباشرة: رقم المدرس ---------- */
  var markingMessages = false;
  function messagesScreenOpen() {
    var host = document.getElementById("adm-screen");
    return !!(host && (host.textContent || "").indexOf("الرسالة بتظهر في حساب الطالب") >= 0);
  }
  function paintMessagesNav(n) {
    var btn = document.querySelector('#adm-nav .adm-navbtn[data-screen="messages"]');
    if (!btn) return;
    if (n) btn.setAttribute("data-eg-unread", String(n));
    else btn.removeAttribute("data-eg-unread");
  }
  function messagesRefresh() {
    api("student_messages?select=id&admin_read_at=is.null&limit=200").then(function (r) {
      var n = (!r.error && r.data) ? r.data.length : 0;
      paintMessagesNav(n);
      /* أول ما المدرس يفتح «الرسائل» بنعلّم الكل مقروء، فالرقم بيصفّر. */
      if (!n || markingMessages || !messagesScreenOpen()) return;
      markingMessages = true;
      api("student_messages?admin_read_at=is.null", {
        method: "PATCH", body: { admin_read_at: new Date().toISOString() }, prefer: "return=minimal"
      }).then(function () { markingMessages = false; paintMessagesNav(0); });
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
