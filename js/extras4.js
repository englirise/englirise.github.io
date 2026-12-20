(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph,t){var i=h("input",{placeholder:ph,type:t||"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:ph,maxlength:String(max)});i.style.cssText="width:100%;min-height:80px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function sel(){var s=h("select");s.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";return s;}
function opt(s,v,t){s.appendChild(h("option",{value:v,text:t}));}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function fetchAll(table,cols){return db.from(table).select(cols).limit(5000).then(function(r){return r.data||[];});}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":"none");
  var box=document.getElementById("extras4-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode!=="admin")return;
  box=h("div");box.id="extras4-box";box.setAttribute("data-mode",mode);ap.appendChild(box);adminUI(box);
 });
}
/* كان بيشتغل كل 2.5 ثانية للأبد: كل تِك بيسأل الجلسة ويعيد بناء الكروت لو
   اختفت، فمع أي إعادة رسم للصفحة بيدخل في حلقة بناء/قراءة. بقى بيحترم إن التاب
   مخفي، وبيفصل بعد أول 40 تِك، والفاصل 8 ثواني. */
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
 var names={};var namesP=db.from("profiles").select("id,full_name,grade").limit(1000).then(function(r){(r.data||[]).forEach(function(p){names[p.id]=p.full_name||p.id.slice(0,8);});});
 // 12) declining students
 var dc=card("📉 طلاب مستواهم نازل (آخر 7 أيام مقابل اللي قبلها)");box.appendChild(dc);var dl=h("div");dc.appendChild(dl);
 Promise.all([fetchAll("lesson_progress","user_id,completed_at"),fetchAll("exam_results","user_id,created_at"),fetchAll("study_sessions","user_id,created_at"),db.from("profiles").select("id,full_name,grade").limit(1000)]).then(function(a){
  var now=Date.now(),d7=7*864e5,cnt={};function add(u,t){var age=now-Date.parse(t);if(!(age>=0&&age<2*d7))return;var c=cnt[u]=cnt[u]||{n:0,p:0};if(age<d7)c.n++;else c.p++;}
  a[0].forEach(function(x){add(x.user_id,x.completed_at);});a[1].forEach(function(x){add(x.user_id,x.created_at);});a[2].forEach(function(x){add(x.user_id,x.created_at);});
  var rows=(a[3].data||[]).filter(function(p){return p.grade;}).map(function(p){var c=cnt[p.id]||{n:0,p:0};return{p:p,n:c.n,pv:c.p};}).filter(function(x){return x.pv>0&&x.n<x.pv/2;}).sort(function(x,y){return(y.pv-y.n)-(x.pv-x.n);});
  if(!rows.length){dl.textContent="مفيش حد مستواه نازل حالياً 👍";return;}
  rows.forEach(function(x){dl.appendChild(h("p",{text:"⚠️ "+(x.p.full_name||"طالب")+": نشاط "+x.n+" بعد ما كان "+x.pv}));});});
 // 14) difficulty analysis
 var yc=card("🎯 تحليل صعوبة الأسئلة");box.appendChild(yc);var yl=h("div");yc.appendChild(yl);
 Promise.all([fetchAll("exam_attempt_answers","question_id,is_correct"),fetchAll("exam_questions","id,question,difficulty")]).then(function(a){
  var st={};a[0].forEach(function(x){var s=st[x.question_id]=st[x.question_id]||{n:0,w:0};s.n++;if(!x.is_correct)s.w++;});
  var rows=a[1].filter(function(q){return st[q.id]&&st[q.id].n>=1;}).map(function(q){return{q:q,n:st[q.id].n,r:Math.round(100*st[q.id].w/st[q.id].n)};}).sort(function(x,y){return y.r-x.r;});
  if(!rows.length){yl.textContent="مفيش إجابات كفاية لسه.";return;}
  yl.appendChild(h("p",{text:"أصعب سؤال: "+rows[0].q.question.slice(0,120)+" ("+rows[0].r+"% غلط من "+rows[0].n+")"}));
  rows.slice(0,10).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";d.appendChild(h("p",{text:x.r+"% غلط ("+x.n+") — "+x.q.question.slice(0,100)}));var s=sel();[["","بدون تصنيف"],["easy","سهل"],["medium","متوسط"],["hard","صعب"]].forEach(function(o){opt(s,o[0],o[1]);});s.value=x.q.difficulty||"";var m=h("span");s.addEventListener("change",function(){db.from("exam_questions").update({difficulty:s.value||null}).eq("id",x.q.id).then(function(r){r.error?msg(m,r.error.message,1):msg(m,"تم");});});d.appendChild(s);d.appendChild(m);if(x.r>=60&&x.q.difficulty==="easy")d.appendChild(h("p",{text:"⚠️ مصنف سهل لكن أغلب الطلاب غلطوا فيه"}));yl.appendChild(d);});});
 // 6) link question -> lesson
 var kc=card("🧭 ربط سؤال بدرس المراجعة");box.appendChild(kc);var qs=sel(),ls=sel(),km=h("p"),kl=h("div");var qt={},lt={};
 kc.appendChild(qs);kc.appendChild(ls);
 Promise.all([fetchAll("exam_questions","id,question,exam_id"),fetchAll("lessons","id,title"),fetchAll("question_lesson_links","question_id,lesson_id")]).then(function(a){a[0].slice(0,300).forEach(function(q){qt[q.id]=q.question;opt(qs,q.id,q.question.slice(0,70));});a[1].forEach(function(l){lt[l.id]=l.title;opt(ls,l.id,l.title);});drawL(a[2]);});
 function drawL(rows){kl.textContent="";rows.forEach(function(x){var d=h("div");d.appendChild(h("span",{text:(qt[x.question_id]||"سؤال").slice(0,50)+" ← "+(lt[x.lesson_id]||"درس")+" "}));d.appendChild(btn("إزالة",function(){db.from("question_lesson_links").delete().eq("question_id",x.question_id).then(reload);}));kl.appendChild(d);});}
 function reload(){fetchAll("question_lesson_links","question_id,lesson_id").then(drawL);}
 kc.appendChild(btn("ربط",function(){if(!qs.value||!ls.value)return;db.from("question_lesson_links").upsert({question_id:qs.value,lesson_id:ls.value}).then(function(r){r.error?msg(km,r.error.message,1):(msg(km,"تم الربط"),reload());});}));kc.appendChild(km);kc.appendChild(kl);
 // 10) scheduled publishing
 var sc=card("⏰ جدولة نشر درس أو واجب");box.appendChild(sc);var ss=sel(),sd=inp("","datetime-local"),sm=h("p"),sl=h("div");sc.appendChild(ss);sc.appendChild(sd);
 function loadS(){ss.textContent="";sl.textContent="";Promise.all([db.from("lessons").select("id,title,published,publish_at").eq("published",false).limit(200),db.from("assignments").select("id,title,published,publish_at").eq("published",false).limit(200)]).then(function(a){(a[0].data||[]).forEach(function(x){opt(ss,"lessons:"+x.id,"درس: "+x.title+(x.publish_at?" ⏰":""));if(x.publish_at)sl.appendChild(h("p",{text:"⏰ درس "+x.title+" — "+new Date(x.publish_at).toLocaleString("ar-EG-u-nu-latn")}));});(a[1].data||[]).forEach(function(x){opt(ss,"assignments:"+x.id,"واجب: "+x.title+(x.publish_at?" ⏰":""));if(x.publish_at)sl.appendChild(h("p",{text:"⏰ واجب "+x.title+" — "+new Date(x.publish_at).toLocaleString("ar-EG-u-nu-latn")}));});});}
 loadS();
 sc.appendChild(btn("جدولة",function(){if(!ss.value||!sd.value)return;var p=ss.value.split(":");db.from(p[0]).update({publish_at:new Date(sd.value).toISOString()}).eq("id",p[1]).then(function(r){r.error?msg(sm,r.error.message,1):(msg(sm,"اتجدول، هينزل تلقائياً في الموعد لما أي حد يفتح الموقع"),loadS());});}));
 sc.appendChild(btn("إلغاء الجدولة",function(){if(!ss.value)return;var p=ss.value.split(":");db.from(p[0]).update({publish_at:null}).eq("id",p[1]).then(function(r){r.error?msg(sm,r.error.message,1):(msg(sm,"اتلغت"),loadS());});}));sc.appendChild(sm);sc.appendChild(sl);
 // 9) canned replies
 var cc=card("💬 إجابات جاهزة");box.appendChild(cc);var ct=inp("عنوان"),cb=ta("نص الإجابة",2000),cm=h("p"),cl=h("div");cc.appendChild(ct);cc.appendChild(cb);
 function loadC(){cl.textContent="";db.from("canned_replies").select("id,title,body").order("created_at").then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";d.appendChild(h("b",{text:x.title}));var p=h("p",{text:x.body});p.style.whiteSpace="pre-wrap";d.appendChild(p);d.appendChild(btn("نسخ",function(){try{navigator.clipboard.writeText(x.body);msg(cm,"اتنسخت");}catch(e){msg(cm,"النسخ مش مدعوم",1);}}));d.appendChild(btn("حذف",function(){if(confirm("حذف؟"))db.from("canned_replies").delete().eq("id",x.id).then(loadC);}));cl.appendChild(d);});});}
 cc.appendChild(btn("حفظ إجابة",function(){if(!ct.value.trim()||!cb.value.trim())return;db.from("canned_replies").insert({title:ct.value.trim(),body:cb.value.trim()}).then(function(r){r.error?msg(cm,r.error.message,1):(ct.value="",cb.value="",msg(cm,"تم"),loadC());});}));cc.appendChild(cm);cc.appendChild(cl);loadC();
 // 4) vocab pictures
 var vc=card("🖼️ صور المفردات");box.appendChild(vc);var vs=sel(),ve=inp("إيموجي (مثلاً 🍎)"),vi=inp("أو رابط صورة https://..."),vm=h("p");vc.appendChild(vs);vc.appendChild(ve);vc.appendChild(vi);
 db.from("vocab_words").select("id,word,emoji,image_url").order("word").limit(500).then(function(r){(r.data||[]).forEach(function(w){opt(vs,w.id,w.word+(w.emoji||w.image_url?" ✅":""));});});
 vc.appendChild(btn("حفظ",function(){if(!vs.value)return;var u=vi.value.trim();if(u&&!/^https:\/\//i.test(u)){msg(vm,"الرابط لازم يبدأ بـ https",1);return;}db.from("vocab_words").update({emoji:ve.value.trim()||null,image_url:u||null}).eq("id",vs.value).then(function(r){r.error?msg(vm,r.error.message,1):msg(vm,"تم");});}));vc.appendChild(vm);
 // 17) testimonials
 var tc=card("🌟 آراء الطلاب (تكتبها إنت)");box.appendChild(tc);var tn=inp("الاسم أو الوصف (مثلاً: طالب تالتة ثانوي)"),tb=ta("الرأي",500),tr=inp("النتيجة (اختياري، مثلاً: من 60% إلى 90%)"),tk=h("input",{type:"checkbox"}),tl=h("label"),tm=h("p"),tx=h("div");
 tl.appendChild(tk);tl.appendChild(document.createTextNode(" أكدت إن الطالب أو ولي أمره وافق على النشر"));tc.appendChild(tn);tc.appendChild(tb);tc.appendChild(tr);tc.appendChild(tl);
 function loadT(){tx.textContent="";db.from("testimonials").select("id,author_label,body,result_text,published").order("created_at",{ascending:false}).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";d.appendChild(h("p",{text:"“"+x.body+"” — "+x.author_label+(x.result_text?" ("+x.result_text+")":"")}));d.appendChild(btn(x.published?"إخفاء":"إظهار",function(){db.from("testimonials").update({published:!x.published}).eq("id",x.id).then(loadT);}));d.appendChild(btn("حذف",function(){if(confirm("حذف؟"))db.from("testimonials").delete().eq("id",x.id).then(loadT);}));tx.appendChild(d);});});}
 tc.appendChild(btn("إضافة",function(){if(!tn.value.trim()||!tb.value.trim())return;if(!tk.checked){msg(tm,"لازم تأكد الموافقة",1);return;}db.from("testimonials").insert({author_label:tn.value.trim(),body:tb.value.trim(),result_text:tr.value.trim()||null,consent_confirmed:true}).then(function(r){r.error?msg(tm,r.error.message,1):(tn.value=tb.value=tr.value="",tk.checked=false,msg(tm,"تمت الإضافة"),loadT());});}));tc.appendChild(tm);tc.appendChild(tx);loadT();
 // 11) monthly PDF report
 var mc=card("📄 تقرير شهري لطالب (PDF بالطباعة)");box.appendChild(mc);var ms=sel(),mi=inp("","month"),mm=h("p");var d0=new Date();mi.value=d0.getFullYear()+"-"+String(d0.getMonth()+1).padStart(2,"0");mc.appendChild(ms);mc.appendChild(mi);
 namesP.then(function(){Object.keys(names).forEach(function(id){opt(ms,id,names[id]);});});
 mc.appendChild(btn("فتح التقرير",function(){if(!ms.value||!mi.value)return;var y=Number(mi.value.slice(0,4)),mo=Number(mi.value.slice(5,7)),from=new Date(y,mo-1,1).toISOString(),to=new Date(y,mo,1).toISOString(),uid=ms.value;
  Promise.all([db.from("lesson_progress").select("lesson_id,completed_at").eq("user_id",uid).gte("completed_at",from).lt("completed_at",to),db.from("exam_results").select("exam_id,score,total,created_at").eq("user_id",uid).gte("created_at",from).lt("created_at",to),db.from("study_sessions").select("minutes").eq("user_id",uid).gte("created_at",from).lt("created_at",to),db.from("exams").select("id,title").limit(500),db.from("lessons").select("id,title").limit(1000)]).then(function(a){
   var w=window.open("","_blank");if(!w){msg(mm,"اسمح بالنوافذ المنبثقة",1);return;}var d=w.document;d.title="تقرير";d.documentElement.dir="rtl";var st=d.createElement("style");st.textContent="body{font-family:Arial,sans-serif;max-width:720px;margin:20px auto;line-height:1.8}h1{border-bottom:3px solid #0a2540}";d.head.appendChild(st);
   function P(t,tag){var e=d.createElement(tag||"p");e.textContent=t;d.body.appendChild(e);}
   var et={},lt2={};(a[3].data||[]).forEach(function(x){et[x.id]=x.title;});(a[4].data||[]).forEach(function(x){lt2[x.id]=x.title;});
   var mins=(a[2].data||[]).reduce(function(s,x){return s+x.minutes;},0);P("Englirise — تقرير شهري","h1");P("الطالب: "+(names[uid]||"")+" — الشهر: "+mi.value);P("دروس مكتملة: "+(a[0].data||[]).length);(a[0].data||[]).forEach(function(x){P("• "+(lt2[x.lesson_id]||"درس"));});
   P("امتحانات: "+(a[1].data||[]).length);(a[1].data||[]).forEach(function(x){P("• "+(et[x.exam_id]||"امتحان")+": "+x.score+"/"+x.total);});P("وقت المذاكرة: "+mins+" دقيقة");P("أ/ كريم فراج — Englirise");setTimeout(function(){w.print();},400);});}));mc.appendChild(mm);
 // 13) backup
 var bc=card("💾 نسخة احتياطية");box.appendChild(bc);var bm=h("p");bc.appendChild(h("p",{text:"بتنزّل ملف JSON فيه الدروس والمفردات والامتحانات ونتائج الطلاب. احفظه في مكان آمن (فيه بيانات طلاب)."}));
 bc.appendChild(btn("تنزيل النسخة",function(){msg(bm,"جاري التجميع...");var T=[["courses","*"],["lessons","*"],["vocab_words","*"],["exams","*"],["exam_questions","*"],["exam_answers","*"],["exam_results","*"],["assignments","*"],["assignment_submissions","*"],["announcements","*"],["lesson_progress","*"],["lesson_quiz_questions","*"],["testimonials","*"],["canned_replies","*"],["profiles","id,full_name,grade,created_at"]];
  Promise.all([Promise.all(T.map(function(t){return db.from(t[0]).select(t[1]).limit(10000).then(function(r){return[t[0],r.error?{error:r.error.message}:r.data];});})),db.rpc("admin_export_live_sessions").then(function(r){return["live_sessions",r.error?{error:r.error.message}:r.data];})]).then(function(all){var rs=all[0];rs.push(all[1]);var o={exported_at:new Date().toISOString()};rs.forEach(function(r){o[r[0]]=r[1];});var b=new Blob([JSON.stringify(o)],{type:"application/json"}),a=h("a",{href:URL.createObjectURL(b),download:"englirise-backup-"+new Date().toISOString().slice(0,10)+".json"});document.body.appendChild(a);a.click();a.remove();msg(bm,"تم التنزيل ("+rs.length+" جدول)");});}));bc.appendChild(bm);
}
})();
