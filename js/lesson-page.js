/* صفحة الدرس المستقلة: بتقرا الدرس من قاعدة البيانات وترسمه في صفحة كاملة
   (مش مودال). الفيديو بييجي من RPC محمي، والملفات من lesson_files، والامتحان
   بيفتح في المنصة. زرار التحميل أوفلاين موجود جوه الصفحة. */
(function () {
  var K = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var SB = "https://muylazfwejossqxfxgis.supabase.co";
  var app = document.getElementById("lp-body");

  function token() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return (s && s.access_token) || "";
    } catch (e) { return ""; }
  }
  function rest(path, tok) {
    return fetch(SB + "/rest/v1/" + path, {
      cache: "no-store",
      headers: { apikey: K, Authorization: "Bearer " + (tok || K) }
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function rpc(fn, body, tok) {
    return fetch(SB + "/rest/v1/rpc/" + fn, {
      method: "POST", cache: "no-store",
      headers: { apikey: K, Authorization: "Bearer " + (tok || K), "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function ytId(v) {
    var s = String(v || "");
    var m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(s) ? s : null);
  }

  function head(title, chips) {
    var wrap = el("div", "lp-head");
    wrap.appendChild(el("h1", "", title));
    if (chips && chips.length) {
      var box = el("div", "lp-chips");
      chips.forEach(function (c) { if (c) box.appendChild(el("span", "", c)); });
      wrap.appendChild(box);
    }
    return wrap;
  }
  function card(children) {
    var c = el("section", "lp-card");
    children.forEach(function (x) { if (x) c.appendChild(x); });
    return c;
  }

  function render(d, files, video) {
    app.textContent = "";
    var chips = [];
    if (d.unit) chips.push("وحدة " + d.unit);
    chips.push("درس " + (d.position || ""));
    app.appendChild(head(d.title || "درس", chips));

    if (video) {
      var vid = ytId(video);
      if (vid) {
        /* الفيديو كان بيتحمّل مع الصفحة نفسها: إطار يوتيوب كامل بيتفتح قبل ما
           الطالب يضغط حاجة، وده كان بيقفل الـmain thread في المتصفح وبطّأ
           الصفحة على الموبايل. دلوقتي الصفحة بتعرض صورة الفيديو وزرار،
           والإطار بيتحمّل بس لما الطالب يدوس. */
        var box = el("div", "lp-video");
        var play = el("button", "lp-play");
        play.appendChild(el("span", "", "▶ شغّل فيديو الدرس"));
        play.type = "button";
        play.style.backgroundImage = "url(https://i.ytimg.com/vi/" + vid + "/hqdefault.jpg)";
        play.addEventListener("click", function () {
          var f = document.createElement("iframe");
          f.src = "https://www.youtube-nocookie.com/embed/" + vid + "?rel=0&playsinline=1&autoplay=1";
          f.title = d.title || "فيديو الدرس";
          f.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture");
          f.setAttribute("allowfullscreen", "");
          box.textContent = "";
          box.appendChild(f);
        });
        box.appendChild(play);
        app.appendChild(box);
      }
    }

    if (d.content) {
      var body = el("div", "lp-content");
      body.innerHTML = d.content;
      app.appendChild(card([body]));
    }

    if (files && files.length) {
      var list = el("div", "lp-files");
      files.forEach(function (f) {
        var a = el("a", "lp-file");
        a.href = f.url; a.target = "_blank"; a.rel = "noopener";
        a.appendChild(el("span", "lp-file-ico", "📄"));
        a.appendChild(el("b", "", f.title || "ملف الدرس"));
        list.appendChild(a);
      });
      app.appendChild(card([el("h2", "lp-h", "ملفات الدرس"), list]));
    }

    var acts = el("div", "lp-actions");
    var q = el("a", "lp-btn", "حل تمارين الدرس");
    q.href = "course.html#lesson-" + d.id;
    acts.appendChild(q);
    app.appendChild(acts);
  }

  function gate() {
    app.textContent = "";
    app.appendChild(head("الدرس ده بعد تسجيل الدخول", []));
    var c = card([el("p", "lp-note", "سجّل دخولك بحساب الطالب عشان تفتح الدرس كامل بفيديوهاته وملفاته وامتحانه.")]);
    var a = el("a", "lp-btn", "دخول الطالب");
    a.href = "login.html";
    c.appendChild(a);
    app.appendChild(c);
  }

  function boot() {
    var id = new URLSearchParams(location.search).get("id");
    if (!id) { gate(); return; }
    var tok = token();
    rest("lessons?select=id,course_id,title,content,position,unit&id=eq." + encodeURIComponent(id), tok)
      .then(function (rows) {
        var d = rows && rows[0];
        if (!d) { gate(); return; }
        return Promise.all([
          rest("lesson_files?select=id,title,url,position&lesson_id=eq." + encodeURIComponent(id) + "&order=position", tok),
          tok ? rpc("lesson_video", { p_lesson: d.id }, tok) : Promise.resolve(null)
        ]).then(function (r) { render(d, r[0], r[1]); });
      })
      .catch(function () { gate(); });
  }
  document.addEventListener("DOMContentLoaded", boot);
})();
