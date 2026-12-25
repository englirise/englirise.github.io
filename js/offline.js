/* وضع الأوفلاين: تحميل درس كامل (صفحة + PDF + صوتيات) في الكاش، وقايمة
   الدروس المحمّلة، وشريط «إنت أوفلاين». كل البيانات المحلية في IndexedDB
   على جهاز الطالب — مفيش أي حاجة بتترفع للسيرفر هنا. */
(function () {
  if (window.EngOffline) return;
  var DB = "englirise-offline", STORE = "lessons", V = 1;
  var ready = null;

  function open() {
    if (ready) return ready;
    ready = new Promise(function (res, rej) {
      var r = indexedDB.open(DB, V);
      r.onupgradeneeded = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return ready;
  }
  function store(mode) {
    return open().then(function (db) { return db.transaction(STORE, mode).objectStore(STORE); });
  }
  function req(r) {
    return new Promise(function (res) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; });
  }

  function all() { return store("readonly").then(function (s) { return req(s.getAll()).then(function (x) { return x || []; }); }).catch(function () { return []; }); }
  function put(rec) { return store("readwrite").then(function (s) { return req(s.put(rec)); }).then(function () { return true; }).catch(function () { return false; }); }
  function del(id) { return store("readwrite").then(function (s) { return req(s.delete(id)); }).then(function () { return true; }).catch(function () { return false; }); }

  function swReady() {
    if (!("serviceWorker" in navigator)) return Promise.reject(new Error("no-sw"));
    return navigator.serviceWorker.ready.then(function (reg) { return reg.active || reg.waiting || reg.installing; });
  }
  function ask(msg, onProgress) {
    return swReady().then(function (worker) {
      return new Promise(function (res, rej) {
        var ch = new MessageChannel();
        var timer = setTimeout(function () { rej(new Error("timeout")); }, 120000);
        ch.port1.onmessage = function (ev) {
          var d = ev.data || {};
          if (d.type === "OFFLINE_PROGRESS" && onProgress) onProgress(d);
          if (d.type === "OFFLINE_DONE") { clearTimeout(timer); res(d); }
        };
        worker.postMessage(msg, [ch.port2]);
      });
    });
  }

  /* تحميل درس: بناخد قايمة الروابط + عنوان + معرف، والـSW بيحمّلها واحدة واحدة
     وبيرجّع تقدّم. لو فشل أي ملف بنقول للطالب إيه اللي مانع. */
  function download(lesson, onProgress) {
    var urls = (lesson.urls || []).filter(Boolean);
    var uniq = [];
    urls.forEach(function (u) { if (uniq.indexOf(u) < 0) uniq.push(u); });
    if (!uniq.length) return Promise.reject(new Error("empty"));
    return ask({ type: "OFFLINE_CACHE", id: lesson.id, urls: uniq }, onProgress).then(function (d) {
      if (!d.ok) throw new Error("failed");
      return put({
        id: lesson.id, title: lesson.title || "درس", href: lesson.href || "",
        urls: uniq, bytes: d.bytes || 0, at: Date.now()
      }).then(function () { return d; });
    });
  }

  function remove(id) {
    return all().then(function (list) {
      var rec = list.filter(function (x) { return x.id === id; })[0];
      var urls = (rec && rec.urls) || [];
      var p = urls.length ? ask({ type: "OFFLINE_DROP", urls: urls }).catch(function () {}) : Promise.resolve();
      return p.then(function () { return del(id); });
    });
  }

  function human(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + " بايت";
    if (n < 1048576) return (n / 1024).toFixed(0) + " كيلو";
    return (n / 1048576).toFixed(1) + " ميجا";
  }

  /* شريط «إنت أوفلاين» + عدد الدروس المتاحة — بيظهر ويختفي لوحده. */
  function banner() {
    var bar = document.getElementById("eng-off-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "eng-off-bar";
      bar.setAttribute("role", "status");
      bar.style.cssText = "position:fixed;inset-inline:0;top:0;z-index:9998;display:none;align-items:center;gap:8px;" +
        "justify-content:center;padding:9px 14px;font:700 13px/1.5 Cairo,system-ui,sans-serif;background:#0B2230;color:#fff;text-align:center";
      document.body.appendChild(bar);
    }
    var paint = function () {
      if (navigator.onLine) { bar.style.display = "none"; return; }
      all().then(function (list) {
        var n = list.length;
        bar.textContent = n
          ? "إنت أوفلاين — عندك " + n + " درس محمّل بيشتغلوا من غير نت"
          : "إنت أوفلاين — مفيش دروس محمّلة على الجهاز";
        bar.style.display = "flex";
      });
    };
    window.addEventListener("online", paint);
    window.addEventListener("offline", paint);
    paint();
  }

  /* زرار «حمّل الدرس أوفلاين»: بيتحط لوحده جنب الدرس المفتوح، وبيجمع
     ملفات الدرس من الصفحة نفسها (صوت/فيديو/PDF/صور) + الصفحة الحالية. */
  function collectUrls(root) {
    var urls = [location.pathname + location.search];
    var pick = function (sel, attr) {
      Array.prototype.forEach.call(root.querySelectorAll(sel), function (el) {
        var v = el.getAttribute(attr);
        if (v && v.indexOf("data:") !== 0 && v.indexOf("blob:") !== 0) urls.push(v);
      });
    };
    pick("audio[src]", "src");
    pick("audio source[src]", "src");
    pick("a[href$='.pdf']", "href");
    pick("img[src]", "src");
    return urls.map(function (u) { try { return new URL(u, location.href).href; } catch (e) { return null; } })
      .filter(function (u) { return u && u.indexOf(location.origin) === 0; });
  }

  function mountButton() {
    if (document.getElementById("eng-off-btn")) return;
    var host = document.querySelector(".ls-hero, .ls-wrap, #lesson, .lesson-view, .pl-card");
    if (!host) return;
    var box = document.createElement("div");
    box.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0";
    var b = document.createElement("button");
    b.type = "button"; b.id = "eng-off-btn";
    b.style.cssText = "font:inherit;font-weight:800;font-size:.85rem;padding:11px 15px;border-radius:12px;border:1px solid #0f8a99;background:transparent;color:#0f8a99;cursor:pointer";
    b.textContent = "حمّل الدرس للطالب أوفلاين";
    var note = document.createElement("span");
    note.style.cssText = "font-size:.8rem;color:#5b7183";
    box.append(b, note);
    host.parentNode.insertBefore(box, host.nextSibling);

    b.addEventListener("click", function () {
      if (b.disabled) return;
      var title = (document.querySelector("h1") || {}).textContent || document.title;
      var id = (location.pathname + location.search + "#" + title).slice(0, 180);
      var urls = collectUrls(document.body);
      b.disabled = true; note.textContent = "بنحمّل… 0%";
      download({ id: id, title: title.trim(), href: location.href, urls: urls }, function (d) {
        note.textContent = "بنحمّل… " + Math.round((d.done / Math.max(1, d.total)) * 100) + "%";
      }).then(function (r) {
        b.disabled = false; b.textContent = "محمّل ✓ (اتحدّث)";
        note.textContent = "الدرس محمّل — " + human(r.bytes) + " بيشتغل من غير نت";
      }).catch(function () {
        b.disabled = false;
        note.textContent = "مقدرناش نحمّل الدرس دلوقتي. جرّب تاني والنت شغال.";
      });
    });
  }
  document.addEventListener("DOMContentLoaded", function () { banner(); mountButton(); });
  window.EngOffline = { download: download, remove: remove, list: all, human: human, banner: banner };
})();
