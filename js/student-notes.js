/* Englirise: ملاحظات المدرس على الطالب — private teacher notes per student.
   Additive: one card inside #admin-panel, one new table (public.student_notes).
   Students never see these notes; every policy on the table is admin-only. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  /* حساب الديمو المخفي: من الدالة العامة isTestAccount لو موجودة. مفيش معرّف في الكود. */
  function isTest(id) {
    try { if (typeof isTestAccount === "function") return !!isTestAccount(id); } catch (e) {}
    return false;
  }

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    return null;
  }
  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function when(ts) {
    try { return new Date(ts).toLocaleString("ar-EG-u-nu-latn", { dateStyle: "short", timeStyle: "short" }); }
    catch (e) { return String(ts || ""); }
  }

  var card = null, studentSel = null, body = null, saveBtn = null, status = null, list = null, loaded = false;
  var adminUid = null, authWatchBound = false, authCheckPending = false, requestVersion = 0;

  function build() {
    if (card || document.getElementById("sn-card")) return;
    var panel = document.getElementById("admin-panel");
    if (!panel) return;
    var client = sb();
    if (!client || !client.auth || !client.auth.getSession) return;
    if (!authWatchBound && client.auth.onAuthStateChange) {
      authWatchBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === adminUid) return;
        adminUid = null;
        authCheckPending = false;
        requestVersion++;
        loaded = false;
        var old = document.getElementById("sn-card");
        if (old) old.remove();
        card = studentSel = body = saveBtn = status = list = null;
        if (uid) setTimeout(build, 0);
      });
    }
    if (!adminUid) {
      if (authCheckPending) return;
      authCheckPending = true;
      client.auth.getSession().then(async function (r) {
        var session = r && r.data && r.data.session;
        var uid = session && session.user && session.user.id;
        if (!uid) { authCheckPending = false; return; }
        var admin = await client.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
        var latest = await client.auth.getSession();
        var current = latest && latest.data && latest.data.session;
        authCheckPending = false;
        if (!current || !current.user || current.user.id !== uid || !admin || admin.error || !admin.data) return;
        adminUid = uid;
        build();
      }).catch(function () { authCheckPending = false; });
      return;
    }
    if (panel.hidden) {
      var watch = new MutationObserver(function () {
        if (panel.hidden) return;
        watch.disconnect();
        build();
      });
      watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
      return;
    }

    card = el("section", null, "margin:18px 0 0;padding:14px;border:1px solid var(--edge,var(--navy-700));border-radius:14px;background:var(--panel,#0f1b25)");
    card.id = "sn-card";

    var head = el("div", null, "display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between");
    var t = el("div");
    t.appendChild(el("b", "ملاحظات الطلبة", "font-size:1.05rem"));
    t.appendChild(el("p", "ملاحظة خاصة بيك على الطالب، بتفضل معاك ومحدش غيرك بيشوفها.", "margin:4px 0 0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    head.appendChild(t);
    card.appendChild(head);

    var bar = el("div", null, "display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0");
    studentSel = el("select", null, "flex:1 1 240px;padding:8px 10px;border-radius:8px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.85rem");
    studentSel.appendChild(new Option("اختار الطالب", ""));
    bar.appendChild(studentSel);
    card.appendChild(bar);

    body = el("textarea", null, "width:100%;min-height:78px;margin:10px 0 0;padding:10px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.9rem;line-height:1.6");
    body.maxLength = 2000;
    body.placeholder = "مثلاً: بيتأخر في الواجب، محتاج مراجعة على زمن المضارع البسيط، اتكلمت معاه يوم …";
    card.appendChild(body);

    saveBtn = el("button", "احفظ الملاحظة", "margin:10px 0 0;font:700 .9rem/1.2 system-ui,Tahoma,sans-serif;padding:10px 16px;border-radius:10px;border:1px solid var(--brand-500);background:#0B2230;color:var(--brand-500);cursor:pointer");
    saveBtn.type = "button";
    card.appendChild(saveBtn);

    status = el("p", null, "margin:10px 0 0;font-size:.82rem;color:var(--muted,#8fb2c4)");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    card.appendChild(status);

    list = el("div", null, "margin:12px 0 0");
    card.appendChild(list);

    panel.appendChild(card);

    studentSel.addEventListener("change", function () { loadNotes(); });
    saveBtn.addEventListener("click", save);

    loadStudents();
  }

  function say(text, bad) {
    if (!status) return;
    status.textContent = text;
    status.style.color = bad ? "#ff9b9b" : "var(--muted,#8fb2c4)";
  }

  async function loadStudents() {
    var client = sb(), uid = adminUid, version = requestVersion;
    if (!client || !uid) return say("تعذر الاتصال بالمنصة.", true);
    var before = await client.auth.getSession();
    var beforeUser = before && before.data && before.data.session && before.data.session.user;
    if (!beforeUser || beforeUser.id !== uid || version !== requestVersion) return;
    var r = await client.from("profiles").select("id,full_name,grade").order("full_name");
    var after = await client.auth.getSession();
    var afterUser = after && after.data && after.data.session && after.data.session.user;
    if (version !== requestVersion || !afterUser || afterUser.id !== uid) return;
    if (r.error) return say("تعذر تحميل الطلبة: " + r.error.message, true);
    var rows = (r.data || []).filter(function (p) { return !isTest(p.id); });
    rows.forEach(function (p) {
      var grade = GRADES[p.grade] || p.grade || "";
      studentSel.appendChild(new Option((p.full_name || "طالب") + (grade ? " — " + grade : ""), p.id));
    });
    if (!rows.length) say("مفيش طلبة مسجلين لسه.");
    loaded = true;
  }

  async function loadNotes() {
    var client = sb(), uid = adminUid, version = requestVersion;
    var id = studentSel.value;
    list.textContent = "";
    if (!id || !client || !uid) return;
    var before = await client.auth.getSession();
    var beforeUser = before && before.data && before.data.session && before.data.session.user;
    if (!beforeUser || beforeUser.id !== uid || version !== requestVersion) return;
    var r = await client.from("student_notes").select("id,body,created_at,author_id").eq("student_id", id).order("created_at", { ascending: false }).limit(50);
    var after = await client.auth.getSession();
    var afterUser = after && after.data && after.data.session && after.data.session.user;
    if (version !== requestVersion || !afterUser || afterUser.id !== uid || studentSel.value !== id) return;
    if (r.error) return say("تعذر تحميل الملاحظات: " + r.error.message, true);
    var rows = r.data || [];
    if (!rows.length) {
      list.appendChild(el("p", "مفيش ملاحظات على الطالب ده لسه.", "margin:0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
      return;
    }
    var session = null;
    try { session = await client.auth.getSession(); } catch (e) {}
    var me = session && session.data && session.data.session && session.data.session.user && session.data.session.user.id;
    rows.forEach(function (n) {
      var row = el("div", null, "padding:10px;border:1px solid var(--edge,var(--navy-700));border-radius:10px;margin:0 0 8px");
      row.appendChild(el("p", n.body, "margin:0;font-size:.9rem;line-height:1.7;white-space:pre-wrap"));
      var foot = el("div", null, "display:flex;align-items:center;gap:10px;margin:8px 0 0");
      foot.appendChild(el("span", when(n.created_at), "font-size:.75rem;color:var(--muted,#8fb2c4)"));
      if (me && n.author_id === me) {
        var del = el("button", "امسح", "font:600 .78rem/1 system-ui,Tahoma,sans-serif;padding:6px 10px;border-radius:8px;border:1px solid #6b3a3a;background:transparent;color:#ff9b9b;cursor:pointer");
        del.type = "button";
        del.addEventListener("click", async function () {
          var beforeDelete = await client.auth.getSession();
          var beforeUser = beforeDelete && beforeDelete.data && beforeDelete.data.session && beforeDelete.data.session.user;
          if (!beforeUser || beforeUser.id !== uid || version !== requestVersion) return;
          del.disabled = true;
          var d = await client.from("student_notes").delete().eq("id", n.id);
          var afterDelete = await client.auth.getSession();
          var afterUser = afterDelete && afterDelete.data && afterDelete.data.session && afterDelete.data.session.user;
          if (!afterUser || afterUser.id !== uid || version !== requestVersion) return;
          if (d.error) { del.disabled = false; return say("تعذر المسح: " + d.error.message, true); }
          say("اتمسحت.");
          loadNotes();
        });
        foot.appendChild(del);
      }
      row.appendChild(foot);
      list.appendChild(row);
    });
  }

  async function save() {
    var client = sb(), uid = adminUid, version = requestVersion;
    var id = studentSel.value;
    var text = String(body.value || "").trim();
    if (!id) return say("اختار الطالب الأول.", true);
    if (!text) return say("اكتب الملاحظة الأول.", true);
    if (!client || !uid) return say("تعذر الاتصال بالمنصة.", true);
    var before = await client.auth.getSession();
    var beforeUser = before && before.data && before.data.session && before.data.session.user;
    if (!beforeUser || beforeUser.id !== uid || version !== requestVersion) return;
    saveBtn.disabled = true;
    say("باحفظ…");
    var r = await client.from("student_notes").insert({ student_id: id, body: text }).select("id").maybeSingle();
    var after = await client.auth.getSession();
    var afterUser = after && after.data && after.data.session && after.data.session.user;
    if (!afterUser || afterUser.id !== uid || version !== requestVersion) return;
    saveBtn.disabled = false;
    if (r.error) return say("تعذر الحفظ: " + r.error.message, true);
    body.value = "";
    say("اتحفظت.");
    loadNotes();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
