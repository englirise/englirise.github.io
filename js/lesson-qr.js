/* QR per lesson: adds one button beside the lesson picker in the admin lesson studio.
   Read-only. It builds the lesson's own address (course.html#l-<lesson id>, which the
   course page already understands) and draws a QR code for it, with a PNG download.
   Nothing about the student page changes: without this button the site behaves exactly as before. */
(function () {
  "use strict";
  var BASE = "https://englirise.github.io/course.html#l-";
  var PANEL_ID = "lq-panel";

  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function say(panel, msg) {
    var m = panel.querySelector(".lq-msg");
    if (m) m.textContent = msg;
  }

  function ensurePanel(anchor) {
    var p = document.getElementById(PANEL_ID);
    if (p) return p;
    p = mk("div", "");
    p.id = PANEL_ID;
    p.style.cssText = "margin:12px 0;padding:14px;border:1px solid rgba(255,255,255,.16);border-radius:14px;background:rgba(255,255,255,.03)";
    var head = mk("div", "", "");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap";
    var t = mk("strong", "", "كود QR للدرس");
    var close = mk("button", "", "إغلاق");
    close.type = "button";
    close.style.cssText = "background:none;border:0;color:inherit;opacity:.7;cursor:pointer;font:inherit";
    close.addEventListener("click", function () { p.remove(); });
    head.append(t, close);
    var sub = mk("p", "", "الطالب يمسح الكود بكاميرا الموبايل فيفتح الدرس على المنصة. لو مش مسجّل دخول هيوصله صفحة تسجيل الدخول.");
    sub.style.cssText = "opacity:.75;font-size:.9rem;margin:6px 0 10px";
    var body = mk("div", "", "");
    body.style.cssText = "display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap";
    var holder = mk("div", "lq-code", "");
    holder.style.cssText = "background:#fff;padding:10px;border-radius:12px;line-height:0";
    var side = mk("div", "", "");
    side.style.cssText = "flex:1;min-width:200px";
    var title = mk("div", "lq-title", "");
    title.style.cssText = "font-weight:600;margin-bottom:8px";
    var url = mk("code", "lq-url", "");
    url.style.cssText = "display:block;word-break:break-all;font-size:.82rem;opacity:.85;margin-bottom:10px";
    var msg = mk("p", "lq-msg", "");
    msg.style.cssText = "opacity:.75;font-size:.85rem;margin:0 0 10px;min-height:1.2em";
    var dl = mk("a", "lq-dl", "تحميل الصورة PNG");
    dl.style.cssText = "display:inline-block;padding:8px 14px;border-radius:10px;background:var(--accent,var(--brand-500));color:#04121C;font-weight:700;text-decoration:none;margin-inline-end:8px";
    var printBtn = mk("button", "", "طباعة");
    printBtn.type = "button";
    printBtn.className = "lq-print";
    printBtn.addEventListener("click", function () { printPanel(panel); });
    printBtn.style.cssText = "padding:8px 14px;border-radius:10px;border:1px solid currentColor;background:none;color:inherit;font:inherit;cursor:pointer";
    side.append(title, url, msg, dl, printBtn);
    body.append(holder, side);
    p.append(head, sub, body);
    anchor.insertAdjacentElement("afterend", p);
    return p;
  }

  function drawQR(text, panel) {
    var holder = panel.querySelector(".lq-code");
    var qrcode = window.qrcode;
    if (!qrcode) { say(panel, "ملف توليد الكود لسه بيحمّل. جرّب تاني بعد لحظة."); return; }
    var qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    var count = qr.getModuleCount();
    var quiet = 4, scale = 8;
    var size = (count + quiet * 2) * scale;
    var cv = document.createElement("canvas");
    cv.width = size; cv.height = size;
    cv.style.cssText = "display:block;width:220px;height:220px;image-rendering:pixelated";
    var ctx = cv.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    holder.textContent = "";
    holder.appendChild(cv);
    var title = panel.querySelector(".lq-title");
    var url = panel.querySelector(".lq-url");
    var dl = panel.querySelector(".lq-dl");
    url.textContent = text;
    var png = cv.toDataURL("image/png");
    dl.href = png;
    var safe = (title.textContent || "lesson").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 40);
    dl.setAttribute("download", "QR-" + safe + ".png");
    say(panel, "");
  }

  function printPanel(panel) {
    var cv = panel.querySelector(".lq-code canvas");
    if (!cv) return;
    var title = (panel.querySelector(".lq-title").textContent || "").trim();
    var url = (panel.querySelector(".lq-url").textContent || "").trim();
    var w = window.open("", "_blank");
    if (!w) { say(panel, "المتصفح منع فتح نافذة الطباعة. استخدم تحميل الصورة."); return; }
    var doc = w.document;
    doc.title = title || "QR";
    var wrap = doc.createElement("div");
    wrap.style.cssText = "font-family:system-ui,sans-serif;text-align:center;padding:28px";
    var h = doc.createElement("h2"); h.textContent = title; h.style.cssText = "margin:0 0 16px;font-size:20px";
    var img = doc.createElement("img"); img.src = cv.toDataURL("image/png");
    img.style.cssText = "width:320px;height:320px;image-rendering:pixelated";
    var p = doc.createElement("p"); p.textContent = "امسح الكود بكاميرا الموبايل عشان تفتح الدرس على Englirise";
    p.style.cssText = "margin:14px 0 4px;font-size:14px";
    var small = doc.createElement("p"); small.textContent = url; small.style.cssText = "font-size:11px;color:#555;word-break:break-all;direction:ltr";
    wrap.append(h, img, p, small);
    doc.body.appendChild(wrap);
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 350);
  }

  function loadLib() {
    if (window.qrcode || document.getElementById("qr-lite-script")) return;
    var s = document.createElement("script");
    s.id = "qr-lite-script";
    s.src = "js/qr-lite.js";
    s.defer = true;
    document.head.appendChild(s);
  }

  function hook() {
    var pick = document.getElementById("ls-pick-lesson");
    if (!pick) return false;
    if (document.getElementById("lq-btn")) return true;
    loadLib();
    var btn = mk("button", "", "QR للدرس");
    btn.type = "button";
    btn.id = "lq-btn";
    btn.style.cssText = "margin-inline-start:8px;padding:8px 14px;border-radius:10px;border:1px solid var(--accent,var(--brand-500));background:none;color:inherit;font:inherit;cursor:pointer";
    btn.addEventListener("click", function () {
      var id = pick.value;
      var panel = ensurePanel(pick.parentElement || pick);
      var title = panel.querySelector(".lq-title");
      if (!id) { title.textContent = ""; say(panel, "اختار الدرس الأول من القائمة، وبعدها اضغط الزرار تاني."); return; }
      var opt = pick.options[pick.selectedIndex];
      title.textContent = (opt && opt.textContent || "").replace(/^\s*·\s*/, "");
      drawQR(BASE + id, panel);
    });
    pick.insertAdjacentElement("afterend", btn);
    return true;
  }

  function start() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (hook() && window.qrcode) { clearInterval(iv); }
      if (tries > 120) clearInterval(iv);
    }, 500);
    hook();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
