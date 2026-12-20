/* Englirise: توزيع المساعدين 🧑‍🏫 — الأستاذ بيحدّد لكل مساعد إيه المطلوب، على أنهي
   وحدة أو طالب، وإمتى. والمساعد بيشوف مهامه ويعلّم اللي خلّصه. اللوحة بتورّي
   مين خلّص ومين لسه. الجدول assistant_tasks محمي بـ RLS: المساعد بيشوف مهامه بس. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__asbLoaded) return;
  window.__asbLoaded = 1;

  var ID = "asb-card";
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function anchor() {
    var cards = document.querySelectorAll(".my-courses");
    for (var i = 0; i < cards.length; i++) {
      var t = cards[i].textContent || "";
      if (t.indexOf("دفتر الحسابات") >= 0 || t.indexOf("أكواد تفعيل الكورسات") >= 0) return cards[i];
    }
    return null;
  }
  function isAdmin() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin) return !!window.EnglirisePerm.isAdmin(); } catch (e) {}
    return false;
  }
  function dayLabel(iso) {
    if (!iso) return "";
    try { return new Date(iso).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; }
  }
  function statusOf(t) {
    if (t.done_at) return { text: "خلص ✅", color: "var(--cyan,var(--brand-500))" };
    if (t.due_at && new Date(t.due_at).getTime() < Date.now()) return { text: "متأخر ⏰", color: "#e58b8b" };
    return { text: "جاري", color: "var(--muted,#9BB0C2)" };
  }

  function paint(card, tasks, names, assistants) {
    var body = card.querySelector(".asb-body");
    if (!body) return;
    body.textContent = "";

    if (isAdmin()) {
      var form = el("div");
      form.style.cssText = "display:grid;gap:6px;padding-bottom:8px";
      var who = el("select");
      who.style.cssText = "width:100%;padding:8px;border-radius:8px;background:transparent;color:inherit;border:1px solid var(--edge,var(--navy-700))";
      who.appendChild(el("option", "", "اختار مساعد"));
      assistants.forEach(function (a) {
        var o = el("option", "", a.full_name || a.user_id.slice(0, 6));
        o.value = a.user_id;
        who.appendChild(o);
      });
      var what = el("input");
      what.placeholder = "المطلوب منه إيه؟";
      what.style.cssText = "width:100%;padding:8px;border-radius:8px;background:transparent;color:inherit;border:1px solid var(--edge,var(--navy-700));font:inherit";
      var scope = el("input");
      scope.placeholder = "وحدة أو طالب (اختياري)";
      scope.style.cssText = what.style.cssText;
      var due = el("input");
      due.type = "date";
      due.style.cssText = what.style.cssText;
      var add = el("button", "btn", "أضف المهمة");
      add.type = "button";
      var msg = el("p", "");
      msg.style.cssText = "margin:0;font-size:.84rem;opacity:.85";
      form.appendChild(who); form.appendChild(what); form.appendChild(scope); form.appendChild(due); form.appendChild(add); form.appendChild(msg);
      body.appendChild(form);

      add.addEventListener("click", function () {
        if (!who.value || !what.value.trim()) { msg.textContent = "اختار المساعد واكتب المهمة."; return; }
        add.disabled = true;
        var row = {
          assistant_id: who.value,
          title: what.value.trim(),
          scope_kind: scope.value.trim() ? "other" : "other",
          scope_label: scope.value.trim() || null,
          due_at: due.value ? new Date(due.value + "T23:59:00").toISOString() : null
        };
        sb().from("assistant_tasks").insert(row).then(function (r) {
          add.disabled = false;
          if (r.error) { msg.textContent = r.error.message; return; }
          msg.textContent = "اتضافت ✅";
          what.value = ""; scope.value = ""; due.value = "";
          refresh();
        });
      });
    }

    var open = tasks.filter(function (t) { return !t.done_at; });
    var done = tasks.filter(function (t) { return t.done_at; });
    var head = el("p", "", tasks.length
      ? (open.length + " مهمة لسه، و" + done.length + " خلصت.")
      : (isAdmin() ? "مفيش مهام متوزّعة لسه." : "مفيش مهام عليك دلوقتي ✅"));
    head.style.cssText = "margin:0;font-size:.9rem;opacity:.9";
    body.appendChild(head);

    tasks.slice(0, 20).forEach(function (t) {
      var st = statusOf(t);
      var row = el("div");
      row.style.cssText = "display:grid;gap:2px;padding-top:8px;border-top:1px solid var(--edge,var(--navy-700))";
      var l1 = el("div");
      l1.style.cssText = "display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:.9rem";
      l1.appendChild(el("b", "", t.title));
      var chip = el("span", "", st.text);
      chip.style.cssText = "font-size:.8rem;color:" + st.color;
      l1.appendChild(chip);
      row.appendChild(l1);
      var bits = [];
      if (t.scope_label) bits.push(t.scope_label);
      if (t.due_at) bits.push("لحد " + dayLabel(t.due_at));
      if (isAdmin()) bits.push(names[t.assistant_id] || "مساعد");
      if (bits.length) {
        var p = el("p", "", bits.join(" · "));
        p.style.cssText = "margin:0;font-size:.84rem;opacity:.8";
        row.appendChild(p);
      }
      if (!t.done_at) {
        var b = el("button", "", "تم ✓");
        b.type = "button";
        b.style.cssText = "justify-self:start;font:inherit;font-size:.82rem;padding:5px 12px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
        b.addEventListener("click", function () {
          b.disabled = true;
          sb().from("assistant_tasks").update({ done_at: new Date().toISOString() }).eq("id", t.id).then(function (r) {
            if (r.error) { b.disabled = false; return; }
            refresh();
          });
        });
        row.appendChild(b);
      }
      body.appendChild(row);
    });
  }

  function refresh() {
    var client = sb();
    if (!client) return;
    client.from("assistant_tasks").select("*").order("done_at", { ascending: true, nullsFirst: true }).order("due_at", { ascending: true }).limit(60)
      .then(function (r) {
        var tasks = (r && !r.error && r.data) || [];
        var names = {};
        var listP = isAdmin() ? client.rpc("list_assistants").then(function (x) { return (x && x.data) || []; }, function () { return []; }) : Promise.resolve([]);
        var ids = {};
        tasks.forEach(function (t) { if (t.assistant_id) ids[t.assistant_id] = 1; });
        var idList = Object.keys(ids);
        var nameP = idList.length
          ? client.from("profiles").select("id,full_name").in("id", idList).then(function (p) {
              ((p && p.data) || []).forEach(function (x) { names[x.id] = x.full_name; });
              return names;
            }, function () { return {}; })
          : Promise.resolve({});
        Promise.all([listP, nameP]).then(function (x) {
          var c = document.getElementById(ID);
          if (c) paint(c, tasks, x[1], x[0]);
        });
      }, function () {});
  }

  function load() {
    var client = sb(), a = anchor();
    if (!client || !a || document.getElementById(ID)) return false;
    var card = el("div", "my-courses");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("h4", "", "توزيع المساعدين 🧑‍🏫"));
    var body = el("div", "asb-body");
    body.appendChild(el("p", "", "بنجهّز اللوحة..."));
    card.appendChild(body);
    a.parentNode.insertBefore(card, a.nextSibling);
    refresh();
    return true;
  }

  var tries = 0;
  (function wait() {
    if (load()) return;
    if (++tries > 60) return;
    setTimeout(wait, 700);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_assistant_board); window.__mtd_assistant_board = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
