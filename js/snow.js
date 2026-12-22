/* تلج خفيف على الصفحة الرئيسية بس (index.html) — ندفة سداسية ❄ مش نقطة.
   - كانفس واحد + سبرايت (canvas أوف-سكرين) لكل مقاس، فالرسم بقى drawImage
     واحدة لكل ندفة بدل ما نرسم ٦ أذرع كل فريم.
   - 52 ندفة على الكمبيوتر و32 على الموبايل.
   - بيحترم prefers-reduced-motion: لو المستخدم طالب تقليل الحركة، مفيش أي تلج.
   - بيقف لما التاب مش ظاهر وبيشتغل تاني لما يرجع.
   - pointer-events:none، فمش بيعترض أي كليك أو سكرول.
   - position:fixed → مفيش أي إزاحة في التخطيط (CLS)، وبيتحمّل بعد load.
   - الألوان بتتبدّل مع الوضع (فاتح/داكن) عن طريق مراقبة data-theme. */
(function () {
  "use strict";
  if (window.__engSnow) return;
  window.__engSnow = true;

  var mq = null;
  try { mq = window.matchMedia("(prefers-reduced-motion: reduce)"); } catch (e) { mq = null; }
  if (mq && mq.matches) return;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function build() {
    var w = window.innerWidth || 360;
    var h = window.innerHeight || 640;
    var small = w < 720;
    var dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);

    var cv = document.createElement("canvas");
    cv.id = "eng-snow";
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:3;opacity:0;transition:opacity .35s ease";
    (document.body || document.documentElement).appendChild(cv);

    var ctx = cv.getContext("2d", { alpha: true });
    if (!ctx) { cv.remove(); return; }

    /* ---- سبرايت النجمة السداسية ----------------------------------------
       بنرسمها مرة واحدة لكل مقاس (بمضاعف البكسل) وبعدها بنعمل drawImage
       لكل ندفة. ٦ أذرع + شرطتين صغيرين على كل ذراع. */
    var sprites = {};
    function isLight() {
      try { return document.documentElement.getAttribute("data-theme") === "light"; } catch (e) { return false; }
    }
    function spriteFor(rCss) {
      var key = Math.round(rCss * 2) / 2 + (isLight() ? "|l" : "|d");
      if (sprites[key]) return sprites[key];
      var r = Math.round(rCss * 2) / 2;
      var pad = 1.5;
      var side = Math.ceil((r + pad) * 2 * dpr);
      var c = document.createElement("canvas");
      c.width = side; c.height = side;
      var g = c.getContext("2d");
      g.scale(dpr, dpr);
      g.translate(r + pad, r + pad);
      var light = isLight();
      /* الفاتح: أزرق رمادي واضح + هالة بيضا خفيفة. الداكن: أبيض + هالة باهتة. */
      g.strokeStyle = light ? "rgba(96,130,158,1)" : "rgba(255,255,255,0.96)";
      g.lineWidth = Math.max(1, r * 0.3);
      g.lineCap = "round";
      g.lineJoin = "round";
      g.shadowColor = light ? "rgba(255,255,255,0.9)" : "rgba(190,225,255,0.55)";
      g.shadowBlur = light ? 1.6 : 2.4;

      function arm(ang) {
        var ex = Math.cos(ang) * r, ey = Math.sin(ang) * r;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(ex, ey); g.stroke();
        [0.52, 0.78].forEach(function (at) {
          var bx = ex * at, by = ey * at;
          var len = r * 0.38;
          [0.6, -0.6].forEach(function (spread) {
            var a2 = ang + spread;
            g.beginPath(); g.moveTo(bx, by);
            g.lineTo(bx + Math.cos(a2) * len, by + Math.sin(a2) * len);
            g.stroke();
          });
        });
      }
      for (var i = 0; i < 6; i++) arm(i * Math.PI / 3);
      g.beginPath(); g.arc(0, 0, Math.max(0.5, r * 0.18), 0, 6.2832); g.fillStyle = g.strokeStyle; g.fill();

      var spr = { canvas: c, size: (r + pad) * 2 };
      sprites[key] = spr;
      return spr;
    }

    var flakes = [];
    var count = small ? 32 : 52;

    function make(top) {
      return {
        x: rand(0, w),
        y: top ? rand(-h * 0.4, -6) : rand(-h, h),
        r: rand(small ? 2.2 : 2.6, small ? 3.9 : 4.8),
        vy: rand(16, small ? 40 : 55),
        sway: rand(6, small ? 14 : 22),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.35, 0.9),
        spin: rand(-0.5, 0.5),
        rot: rand(0, Math.PI * 2),
        alpha: rand(0.6, 0.95)
      };
    }
    for (var i = 0; i < count; i++) flakes.push(make(false));

    function size() {
      w = window.innerWidth || 360;
      h = window.innerHeight || 640;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();

    var raf = 0, last = 0, t = 0;

    function frame(now) {
      raf = 0;
      if (!last) last = now;
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt;
        f.x += Math.sin(t * f.speed + f.phase) * f.sway * dt;
        f.rot += f.spin * dt;
        if (f.y - f.r * 2 > h) { flakes[i] = make(true); continue; }
        if (f.x < -14) f.x = w + 10; else if (f.x > w + 14) f.x = -10;

        var spr = spriteFor(f.r);
        var s = spr.size;
        ctx.globalAlpha = f.alpha;
        if (f.spin) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(spr.canvas, -s / 2, -s / 2, s, s);
          ctx.restore();
        } else {
          ctx.drawImage(spr.canvas, f.x - s / 2, f.y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
      raf = window.requestAnimationFrame(frame);
    }

    function play() {
      if (raf || document.hidden) return;
      last = 0;
      raf = window.requestAnimationFrame(frame);
    }
    function pause() {
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) pause(); else play();
    });

    var rt = 0;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () { size(); }, 250);
    }, { passive: true });

    /* تبديل الوضع بيغيّر ألوان الندف: بنمسح السبرايتات عشان تترسم بالألوان الجديدة. */
    try {
      var mo = new MutationObserver(function () { sprites = {}; });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    } catch (e) {}

    /* fade-in قصير أول ما أول فريم يترسم: ما بيظهرش فجأة ومش بيأثر على أول رسم للصفحة. */
    function fadeIn() {
      window.requestAnimationFrame(function () { cv.style.opacity = "0.9"; });
    }

    if (mq && mq.addEventListener) {
      mq.addEventListener("change", function (e) {
        if (e.matches) { pause(); cv.style.display = "none"; }
        else { cv.style.display = ""; play(); }
      });
    }

    play();
    fadeIn();

    /* لو المفتاح اتقفل والإعدادات رجعت «مقفول» بعد ما التلج بدأ: نقف ونشيله. */
    window.addEventListener("eng-snow-off", function () {
      pause();
      if (cv.parentNode) cv.parentNode.removeChild(cv);
    });
  }

  /* أول لحظة فاضية بعد ما الصفحة تبقى جاهزة (بحد أقصى 100ms) — مش بعد load + 600ms: مش بيزاحم أول رسم ولا تحميل الصفحة. */
  function boot() {
    if (window.requestIdleCallback) window.requestIdleCallback(build, { timeout: 100 });
    else setTimeout(build, 0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
