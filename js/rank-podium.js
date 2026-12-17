/* marker: rank-only solo view */
/* Englirise: تاب «الترتيب» + عرض القسم لوحده. */
(function () {
 "use strict";
 if (window.__rankList) return;
 window.__rankList = true;
 var CSS = [
  ".rl-wrap{display:flex;flex-direction:column;gap:8px}",
  ".rl-you{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--line,var(--navy-700));border-radius:14px;background:rgba(155,176,194,.06)}",
  ".rl-you .rl-av{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:rgba(18,200,220,.14);color:var(--cyan,var(--brand-500));font-weight:800}",
  ".rl-you b{flex:1;color:var(--ink,#F2F7FB)}",
  ".rl-you .rl-pts{color:var(--cyan,var(--brand-500));font-weight:800}",
  ".rl-note{color:var(--muted,#9BB0C2);font-size:13px;margin:6px 4px 0;text-align:center}",
  "#app.ek-solo > .ctabs,#app.ek-solo > .back,#app.ek-solo > h1,#app.ek-solo > .sub,",
  "#app.ek-solo > .resume-note,#app.ek-solo > .prog,#app.ek-solo > .cont-btn,",
  "#app.ek-solo > section.card{display:none !important}",
  "@media(max-width:700px){#app .ctabs > .ctab:last-child:nth-child(odd){grid-column:1/-1}}"
 ].join("");
 function injectCss() {
  if (document.getElementById("rl-css")) return;
  var s = document.createElement("style");
  s.id = "rl-css";
  s.textContent = CSS;
  document.head.appendChild(s);
 }
 var minePromise = null;
 function myPoints() {
  if (minePromise) return minePromise;
  var sb = window.__sb;
  if (!sb || typeof sb.rpc !== "function") return Promise.resolve(null);
  minePromise = sb.rpc("my_points_balance").then(function (r) {
   if (!r || r.error || !r.data) return null;
   var n = Number(r.data.available);
   return isNaN(n) ? null : n;
  }).catch(function () { return null; });
  return minePromise;
 }
 function ownRow(points) {
  var wrap = document.createElement("div");
  wrap.className = "rl-wrap";
  var row = document.createElement("div");
  row.className = "rl-you";
  var av = document.createElement("span");
  av.className = "rl-av";
  av.textContent = "\u0625";
  var nm = document.createElement("b");
  nm.textContent = "\u0625\u0646\u062a";
  var pt = document.createElement("span");
  pt.className = "rl-pts";
  pt.textContent = points + " \u0646\u0642\u0637\u0629";
  row.append(av, nm, pt);
  var note = document.createElement("p");
  note.className = "rl-note";
  note.textContent = "\u0644\u0633\u0647 \u0645\u0641\u064a\u0634 \u0637\u0644\u0627\u0628 \u062a\u0627\u0646\u064a\u064a\u0646 \u0641\u064a \u0627\u0644\u062a\u0631\u062a\u064a\u0628.";
  wrap.append(row, note);
  return wrap;
 }
 function dropPlaceholders(pane) {
  var ph = pane.querySelectorAll("p.pane-empty");
  for (var i = 0; i < ph.length; i++) {
   var t = (ph[i].textContent || "").trim();
   if (!t || /^(\u0645\u0641\u064a\u0634 \u062d\u0627\u062c\u0629 \u0647\u0646\u0627 \u0644\u0633\u0647|\u0644\u0633\u0647 \u0645\u0641\u064a\u0634 \u0646\u062a\u0627\u0626\u062c|\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u0631\u062a\u064a\u0628)/.test(t)) ph[i].remove();
  }
 }
 function rankApply() {
  var pane = document.getElementById("pane-rank");
  if (!pane) return;
  var dyn = pane.querySelector(".pane-dyn") || pane;
  if (dyn.querySelector("ol.rank-list")) {
   var big = dyn.querySelector(".ek-empty");
   if (big) big.remove();
   dropPlaceholders(pane);
   return;
  }
  if (dyn.querySelector(".rl-wrap")) { dropPlaceholders(pane); return; }
  var card = dyn.querySelector(".ek-empty");
  var ph = pane.querySelector("p.pane-empty");
  if (!card && !ph) return;
  if (dyn.getAttribute("data-rl-busy") === "1") return;
  dyn.setAttribute("data-rl-busy", "1");
  myPoints().then(function (points) {
   dyn.removeAttribute("data-rl-busy");
   if (points === null) return;
   var wrap = ownRow(points);
   if (card && card.parentNode) card.replaceWith(wrap);
   else if (ph && ph.parentNode) ph.replaceWith(wrap);
   else dyn.appendChild(wrap);
   dropPlaceholders(pane);
  });
 }
 function sectionKey() {
  var m = /^#tab-([a-z]+)$/.exec(location.hash || "");
  return m ? m[1] : null;
 }
 function dropRankTile() {
  var b = document.getElementById("tab-rank");
  if (b && b.classList.contains("ctab") && b.parentNode) b.remove();
 }
 function soloApply() {
  var app = document.getElementById("app");
  if (!app) return;
  var k = sectionKey();
  app.classList.toggle("ek-solo", k === "rank");
 }
 function boot() {
  injectCss();
  dropRankTile();
  soloApply();
  rankApply();
  window.addEventListener("hashchange", function () { soloApply(); rankApply(); });
  var obs = new MutationObserver(function () { dropRankTile(); rankApply(); });
  obs.observe(document.body, { childList: true, subtree: true });
 }
 if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
 else boot();
})();
