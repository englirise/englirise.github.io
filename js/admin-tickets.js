/* admin-tickets.js - شاشة «أسئلة الطلبة» في لوحة التحكم.
   بتقرا نفس جداول التذاكر الموجودة (tickets / ticket_messages) وترد عليها،
   عشان المدرس يلاقي أسئلة الطلبة في اللوحة اللي بيشتغل فيها مش في صفحة الكورس. */
(function () {
  "use strict";
  if (!/\/admin\.html$/.test(location.pathname)) return;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var SCREEN = "tickets";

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
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function fmt(ts) {
    try { return new Date(ts).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
    catch (e) { return ""; }
  }

  function screen(host) {
    host.innerHTML = "";
    var filter = el("select", "adm-search");
    [["open", "المفتوحة"], ["solved", "اللي اتحلت"], ["all", "الكل"]].forEach(function (o) {
      var op = el("option", null, o[1]); op.value = o[0]; filter.appendChild(op);
    });
    filter.style.maxWidth = "220px";
    host.appendChild(el("p", "adm-hint", "أسئلة الطلبة من جوه الدروس. الطالب بيجيله إشعار في الجرس، والرد بيظهر له في «بياناتي» ← «تذاكر الدعم»."));
    host.appendChild(filter);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function draw() {
      list.innerHTML = "";
      list.appendChild(el("p", "adm-hint", "بنجيب التذاكر…"));
      var q = "tickets?select=id,user_id,subject,status,created_at,updated_at&order=updated_at.desc&limit=100";
      if (filter.value !== "all") q += "&status=eq." + filter.value;
      api(q).then(function (r) {
        list.innerHTML = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب التذاكر: " + r.error)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش تذاكر في القسم ده.")); return; }
        var uids = rows.map(function (t) { return t.user_id; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
        Promise.all([
          api("profiles?select=id,full_name&id=in.(" + uids.join(",") + ")"),
          api("ticket_messages?select=ticket_id,sender,body,created_at,read_by_admin_at&ticket_id=in.(" + rows.map(function (t) { return t.id; }).join(",") + ")&order=created_at.desc&limit=800")
        ]).then(function (res) {
          var names = {};
          ((res[0] && res[0].data) || []).forEach(function (p) { names[p.id] = p.full_name; });
          var msgs = {};
          ((res[1] && res[1].data) || []).forEach(function (m) { (msgs[m.ticket_id] = msgs[m.ticket_id] || []).push(m); });
          list.innerHTML = "";
          rows.forEach(function (t) {
            var all = msgs[t.id] || [];
            var unread = all.filter(function (m) { return m.sender === "student" && !m.read_by_admin_at; }).length;
            var last = all[0];
            var card = el("article", "adm-card");
            var head = el("div", "adm-card-head");
            head.appendChild(el("strong", null, names[t.user_id] || "طالب"));
            var chips = el("div", "adm-chips");
            if (unread) chips.appendChild(el("span", "adm-chip off", unread + " جديد"));
            chips.appendChild(el("span", "adm-chip " + (t.status === "open" ? "ok" : "off"), t.status === "open" ? "مفتوحة" : "اتحلت"));
            chips.appendChild(el("span", "adm-chip", fmt(t.updated_at || t.created_at)));
            head.appendChild(chips);
            card.appendChild(head);
            card.appendChild(el("p", "adm-sub", t.subject || ""));
            if (last) {
              var pv = el("p", "adm-sub", (last.sender === "teacher" ? "ردّك: " : "") + (window.__egCleanBody ? window.__egCleanBody(last.body) : String(last.body || "")).split("\n")[0].slice(0, 110));
              pv.style.cssText = "margin:2px 0 8px;font-size:.85rem;color:#475467";
              card.appendChild(pv);
            }
            var open = el("button", "adm-btn ghost", "افتح ورد");
            open.type = "button";
            var box = el("div", "");
            box.style.cssText = "display:none;margin-top:8px";
            open.addEventListener("click", function () {
              if (box.dataset.on === "1") { box.style.display = "none"; box.dataset.on = "0"; return; }
              box.dataset.on = "1";
              box.style.display = "block";
              paint(t, box, draw);
            });
            card.appendChild(open);
            card.appendChild(box);
            list.appendChild(card);
          });
        });
      });
    }

    function paint(t, box, after) {
      box.innerHTML = "";
      box.appendChild(el("p", "adm-hint", "بنجيب الرسايل…"));
      api("ticket_messages?select=id,sender,body,created_at,read_by_admin_at&ticket_id=eq." + encodeURIComponent(t.id) + "&order=created_at.asc&limit=200").then(function (r) {
        box.innerHTML = "";
        if (r.error) { box.appendChild(el("p", "adm-hint bad", r.error)); return; }
        var msgs = r.data || [];
        var thread = el("div", "");
        thread.style.cssText = "display:grid;gap:8px;margin:6px 0 10px";
        msgs.forEach(function (m) {
          var mine = m.sender === "teacher";
          var b = el("div", "", window.__egCleanBody ? window.__egCleanBody(m.body) : m.body);
          b.style.cssText = "max-width:88%;padding:9px 12px;border-radius:12px;font-size:.86rem;line-height:1.7;white-space:pre-wrap;" +
            (mine ? "background:#175CD3;color:#fff;margin-inline-start:auto" : "background:#F2F4F7;color:#101828;margin-inline-end:auto");
          thread.appendChild(b);
        });
        box.appendChild(thread);

        var ta = document.createElement("textarea");
        ta.rows = 3;
        ta.placeholder = "اكتب الرد…";
        ta.style.cssText = "width:100%;box-sizing:border-box;padding:10px;border:1px solid #D0D5DD;border-radius:10px;font:inherit;font-size:.88rem";
        box.appendChild(ta);
        var acts = el("div", "adm-actions");
        var send = el("button", "adm-btn go", "ابعت الرد");
        send.type = "button";
        var solved = el("button", "adm-btn ghost", t.status === "open" ? "اتحلت ✅" : "إعادة فتح");
        solved.type = "button";
        acts.appendChild(send); acts.appendChild(solved);
        box.appendChild(acts);
        var note = el("p", "adm-hint", "");
        box.appendChild(note);

        send.addEventListener("click", function () {
          var text = String(ta.value || "").trim();
          if (!text) { note.textContent = "اكتب الرد الأول."; return; }
          send.disabled = true;
          api("ticket_messages", {
            method: "POST", body: { ticket_id: t.id, sender: "teacher", body: text }, prefer: "return=representation"
          }).then(function (w) {
            send.disabled = false;
            if (w.error) { note.textContent = "مش قادر أبعت: " + w.error; return; }
            api("ticket_messages?ticket_id=eq." + encodeURIComponent(t.id) + "&sender=eq.student&read_by_admin_at=is.null", {
              method: "PATCH", body: { read_by_admin_at: new Date().toISOString() }
            }).then(function () {
              api("tickets?id=eq." + encodeURIComponent(t.id), {
                method: "PATCH", body: { updated_at: new Date().toISOString() }
              }).then(function () { if (after) after(); });
            });
          });
        });
        solved.addEventListener("click", function () {
          solved.disabled = true;
          api("tickets?id=eq." + encodeURIComponent(t.id), {
            method: "PATCH", body: { status: t.status === "open" ? "solved" : "open", updated_at: new Date().toISOString() }
          }).then(function (w) {
            solved.disabled = false;
            if (w.error) { note.textContent = "مش قادر أغيّر الحالة: " + w.error; return; }
            if (after) after();
          });
        });
        /* أول ما المدرس يفتح التذكرة، رسايل الطالب تتحسب مقروءة. */
        api("ticket_messages?ticket_id=eq." + encodeURIComponent(t.id) + "&sender=eq.student&read_by_admin_at=is.null", {
          method: "PATCH", body: { read_by_admin_at: new Date().toISOString() }
        }).then(function () { if (window.__egRefreshTicketBadges) window.__egRefreshTicketBadges(); });
      });
    }

    filter.addEventListener("change", draw);
    draw();
  }

  function mount() {
    var nav = document.getElementById("adm-nav");
    if (!nav) { setTimeout(mount, 500); return; }
    if (document.getElementById("adm-nav-tickets")) return;
    var btn = el("button", "adm-navbtn", "أسئلة الطلبة");
    btn.type = "button";
    btn.id = "adm-nav-tickets";
    btn.setAttribute("data-screen", SCREEN);
    nav.appendChild(btn);
    window.ADM_SCREENS = window.ADM_SCREENS || {};
    window.ADM_SCREENS[SCREEN] = screen;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
