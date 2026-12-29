/* Englirise: وسائط تذاكر الدعم — بتحوّل علامة #IMG:<bucket>/<path> (أو #AUD:) في نص
   رسالة التذكرة لصورة أو مشغّل صوت. الطالب بيرفع الملف على bucket التسجيلات الموجود
   (voice-recordings) والرسالة بتحمل مسارها، واللوحة هنا بتعمل رابط موقّع وتعرضه.
   قراءة وعرض بس — مفيش أي كتابة في الداتابيز ولا تعديل على نص الرسالة. */
(function () {
  "use strict";
  if (window.__engTicketMedia) return;
  window.__engTicketMedia = 1;
  var MARK = /#(IMG|AUD):([A-Za-z0-9][A-Za-z0-9._-]*)\/([A-Za-z0-9._\/-]+)/g;
  var cache = {};

  function sb() {
    if (window.__sb && window.__sb.storage) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.storage) return db; } catch (e) {}
    return null;
  }
  function sign(bucket, path) {
    var key = bucket + "/" + path;
    if (cache[key]) return cache[key];
    var c = sb();
    if (!c) return Promise.resolve(null);
    cache[key] = c.storage.from(bucket).createSignedUrl(path, 3600).then(function (r) {
      return (r && !r.error && r.data && r.data.signedUrl) || null;
    }, function () { return null; });
    return cache[key];
  }
  function build(kind, bucket, path) {
    var n;
    if (kind.toUpperCase() === "IMG") {
      n = document.createElement("img");
      n.alt = "صورة مرفقة";
      n.loading = "lazy";
      n.style.cssText = "display:block;max-width:min(100%,420px);margin:8px 0;border-radius:12px;border:1px solid rgba(255,255,255,.14);cursor:zoom-in;background:rgba(255,255,255,.04)";
      n.addEventListener("click", function () { if (n.src) window.open(n.src, "_blank", "noopener"); });
    } else {
      n = document.createElement("audio");
      n.controls = true;
      n.preload = "none";
      n.style.cssText = "display:block;width:100%;max-width:420px;margin:8px 0";
    }
    sign(bucket, path).then(function (u) {
      if (u) { n.src = u; return; }
      var s = document.createElement("span");
      s.textContent = "📎 المرفق مش متاح دلوقتي";
      s.style.cssText = "display:inline-block;font-size:.8rem;opacity:.7;margin:6px 0";
      if (n.parentNode) n.parentNode.replaceChild(s, n);
    });
    return n;
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.closest && root.closest("textarea,input,script,style,code,pre")) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var hits = [];
    while (w.nextNode()) {
      var t = w.currentNode;
      if (!t.nodeValue || (t.nodeValue.indexOf("#IMG:") < 0 && t.nodeValue.indexOf("#AUD:") < 0)) continue;
      var p = t.parentNode;
      if (p && p.closest && p.closest("textarea,input,script,style,code,pre")) continue;
      if (p && p.getAttribute && p.getAttribute("data-engmedia") === "1") continue;
      hits.push(t);
    }
    hits.forEach(function (t) {
      var txt = t.nodeValue, frag = document.createDocumentFragment(), last = 0, m, any = false;
      MARK.lastIndex = 0;
      while ((m = MARK.exec(txt))) {
        any = true;
        if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
        frag.appendChild(build(m[1], m[2], m[3]));
        last = m.index + m[0].length;
      }
      if (!any) return;
      if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
      if (t.parentNode) {
        if (t.parentNode.getAttribute) t.parentNode.setAttribute("data-engmedia", "1");
        t.parentNode.replaceChild(frag, t);
      }
    });
  }
  function boot() {
    scan(document.body);
    /* الصفحة بتتحرك باستمرار (عدّادات ورسايل بتتحدّث)، فمينفعش نأجّل كل دفعة
       تغييرات ونصفّر المؤقّت — المؤقّت كان بيتصفّر للأبد والصورة ما كانتش تظهر.
       بنجمع الموجود وبنجدول مسحة واحدة كل 250ms من غير ما نصفّر. */
    var queue = [], pending = false;
    function flush() {
      pending = false;
      var q = queue; queue = [];
      q.forEach(function (n) { if (n && n.nodeType === 1 && n.isConnected) scan(n); });
    }
    var obs = new MutationObserver(function (muts) {
      muts.forEach(function (mu) {
        Array.prototype.forEach.call(mu.addedNodes || [], function (n) { if (n.nodeType === 1) queue.push(n); });
      });
      if (!queue.length || pending) return;
      pending = true;
      setTimeout(flush, 250);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
