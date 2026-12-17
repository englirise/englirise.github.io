(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph,t){var i=h("input",{placeholder:ph,type:t||"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:ph,maxlength:String(max)});i.style.cssText="width:100%;min-height:70px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function sel(){var s=h("select");s.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";return s;}
function opt(s,v,t){s.appendChild(h("option",{value:v,text:t}));}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
var GR=[["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]];
function gsel(){var s=sel();GR.forEach(function(g){opt(s,g[0],g[1]);});return s;}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":"none");
  var box=document.getElementById("extras6-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode!=="admin")return;
  box=h("div");box.id="extras6-box";box.setAttribute("data-mode",mode);ap.appendChild(box);adminUI(box);
 });
}
/* كان بيشتغل كل ٢.٥ ثانية للأبد: كل تِك بيسأل الجلسة ويعيد بناء الكروت لو
   اختفت، فمع أي إعادة رسم للصفحة بيدخل في حلقة بناء/قراءة. بقى بيحترم إن التاب
   مخفي، وبيفصل بعد أول ٤٠ تِك، والفاصل ٨ ثواني. */
/* Was setInterval(start, 8000): forty rounds of "has the dashboard appeared yet",
   i.e. eight minutes of polling on every visit. The dashboard appearing is a DOM
   change, so watch for it, and re-check once when the tab comes back or after a
   sign-in. start() returns early while the dashboard is not there. */
(function () {
  var t = null, done = false;
  function later() {
    if (done) return;
    if (t) clearTimeout(t);
    t = setTimeout(function () {
      t = null;
      start();
      var d = document.getElementById("student-dashboard");
      if (d && !d.hidden) done = true;
    }, 300);
  }
  if (window.MutationObserver) {
    new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { done = false; later(); } });
  window.addEventListener("load", later);
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { done = false; later(); });
  }
})();
function adminUI(box){
 var names={};db.from("profiles").select("id,full_name").limit(2000).then(function(r){(r.data||[]).forEach(function(p){names[p.id]=p.full_name||"";});});
 // 2) past papers entry
 var pc=card("📚 بنك السنين السابقة (إدخال)");box.appendChild(pc);pc.appendChild(h("p",{text:"اكتب الأسئلة بنفسك أو من مصدر مسموح لك تستخدمه. مفيش نسخ تلقائي."}));
 var pg=gsel(),py=inp("السنة (مثلاً 2024)","number"),pu=sel(),pq=ta("السؤال",1200),po=[0,1,2,3].map(function(i){return inp("اختيار "+(i+1));}),pk=sel(),pn=inp("ملاحظة المصدر (اختياري)"),pm=h("p"),pl=h("div");
 opt(pu,"","كل الوحدات");for(var i=1;i<=6;i++)opt(pu,String(i),"وحدة "+i);for(var j=0;j<4;j++)opt(pk,String(j),"الإجابة الصح: "+(j+1));
 [pg,py,pu,pq].concat(po).concat([pk,pn]).forEach(function(e){pc.appendChild(e);});
 function loadP(){pl.textContent="";db.from("past_papers").select("id,grade,year,unit,question").order("created_at",{ascending:false}).limit(25).then(function(r){(r.data||[]).forEach(function(x){var p=h("p",{text:x.year+" · "+x.grade+(x.unit?" · وحدة "+x.unit:"")+" — "+x.question.slice(0,70)+" "});p.appendChild(btn("حذف",function(){db.from("past_papers").delete().eq("id",x.id).then(loadP);}));pl.appendChild(p);});});}
 pc.appendChild(btn("إضافة سؤال",function(){var os=po.map(function(i){return i.value.trim();}).filter(Boolean);var y=Number(py.value),k=Number(pk.value);if(!pq.value.trim()||os.length<2||!y){msg(pm,"اكتب السؤال والسنة واختيارين على الأقل",1);return;}if(!po[k].value.trim()){msg(pm,"الإجابة الصح لازم تكون اختيار مكتوب",1);return;}
  var idx=po.map(function(i){return i.value.trim();});var correctText=idx[k];var o={grade:pg.value,year:y,question:pq.value.trim(),options:os,correct_index:os.indexOf(correctText),source_note:pn.value.trim()||null};if(pu.value)o.unit=Number(pu.value);
  db.from("past_papers").insert(o).then(function(r){if(r.error){msg(pm,r.error.message,1);return;}pq.value="";po.forEach(function(i){i.value="";});msg(pm,"تمت الإضافة");loadP();});}));pc.appendChild(pm);pc.appendChild(pl);loadP();
 // 4) tips
 var tc=card("💡 الأخطاء الشائعة لكل درس");box.appendChild(tc);var ts=sel(),tb=ta("الخطأ الشائع وتصحيحه",1000),tm=h("p"),tl=h("div");tc.appendChild(ts);tc.appendChild(tb);
 db.from("lessons").select("id,title").order("title").limit(500).then(function(r){(r.data||[]).forEach(function(l){opt(ts,l.id,l.title);});loadT();});
 function loadT(){tl.textContent="";if(!ts.value)return;db.from("lesson_tips").select("id,body").eq("lesson_id",ts.value).order("created_at").then(function(r){(r.data||[]).forEach(function(x){var p=h("p",{text:"• "+x.body+" "});p.appendChild(btn("حذف",function(){db.from("lesson_tips").delete().eq("id",x.id).then(loadT);}));tl.appendChild(p);});});}
 ts.addEventListener("change",loadT);
 tc.appendChild(btn("إضافة ملاحظة",function(){if(!ts.value||!tb.value.trim())return;db.from("lesson_tips").insert({lesson_id:ts.value,body:tb.value.trim()}).then(function(r){if(r.error)msg(tm,r.error.message,1);else{tb.value="";msg(tm,"تمت الإضافة");loadT();}});}));tc.appendChild(tm);tc.appendChild(tl);
 // 7) writing prompts
 var wc=card("✍️ موضوع الكتابة الأسبوعي");box.appendChild(wc);var wg=gsel(),wt=ta("موضوع الأسبوع (مثلاً: Write about your weekend)",500),wm=h("p");wc.appendChild(wg);wc.appendChild(wt);
 wc.appendChild(btn("نشر الموضوع",function(){if(!wt.value.trim())return;db.from("writing_prompts").insert({grade:wg.value,prompt:wt.value.trim()}).then(function(r){if(r.error)msg(wm,r.error.message,1);else{wt.value="";msg(wm,"تم النشر (مفيش إشعار بيتبعت)");}});}));wc.appendChild(wm);
 // 8) room moderation
 var rc=card("👥 مراقبة غرفة المذاكرة");box.appendChild(rc);var rl=h("div"),rm=h("p");
 function loadR(){rl.textContent="";Promise.all([db.from("study_room_reports").select("post_id").limit(500),db.from("study_room_posts").select("id,grade,user_id,body,created_at").order("created_at",{ascending:false}).limit(40)]).then(function(a){var rep={};(a[0].data||[]).forEach(function(x){rep[x.post_id]=(rep[x.post_id]||0)+1;});var d=(a[1].data||[]).sort(function(x,y){return(rep[y.id]||0)-(rep[x.id]||0);});if(!d.length)rl.textContent="مفيش رسائل.";d.forEach(function(x){var p=h("p",{text:(rep[x.id]?"🚩"+rep[x.id]+" ":"")+(names[x.user_id]||"طالب")+" ("+x.grade+"): "+x.body+" "});p.appendChild(btn("احذف",function(){db.from("study_room_posts").delete().eq("id",x.id).then(loadR);}));rl.appendChild(p);});});}
 rc.appendChild(btn("تحديث",loadR));rc.appendChild(rm);rc.appendChild(rl);loadR();
 // 17) tickets inbox
 var kc=card("🎫 تذاكر الطلاب");box.appendChild(kc);var kf=sel(),kl=h("div");opt(kf,"open","المفتوحة");opt(kf,"solved","اللي اتحلت");kc.appendChild(kf);kc.appendChild(kl);
 function loadK(){kl.textContent="";db.from("tickets").select("id,user_id,subject,status,created_at").eq("status",kf.value).order("created_at",{ascending:false}).limit(40).then(function(r){var d=r.data||[];if(!d.length)kl.textContent="مفيش تذاكر.";d.forEach(function(x){var w=h("div");w.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";var hd=h("p",{text:(names[x.user_id]||"طالب")+" — "+x.subject});hd.style.cursor="pointer";var th=h("div");w.appendChild(hd);w.appendChild(th);var o=false;
   hd.addEventListener("click",function(){o=!o;th.textContent="";if(!o)return;if(window.__egMarkTicketReadAdmin)window.__egMarkTicketReadAdmin(x.id);db.from("ticket_messages").select("sender,body").eq("ticket_id",x.id).order("created_at").then(function(m){(m.data||[]).forEach(function(y){th.appendChild(h("p",{text:(y.sender==="teacher"?"أنا: ":"الطالب: ")+(window.__egCleanBody?window.__egCleanBody(y.body):String(y.body||"").replace(/#L:[0-9a-f-]{36}\s*/gi,"").trim())}));});
    var ri=ta("ردك",2000),mm=h("p");th.appendChild(ri);th.appendChild(btn("رد",function(){if(!ri.value.trim())return;db.from("ticket_messages").insert({ticket_id:x.id,sender:"teacher",body:ri.value.trim()}).then(function(z){z.error?msg(mm,z.error.message,1):(o=false,hd.click());});}));
    th.appendChild(btn(x.status==="open"?"اتحلت ✅":"إعادة فتح",function(){db.from("tickets").update({status:x.status==="open"?"solved":"open",updated_at:new Date().toISOString()}).eq("id",x.id).then(loadK);}));th.appendChild(mm);});});kl.appendChild(w);});});}
 kf.addEventListener("change",loadK);loadK();
}
})();
