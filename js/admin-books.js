/* شاشة «الكتب» في لوحة التحكم: إدارة الكتب (إضافة/تعديل سعر/إخفاء/ترتيب)
   وإدارة طلبات الحجز (تأكيد، شحن، تسليم، إلغاء) وتصدير الأوردرات CSV.
   كل حاجة من هنا — مفيش حاجة محتاجة كود. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var STATUS = { new: "جديد", confirmed: "مؤكد", shipped: "اتشحن", delivered: "اتسلّم", canceled: "ملغي" };
  var STATUS_COLOR = { new: "#0a93a6", confirmed: "#16a34a", shipped: "#2563eb", delivered: "#0f766e", canceled: "#e8453c" };

  window.ADM_SCREENS.books = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var tab = "orders";

    var bar = el("div", "adm-bar");
    var bOrders = U.button("الطلبات", "", function () { tab = "orders"; render(); });
    var bBooks = U.button("الكتب", "ghost", function () { tab = "books"; render(); });
    var bExport = U.button("تصدير الأوردرات CSV", "ghost", exportCsv);
    var bRefresh = U.button("تحديث", "ghost", render);
    bar.appendChild(bOrders); bar.appendChild(bBooks); bar.appendChild(bExport); bar.appendChild(bRefresh);
    host.appendChild(bar);

    var host2 = el("div");
    host.appendChild(host2);
    /* بانر الكتب فوق التابات، بيظهر في التابين */
    var bannerHost = el("div");
    bannerHost.appendChild(bannerCard());
    host.insertBefore(bannerHost, host2);

    render();

    function render() {
      bOrders.className = "adm-btn"; bBooks.className = "adm-btn ghost";
      if (tab === "orders") { bOrders.className = "adm-btn"; bBooks.className = "adm-btn ghost"; loadOrders(); }
      else { bBooks.className = "adm-btn"; bOrders.className = "adm-btn ghost"; loadBooks(); }
    }

    /* ---------- الكتب ---------- */
    /* ---------- صورة بانر الكتب في الرئيسية ---------- */
    function bannerCard() {
      var card = el("section", "adm-card");
      card.appendChild(el("h3", null, "صورة بانر الكتب (الرئيسية)"));
      card.appendChild(el("p", "adm-hint", "صورة واحدة تظهر في بانر «كتب مستر كريم» في الرئيسية. لو مفيش صورة، بيظهر غلاف أول كتاب، ولو مفيش، بيظهر الشكل الافتراضي."));
      var img = document.createElement("img");
      img.alt = "بانر الكتب";
      img.style.cssText = "max-width:260px;width:100%;border-radius:12px;border:1px solid var(--line);display:none";
      card.appendChild(img);
      var inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*";
      inp.style.cssText = "display:block;margin:10px 0";
      card.appendChild(inp);
      var row = el("div", "adm-sheet-actions");
      var del = U.button("احذف الصورة (رجوع للافتراضي)", "ghost", function () {
        client().from("site_images").delete().eq("key", "books.banner").then(function () {
          toast("اتمسحت"); img.style.display = "none";
        });
      });
      row.appendChild(del);
      card.appendChild(row);
      client().from("site_images").select("url").eq("key", "books.banner").maybeSingle().then(function (r) {
        var u = r && r.data && r.data.url;
        if (u) { img.src = u; img.style.display = "block"; }
      });
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        if (f.size > 1.5 * 1024 * 1024) { toast("الصورة كبيرة — خلّيها أقل من 1.5 ميجا", 1); inp.value = ""; return; }
        var path = "books-banner-" + Date.now() + ".jpg";
        client().storage.from("course-covers").upload(path, f, { contentType: f.type || "image/jpeg", upsert: true }).then(function (u) {
          if (u && u.error) { toast("مش اترفعت: " + u.error.message, 1); return; }
          var url = client().storage.from("course-covers").getPublicUrl(path).data.publicUrl;
          client().from("site_images").upsert({ key: "books.banner", url: url, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
            if (w && w.error) { toast("اترفعت بس مش اتحفظت: " + w.error.message, 1); return; }
            img.src = url; img.style.display = "block";
            toast("اتحفظت — هتظهر في الرئيسية");
          });
        });
      });
      return card;
    }

    function loadBooks() {
      host2.textContent = "بنجيب الكتب…";
      host2.innerHTML = "";
      var listWrap = el("div");
      host2.appendChild(listWrap);
      client().from("books").select("id,slug,title,description,price,price_text,grade,grade_label,cover_url,gallery,available,position").order("position").then(function (r) {
        listWrap.innerHTML = "";
        var rows = (r && r.data) || [];
        var bar2 = el("div", "adm-bar");
        bar2.appendChild(U.button("+ كتاب جديد", "", function () { editBook(null, rows.length + 1); }));
        listWrap.appendChild(bar2);
        if (!rows.length) { listWrap.appendChild(el("p", "adm-hint", "مفيش كتب لسه.")); return; }
        rows.forEach(function (b) {
          var c = el("div", "adm-card");
          var top = el("div", "adm-row");
          top.appendChild(el("b", null, b.title));
          top.appendChild(U.chip(b.available ? "متاح" : "مخفي", b.available ? "ok" : "off"));
          top.appendChild(U.chip(b.grade_label || "كل الصفوف", "info"));
          top.appendChild(U.chip(b.price_text || (b.price + " جنيه"), "info"));
          c.appendChild(top);
          if (b.description) c.appendChild(el("p", "adm-sub", String(b.description).slice(0, 110)));
          var acts = el("div", "adm-bar");
          acts.appendChild(U.button("عدّل", "ghost", function () { editBook(b, b.position); }));
          acts.appendChild(U.button(b.available ? "اخفي" : "اظهر", "ghost", function () {
            client().from("books").update({ available: !b.available, updated_at: new Date().toISOString() }).eq("id", b.id).then(function (res) {
              if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
              toast(b.available ? "الكتاب اتخفي" : "الكتاب ظهر"); loadBooks();
            });
          }));
          acts.appendChild(U.button("▲", "ghost", function () { move(b, rows, -1); }));
          acts.appendChild(U.button("▼", "ghost", function () { move(b, rows, 1); }));
          acts.appendChild(U.button("امسح", "ghost", function () {
            U.confirm({ title: "مسح الكتاب؟", yesLabel: "امسح", onYes: function () {
              client().from("books").delete().eq("id", b.id).then(function (res) {
                if (res && res.error) { toast("مش اتمسح: " + res.error.message, 1); return; }
                toast("اتمسح"); loadBooks();
              });
            } });
          }));
          c.appendChild(acts);
          listWrap.appendChild(c);
        });
      }, function () { host2.textContent = "مش قادر أجيب الكتب دلوقتي."; });
    }

    function move(b, rows, dir) {
      var i = -1;
      rows.forEach(function (x, k) { if (x.id === b.id) i = k; });
      var j = i + dir;
      if (i < 0 || j < 0 || j >= rows.length) return;
      var a = rows[i], c = rows[j];
      var chain = client().from("books").update({ position: j + 1 }).eq("id", a.id);
      chain.then(function () { return client().from("books").update({ position: i + 1 }).eq("id", c.id); })
        .then(function () { loadBooks(); });
    }

    function editBook(b, pos) {
      var back = el("div", "adm-sheet-back");
      var s = el("div", "adm-sheet");
      s.appendChild(el("h3", null, b ? "تعديل كتاب" : "كتاب جديد"));
      function field(label, value, ph) {
        s.appendChild(el("label", "adm-sub", label));
        var inp = document.createElement("input");
        inp.value = value == null ? "" : value;
        inp.placeholder = ph || "";
        inp.style.cssText = "width:100%;font:inherit;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit;margin:4px 0 6px";
        s.appendChild(inp);
        return inp;
      }
      var title = field("اسم الكتاب", b && b.title);
      var desc = field("الوصف", b && b.description);
      s.appendChild(el("label", "adm-sub", "الصف"));
      var gradeSel = document.createElement("select");
      [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["all", "كل الصفوف"]].forEach(function (g) {
        var o = document.createElement("option");
        o.value = g[0]; o.textContent = g[1];
        if ((b && b.grade ? b.grade : "grade10") === g[0]) o.selected = true;
        gradeSel.appendChild(o);
      });
      gradeSel.style.cssText = "width:100%;font:inherit;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit;margin:4px 0 6px";
      s.appendChild(gradeSel);
      var price = field("السعر (رقم)", b && b.price, "175");
      var priceText = field("السعر كما يظهر للطالب", b && b.price_text, "175 جنيه");
      var cover = field("لينك صورة الغلاف (اختياري)", b && b.cover_url, "https://…");
      /* رفع الغلاف من الجهاز — نفس مسار رفع صور الموقع (bucket course-covers). */
      var coverFile = document.createElement("input");
      coverFile.type = "file"; coverFile.accept = "image/*";
      coverFile.style.cssText = "display:block;margin:0 0 10px";
      s.appendChild(coverFile);
      coverFile.addEventListener("change", function () {
        var f = coverFile.files && coverFile.files[0];
        if (!f) return;
        if (f.size > 1.5 * 1024 * 1024) { toast("الصورة كبيرة — خلّيها أقل من 1.5 ميجا", 1); coverFile.value = ""; return; }
        var path = "books/" + (String(slug.value || title.value || "book").trim().replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() || "book") + "-" + Date.now() + ".jpg";
        client().storage.from("course-covers").upload(path, f, { contentType: f.type || "image/jpeg", upsert: true }).then(function (u) {
          if (u && u.error) { toast("مش اترفعت: " + u.error.message, 1); return; }
          cover.value = client().storage.from("course-covers").getPublicUrl(path).data.publicUrl;
          toast("الغلاف اترفع — اضغط احفظ");
        });
      });
      var slug = field("المعرّف (اختياري)", b && b.slug, "term1");

      /* معرض صور الكتاب: لحد 6 صور من جوه الكتاب + الغلاف، بتتعرض كسلايدر. */
      var gallery = (b && Array.isArray(b.gallery)) ? b.gallery.slice(0, 6) : [];
      s.appendChild(el("label", "adm-sub", "صور من جوه الكتاب (لحد 6)"));
      var galWrap = el("div", "adm-bar");
      galWrap.style.cssText = "flex-wrap:wrap;gap:8px;margin:0 0 10px";
      var galInput = document.createElement("input");
      galInput.type = "file"; galInput.accept = "image/*"; galInput.multiple = true;
      function drawGal() {
        galWrap.innerHTML = "";
        gallery.forEach(function (u, i) {
          var box = el("div");
          box.style.cssText = "position:relative;width:86px;height:64px;border-radius:8px;overflow:hidden;border:1px solid var(--line)";
          var im = document.createElement("img");
          im.src = u; im.style.cssText = "width:100%;height:100%;object-fit:cover";
          box.appendChild(im);
          var x = document.createElement("button");
          x.type = "button"; x.textContent = "×";
          x.style.cssText = "position:absolute;top:2px;inset-inline-end:2px;width:20px;height:20px;border-radius:99px;border:0;background:rgba(0,0,0,.6);color:#fff;cursor:pointer";
          x.onclick = function () { gallery.splice(i, 1); drawGal(); };
          box.appendChild(x);
          galWrap.appendChild(box);
        });
        if (gallery.length < 6) galWrap.appendChild(galInput);
      }
      drawGal();
      s.appendChild(galWrap);
      galInput.addEventListener("change", function () {
        var files = [].slice.call(galInput.files || []).slice(0, 6 - gallery.length);
        if (!files.length) return;
        var base = (String(slug.value || title.value || "book").trim().replace(/[^a-z0-9_-]+/gi, "-").toLowerCase() || "book");
        Promise.all(files.map(function (f, i) {
          if (f.size > 1.5 * 1024 * 1024) { toast("صورة كبيرة — خلّيها أقل من 1.5 ميجا", 1); return Promise.resolve(null); }
          var path = "books/" + base + "-" + Date.now() + "-" + i + ".jpg";
          return client().storage.from("course-covers").upload(path, f, { contentType: f.type || "image/jpeg", upsert: true }).then(function (u) {
            if (u && u.error) return null;
            return client().storage.from("course-covers").getPublicUrl(path).data.publicUrl;
          });
        })).then(function (urls) {
          urls.filter(Boolean).forEach(function (u) { if (gallery.length < 6) gallery.push(u); });
          galInput.value = "";
          drawGal();
          toast("الصور اترفعت — اضغط احفظ");
        });
      });

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("احفظ", "", function () {
        var row = {
          title: String(title.value || "").trim(),
          description: String(desc.value || "").trim() || null,
          price: Number(price.value || 0) || 0,
          price_text: String(priceText.value || "").trim() || null,
          cover_url: String(cover.value || "").trim() || null,
          gallery: gallery.slice(0, 6),
          slug: String(slug.value || "").trim() || null,
          position: pos || 99,
          grade: gradeSel.value === "all" ? null : gradeSel.value,
          grade_label: gradeSel.value === "all" ? null : ({ grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" })[gradeSel.value],
          updated_at: new Date().toISOString()
        };
        if (!row.title) { toast("اسم الكتاب مطلوب", 1); return; }
        var q = b ? client().from("books").update(row).eq("id", b.id) : client().from("books").insert(row);
        q.then(function (res) {
          if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
          toast("اتحفظ");
          if (back.parentNode) back.parentNode.removeChild(back);
          loadBooks();
        });
      }));
      acts.appendChild(U.button("إلغاء", "ghost", function () { if (back.parentNode) back.parentNode.removeChild(back); }));
      s.appendChild(acts);
      back.appendChild(s);
      back.addEventListener("click", function (e) { if (e.target === back) back.parentNode.removeChild(back); });
      host.appendChild(back);
    }

    /* ---------- الطلبات ---------- */
    var lastOrders = [];
    function loadOrders() {
      host2.textContent = "بنجيب الطلبات…";
      client().from("book_orders")
        .select("id,order_no,user_id,book_id,qty,method,full_name,phone,governorate,address,notes,status,unit_price,total,created_at,books(title,price_text)")
        .order("created_at", { ascending: false }).limit(200)
        .then(function (r) {
          host2.innerHTML = "";
          if (r && r.error) { host2.appendChild(el("p", "adm-hint", "مش قادر أجيب الطلبات: " + r.error.message)); return; }
          lastOrders = (r && r.data) || [];
          var counts = {};
          lastOrders.forEach(function (o) { counts[o.status] = (counts[o.status] || 0) + 1; });
          var sum = el("div", "adm-bar");
          Object.keys(STATUS).forEach(function (k) {
            sum.appendChild(U.chip(STATUS[k] + " · " + (counts[k] || 0), k === "canceled" ? "off" : "info"));
          });
          host2.appendChild(sum);
          if (!lastOrders.length) { host2.appendChild(el("p", "adm-hint", "مفيش طلبات لسه.")); return; }
          lastOrders.forEach(function (o) {
            var c = el("div", "adm-card");
            var top = el("div", "adm-row");
            top.appendChild(el("b", null, o.order_no || "—"));
            var st = el("span", null, STATUS[o.status] || o.status);
            st.style.cssText = "font-size:.75rem;font-weight:700;color:#fff;background:" + (STATUS_COLOR[o.status] || "#555") + ";border-radius:999px;padding:1px 9px";
            top.appendChild(st);
            top.appendChild(U.chip((o.books && o.books.title) || "كتاب", "info"));
            c.appendChild(top);
            var line = (o.full_name || "") + " · " + (o.phone || "");
            c.appendChild(el("p", "adm-sub", line));
            c.appendChild(el("p", "adm-sub", (o.method === "delivery" ? "توصيل — " + (o.governorate || "") + " · " + (o.address || "") : "استلام من السنتر") + " · كمية " + o.qty + " · " + (o.total || 0) + " جنيه"));
            var acts = el("div", "adm-bar");
            [["confirmed", "تأكيد"], ["shipped", "شحن"], ["delivered", "اتسلّم"], ["canceled", "إلغاء"]].forEach(function (p) {
              if (o.status === p[0]) return;
              acts.appendChild(U.button(p[1], "ghost", function () { setStatus(o, p[0]); }));
            });
            c.appendChild(acts);
            host2.appendChild(c);
          });
        }, function () { host2.textContent = "مش قادر أجيب الطلبات دلوقتي."; });
    }

    function setStatus(o, st) {
      client().from("book_orders").update({ status: st, updated_at: new Date().toISOString() }).eq("id", o.id).then(function (res) {
        if (res && res.error) { toast("مش اتحفظ: " + res.error.message, 1); return; }
        toast("الطلب بقى " + STATUS[st]); loadOrders();
      });
    }

    function exportCsv() {
      if (!lastOrders.length) { toast("مفيش طلبات تتصدّر", 1); return; }
      var head = ["order_no", "date", "book", "qty", "total", "method", "name", "phone", "governorate", "address", "status"];
      var lines = [head.join(",")];
      lastOrders.forEach(function (o) {
        var row = [o.order_no, (o.created_at || "").slice(0, 19), (o.books && o.books.title) || "", o.qty, o.total, o.method, o.full_name, o.phone, o.governorate || "", (o.address || "").replace(/[\r\n]+/g, " "), o.status];
        lines.push(row.map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","));
      });
      var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "book-orders-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
      toast("اتصدّر");
    }
  };
})();
