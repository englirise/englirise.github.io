/* لعبة التوصيل (الشكل الجديد — كريم 26 ديسمبر 2026)
   مكوّن واحد بيستخدمه كارت المفردات في الصفحات اللي فيها js/layers.js و js/extras2.js.
   الشكل: شريط تقدم رفيع + ✕ في آخر الشريط، عنوان في النص، عمودين كروت داكنة،
   إطار للكارت المختار، أخضر للزوج الصح، أحمر بيرجع لوحده للغلط، شارة «على التوالي»،
   وزرار «متابعة» في الآخر. الـCSS كله في css/styles.css تحت تعليق «لعبة التوصيل». */
(function () {
  function arDigits(n) {
    return String(n).replace(/[0-9]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'[+x]; });
  }
  function shuffle(a) {
    var b = a.slice();
    for (var k = b.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = b[k]; b[k] = b[j]; b[j] = t;
    }
    return b;
  }
  /* ترتيب عشوائي مستقل للعمود الإنجليزي، وبيتعاد لو طلع أي صف متطابق بالغلط
     (الطالب لازم يدوّر، مش يلاقي الزوج قصاد عينه). وبيتعمل من أول وجديد في كل
     مرة اللعبة تفتح. */
  function shuffleNoAlign(n) {
    for (var t = 0; t < 50; t++) {
      var order = shuffle(Array.from({ length: n }, function (_, i) { return i; }));
      var bad = false;
      for (var k = 0; k < n; k++) { if (order[k] === k) { bad = true; break; } }
      if (!bad) return order;
    }
    var rot = [];
    for (var i = 0; i < n; i++) rot.push((i + 1) % n);
    return rot;
  }

  function engMatch(pairs, label, onDone, key) {
    var wrap = document.createElement('div'); wrap.className = 'lsm';
    var top = document.createElement('div'); top.className = 'lsm-top';
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'lsm-x'; x.setAttribute('aria-label', 'اقفل التمرين'); x.textContent = '✕';
    var prog = document.createElement('div'); prog.className = 'lsm-prog';
    var fill = document.createElement('i'); prog.appendChild(fill);
    top.append(x, prog);
    var streak = document.createElement('span'); streak.className = 'lsm-streak'; streak.hidden = true;
    var title = document.createElement('p'); title.className = 'lsm-title'; title.textContent = 'اضغط على الأزواج المتطابقة';
    var box = document.createElement('div'); box.className = 'lsm-grid';
    var colL = document.createElement('div'); colL.className = 'lsm-col';
    var colR = document.createElement('div'); colR.className = 'lsm-col';
    var st = document.createElement('p'); st.className = 'lsm-live'; st.setAttribute('aria-live', 'polite');
    var doneMsg = document.createElement('p'); doneMsg.className = 'lsm-done'; doneMsg.textContent = 'أحسنت عملًا!'; doneMsg.hidden = true;
    var go = document.createElement('button'); go.type = 'button'; go.className = 'lsm-go'; go.textContent = 'متابعة'; go.hidden = true;

    var selL = null, selR = null, done = 0, run = 0;
    function paint() {
      var pct = pairs.length ? (done / pairs.length) * 100 : 0;
      fill.style.width = pct + '%';
      st.textContent = (label ? label + ': ' : '') + 'وصّلت ' + arDigits(done) + ' من ' + arDigits(pairs.length);
      if (run >= 1) { streak.hidden = false; streak.textContent = arDigits(run) + ' على التوالي'; }
      else { streak.hidden = true; }
      if (done === pairs.length) {
        doneMsg.hidden = false; go.hidden = false;
        try { go.focus({ preventScroll: true }); } catch (e) {}
        if (onDone) onDone();
      }
    }
    function mk(text, idx, side) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lsm-card'; b.dataset.i = String(idx); b.dataset.side = side; b.dir = 'ltr';
      b.textContent = text;
      b.addEventListener('click', function () {
        if (b.disabled || b.classList.contains('ok')) return;
        if (side === 'l') { if (selL && selL !== b) selL.classList.remove('sel'); selL = b; }
        else { if (selR && selR !== b) selR.classList.remove('sel'); selR = b; }
        b.classList.add('sel');
        if (!selL || !selR) return;
        var a = selL, c = selR; selL = null; selR = null;
        if (a.dataset.i === c.dataset.i) {
          a.classList.remove('sel'); c.classList.remove('sel');
          a.classList.add('ok'); c.classList.add('ok');
          a.disabled = true; c.disabled = true;
          done++; run++;
          if (key && window.lsAnsGet && window.lsAnsSet) {
            var got = window.lsAnsGet(key) || [];
            if (got.indexOf(a.dataset.i) < 0) { got.push(a.dataset.i); window.lsAnsSet(key, got); }
          }
          paint();
        } else {
          run = 0;
          a.classList.add('bad'); c.classList.add('bad');
          paint();
          setTimeout(function () { a.classList.remove('bad', 'sel'); c.classList.remove('bad', 'sel'); }, 620);
        }
      });
      return b;
    }
    shuffle(pairs.map(function (p, i) { return i; })).forEach(function (i) { colL.appendChild(mk(pairs[i][0], i, 'l')); });
    shuffleNoAlign(pairs.length).forEach(function (i) { colR.appendChild(mk(pairs[i][1], i, 'r')); });
    box.append(colL, colR);
    x.addEventListener('click', function () {
      wrap.dispatchEvent(new CustomEvent('lsm-close', { bubbles: true }));
      wrap.classList.toggle('is-min');
    });
    wrap.append(top, streak, title, box, st, doneMsg, go);
    if (key && window.lsAnsGet) {
      var saved = window.lsAnsGet(key) || [];
      saved.forEach(function (idx) {
        Array.prototype.forEach.call(box.querySelectorAll('.lsm-card'), function (b) {
          if (b.dataset.i === String(idx) && !b.disabled) { b.classList.add('ok'); b.disabled = true; done++; }
        });
      });
    }
    paint();
    return wrap;
  }
  window.engMatch = engMatch;
  window.engShuffleNoAlign = shuffleNoAlign;
})();
