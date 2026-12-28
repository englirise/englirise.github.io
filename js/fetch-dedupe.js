/* Englirise — دمج وتجميع النداءات المتكررة (2026-12-29).
   1) site_images + دوال قراءة محددة: النداء الجاري المتطابق واحد (٣ ثواني).
   2) read_bundle_rpcs: الشاشة كانت بتنده ٥ مرات بأسماء مختلفة في نفس اللحظة.
      هنا بنجمع الأسماء المطلوبة في نافذة ٤٠ مللي ثانية وبنعمل نداء واحد،
      وبعدها بنرجّع لكل طالب نتيجته هو بس. لو النداء المدموج فشل، كل طلب
      بيتكرر لوحده زي الأول. الدوال اللي بتكتب مش بتتلمس خالص. */
(function () {
  if (window.__engFetchDedupe2) return;
  window.__engFetchDedupe2 = 1;
  var orig = window.fetch;
  if (typeof orig !== "function") return;
  var live = {};
  var READ_RPC = /\/rest\/v1\/rpc\/(read_bundle|my_month_access|public_pricing|public_counts|course_outline|monthly_board|student_month_board|review_due|top_wrong_questions|room_feed|am_assistant)$/;
  var BATCH_RPC = /\/rest\/v1\/rpc\/read_bundle_rpcs$/;

  var q = [], timer = null;
  function urlOf(input) {
    try { return typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { return ""; }
  }
  function flush() {
    timer = null;
    var items = q; q = [];
    if (!items.length) return;
    var names = [];
    items.forEach(function (it) { it.names.forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); }); });
    var again = function (it) { return orig.call(window, it.url, it.init); };
    orig.call(window, items[0].url, {
      method: "POST",
      headers: items[0].headers,
      body: JSON.stringify({ p_names: names })
    }).then(function (r) {
      if (!r || !r.ok) { items.forEach(function (it) { it.resolve(again(it)); }); return; }
      return r.json().then(function (all) {
        items.forEach(function (it) {
          var sub = {};
          it.names.forEach(function (n) { if (all && Object.prototype.hasOwnProperty.call(all, n)) sub[n] = all[n]; });
          it.resolve(new Response(JSON.stringify(sub), { status: 200, headers: { "Content-Type": "application/json" } }));
        });
      });
    }).catch(function () {
      items.forEach(function (it) { it.resolve(again(it)); });
    });
  }

  function keyOf(url, init) {
    if (/\/rest\/v1\/site_images(\?|$)/.test(url)) return "si|" + url;
    if (READ_RPC.test(url)) return "rpc|" + url + "|" + ((init && init.body) || "");
    return null;
  }
  window.fetch = function (input, init) {
    var url = urlOf(input);
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "POST") return orig.apply(this, arguments);

    if (BATCH_RPC.test(url) && method === "POST") {
      var names = [];
      try { names = (JSON.parse((init && init.body) || "{}").p_names) || []; } catch (e) { names = []; }
      if (!names.length) return orig.apply(this, arguments);
      var headers = (init && init.headers) || {};
      return new Promise(function (resolve) {
        q.push({ url: url, init: init, headers: headers, names: names, resolve: resolve });
        if (!timer) timer = setTimeout(flush, 40);
      });
    }

    var key = keyOf(url, init);
    if (!key) return orig.apply(this, arguments);
    if (live[key]) return live[key].then(function (r) { return r.clone(); });
    var p = orig.apply(this, arguments).then(function (r) {
      if (!r || !r.ok) { delete live[key]; return r; }
      setTimeout(function () { delete live[key]; }, 3000);
      return r;
    }, function (e) { delete live[key]; throw e; });
    live[key] = p;
    return p.then(function (r) { return r.clone(); });
  };
})();
