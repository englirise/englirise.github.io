/* حزمة طبقات كورساتي: extras 1..6 + ux1 + ux2 في ملف واحد بدل 8 ملفات.
   الترتيب زي ما كان في course.html بالظبط. اتولّدت بدمج الملفات كما هي. */
/* ==== js/extras.js ==== */
(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);return b;}
function inp(ph,type){var i=h("input",{placeholder:ph,type:type||"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function bar(label,v,max){var w=max?Math.round(v*100/max):0;var r=h("div");r.style.cssText="display:flex;align-items:center;gap:8px;margin:4px 0;font-size:.9rem";var l=h("span",{text:label});l.style.cssText="flex:0 0 40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";var b=h("div");b.style.cssText="flex:1;background:var(--navy-800);border-radius:6px;height:12px";var f=h("div");f.style.cssText="background:var(--brand-500);height:12px;border-radius:6px;width:"+w+"%";b.appendChild(f);r.appendChild(l);r.appendChild(b);r.appendChild(h("span",{text:String(v)}));return r;}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode==="none")return;
  box=h("div");box.id="extras-box";box.setAttribute("data-mode",mode);
  if(mode==="admin"){ap.appendChild(box);adminUI(box);}else{anchor.parentNode.insertBefore(box,anchor);studentUI(u,box);}
 });
}
if (window.engOnChange) window.engOnChange(start); else start();
/* ---------- student ---------- */
function studentUI(u,box){
 var anchor=document.getElementById("my-courses");if(!anchor||!anchor.parentNode)return;
 var ann=card("📢 إعلانات");ann.hidden=true;box.appendChild(ann);
 db.from("announcements").select("body,created_at").eq("published",true).order("created_at",{ascending:false}).limit(3).then(function(r){
  if(r.error||!r.data||!r.data.length)return;r.data.forEach(function(a){var p=h("p",{text:a.body});p.style.whiteSpace="pre-wrap";ann.appendChild(p);});ann.hidden=false;});
 var sc=card("🔎 بحث في الدروس والمفردات");var q=inp("اكتب كلمة للبحث...");var res=h("div");sc.appendChild(q);sc.appendChild(res);box.appendChild(sc);
 var cache=null;
 function load(){if(cache)return Promise.resolve(cache);
  return db.from("profiles").select("grade").eq("id",u.id).limit(1).then(function(p){
   var g=p&&p.data&&p.data[0]&&p.data[0].grade;
   var vq=db.from("vocab_words").select("id,word,meaning");
   if(g)vq=vq.eq("grade",g);
   return Promise.all([db.from("lessons").select("id,title"),vq]).then(function(a){cache={l:a[0].data||[],v:a[1].data||[]};return cache;});
  });}
 var tm;q.addEventListener("input",function(){clearTimeout(tm);tm=setTimeout(function(){var t=q.value.trim().toLowerCase();res.textContent="";if(t.length<2)return;load().then(function(c){
  var n=0;c.l.filter(function(x){return(x.title||"").toLowerCase().indexOf(t)>=0;}).slice(0,10).forEach(function(x){n++;var a=h("a",{href:"course.html#l-"+x.id,text:"📘 "+x.title});a.style.display="block";a.style.margin="6px 0";res.appendChild(a);});
  c.v.filter(function(x){return((x.word||"")+" "+(x.meaning||"")).toLowerCase().indexOf(t)>=0;}).slice(0,10).forEach(function(x){n++;res.appendChild(h("p",{text:"🔤 "+x.word+" = "+x.meaning}));});
  if(!n)res.appendChild(h("p",{text:"لا نتائج."}));});},250);});
 var fv=card("⭐ المفضلة");box.appendChild(fv);
 db.from("favorites").select("kind,ref_id").order("created_at",{ascending:false}).limit(30).then(function(r){
  if(r.error||!r.data||!r.data.length){fv.hidden=true;return;}
  var lids=r.data.filter(function(x){return x.kind==="lesson";}).map(function(x){return x.ref_id;});
  var vids=r.data.filter(function(x){return x.kind==="vocab";}).map(function(x){return x.ref_id;});
  if(lids.length)db.from("lessons").select("id,title").in("id",lids).then(function(l){(l.data||[]).forEach(function(x){var a=h("a",{href:"course.html#l-"+x.id,text:"📘 "+x.title});a.style.display="block";fv.appendChild(a);});});
  if(vids.length)db.from("vocab_words").select("word,meaning").in("id",vids).then(function(v){(v.data||[]).forEach(function(x){fv.appendChild(h("p",{text:"🔤 "+x.word+" = "+x.meaning}));});});});
 var wr=card("🎯 مراجعة الأسبوع");wr.hidden=true;box.appendChild(wr);
 db.from("mistake_notebook").select("question,correct_index,options").eq("reviewed",false).order("created_at",{ascending:false}).limit(5).then(function(r){
  if(r.error||!r.data||!r.data.length)return;wr.appendChild(h("p",{text:"أضعف نقطة عندك الأسبوع ده: الأسئلة اللي غلطت فيها ولسه ماراجعتهاش. راجعها من دفتر الأخطاء."}));
  r.data.forEach(function(m){var o=Array.isArray(m.options)?m.options[m.correct_index]:"";wr.appendChild(h("p",{text:"• "+m.question+(o?" ← "+o:"")}));});wr.hidden=false;});
}
/* ---------- admin ---------- */
function adminUI(ap){
 var wrap=h("div");ap.appendChild(wrap);
 // analytics
 var an=card("📊 تحليلات");wrap.appendChild(an);var out=h("div");an.appendChild(out);
 an.appendChild(btn("تحديث",loadAn));
 function loadAn(){out.textContent="جاري التحميل...";
  Promise.all([db.from("profiles").select("id,created_at"),db.from("lessons").select("id,course_id,title,position,created_at"),db.from("lesson_progress").select("lesson_id,user_id")]).then(function(a){
   out.textContent="";var P=a[0].data||[],L=a[1].data||[],G=a[2].data||[];
   var now=Date.now(),d7=0,d30=0;P.forEach(function(p){if(!p.created_at)return;var t=Date.parse(p.created_at);if(now-t<7*864e5)d7++;if(now-t<30*864e5)d30++;});
   out.appendChild(h("p",{text:"إجمالي الحسابات: "+P.length+" — جدد آخر 7 أيام: "+d7+" — آخر 30 يوم: "+d30}));
   var cnt={};G.forEach(function(g){cnt[g.lesson_id]=(cnt[g.lesson_id]||0)+1;});
   var pairs=G.length,possible=P.length*L.length;
   out.appendChild(h("p",{text:"نسبة إكمال الدروس: "+(possible?Math.round(pairs*100/possible):0)+"% ("+pairs+" إكمال)"}));
   var by={};L.forEach(function(l){(by[l.course_id]=by[l.course_id]||[]).push(l);});
   var worst=null,wd=0;Object.keys(by).forEach(function(c){var ls=by[c].sort(function(x,y){return(x.position||0)-(y.position||0)||String(x.created_at).localeCompare(String(y.created_at));});
    for(var i=0;i<ls.length-1;i++){var drop=(cnt[ls[i].id]||0)-(cnt[ls[i+1].id]||0);if(drop>wd){wd=drop;worst=ls[i+1];}}});
   out.appendChild(h("p",{text:worst?"أكتر درس الطلاب بيقفوا عنده: "+worst.title+" (نزول "+wd+")":"لا توجد بيانات كفاية لتحديد درس التوقف."}));
   var top=L.slice().sort(function(x,y){return(cnt[y.id]||0)-(cnt[x.id]||0);}).slice(0,8);var mx=top.length?(cnt[top[0].id]||0):0;
   out.appendChild(h("b",{text:"أكتر الدروس إكمالاً"}));top.forEach(function(l){out.appendChild(bar(l.title,cnt[l.id]||0,mx));});
  }).catch(function(e){out.textContent="تعذر التحميل: "+e.message;});}
 loadAn();
 // announcements
 var ac=card("📣 لوحة الإعلانات");wrap.appendChild(ac);var at=h("textarea",{placeholder:"نص الإعلان",maxlength:"2000"});at.style.cssText="width:100%;min-height:70px;border-radius:8px;padding:8px";var am=h("p");var al=h("div");
 ac.appendChild(at);ac.appendChild(btn("نشر الإعلان",function(){var b=at.value.trim();if(!b)return;db.from("announcements").insert({body:b,published:true}).then(function(r){if(r.error)return msg(am,r.error.message,1);at.value="";msg(am,"تم النشر");listAn();});}));ac.appendChild(am);ac.appendChild(al);
 function listAn(){al.textContent="";db.from("announcements").select("id,body,published").order("created_at",{ascending:false}).limit(10).then(function(r){(r.data||[]).forEach(function(a){var row=h("div");row.style.cssText="display:flex;gap:6px;align-items:center;margin:6px 0";row.appendChild(h("span",{text:(a.published?"🟢 ":"⚪ ")+a.body.slice(0,80)}));row.appendChild(btn(a.published?"إخفاء":"إظهار",function(){db.from("announcements").update({published:!a.published}).eq("id",a.id).then(listAn);}));row.appendChild(btn("حذف",function(){if(confirm("حذف الإعلان؟"))db.from("announcements").delete().eq("id",a.id).then(listAn);}));al.appendChild(row);});});}
 listAn();
 // parent links
 var pc=card("👪 روابط أولياء الأمور");wrap.appendChild(pc);var ps=h("select");ps.style.cssText="width:100%;padding:8px;border-radius:8px";var pm=h("p");var pl=h("div");
 db.from("profiles").select("id,full_name").order("full_name").limit(500).then(function(r){(r.data||[]).forEach(function(p){var o=h("option",{value:p.id,text:p.full_name||p.id.slice(0,8)});ps.appendChild(o);});});
 pc.appendChild(ps);pc.appendChild(btn("إنشاء رابط جديد",function(){if(!ps.value)return;db.from("parent_links").insert({user_id:ps.value}).select("token").single().then(function(r){if(r.error)return msg(pm,r.error.message,1);var url=location.origin+"/parent.html?t="+r.data.token;msg(pm,"انسخ الرابط وابعته بنفسك: "+url);listPl();});}));pc.appendChild(pm);pc.appendChild(pl);
 function listPl(){pl.textContent="";db.from("parent_links").select("token,user_id,active,created_at").order("created_at",{ascending:false}).limit(30).then(function(r){var names={};for(var i=0;i<ps.options.length;i++)names[ps.options[i].value]=ps.options[i].text;(r.data||[]).forEach(function(l){var row=h("div");row.style.cssText="margin:6px 0;font-size:.85rem;word-break:break-all";row.appendChild(h("span",{text:(l.active?"🟢 ":"🔴 ")+(names[l.user_id]||"")+" — "+location.origin+"/parent.html?t="+l.token+" "}));if(l.active)row.appendChild(btn("إلغاء الرابط",function(){db.from("parent_links").update({active:false}).eq("token",l.token).then(listPl);}));pl.appendChild(row);});});}
 listPl();
 // video summaries
 var vs=card("📝 ملخص نصي تحت الفيديو");wrap.appendChild(vs);var ls=h("select");ls.style.cssText="width:100%;padding:8px;border-radius:8px";var vt=h("textarea",{maxlength:"4000",placeholder:"الملخص"});vt.style.cssText="width:100%;min-height:90px;border-radius:8px;padding:8px";var vm=h("p");
 db.from("lessons").select("id,title").order("created_at",{ascending:false}).limit(300).then(function(r){(r.data||[]).forEach(function(l){ls.appendChild(h("option",{value:l.id,text:l.title}));});ls.dispatchEvent(new Event("change"));});
 ls.addEventListener("change",function(){vt.value="";if(!ls.value)return;db.from("video_summaries").select("body").eq("lesson_id",ls.value).maybeSingle().then(function(r){if(r.data)vt.value=r.data.body;});});
 vs.appendChild(ls);vs.appendChild(vt);vs.appendChild(btn("حفظ",function(){var b=vt.value.trim();if(!ls.value)return;var q=b?db.from("video_summaries").upsert({lesson_id:ls.value,body:b,updated_at:new Date().toISOString()}):db.from("video_summaries").delete().eq("lesson_id",ls.value);q.then(function(r){r.error?msg(vm,r.error.message,1):msg(vm,"تم الحفظ");});}));vs.appendChild(vm);
 // csv import
 var ic=card("📥 استيراد CSV");wrap.appendChild(ic);
 ic.appendChild(h("p",{text:"مفردات: أعمدة word,meaning,unit(اختياري),example(اختياري). اختر الصف أولاً. استيراد حسابات الطلاب غير متاح من المتصفح لأنه يحتاج مفتاح سيرفر؛ الطلاب يسجلوا بنفسهم."}));
 var ig=h("select");[["","الصف"],["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]].forEach(function(o){ig.appendChild(h("option",{value:o[0],text:o[1]}));});ig.style.cssText="padding:8px;border-radius:8px";
 var fi=h("input",{type:"file",accept:".csv,text/csv"});var im=h("p");ic.appendChild(ig);ic.appendChild(fi);ic.appendChild(im);
 function parse(t){var rows=[],r=[],c="",q=false;for(var i=0;i<t.length;i++){var ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}else if(ch==='"')q=true;else if(ch===","){r.push(c);c="";}else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;r.push(c);c="";if(r.some(function(x){return x.trim();}))rows.push(r);r=[];}else c+=ch;}if(c||r.length){r.push(c);rows.push(r);}return rows;}
 fi.addEventListener("change",function(){if(!ig.value){msg(im,"اختر الصف أولاً",1);fi.value="";return;}var f=fi.files[0];if(!f)return;f.text().then(function(t){var rows=parse(t.replace(/^\uFEFF/,""));var hd=rows[0].map(function(x){return x.trim().toLowerCase();});var wi=hd.indexOf("word"),mi=hd.indexOf("meaning");if(wi<0||mi<0){msg(im,"لازم أعمدة word و meaning",1);return;}var ui=hd.indexOf("unit"),ei=hd.indexOf("example");
  var data=rows.slice(1).filter(function(r){return (r[wi]||"").trim()&&(r[mi]||"").trim();}).slice(0,500).map(function(r){var u=ui>=0?parseInt(r[ui],10):NaN;return{grade:ig.value,unit:isNaN(u)?null:u,word:r[wi].trim().slice(0,120),meaning:r[mi].trim().slice(0,300),example:ei>=0&&(r[ei]||"").trim()?r[ei].trim():null};});
  if(!data.length){msg(im,"لا صفوف صالحة",1);return;}if(!confirm("استيراد "+data.length+" كلمة؟"))return;
  db.from("vocab_words").insert(data).then(function(r){r.error?msg(im,r.error.message,1):msg(im,"تم استيراد "+data.length+" كلمة");fi.value="";});});});
}
})();

/* ==== js/extras2.js ==== */
(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph){var i=h("input",{placeholder:ph,type:"text",dir:"ltr"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:ph,maxlength:String(max)});i.style.cssText="width:100%;min-height:90px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function speak(t){try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.lang="en-US";u.rate=.9;speechSynthesis.speak(u);}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function gradeCard(host){
 if(!window.EnglirisePerm)return;
 if(host.getAttribute("data-grade-card")==="1")return;
 if(!window.EnglirisePerm.role()||window.EnglirisePerm.role()==="student"){
  /* load() resolves with its internal state, not the permissions object, so P.can
     was never a function and this threw on every card. Re-check through the public
     API, and only once the role is known: recursing while the role is still
     "student" was an endless chain of promise hops. */
  window.EnglirisePerm.load().then(function(){var r=window.EnglirisePerm.role();if(r&&r!=="student"&&window.EnglirisePerm.can("homework"))gradeCard(host);});
  return;
 }
 if(!window.EnglirisePerm.can("homework"))return;
 host.setAttribute("data-grade-card","1");
  var ac=card("🧑‍🏫 تصحيح الواجبات");host.appendChild(ac);
  var info=h("p");info.style.opacity=".75";info.textContent="آخر 20 تسليم، والأقدم بيظهر لما تضغط تحميل المزيد.";ac.appendChild(info);
  var al=h("div");ac.appendChild(al);var mo=h("div");ac.appendChild(mo);
  var off=0,tot=null;
  function row(x){
   var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";
   d.appendChild(h("b",{text:x.first_name+" — "+x.assignment_title+(x.score!=null?" ✅":" ⏳")}));
   var p=h("p",{text:(x.answer_text||"")+(x.has_file?" [ملف مرفق: يراجعه المدرس]":"")});
   p.style.whiteSpace="pre-wrap";d.appendChild(p);
   var sc=inp("الدرجة من 100");sc.setAttribute("dir","rtl");sc.value=x.score!=null?x.score:"";
   var fb=ta("تعليق",2000);fb.value=x.feedback||"";
   var m=h("span");
   d.appendChild(sc);d.appendChild(fb);
   d.appendChild(btn("حفظ",function(){
    db.rpc("assistant_grade",{p_id:x.id,p_score:Number(sc.value),p_feedback:fb.value}).then(function(z){
     if(z.error){msg(m,z.error.message,1);return;}
     msg(m,"تم");d.querySelector("b").textContent=x.first_name+" — "+x.assignment_title+" ✅";
    });
   }));
   d.appendChild(m);al.appendChild(d);
  }
  function la(){
   mo.textContent="جاري التحميل...";
   db.rpc("assistant_submissions",{p_limit:20,p_offset:off}).then(function(q){
    mo.textContent="";
    if(q.error){mo.textContent=q.error.message;return;}
    var rows=q.data||[];
    if(!rows.length){if(!off)al.textContent="مفيش تسليمات لسه.";return;}
    tot=rows[0].total_count;
    rows.forEach(row);
    off+=rows.length;
    if(tot&&off<tot)mo.appendChild(btn("تحميل المزيد ("+off+" من "+tot+")",la));
    else if(tot)mo.appendChild(h("p",{text:"دي كل التسليمات ("+tot+")."}));
   });
  }
  la();
 
}

function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras2-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode==="none")return;
  /* كريم (24 ديسمبر): الكروت الشخصية مكانها ملف الطالب بس — مش صفحة الكورس
     ولا صفحة الشهر، ولا جوّا تاب «أدواتي». */
  if(/course\.html$|month\.html$/.test(location.pathname)) return;
  box=h("div");box.id="extras2-box";box.setAttribute("data-mode",mode);
  if(mode==="admin"){ap.appendChild(box);adminUI(box);return;}
  /* في صفحة الكورس: الطالب اللي مش مشترك ميشوفش كروت شخصية (نقاط/مستوى/استبدال).
     ولما يبقى مشترك، الصندوق بيتحوّل لتاب «أدواتي» بدل ما يقع في واجهة الكورس. */
  var onCoursePage=/course\.html$/.test(location.pathname);
  function mount(){
    if(onCoursePage) box.className="card";
    anchor.parentNode.insertBefore(box,anchor);
    studentUI(box);
  }
  if(/course\.html$|month\.html$/.test(location.pathname)){
    try{
      db.rpc("is_subscriber").then(function(r){
        if(r&&!r.error&&r.data!==true) return;
        mount();
      }, mount);
    }catch(e){ mount(); }
    return;
  }
  mount();
 });
}
if (window.engOnChange) window.engOnChange(start); else start();
function studentUI(box){
 var anchor=document.getElementById("my-courses");if(!anchor||!anchor.parentNode)return;
 // XP
 var xc=card("⭐ نقاطك ومستواك");box.appendChild(xc);
 Promise.all([db.from("lesson_progress").select("lesson_id"),db.from("exam_results").select("score,total"),db.from("study_sessions").select("minutes"),db.rpc("my_bonus"),db.from("lesson_dictation_results").select("lesson_id,pct").gte("pct",60)]).then(function(a){
  var L=(a[0].data||[]).length,E=a[1].data||[],S=a[2].data||[];var D={};((a[4]&&!a[4].error&&a[4].data)||[]).forEach(function(d){D[d.lesson_id]=1;});var Dn=Object.keys(D).length;var xp=L*10+E.length*20+E.reduce(function(s,e){return s+(e.total?Math.round(e.score*30/e.total):0);},0)+S.reduce(function(s,x){return s+Math.floor(x.minutes/5);},0)+Dn*5+((a[3]&&a[3].data)||0);
  var lv=Math.floor(Math.sqrt(xp/50))+1,nxt=50*lv*lv;
  xc.appendChild(h("p",{text:"المستوى "+lv+" — "+xp+" نقطة خبرة (المستوى التالي عند "+nxt+")"}));
  var b=h("div");b.style.cssText="background:var(--navy-800);border-radius:8px;height:12px";var f=h("div");var prev=50*(lv-1)*(lv-1);f.style.cssText="background:var(--brand-500);height:12px;border-radius:8px;width:"+Math.min(100,Math.round((xp-prev)*100/(nxt-prev)))+"%";b.appendChild(f);xc.appendChild(b);
  xc.appendChild(h("p",{text:"10 نقاط خبرة للدرس، 20 للامتحان + حتى 30 حسب الدرجة، 5 لإملاء الدرس اللي تنجح فيه، ونقطة لكل 5 دقائق مذاكرة بتتسجل لوحدها وانت فاتح الدرس (مفيش حاجة تدوس عليها)، وبونص مهمة الصف. نقاط الخبرة دي للمستوى بس؛ نقاط الاستبدال في بطاقة «استبدل نقاطك» تحت."}));});
 // vocab tools
 var vc=card("🔊 مفردات: نطق وألعاب");box.appendChild(vc);var out=h("div");vc.appendChild(out);
 var words=null;
 function getWords(){return words?Promise.resolve(words):db.from("vocab_words").select("id,word,meaning,example").limit(300).then(function(r){words=r.data||[];return words;});}
 function modes(){out.textContent="";[["🔊 نطق","say"],["🎧 إملاء","dict"],["🔗 توصيل","match"],["✍️ تهجئة","spell"]].forEach(function(m){out.appendChild(btn(m[0],function(){run(m[1]);}));});}
 var area=h("div");vc.appendChild(area);modes();
 function run(m){area.textContent="جاري التحميل...";getWords().then(function(w){area.textContent="";if(w.length<4){area.textContent="لا توجد مفردات كفاية.";return;}
  if(m==="say"){shuffle(w).slice(0,15).forEach(function(x){var r=h("div");r.style.margin="6px 0";r.appendChild(btn("🔊",function(){speak(x.word);}));r.appendChild(h("span",{text:x.word+" = "+x.meaning}));area.appendChild(r);});}
  if(m==="dict"||m==="spell"){var ws=m==="dict"?w.filter(function(x){return x.example;}):w;if(!ws.length){area.textContent="لا توجد جمل أمثلة.";return;}
   var sc=0,n=0,cur;var info=h("p");var i=inp("اكتب هنا");var fb=h("p");
   function nextQ(){cur=ws[Math.floor(Math.random()*ws.length)];i.value="";fb.textContent="";info.textContent=m==="dict"?"اسمع الجملة واكتبها":"اسمع الكلمة واكتبها (المعنى: "+cur.meaning+")";speak(m==="dict"?cur.example:cur.word);}
   area.appendChild(info);area.appendChild(btn("🔊 أعد",function(){speak(m==="dict"?cur.example:cur.word);}));area.appendChild(i);
   area.appendChild(btn("تحقق",function(){var a=i.value.trim().toLowerCase().replace(/[^a-z0-9' ]/g,""),c=(m==="dict"?cur.example:cur.word).toLowerCase().replace(/[^a-z0-9' ]/g,"").trim();n++;if(a===c){sc++;msg(fb,"✅ صح! ("+sc+"/"+n+")");}else msg(fb,"❌ الصح: "+(m==="dict"?cur.example:cur.word)+" ("+sc+"/"+n+")",1);}));
   area.appendChild(btn("التالي",nextQ));area.appendChild(fb);nextQ();}
  if(m==="match"){var set=shuffle(w).slice(0,5),sel=null,done=0;var l=h("div"),r=h("div");l.style.cssText=r.style.cssText="display:inline-block;vertical-align:top;width:48%";var st=h("p");
   shuffle(set).forEach(function(x){var b=btn(x.word,function(){sel=x;b.style.outline="2px solid var(--brand-500)";});b.setAttribute("dir","ltr");l.appendChild(b);l.appendChild(h("br"));});
   shuffle(set).forEach(function(x){var b=btn(x.meaning,function(){if(!sel)return;if(sel.id===x.id){b.disabled=true;b.style.opacity=.4;[].slice.call(l.children).forEach(function(c){if(c.textContent===sel.word){c.disabled=true;c.style.opacity=.4;}});done++;msg(st,done===5?"🎉 ممتاز! خلصت":"✅ صح",0);}else msg(st,"❌ جرب تاني",1);sel=null;[].slice.call(l.children).forEach(function(c){c.style.outline="";});});r.appendChild(b);r.appendChild(h("br"));});
   area.appendChild(l);area.appendChild(r);area.appendChild(st);}
  area.appendChild(btn("رجوع",function(){area.textContent="";}));});}
 // study plan
 var pc=card("📅 خطة مذاكرتي");box.appendChild(pc);var di=h("input",{type:"date"});di.style.cssText="padding:8px;border-radius:8px";di.value=localStorage.getItem("exam_date")||"";var po=h("div");
 pc.appendChild(h("p",{text:"اختار تاريخ امتحانك:"}));pc.appendChild(di);pc.appendChild(po);
 function plan(){po.textContent="";if(!di.value)return;localStorage.setItem("exam_date",di.value);var days=Math.ceil((Date.parse(di.value)-Date.now())/864e5);if(days<1){po.appendChild(h("p",{text:"التاريخ فات أو النهاردة. اختار تاريخ جديد."}));return;}
  Promise.all([db.from("lessons").select("id"),db.from("lesson_progress").select("lesson_id"),db.from("mistake_notebook").select("id").eq("reviewed",false)]).then(function(a){
   var total=(a[0].data||[]).length,done=(a[1].data||[]).length,rem=Math.max(0,total-done),mis=(a[2].data||[]).length;var per=Math.ceil(rem/days);
   po.appendChild(h("p",{text:"باقي "+days+" يوم. دروس متبقية: "+rem+" من "+total+" ← "+per+" درس في اليوم تقريباً."}));
   po.appendChild(h("p",{text:mis?"راجع "+Math.min(mis,10)+" سؤال من دفتر الأخطاء يومياً (عندك "+mis+")":"دفتر الأخطاء فاضي، كمل تمارين."}));
   po.appendChild(h("p",{text:days<=7?"الأسبوع الأخير: امتحانات تجريبية بوقت + مراجعة المفردات.":"خصص 20-30 دقيقة يومياً + امتحان تجريبي كل أسبوع."}));});}
 di.addEventListener("change",plan);plan();
 // writing room
 var wc=card("✍️ غرفة الكتابة");box.appendChild(wc);var wt=ta("اكتب فقرة بالإنجليزي...",6000);var wm=h("p");var wl=h("div");
 wc.appendChild(wt);wc.appendChild(btn("إرسال للمدرس",function(){var b=wt.value.trim();if(!b)return;db.auth.getUser().then(function(u){db.from("writing_submissions").insert({user_id:u.data.user.id,body:b}).then(function(r){if(r.error)return msg(wm,r.error.message,1);wt.value="";msg(wm,"تم الإرسال، هتلاقي التصحيح هنا");lw();});});}));wc.appendChild(wm);wc.appendChild(wl);
 function lw(){wl.textContent="";db.from("writing_submissions").select("body,feedback,created_at").order("created_at",{ascending:false}).limit(5).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";var p=h("p",{text:x.body.slice(0,300)});p.setAttribute("dir","ltr");d.appendChild(p);d.appendChild(h("p",{text:x.feedback?"💬 "+x.feedback:"⏳ في انتظار التصحيح"}));wl.appendChild(d);});});}lw();
 // suggestions
 var sg=card("💡 صندوق الاقتراحات والشكاوى");box.appendChild(sg);var sk=h("select");[["suggestion","اقتراح"],["complaint","شكوى"]].forEach(function(o){sk.appendChild(h("option",{value:o[0],text:o[1]}));});sk.style.cssText="padding:8px;border-radius:8px";var st=ta("اكتب هنا...",2000);var sm=h("p");
 sg.appendChild(sk);sg.appendChild(st);sg.appendChild(btn("إرسال",function(){var b=st.value.trim();if(!b)return;db.auth.getUser().then(function(u){db.from("suggestions").insert({user_id:u.data.user.id,kind:sk.value,body:b}).then(function(r){r.error?msg(sm,r.error.message,1):(st.value="",msg(sm,"وصلت للمدرس، شكراً"));});});}));sg.appendChild(sm);
 var cc=card("🔑 كود تفعيل كورس");box.appendChild(cc);var ci=inp("اكتب الكود");ci.style.textTransform="uppercase";var cm=h("p");var cl=h("div");
 cc.appendChild(ci);cc.appendChild(btn("تفعيل",function(){var c=ci.value.trim();if(!c)return;db.rpc("redeem_course_code",{p_code:c}).then(function(r){if(r.error)return msg(cm,"الكود غير صحيح أو مستخدم",1);ci.value="";msg(cm,"تم تفعيل الكورس");lc();});}));cc.appendChild(cm);cc.appendChild(cl);
 function lc(){cl.textContent="";db.from("course_access").select("course_id").then(function(r){var ids=(r.data||[]).map(function(x){return x.course_id;});if(!ids.length)return;db.from("courses").select("id,title").in("id",ids).then(function(c){(c.data||[]).forEach(function(x){var a=h("a",{href:"course.html#c-"+x.id,text:"📚 "+x.title});a.style.display="block";a.style.margin="6px 0";cl.appendChild(a);});});});}lc();
 gradeCard(box);
}
function adminUI(ap){
 var wrap=h("div");ap.appendChild(wrap);var names={};
 db.from("profiles").select("id,full_name").limit(500).then(function(r){(r.data||[]).forEach(function(p){names[p.id]=p.full_name||p.id.slice(0,8);});});
 var wc=card("✍️ تصحيح غرفة الكتابة");wrap.appendChild(wc);var wl=h("div");wc.appendChild(wl);
 function lw(){wl.textContent="";db.from("writing_submissions").select("id,user_id,body,feedback,created_at").order("created_at",{ascending:false}).limit(20).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";d.appendChild(h("b",{text:(names[x.user_id]||"طالب")+(x.feedback?" ✅":" ⏳")}));var p=h("p",{text:x.body});p.setAttribute("dir","ltr");p.style.whiteSpace="pre-wrap";d.appendChild(p);var f=ta("التصحيح والتعليق",4000);f.value=x.feedback||"";d.appendChild(f);d.appendChild(btn("حفظ التصحيح",function(){db.from("writing_submissions").update({feedback:f.value.trim()||null,feedback_at:new Date().toISOString()}).eq("id",x.id).then(function(q){q.error?alert(q.error.message):lw();});}));wl.appendChild(d);});});}
 lw();
 var sc=card("💡 الاقتراحات والشكاوى");wrap.appendChild(sc);var sl=h("div");sc.appendChild(sl);
 function ls(){sl.textContent="";db.from("suggestions").select("id,user_id,kind,body,created_at").order("created_at",{ascending:false}).limit(30).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";var p=h("p",{text:(x.kind==="complaint"?"⚠️ شكوى — ":"💡 اقتراح — ")+(names[x.user_id]||"طالب")+": "+x.body});p.style.whiteSpace="pre-wrap";d.appendChild(p);d.appendChild(btn("حذف",function(){if(confirm("حذف؟"))db.from("suggestions").delete().eq("id",x.id).then(ls);}));sl.appendChild(d);});if(!(r.data||[]).length)sl.textContent="لا يوجد.";});}
 ls();
 var rc=card("⭐ تقييمات الدروس");wrap.appendChild(rc);
 Promise.all([db.from("lesson_ratings").select("lesson_id,stars"),db.from("lessons").select("id,title")]).then(function(a){var s={};(a[0].data||[]).forEach(function(x){(s[x.lesson_id]=s[x.lesson_id]||[]).push(x.stars);});var t={};(a[1].data||[]).forEach(function(l){t[l.id]=l.title;});var rows=Object.keys(s).map(function(k){return{t:t[k]||k,n:s[k].length,a:s[k].reduce(function(p,c){return p+c;},0)/s[k].length};}).sort(function(x,y){return y.a-x.a;});if(!rows.length)rc.appendChild(h("p",{text:"لا توجد تقييمات بعد."}));rows.slice(0,15).forEach(function(x){rc.appendChild(h("p",{text:x.a.toFixed(1)+"★ ("+x.n+") — "+x.t}));});});
 var kc=card("🔑 أكواد تفعيل الكورسات");wrap.appendChild(kc);var ks=h("select");ks.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";var ksd=h("select");ksd.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";ksd.appendChild(h("option",{value:"",text:"أي طالب"}));var km=h("p");var kl=h("div");var kq=h("label");var kcb=h("input",{type:"checkbox"});kq.appendChild(kcb);kq.appendChild(document.createTextNode(" الكورس يحتاج كود (يختفي عن الطلاب بدون كود)"));
 db.from("courses").select("id,title,requires_code").order("title").then(function(r){(r.data||[]).forEach(function(c){var o=h("option",{value:c.id,text:c.title+(c.requires_code?" 🔒":"")});o.setAttribute("data-rq",c.requires_code?"1":"");ks.appendChild(o);});sync();});
 function sync(){var o=ks.options[ks.selectedIndex];kcb.checked=!!(o&&o.getAttribute("data-rq"));}
 ks.addEventListener("change",sync);
 kcb.addEventListener("change",function(){if(!ks.value)return;db.from("courses").update({requires_code:kcb.checked}).eq("id",ks.value).then(function(r){r.error?msg(km,r.error.message,1):(ks.options[ks.selectedIndex].setAttribute("data-rq",kcb.checked?"1":""),msg(km,kcb.checked?"الكورس بقى بكود فقط":"الكورس بقى متاح حسب الصف"));});});
 setTimeout(function(){Object.keys(names).forEach(function(id){ksd.appendChild(h("option",{value:id,text:names[id]}));});},2500);
 kc.appendChild(ks);kc.appendChild(kq);kc.appendChild(ksd);
 kc.appendChild(btn("إنشاء كود",function(){if(!ks.value)return;var a=new Uint8Array(8);crypto.getRandomValues(a);var code=Array.prototype.map.call(a,function(x){return"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x%31];}).join("");db.from("course_codes").insert({code:code,course_id:ks.value,student_id:ksd.value||null}).then(function(r){r.error?msg(km,r.error.message,1):(msg(km,"الكود: "+code+" (ابعته بنفسك)"),lk());});}));kc.appendChild(km);kc.appendChild(kl);
 function lk(){kl.textContent="";db.from("course_codes").select("code,course_id,student_id,redeemed_by").order("created_at",{ascending:false}).limit(20).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="margin:4px 0;font-size:.9rem";d.appendChild(h("span",{text:(x.redeemed_by?"✅ ":"🟡 ")+x.code+(x.student_id?" — "+(names[x.student_id]||"طالب محدد"):"")+" "}));if(!x.redeemed_by)d.appendChild(btn("حذف",function(){db.from("course_codes").delete().eq("code",x.code).then(lk);}));kl.appendChild(d);});});}lk();
 var perm=window.EnglirisePerm;
 if(perm&&!perm.isAdmin()){if(perm.can("homework"))gradeCard(wrap);return;}
 var asc=card("🧑‍🏫 المساعدون والصلاحيات");wrap.appendChild(asc);
 var ahint=h("p",{text:"كل مساعد بيشوف بس الأقسام والصفوف اللي مفعّلة له، والسيرفر بيرفض أي حاجة تانية. قبول الحسابات الجديدة للأستاذ بس. اختار طالب وفعّل له الأقسام والصفوف."});
 ahint.style.opacity=".75";asc.appendChild(ahint);
 var ass=h("select");ass.style.cssText="width:100%;padding:8px;border-radius:8px";asc.appendChild(ass);
 var boxes=h("div");boxes.style.cssText="display:flex;flex-wrap:wrap;gap:12px;margin:8px 0";asc.appendChild(boxes);
 var gtitle=h("p",{text:"الصفوف المسموحة (المساعد بيشوف ويعدّل بس في الصفوف دي):"});gtitle.style.cssText="margin:10px 0 2px;opacity:.85";asc.appendChild(gtitle);
 var gboxes=h("div");gboxes.style.cssText="display:flex;flex-wrap:wrap;gap:12px;margin:4px 0 8px";asc.appendChild(gboxes);
 var asm=h("p");asc.appendChild(asm);
 var asl=h("div");asc.appendChild(asl);
 var curAreas={},curGrades={};
 var GRADES=[["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]];
 var GL={grade10:"أولى ثانوي",grade11:"تانية ثانوي",grade12:"تالتة ثانوي"};
 GRADES.forEach(function(g){
  var lab=h("label");lab.style.cssText="display:flex;gap:6px;align-items:center;font-size:.95rem";
  var cb=h("input",{type:"checkbox"});cb.setAttribute("data-grade",g[0]);
  cb.addEventListener("change",function(){
   if(!ass.value){cb.checked=!cb.checked;return;}
   var on=cb.checked;
   db.rpc("set_assistant_grade",{p_user:ass.value,p_grade:g[0],p_on:on}).then(function(r){
    if(r.error){cb.checked=!on;msg(asm,r.error.message,1);return;}
    msg(asm,on?("اتفعّل الصف: "+g[1]):("اتشال الصف: "+g[1]),0);las();
   });
  });
  lab.appendChild(cb);lab.appendChild(document.createTextNode(g[1]));gboxes.appendChild(lab);
 });
 function lbl(a){return (perm&&perm.label)?perm.label(a):a;}
 var AREAS=(perm&&perm.AREAS)?perm.AREAS:["lessons","exams","homework","students","reports"];
 AREAS.forEach(function(a){
  var lab=h("label");lab.style.cssText="display:flex;gap:6px;align-items:center;font-size:.95rem";
  var cb=h("input",{type:"checkbox"});cb.setAttribute("data-area",a);
  cb.addEventListener("change",function(){
   if(!ass.value){cb.checked=!cb.checked;return;}
   var on=cb.checked;
   db.rpc("set_assistant_area",{p_user:ass.value,p_area:a,p_on:on}).then(function(r){
    if(r.error){cb.checked=!on;msg(asm,r.error.message,1);return;}
    msg(asm,on?("اتفعّل: "+lbl(a)):("اتشال: "+lbl(a)),0);las();
   });
  });
  lab.appendChild(cb);lab.appendChild(document.createTextNode(lbl(a)));boxes.appendChild(lab);
 });
 function syncBoxes(){
  var arr=curAreas[ass.value]||[];
  [].slice.call(boxes.querySelectorAll("input[data-area]")).forEach(function(cb){
   cb.checked=arr.indexOf(cb.getAttribute("data-area"))>=0;
  });
  var garr=curGrades[ass.value]||[];
  [].slice.call(gboxes.querySelectorAll("input[data-grade]")).forEach(function(cb){
   cb.checked=garr.indexOf(cb.getAttribute("data-grade"))>=0;
  });
 }
 ass.addEventListener("change",syncBoxes);
 function las(){
  db.rpc("list_assistants").then(function(r){
   asl.textContent="";
   if(r.error){asl.textContent=r.error.message;return;}
   curAreas={};curGrades={};
   (r.data||[]).forEach(function(x){curAreas[x.user_id]=x.areas||[];curGrades[x.user_id]=x.grades||[];});
   if(!(r.data||[]).length)asl.appendChild(h("p",{text:"مفيش مساعدين لسه."}));
   (r.data||[]).forEach(function(x){
    var nm=names[x.user_id]||x.full_name||"طالب";
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";
    d.appendChild(h("b",{text:"🧑‍🏫 "+nm+" "}));
    d.appendChild(h("span",{text:"— "+(x.areas.length?x.areas.map(lbl).join("، "):"بدون أقسام")}));
    d.appendChild(h("p",{text:"الصفوف: "+((x.grades||[]).length?x.grades.map(function(g){return GL[g]||g;}).join("، "):"مفيش صف لسه (مش هيشوف حاجة)")}));
    d.appendChild(btn("إزالة كل الصلاحيات",function(){
     if(!confirm("تشيل كل صلاحيات "+nm+"؟"))return;
     Promise.all(x.areas.map(function(a){return db.rpc("set_assistant_area",{p_user:x.user_id,p_area:a,p_on:false});}).concat((x.grades||[]).map(function(g){return db.rpc("set_assistant_grade",{p_user:x.user_id,p_grade:g,p_on:false});}))).then(function(){msg(asm,"اتشالت صلاحيات "+nm,0);las();});
    }));
    asl.appendChild(d);
   });
   syncBoxes();
  });
 }
 setTimeout(function(){
  Object.keys(names).forEach(function(id){ass.appendChild(h("option",{value:id,text:names[id]}));});
  las();
 },2600);

 var gh=card("↩️ تصحيحات المساعدين");wrap.appendChild(gh);
 var ghn=h("p",{text:"كل درجة حطّها مساعد، بالدرجة والتعليق القديمين. تقدر ترجّعها، والرجوع نفسه بيتسجل."});ghn.style.opacity=".75";gh.appendChild(ghn);
 var ghb=h("div");gh.appendChild(ghb);var ghm=h("div");gh.appendChild(ghm);var ghmsg=h("p");gh.appendChild(ghmsg);
 var ghOff=0;
 function snip(t){t=(t||"").trim();return t?(t.length>80?t.slice(0,80)+"…":t):"بدون تعليق";}
 function lgh(reset){
  if(reset){ghOff=0;ghb.textContent="";}
  ghm.textContent="جاري التحميل...";
  db.rpc("grade_history_list",{p_limit:15,p_offset:ghOff,p_assistants_only:true}).then(function(r){
   ghm.textContent="";
   if(r.error){ghm.textContent=r.error.message;return;}
   var rows=r.data||[];
   if(!rows.length){if(!ghOff)ghb.textContent="مفيش تصحيحات من مساعدين لسه.";return;}
   rows.forEach(function(x){
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0;font-size:.92rem";
    var when="";try{when=new Date(x.at).toLocaleString("ar-EG-u-nu-latn",{timeZone:"Africa/Cairo"});}catch(e){when=x.at;}
    if(x.kind==="revert"){
     d.appendChild(h("b",{text:"↩️ رجوع عن تصحيح"}));
     d.appendChild(h("span",{text:" • "+(x.student_name||"طالب")+" • "+(x.assignment_title||"")+" • "+when}));
     d.appendChild(h("p",{text:"الدرجة رجعت: "+(x.new_score==null?"بدون درجة":x.new_score)}));
    }else{
     d.appendChild(h("b",{text:(x.graded_by_name||"مساعد")+" صحّح: "+(x.assignment_title||"واجب")}));
     d.appendChild(h("span",{text:" • "+(x.student_name||"طالب")+" • "+(GL[x.grade]||x.grade||"")+" • "+when}));
     d.appendChild(h("p",{text:"الدرجة: "+(x.prev_score==null?"بدون درجة":x.prev_score)+" ← "+x.new_score+" | التعليق: "+snip(x.new_feedback)+(x.prev_feedback?" (كان: "+snip(x.prev_feedback)+")":"")}));
     if(x.reverted){d.appendChild(h("span",{text:"✔ اتراجع عنه"}));}
     else if(x.can_revert){
      d.appendChild(btn("تراجع (رجّع الدرجة والتعليق القديمين)",function(){
       if(!confirm("ترجّع الدرجة "+(x.prev_score==null?"لبدون درجة":x.prev_score)+" والتعليق القديم؟"))return;
       db.rpc("revert_grade",{p_history_id:x.id}).then(function(z){
        if(z.error){msg(ghmsg,z.error.message,1);return;}
        msg(ghmsg,"اتراجع عن التصحيح",0);lgh(true);laudit();
       });
      }));
     }else{d.appendChild(h("span",{text:"فيه تعديل أحدث، تراجع عنه الأول"}));}
    }
    ghb.appendChild(d);
   });
   ghOff+=rows.length;
   var tot=rows[0].total_count;
   if(tot&&ghOff<tot)ghm.appendChild(btn("تحميل المزيد ("+ghOff+" من "+tot+")",function(){lgh(false);}));
  });
 }
 lgh(true);
 var acl=card("🧾 سجل التغييرات");wrap.appendChild(acl);
 var acln=h("p",{text:"آخر 40 عملية: مين عملها، في أي قسم، وإيه اللي اتغير. السجل بيتحفظ كامل ومفيش حاجة بتمسحه."});acln.style.opacity=".75";acl.appendChild(acln);
 var acb=h("div");acl.appendChild(acb);
 acl.appendChild(btn("تحديث السجل",function(){laudit();}));
 function laudit(){
  acb.textContent="جاري التحميل...";
  db.rpc("audit_recent",{p_limit:40}).then(function(r){
   acb.textContent="";
   if(r.error){acb.textContent=r.error.message;return;}
   if(!(r.data||[]).length){acb.textContent="مفيش عمليات مسجلة بعد.";return;}
   var seen={},order=[];
   (r.data||[]).forEach(function(x){
    var key=[x.action,x.actor_name,x.at,JSON.stringify(x.details||null)].join("|");
    if(seen[key]){seen[key].n++;return;}
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0;font-size:.92rem";
    seen[key]={n:1,node:d};order.push(seen[key]);
    var when="";try{when=new Date(x.at).toLocaleString("ar-EG-u-nu-latn",{timeZone:"Africa/Cairo"});}catch(e){when=x.at;}
    var act={insert:"إضافة",update:"تعديل",delete:"حذف",grant:"منح صلاحية",revoke:"سحب صلاحية",grant_grade:"منح صف",revoke_grade:"سحب صف",revert_grade:"تراجع عن تصحيح"}[x.action]||x.action;
    var ar={lessons:"الدروس",exams:"الامتحانات",homework:"الواجبات",students:"الطلاب",reports:"التقارير",access:"الصلاحيات"}[x.area]||x.area;
    d.appendChild(h("b",{text:act+" — "+ar}));
    d.appendChild(h("span",{text:" • "+(x.actor_name||"حساب محذوف")+" • "+when}));
    var det=x.details&&x.details.changed?("الحقول: "+x.details.changed.join("، ")):(x.details&&x.details.area?("القسم: "+x.details.area):(x.details&&x.details.grade?("الصف: "+(GL[x.details.grade]||x.details.grade)):""));
    if(det)d.appendChild(h("p",{text:det}));
    acb.appendChild(d);
   });
   order.forEach(function(rec){ if(rec.n>1){ var c=h("small"); c.style.opacity=".7"; c.textContent=" ×"+rec.n; rec.node.appendChild(c); } });
  });
 }
 laudit();
 var wk=card("🖨️ ورقة عمل للطباعة");wrap.appendChild(wk);var wg=h("select");[["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]].forEach(function(o){wg.appendChild(h("option",{value:o[0],text:o[1]}));});wg.style.cssText="padding:8px;border-radius:8px";var wn=h("input",{type:"number",value:"10",min:"1",max:"50"});wn.style.cssText="width:80px;padding:8px;border-radius:8px";var wkey=h("input",{type:"checkbox"});var wlb=h("label");wlb.appendChild(wkey);wlb.appendChild(document.createTextNode(" مع الإجابات"));var wmm=h("p");
 wk.appendChild(wg);wk.appendChild(wn);wk.appendChild(wlb);
 wk.appendChild(btn("فتح للطباعة",function(){db.from("exam_question_bank").select("question,options,correct_index").eq("grade",wg.value).limit(300).then(function(r){var q=shuffle(r.data||[]).slice(0,Math.max(1,Math.min(50,Number(wn.value)||10)));if(!q.length){msg(wmm,"لا توجد أسئلة لهذا الصف",1);return;}var w=window.open("","_blank");if(!w){msg(wmm,"اسمح بالنوافذ المنبثقة",1);return;}var d=w.document;d.title="ورقة عمل";d.documentElement.dir="rtl";var st=d.createElement("style");st.textContent="body{font-family:Arial,sans-serif;max-width:720px;margin:20px auto;line-height:1.7}li{margin:4px 0}.q{margin:16px 0;page-break-inside:avoid}.k{margin-top:30px;border-top:2px solid #000;padding-top:10px}";d.head.appendChild(st);var t=d.createElement("h2");t.textContent="Englirise — ورقة عمل";d.body.appendChild(t);var nm=d.createElement("p");nm.textContent="الاسم: ____________________   التاريخ: ____________";d.body.appendChild(nm);
  q.forEach(function(x,i){var b=d.createElement("div");b.className="q";var p=d.createElement("div");p.setAttribute("dir","ltr");p.textContent=(i+1)+". "+x.question;b.appendChild(p);(x.options||[]).forEach(function(o,j){var l=d.createElement("div");l.setAttribute("dir","ltr");l.textContent="   "+"ABCD"[j]+") "+o;b.appendChild(l);});d.body.appendChild(b);});
  if(wkey.checked){var k=d.createElement("div");k.className="k";k.textContent="الإجابات: "+q.map(function(x,i){return(i+1)+"-"+"ABCD"[x.correct_index];}).join("   ");d.body.appendChild(k);}
  setTimeout(function(){w.print();},400);});}));wk.appendChild(wmm);
}
})();

/* ==== js/extras3.js ==== */
(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph){var i=h("input",{placeholder:ph,type:"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function safeUrl(u){return typeof u==="string"&&/^https:\/\//i.test(u);}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras3-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode!=="student")return;
  box=h("div");box.id="extras3-box";box.setAttribute("data-mode",mode);
  anchor.parentNode.insertBefore(box,anchor);studentUI(box,u);
 });
}
if (window.engOnChange) window.engOnChange(start); else start();
function studentUI(box,user){
 try{db.rpc("publish_due");}catch(e){}
 // 8) profile
 var pc=card("🙋 ملفي الشخصي");box.appendChild(pc);var pn=h("p");pc.appendChild(pn);
 // رقم ولي الأمر: بيتبعت من الدالة my_parent_phone() اللي بترجّع رقم صاحب الحساب بس
 var pp=h("p",{class:"exam-muted",text:""});pp.style.cssText="font-size:.85rem;margin:2px 0 6px";pc.appendChild(pp);
 try{db.rpc("my_parent_phone").then(function(r){if(r&&!r.error&&r.data){pp.textContent="📞 رقم ولي الأمر: "+r.data;}else{pp.remove();}});}catch(e){pp.remove();}
 var av="🙂",goal="";var avRow=h("div");var gi=inp("هدفي (مثلاً: أجيب 90% في الامتحان)");gi.maxLength=200;var pm=h("p");var bd=h("div");
 ["🙂","😎","🤓","🦁","🚀","⭐","🔥","📚","🏆","🦅"].forEach(function(e){var b=btn(e,function(){av=e;paint();});b.setAttribute("data-av",e);avRow.appendChild(b);});
 function paint(){[].slice.call(avRow.children).forEach(function(b){b.style.outline=b.getAttribute("data-av")===av?"2px solid var(--brand-500)":"";});}
 pc.appendChild(avRow);pc.appendChild(gi);
 pc.appendChild(btn("حفظ",function(){db.from("student_profiles").upsert({user_id:user.id,avatar:av,goal:gi.value.trim()||null,updated_at:new Date().toISOString()}).then(function(r){r.error?msg(pm,r.error.message,1):msg(pm,"تم الحفظ");});}));pc.appendChild(pm);pc.appendChild(h("h4",{text:"شاراتي"}));pc.appendChild(bd);
 Promise.all([db.from("student_profiles").select("avatar,goal").eq("user_id",user.id).maybeSingle(),db.from("profiles").select("full_name").eq("id",user.id).maybeSingle(),db.from("lesson_progress").select("lesson_id"),db.from("exam_results").select("score,total"),db.from("study_sessions").select("minutes")]).then(function(a){
  var sp=a[0].data||{};if(sp.avatar)av=sp.avatar;if(sp.goal)gi.value=sp.goal;paint();
  var L=(a[2].data||[]).length,E=a[3].data||[],S=a[4].data||[];
  pn.textContent=(av)+" "+((a[1].data&&a[1].data.full_name)||"طالب");
  var xp=L*10+E.length*20+E.reduce(function(s,e){return s+(e.total?Math.round(e.score*30/e.total):0);},0)+S.reduce(function(s,x){return s+Math.floor(x.minutes/5);},0);
  var mins=S.reduce(function(s,x){return s+x.minutes;},0);
  var all=[["📖 أول درس",L>=1],["📘 10 دروس",L>=10],["📚 25 درس",L>=25],["📝 أول امتحان",E.length>=1],["🎯 5 امتحانات",E.length>=5],["⏱ ساعة مذاكرة",mins>=60],["⭐ 100 نقطة",xp>=100],["🏆 500 نقطة",xp>=500]];
  all.forEach(function(b){var s=h("span",{text:b[0]});s.style.cssText="display:inline-block;margin:3px;padding:4px 10px;border-radius:14px;background:"+(b[1]?"var(--brand-500)":"var(--navy-800)")+";color:"+(b[1]?"#111":"#8aa")+";opacity:"+(b[1]?1:.6);bd.appendChild(s);});
 });
 // 1) notifications
 var nc=card("🔔 تنبيهات الدروس والواجبات");box.appendChild(nc);var nm=h("p");var nb=h("div");nc.appendChild(h("p",{text:"فعّلها لو عايز تنبيه لما ينزل درس أو واجب جديد (بتشتغل وإنت فاتح الموقع). إنت اللي بتقرر وتقدر توقفها."}));nc.appendChild(nb);nc.appendChild(nm);
 var pref=null;
 function drawN(){nb.textContent="";if(!("Notification" in window)){msg(nm,"المتصفح ده مش بيدعم التنبيهات",1);return;}
  if(pref&&pref.enabled&&Notification.permission==="granted"){nb.appendChild(btn("إيقاف التنبيهات",function(){db.from("notify_prefs").upsert({user_id:user.id,enabled:false,updated_at:new Date().toISOString()}).then(function(){pref.enabled=false;drawN();msg(nm,"اتوقفت");});}));msg(nm,"التنبيهات شغالة ✅");}
  else nb.appendChild(btn("تفعيل التنبيهات",function(){Notification.requestPermission().then(function(p){if(p!=="granted"){msg(nm,"لازم تسمح بالتنبيهات من المتصفح",1);return;}db.from("notify_prefs").upsert({user_id:user.id,enabled:true,last_seen:new Date().toISOString(),updated_at:new Date().toISOString()}).then(function(r){if(r.error)return msg(nm,r.error.message,1);pref={enabled:true,last_seen:new Date().toISOString()};drawN();});});}));}
 db.from("notify_prefs").select("enabled,last_seen").eq("user_id",user.id).maybeSingle().then(function(r){pref=r.data||{enabled:false};drawN();});
 function notify(t,b){try{if(navigator.serviceWorker&&navigator.serviceWorker.ready){navigator.serviceWorker.ready.then(function(reg){reg.showNotification(t,{body:b,icon:"icon-192.png",data:{url:"./"}});}).catch(function(){new Notification(t,{body:b});});}else new Notification(t,{body:b});}catch(e){}}
 function poll(){if(!pref||!pref.enabled||!("Notification" in window)||Notification.permission!=="granted")return;var since=pref.last_seen||new Date().toISOString();var now=new Date().toISOString();
  Promise.all([db.from("lessons").select("title").gt("created_at",since).limit(3),db.from("assignments").select("title").gt("created_at",since).limit(3)]).then(function(a){
   (a[0].data||[]).forEach(function(x){notify("درس جديد",x.title);});(a[1].data||[]).forEach(function(x){notify("واجب جديد",x.title);});
   pref.last_seen=now;db.from("notify_prefs").update({last_seen:now}).eq("user_id",user.id).then(function(){});});}
 if(window.engOnChange)window.engOnChange(poll,{debounce:1500});else poll();setTimeout(poll,4000);
 // 5) weekly challenge
 var wc=card("🏁 تحدي الأسبوع (طلاب صفك)");box.appendChild(wc);var wl=h("div");wc.appendChild(h("p",{text:"10 نقاط للدرس، 20 للامتحان، 5 للتحدي اليومي الصح. بيتصفّر كل أسبوع. الاسم الأول بس، وممكن تخفي اسمك من لوحة الأوائل."}));wc.appendChild(wl);
 db.rpc("weekly_challenge_board").then(function(r){if(r.error){wl.textContent=r.error.message;return;}var d=r.data||[];if(!d.length){wl.textContent="لسه محدش بدأ الأسبوع ده. كن الأول!";return;}d.forEach(function(x){var p=h("p",{text:x.rnk+". "+x.first_name+" — "+x.points+" نقطة"+(x.is_me?" (إنت)":"")});if(x.is_me)p.style.fontWeight="bold";wl.appendChild(p);});});
 // 6) mistakes to lessons
 var mc=card("🧭 غلطاتي في الامتحانات: راجع الدرس");box.appendChild(mc);var ml=h("div");mc.appendChild(ml);
 db.rpc("my_exam_mistakes").then(function(r){if(r.error){ml.textContent=r.error.message;return;}var d=r.data||[];if(!d.length){ml.textContent=(window.engText&&window.engText("empty.mistakes"))||"مفيش غلطات متسجلة لسه.";return;}d.slice(0,12).forEach(function(x){var p=h("p");p.appendChild(h("span",{text:"❌ "+x.question+" "}));if(x.lesson_id){var a=h("a",{href:"course.html#l-"+x.lesson_id,text:"راجع: "+x.lesson_title});a.style.color="var(--brand-500)";p.appendChild(a);}else p.appendChild(h("small",{text:"(مفيش درس مراجعة مربوط)"}));ml.appendChild(p);});});
 // 4) picture cards
 var vc=card("🖼️ بطاقات مفردات بالصور");box.appendChild(vc);var va=h("div");vc.appendChild(va);
 db.from("vocab_words").select("word,meaning,emoji,image_url").or("emoji.not.is.null,image_url.not.is.null").limit(60).then(function(r){var w=shuffle(r.data||[]);if(!w.length){va.textContent=(window.engText&&window.engText("empty.vocab"))||"مفيش بطاقات بصور لسه. المدرس هيضيفها.";return;}w.slice(0,12).forEach(function(x){var c=h("div");c.style.cssText="display:inline-block;width:140px;margin:6px;padding:10px;border-radius:12px;background:#12202f;text-align:center;cursor:pointer;vertical-align:top";var pic;if(safeUrl(x.image_url)){pic=h("img",{src:x.image_url,alt:"",loading:"lazy"});pic.style.cssText="max-width:100%;height:80px;object-fit:contain";}else{pic=h("div",{text:x.emoji||"🔤"});pic.style.fontSize="3rem";}
   var t=h("div",{text:"اضغط لتشوف"});t.style.marginTop="6px";var open=false;c.appendChild(pic);c.appendChild(t);c.addEventListener("click",function(){open=!open;t.textContent=open?x.word+" = "+x.meaning:"اضغط لتشوف";if(open){try{var u=new SpeechSynthesisUtterance(x.word);u.lang="en-US";speechSynthesis.speak(u);}catch(e){}}});va.appendChild(c);});});
 // 7) offline
 var oc=card("📥 مذاكرة بدون نت");box.appendChild(oc);var om=h("p");var ov=h("div");
 oc.appendChild(h("p",{text:"نزّل نصوص الدروس والمفردات على جهازك وذاكرها بدون إنترنت (الفيديوهات محتاجة نت)."}));
 oc.appendChild(btn("تحميل الآن",function(){msg(om,"جاري التحميل...");Promise.all([db.from("lessons").select("id,title,content").limit(200),db.from("vocab_words").select("word,meaning,example").limit(400)]).then(function(a){if(a[0].error||a[1].error)return msg(om,"فشل التحميل",1);try{localStorage.setItem("eng_offline_"+user.id,JSON.stringify({at:new Date().toISOString(),lessons:a[0].data||[],vocab:a[1].data||[]}));msg(om,"تم حفظ "+(a[0].data||[]).length+" درس و"+(a[1].data||[]).length+" كلمة");showOff();}catch(e){msg(om,"المساحة ممتلئة",1);}});}));
 oc.appendChild(btn("حذف المحفوظ",function(){localStorage.removeItem("eng_offline_"+user.id);ov.textContent="";msg(om,"اتمسح");}));oc.appendChild(om);oc.appendChild(ov);
 function showOff(){ov.textContent="";var s=null;try{s=JSON.parse(localStorage.getItem("eng_offline_"+user.id)||"null");}catch(e){}if(!s)return;ov.appendChild(h("p",{text:"محفوظ بتاريخ "+new Date(s.at).toLocaleString("ar-EG-u-nu-latn")}));
  var sel=h("select");sel.style.cssText="width:100%;padding:8px;border-radius:8px";sel.appendChild(h("option",{value:"v",text:"المفردات"}));s.lessons.forEach(function(l,i){sel.appendChild(h("option",{value:String(i),text:l.title}));});var body=h("div");body.style.cssText="white-space:pre-wrap;margin-top:8px";
  function render(){body.textContent="";if(sel.value==="v"){s.vocab.forEach(function(w){body.appendChild(h("div",{text:w.word+" = "+w.meaning}));});}else{body.textContent=s.lessons[Number(sel.value)].content||"";}}
  sel.addEventListener("change",render);ov.appendChild(sel);ov.appendChild(body);render();}
 showOff();
 // 20) referral
 var rc=card("🎁 ادعُ صاحبك");box.appendChild(rc);var rb=h("div");rc.appendChild(rb);
 db.rpc("my_referral").then(function(r){if(r.error){rb.textContent=r.error.message;return;}var d=r.data||{};rb.appendChild(h("p",{text:"كودك: "+d.code+" — دعوت "+d.invited+" (نقاط الإحالة: "+d.points+")"}));rb.appendChild(h("p",{text:"كل صاحب يستخدم كودك بيديك 50 نقطة. شاركه بنفسك."}));
  if(!d.used_code){var ri=inp("عندك كود من صاحبك؟");ri.style.textTransform="uppercase";var rm=h("p");rb.appendChild(ri);rb.appendChild(btn("استخدم الكود",function(){var c=ri.value.trim();if(!c)return;db.rpc("redeem_referral",{p_code:c}).then(function(x){if(x.error||x.data!==true)return msg(rm,"الكود غير صحيح",1);msg(rm,"تم، شكراً");ri.value="";});}));rb.appendChild(rm);}});
 // 17) testimonials (admin-entered)
 var tc=card("🌟 آراء الطلاب");db.from("testimonials").select("author_label,body,result_text").eq("published",true).order("position").limit(10).then(function(r){var d=r.data||[];if(!d.length)return;box.appendChild(tc);d.forEach(function(x){var p=h("p",{text:"“"+x.body+"” — "+x.author_label+(x.result_text?" ("+x.result_text+")":"")});tc.appendChild(p);});});
}
})();

/* ==== js/extras4.js ==== */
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

/* ==== js/extras5.js ==== */
(function(){
"use strict";
var db=null;
var EN={"🎓 مستواي في الإنجليزي":"🎓 My English level","تقدير تقريبي من نتايج امتحاناتك (مش اختبار رسمي). بيتحدث تلقائي.":"A rough estimate from your exam results (not an official test). Updates automatically.","مستواك التقريبي: ":"Your approximate level: ","من متوسط آخر امتحانات: ":"Based on the average of your last exams: ","خد امتحان الأول عشان نقدر مستواك.":"Take an exam first so we can estimate your level.",
"📚 بنك أسئلة سنين سابقة":"📚 Past-paper bank","كل السنين":"All years","كل الوحدات":"All units","وحدة ":"Unit ","ابدأ التدريب":"Start practice","مفيش أسئلة سنين سابقة لسه. المدرس هيضيفها.":"No past-paper questions yet. Your teacher will add them.","الإجابة الصح: ":"Correct answer: ","✔ صح":"✔ Correct","✖ غلط":"✖ Wrong","اسمع السؤال":"Hear the question",
"⏱️ امتحان تجريبي":"⏱️ Mock exam","عدد الأسئلة":"Number of questions","ابدأ الامتحان التجريبي":"Start mock exam","تسليم":"Submit","الوقت خلص":"Time is up","نتيجتك: ":"Your score: ","الوقت المتبقي: ":"Time left: ","الامتحان التجريبي بيتحسب بزمن تقريبي (دقيقة ونص للسؤال) من أسئلة السنين السابقة.":"The mock exam uses a timer of about 1.5 minutes per question, from past-paper questions.",
"💡 الأخطاء الشائعة في الدرس":"💡 Common mistakes in the lesson","اختار درس":"Choose a lesson","مفيش ملاحظات للدرس ده لسه.":"No notes for this lesson yet.",
"🔎 قاموس":"🔎 Dictionary","اكتب كلمة إنجليزي":"Type an English word","بحث":"Search","احفظ الكلمة":"Save word","كلماتي المحفوظة":"My saved words","مش لاقي الكلمة":"Word not found","تم الحفظ":"Saved","حذف":"Delete",
"🔊 اقرأ النص بصوت عالي":"🔊 Read aloud","النص":"Text","تشغيل":"Play","إيقاف":"Stop","المتصفح مش بيدعم القراءة الصوتية":"Your browser does not support speech",
"✍️ مشروع الكتابة الأسبوعي":"✍️ Weekly writing project","موضوع الأسبوع: ":"This week's topic: ","اكتب هنا بالإنجليزي":"Write here in English","حلل":"Analyze","ابعت للمدرس":"Send to teacher","تم الإرسال":"Sent","عدد الكلمات: ":"Words: ","مفيش ملاحظات واضحة. شغل ممتاز!":"No obvious issues. Great work!",
"👥 غرفة المذاكرة":"👥 Study room","غرفة لطلاب صفك بس، المدرس بيراقبها. الأسماء الأولى بس. ممنوع روابط وأرقام.":"For students in your grade only, moderated by the teacher. First names only. No links or numbers.","اكتب رسالة قصيرة":"Write a short message","إرسال":"Send","تحديث":"Refresh","بلّغ":"Report","تم التبليغ":"Reported","مفيش رسائل لسه.":"No messages yet.","احذف":"Delete",
"📅 تقويمي":"📅 My calendar","تنزيل ملف التقويم (.ics)":"Download calendar file (.ics)","مفيش مواعيد قادمة.":"No upcoming events.","درس في الخطة: ":"Plan lesson: ","امتحان يفتح: ":"Exam opens: ","امتحان يقفل: ":"Exam closes: ","حصة: ":"Live session: ","تسليم واجب: ":"Assignment due: ",
"👨‍👩‍👦 تقرير ولي الأمر":"👨‍👩‍👦 Parent report","نسخ التقرير":"Copy report","تم النسخ":"Copied","رابط ولي الأمر (للقراءة فقط)":"Parent link (read only)","مفيش رابط متفعل. المدرس بيفعله.":"No link enabled yet. The teacher enables it.",
"🧭 الدرس اللي بعده ليك":"🧭 Your next lesson","خلصت كل الدروس المتاحة 👏":"You finished all available lessons 👏","غلطات فيه: ":"mistakes in it: ",
"🃏 بطاقاتي":"🃏 My flashcards","الوجه الأمامي":"Front","الوجه الخلفي":"Back","اربطها بدرس (اختياري)":"Link to a lesson (optional)","إضافة":"Add","مراجعة النهارده":"Review today","اضغط لتشوف":"Tap to reveal","عرفتها":"Got it","لسه":"Not yet","مفيش بطاقات مستحقة النهارده 🎉":"No cards due today 🎉",
"📝 مراجعة الوحدة في صفحة":"📝 One-page unit review","اختار وحدة":"Choose a unit","طباعة / حفظ PDF":"Print / Save PDF","الدروس":"Lessons","المفردات":"Vocabulary","ملاحظات":"Notes",
"📈 تطوري على مدار الشهور":"📈 My progress over the months","مفيش بيانات كفاية لسه.":"Not enough data yet.","متوسط الدرجات %":"Average score %",
"🏅 شهادات الوحدات":"🏅 Unit certificates","ختمت الوحدة":"Unit completed","شهادة":"Certificate","كمّل دروس الوحدة عشان تاخد شهادتها.":"Finish a unit's lessons to earn its certificate.",
"🏆 متصدرين الشهر":"🏆 Monthly leaders","مفيش نقاط الشهر ده لسه.":"No points this month yet.","اللقب: بطل الشهر":"Title: Month Champion","اللقب: وصيف الشهر":"Title: Month Runner-up","اللقب: المركز الثالث":"Title: Third place","الجوايز رمزية (ألقاب وشارات) وبتتصفر أول كل شهر.":"Prizes are symbolic (titles and badges) and reset each month.",
"🎧 تدريب سمع":"🎧 Listening practice","اسمع الكلمة واختار معناها":"Listen to the word and choose its meaning","ابدأ":"Start","محتاج مفردات للصف.":"Vocabulary for your grade is needed.",
"🎫 تذاكر الدعم":"🎫 Support tickets","موضوع التذكرة":"Ticket subject","اكتب مشكلتك أو سؤالك":"Write your problem or question","افتح تذكرة":"Open ticket","مفتوحة":"Open","اتحلت":"Solved","رد":"Reply","المدرس":"Teacher","أنا":"Me","التذاكر بين الطالب والمدرس بس.":"Tickets are between the student and the teacher only.","مفيش تذاكر.":"No tickets.","طالب":"Student"};
function lang(){try{return localStorage.getItem("site-language")==="en"?"en":"ar";}catch(e){return "ar";}}
function t(s){return lang()==="en"&&EN[s]?EN[s]:s;}
function h(tg,a,k){var e=document.createElement(tg);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:t(title)}));return c;}
function btn(tx,f){var b=h("button",{type:"button",class:"btn",text:t(tx)});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph,ty){var i=h("input",{placeholder:t(ph),type:ty||"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:t(ph),maxlength:String(max)});i.style.cssText="width:100%;min-height:90px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function sel(){var s=h("select");s.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";return s;}
function opt(s,v,tx){s.appendChild(h("option",{value:v,text:tx}));}
function msg(el,tx,bad){el.textContent=t(tx);el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var x=a[i];a[i]=a[j];a[j]=x;}return a;}
function speak(tx){try{var u=new SpeechSynthesisUtterance(tx);u.lang="en-US";u.rate=0.9;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}}
function pct(x){return x.total?Math.round(x.score*100/x.total):0;}
function printWin(title,build){var w=window.open("","_blank");if(!w)return false;var d=w.document;d.title=title;d.documentElement.dir=lang()==="en"?"ltr":"rtl";var st=d.createElement("style");st.textContent="body{font-family:system-ui,sans-serif;padding:24px;max-width:780px;margin:auto}h1{color:#0a3d62}h2{border-bottom:1px solid #ccc;padding-bottom:4px}pre{white-space:pre-wrap;font-family:inherit}.cert{border:6px double #0a3d62;padding:40px;text-align:center}";d.head.appendChild(st);
 function P(tx,tg){var e=d.createElement(tg||"p");e.textContent=tx;d.body.appendChild(e);return e;}build(P,d);setTimeout(function(){try{w.print();}catch(e){}},400);return true;}
var GL={grade10:"أولى ثانوي",grade11:"تانية ثانوي",grade12:"تالتة ثانوي"};
// generic quiz runner. items: {q,opts[],correct,speakText}
function runQuiz(box,items,o){
 box.textContent="";var ans={},done=false,timer=null;var tm=h("p");box.appendChild(tm);
 var els=items.map(function(it,i){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";d.appendChild(h("p",{text:(i+1)+". "+it.q}));
  if(it.speakText)d.appendChild(btn("اسمع السؤال",function(){speak(it.speakText);}));
  var bs=it.opts.map(function(tx,k){var b=h("button",{type:"button",class:"btn",text:tx});b.style.margin="3px";b.addEventListener("click",function(){if(done||(ans[i]!==undefined&&o.instant))return;ans[i]=k;bs.forEach(function(x,j){x.style.outline=j===k?"2px solid var(--brand-500)":"";});if(o.instant)mark(i);});d.appendChild(b);return b;});
  var r=h("p");d.appendChild(r);box.appendChild(d);return{bs:bs,r:r};});
 function mark(i){var e=els[i],c=items[i].correct;e.bs[c].style.background="#2e7d32";if(ans[i]!==c){if(ans[i]!==undefined)e.bs[ans[i]].style.background="#b23b3b";e.r.textContent=t("✖ غلط")+" — "+t("الإجابة الصح: ")+items[i].opts[c];}else e.r.textContent=t("✔ صح");}
 function finish(why){if(done)return;done=true;if(timer)clearInterval(timer);var c=0;items.forEach(function(it,i){if(ans[i]===it.correct)c++;if(!o.instant)mark(i);});
  var rs=h("p",{text:(why?t(why)+" — ":"")+t("نتيجتك: ")+c+"/"+items.length});rs.style.cssText="font-weight:bold;color:var(--brand-500)";box.insertBefore(rs,box.firstChild);if(o.onDone)o.onDone(c,items.length);}
 if(o.minutes){var left=Math.round(o.minutes*60),t0=Date.now();function tick(){var s=left-Math.round((Date.now()-t0)/1000);if(s<=0){tm.textContent="";finish("الوقت خلص");return;}tm.textContent=t("الوقت المتبقي: ")+Math.floor(s/60)+":"+("0"+(s%60)).slice(-2);}tick();timer=setInterval(tick,1000);}
 if(!o.instant)box.appendChild(btn("تسليم",function(){finish();}));
 return {finish:finish,secs:function(){return o.minutes?Math.round(Date.now()/1000):0;}};
}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras5-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode==="student")mode="student-"+lang();
  if(mode===cur)return;
  /* الكروت ممكن تتشال من الصندوق وتتحرك في مكان تاني في الصفحة. لو لسه موجودة
     في الصفحة، مش بنعيد بناءها ولا بنعيد قراءة الداتا. */
  var built=document.getElementById("x5-cal");
  if(built && built.isConnected && window.__x5builtFor===mode){ return; }
  if(box)box.remove();
  if(mode.indexOf("student")!==0)return;
  window.__x5builtFor=mode;
  box=h("div");box.id="extras5-box";box.setAttribute("data-mode",mode);
  anchor.parentNode.insertBefore(box,anchor);studentUI(box,u);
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
function studentUI(box,user){
 var uid=user.id,grade=null,name="";
 var C={};
 var ready=Promise.all([db.from("profiles").select("full_name,grade").eq("id",uid).maybeSingle(),db.from("lessons").select("id,title,unit,content").limit(500),db.from("lesson_progress").select("lesson_id,completed_at"),db.from("exam_results").select("exam_id,score,total,created_at").order("created_at"),db.from("study_sessions").select("minutes,created_at")]).then(function(a){
  var p=a[0].data||{};grade=p.grade;name=p.full_name||"";C.lessons=a[1].data||[];C.prog=a[2].data||[];C.exams=a[3].data||[];C.study=a[4].data||[];});
 ready.then(function(){build();});
 function build(){
 // 1) level
 var lc=card("🎓 مستواي في الإنجليزي");box.appendChild(lc);lc.appendChild(h("p",{text:t("تقدير تقريبي من نتايج امتحاناتك (مش اختبار رسمي). بيتحدث تلقائي.")}));
 var last=C.exams.slice(-5).map(pct);
 if(!last.length)lc.appendChild(h("p",{text:t("خد امتحان الأول عشان نقدر مستواك.")}));else{var av=Math.round(last.reduce(function(s,x){return s+x;},0)/last.length);var lv=av<35?"A1":av<50?"A2":av<65?"B1":av<80?"B2":"C1";var p1=h("p",{text:t("مستواك التقريبي: ")+lv});p1.style.cssText="font-size:1.4rem;font-weight:bold;color:var(--brand-500)";lc.appendChild(p1);lc.appendChild(h("p",{text:t("من متوسط آخر امتحانات: ")+av+"%"}));}
 // 2+3) past papers & mock
 var pc=card("📚 بنك أسئلة سنين سابقة");box.appendChild(pc);var pyr=sel(),pun=sel(),pbox=h("div");
 db.from("past_papers").select("id,year,unit,question,options,correct_index").limit(2000).then(function(r){var P=r.data||[];C.papers=P;
  if(!P.length){pc.appendChild(h("p",{text:t("مفيش أسئلة سنين سابقة لسه. المدرس هيضيفها.")}));return;}
  opt(pyr,"",t("كل السنين"));opt(pun,"",t("كل الوحدات"));
  var ys={},us={};P.forEach(function(x){ys[x.year]=1;if(x.unit)us[x.unit]=1;});Object.keys(ys).sort().reverse().forEach(function(y){opt(pyr,y,y);});Object.keys(us).sort().forEach(function(x){opt(pun,x,t("وحدة ")+x);});
  pc.appendChild(pyr);pc.appendChild(pun);
  function pick(){return P.filter(function(x){return(!pyr.value||String(x.year)===pyr.value)&&(!pun.value||String(x.unit)===pun.value);});}
  function toItems(a){return a.map(function(x){return{q:x.question,opts:x.options,correct:x.correct_index,speakText:x.question};});}
  pc.appendChild(btn("ابدأ التدريب",function(){var a=shuffle(pick()).slice(0,20);if(!a.length)return;runQuiz(pbox,toItems(a),{instant:true});}));pc.appendChild(pbox);
  var mc=card("⏱️ امتحان تجريبي");box.insertBefore(mc,pc.nextSibling);mc.appendChild(h("p",{text:t("الامتحان التجريبي بيتحسب بزمن تقريبي (دقيقة ونص للسؤال) من أسئلة السنين السابقة.")}));
  var mn=sel();[10,20,30].forEach(function(n){opt(mn,String(n),t("عدد الأسئلة")+": "+n);});var mb=h("div");mc.appendChild(mn);
  mc.appendChild(btn("ابدأ الامتحان التجريبي",function(){var n=Number(mn.value),a=shuffle(P).slice(0,n);if(!a.length)return;var t0=Date.now();runQuiz(mb,toItems(a),{minutes:a.length*1.5,onDone:function(c,tot){db.from("mock_results").insert({correct:c,total:tot,seconds:Math.round((Date.now()-t0)/1000)}).then(function(){});}});}));mc.appendChild(mb);
 });
 // 16) listening
 var lsc=card("🎧 تدريب سمع");box.appendChild(lsc);lsc.appendChild(h("p",{text:t("اسمع الكلمة واختار معناها")}));var lsb=h("div");
 lsc.appendChild(btn("ابدأ",function(){db.from("vocab_words").select("word,meaning").limit(300).then(function(r){var V=r.data||[];if(V.length<4){lsb.textContent=t("محتاج مفردات للصف.");return;}var a=shuffle(V).slice(0,8);var items=a.map(function(w){var wr=shuffle(V.filter(function(x){return x.meaning!==w.meaning;})).slice(0,3).map(function(x){return x.meaning;});var o=shuffle(wr.concat([w.meaning]));return{q:"🔊",opts:o,correct:o.indexOf(w.meaning),speakText:w.word};});runQuiz(lsb,items,{instant:true});});}));lsc.appendChild(lsb);
 // 4) tips
 var tc=card("💡 الأخطاء الشائعة في الدرس");box.appendChild(tc);var ts=sel(),tb=h("div");opt(ts,"",t("اختار درس"));C.lessons.forEach(function(l){opt(ts,l.id,l.title);});tc.appendChild(ts);tc.appendChild(tb);
 ts.addEventListener("change",function(){tb.textContent="";if(!ts.value)return;db.from("lesson_tips").select("body").eq("lesson_id",ts.value).order("created_at").then(function(r){var d=r.data||[];if(!d.length)tb.textContent=t("مفيش ملاحظات للدرس ده لسه.");d.forEach(function(x){tb.appendChild(h("p",{text:"• "+x.body}));});});});
 // 5) dictionary
 var dc=card("🔎 قاموس");box.appendChild(dc);var di=inp("اكتب كلمة إنجليزي"),dr=h("div"),dm=h("p"),sw=h("div"),cur=null;dc.appendChild(di);
 function loadSaved(){sw.textContent="";db.from("saved_words").select("id,word,meaning").order("created_at",{ascending:false}).limit(50).then(function(r){var d=r.data||[];if(d.length)sw.appendChild(h("strong",{text:t("كلماتي المحفوظة")}));d.forEach(function(x){var p=h("p",{text:x.word+" = "+x.meaning+" "});p.appendChild(btn("حذف",function(){db.from("saved_words").delete().eq("id",x.id).then(loadSaved);}));sw.appendChild(p);});});}
 dc.appendChild(btn("بحث",function(){var w=di.value.trim().toLowerCase().replace(/[%_]/g,"");dr.textContent="";dm.textContent="";cur=null;if(!w||w.length>60)return;
  db.from("vocab_words").select("word,meaning").ilike("word",w).limit(1).then(function(r){var v=(r.data||[])[0];if(v){cur={word:v.word,meaning:v.meaning};show();return;}
   fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(w)).then(function(x){return x.ok?x.json():null;}).then(function(j){if(!j||!j[0]){dr.textContent=t("مش لاقي الكلمة");return;}var m=j[0].meanings&&j[0].meanings[0];var def=m&&m.definitions&&m.definitions[0]&&m.definitions[0].definition;cur={word:w,meaning:((m&&m.partOfSpeech)?"("+m.partOfSpeech+") ":"")+(def||"").slice(0,300)};show();}).catch(function(){dr.textContent=t("مش لاقي الكلمة");});});}));
 function show(){dr.textContent=cur.word+" = "+cur.meaning;dr.appendChild(btn("🔊",function(){speak(cur.word);}));dr.appendChild(btn("احفظ الكلمة",function(){db.from("saved_words").insert({word:cur.word.slice(0,80),meaning:cur.meaning.slice(0,400)}).then(function(r){r.error?msg(dm,r.error.message,1):(msg(dm,"تم الحفظ"),loadSaved());});}));}
 dc.appendChild(dr);dc.appendChild(dm);dc.appendChild(sw);loadSaved();
 // 6) read aloud
 var rc=card("🔊 اقرأ النص بصوت عالي");box.appendChild(rc);var rs=sel(),rt=ta("النص",3000),rv=h("div");rv.style.cssText="line-height:2;margin:6px 0";opt(rs,"",t("اختار درس"));C.lessons.forEach(function(l){if(l.content)opt(rs,l.id,l.title);});rc.appendChild(rs);rc.appendChild(rt);rc.appendChild(rv);
 rs.addEventListener("change",function(){var l=C.lessons.filter(function(x){return x.id===rs.value})[0];if(l)rt.value=(l.content||"").slice(0,3000);});
 rc.appendChild(btn("تشغيل",function(){if(!("speechSynthesis" in window)){rv.textContent=t("المتصفح مش بيدعم القراءة الصوتية");return;}var tx=rt.value.trim();if(!tx)return;rv.textContent="";var spans=[],re=/\S+/g,m;while((m=re.exec(tx))){var sp=h("span",{text:m[0]+" "});sp._s=m.index;sp._e=m.index+m[0].length;spans.push(sp);rv.appendChild(sp);}
  var u=new SpeechSynthesisUtterance(tx);u.lang="en-US";u.rate=0.85;u.onboundary=function(ev){spans.forEach(function(sp){var on=ev.charIndex>=sp._s&&ev.charIndex<sp._e;sp.style.background=on?"var(--brand-500)":"";sp.style.color=on?"#111":"";});};u.onend=function(){spans.forEach(function(sp){sp.style.background="";sp.style.color="";});};speechSynthesis.cancel();speechSynthesis.speak(u);}));
 rc.appendChild(btn("إيقاف",function(){try{speechSynthesis.cancel();}catch(e){}}));
 // 7) writing
 var wc=card("✍️ مشروع الكتابة الأسبوعي");box.appendChild(wc);var wp=h("p"),wi=ta("اكتب هنا بالإنجليزي",6000),wr=h("div"),wm=h("p");wc.appendChild(wp);wc.appendChild(wi);
 db.from("writing_prompts").select("prompt").order("created_at",{ascending:false}).limit(1).then(function(r){var d=(r.data||[])[0];if(d)wp.textContent=t("موضوع الأسبوع: ")+d.prompt;});
 function grammar(tx){var is=[],s=tx;var words=tx.trim().split(/\s+/).filter(Boolean);
  if(/(^|[.!?]\s+)[a-z]/.test(tx))is.push("جملة بتبدأ بحرف small. ابدأ الجملة بحرف كبير.");
  if(/\bi\b/.test(tx))is.push('كلمة "I" لازم تتكتب حرف كبير.');
  var rp=tx.match(/\b(\w+)\s+\1\b/i);if(rp)is.push('كلمة متكررة: "'+rp[1]+'".');
  if(/\b(he|she|it)\s+(go|have|do|don't|like|play|study|want|need)\b/i.test(tx))is.push("مع he/she/it الفعل بياخد s: goes, has, does, doesn't, likes.");
  if(/\b(I|you|we|they)\s+(goes|has|does|doesn't)\b/i.test(tx))is.push("مع I/you/we/they استخدم go, have, do, don't.");
  if(/\b(didn't|did not)\s+\w+(ed)\b/i.test(tx))is.push("بعد didn't استخدم الفعل في الشكل الأول (didn't go مش didn't went).");
  if(/\bmore\s+(better|easier|bigger|faster)\b/i.test(tx))is.push('"more better" غلط. قول better.');
  if(/\ba\s+[aeiou]\w+/i.test(tx))is.push('قبل الحرف المتحرك استخدم "an" (an apple).');
  if(/ {2,}/.test(tx))is.push("فيه مسافات زيادة.");
  if(words.length>3&&!/[.!?]\s*$/.test(tx.trim()))is.push("الجملة الأخيرة من غير علامة ترقيم.");
  return{issues:is,count:words.length};}
 wc.appendChild(btn("حلل",function(){var g=grammar(wi.value);wr.textContent="";wr.appendChild(h("p",{text:t("عدد الكلمات: ")+g.count}));if(!g.issues.length)wr.appendChild(h("p",{text:t("مفيش ملاحظات واضحة. شغل ممتاز!")}));g.issues.forEach(function(x){wr.appendChild(h("p",{text:"• "+x}));});}));
 wc.appendChild(btn("ابعت للمدرس",function(){var b=wi.value.trim();if(!b)return;var pr=wp.textContent?wp.textContent+"\n\n":"";db.from("writing_submissions").insert({body:(pr+b).slice(0,6000)}).then(function(r){r.error?msg(wm,r.error.message,1):msg(wm,"تم الإرسال");});}));wc.appendChild(wr);wc.appendChild(wm);
 // 8) room
 var oc=card("👥 غرفة المذاكرة");box.appendChild(oc);oc.appendChild(h("p",{text:t("غرفة لطلاب صفك بس، المدرس بيراقبها. الأسماء الأولى بس. ممنوع روابط وأرقام.")}));var ol=h("div"),oi=inp("اكتب رسالة قصيرة"),om=h("p");oi.maxLength=300;
 function loadR(){if(!document.body.contains(oc))return;db.rpc("room_feed").then(function(r){ol.textContent="";if(r.error){ol.textContent=r.error.message;return;}var d=r.data||[];if(!d.length)ol.textContent=t("مفيش رسائل لسه.");d.forEach(function(x){var p=h("p");p.appendChild(h("strong",{text:x.first_name+": "}));p.appendChild(document.createTextNode(x.body+" "));
  if(x.is_mine)p.appendChild(btn("احذف",function(){db.rpc("room_delete_mine",{p_id:x.id}).then(loadR);}));else p.appendChild(btn("بلّغ",function(){db.rpc("room_report",{p_id:x.id}).then(function(){msg(om,"تم التبليغ");});}));ol.appendChild(p);});});}
 oc.appendChild(oi);oc.appendChild(btn("إرسال",function(){var b=oi.value.trim();if(!b)return;db.rpc("room_post",{p_body:b}).then(function(r){if(r.error){msg(om,r.error.message,1);return;}oi.value="";loadR();});}));oc.appendChild(btn("تحديث",loadR));oc.appendChild(om);oc.appendChild(ol);loadR();
 /* كان بيقرأ غرفة المذاكرة كل 45 ثانية للأبد. الغرفة بتتحدّث بزرار «تحديث» وبعد الإرسال، ولما الطالب يرجع للتاب. */
 document.addEventListener("visibilitychange",function(){if(!document.hidden)loadR();});
 // 9) calendar
 var cc=card("📅 تقويمي");cc.id="x5-cal";box.appendChild(cc);var cl=h("div");cc.appendChild(cl);var ev=[];
 var now=new Date(),lim=new Date(now.getTime()+45*864e5);
 /* الأربع قراءات دي كانت بتتعمل من جديد مع كل إعادة بناء للكارت. بقى ليها كاش
    خمس دقايق على مستوى الصفحة، فبتتعمل مرة واحدة في الجلسة تقريبًا. */
 function x5CalData(){
  var c=window.__x5cal;
  if(c && Date.now()-c.t<300000) return Promise.resolve(c.data);
  return Promise.all([db.from("weekly_lesson_plan").select("lesson_id,week_start").gte("week_start",new Date(now.getTime()-7*864e5).toISOString().slice(0,10)).order("week_start").limit(60),db.from("exams").select("title,opens_at,closes_at,published").eq("published",true).limit(60),db.from("live_sessions").select("title,starts_at").eq("published",true).gte("starts_at",now.toISOString()).limit(30),db.from("assignments").select("title,due_at").eq("published",true).gte("due_at",now.toISOString()).limit(30)]).then(function(a){
   window.__x5cal={t:Date.now(), data:a};
   return a;
  });
 }
 x5CalData().then(function(a){
  var lt={};C.lessons.forEach(function(l){lt[l.id]=l.title;});
  (a[0].data||[]).forEach(function(x){ev.push({d:new Date(x.week_start+"T00:00:00"),allDay:true,tx:t("درس في الخطة: ")+(lt[x.lesson_id]||"")});});
  (a[1].data||[]).forEach(function(x){if(x.opens_at)ev.push({d:new Date(x.opens_at),tx:t("امتحان يفتح: ")+x.title});if(x.closes_at)ev.push({d:new Date(x.closes_at),tx:t("امتحان يقفل: ")+x.title});});
  (a[2].data||[]).forEach(function(x){ev.push({d:new Date(x.starts_at),tx:t("حصة: ")+x.title});});
  (a[3].data||[]).forEach(function(x){ev.push({d:new Date(x.due_at),tx:t("تسليم واجب: ")+x.title});});
  ev=ev.filter(function(e){return e.d>=new Date(now.getTime()-7*864e5)&&e.d<=lim;}).sort(function(x,y){return x.d-y.d;});
  if(!ev.length){cl.textContent=t("مفيش مواعيد قادمة.");return;}
  ev.forEach(function(e){cl.appendChild(h("p",{text:"📌 "+e.d.toLocaleDateString(lang()==="en"?"en-GB":"ar-EG-u-nu-latn")+(e.allDay?"":" "+e.d.toLocaleTimeString(lang()==="en"?"en-GB":"ar-EG-u-nu-latn",{hour:"2-digit",minute:"2-digit"}))+" — "+e.tx}));});
  cc.appendChild(btn("تنزيل ملف التقويم (.ics)",function(){function z(n){return("0"+n).slice(-2);}function ds(d){return d.getUTCFullYear()+z(d.getUTCMonth()+1)+z(d.getUTCDate())+"T"+z(d.getUTCHours())+z(d.getUTCMinutes())+"00Z";}
   var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Englirise//AR"];ev.forEach(function(e,i){L.push("BEGIN:VEVENT","UID:eng-"+i+"-"+e.d.getTime()+"@englirise","DTSTAMP:"+ds(new Date()));if(e.allDay)L.push("DTSTART;VALUE=DATE:"+e.d.getFullYear()+z(e.d.getMonth()+1)+z(e.d.getDate()));else L.push("DTSTART:"+ds(e.d));L.push("SUMMARY:"+e.tx.replace(/[\r\n,;]/g," "),"END:VEVENT");});L.push("END:VCALENDAR");
   var bl=new Blob([L.join("\r\n")],{type:"text/calendar"});var a2=h("a",{href:URL.createObjectURL(bl),download:"englirise.ics"});document.body.appendChild(a2);a2.click();a2.remove();}));
 });
 // 10) parent report
 var qc=card("👨‍👩‍👦 تقرير ولي الأمر");box.appendChild(qc);var wk=new Date(now.getTime()-7*864e5);
 var wl=C.prog.filter(function(x){return new Date(x.completed_at)>=wk;}).length,we=C.exams.filter(function(x){return new Date(x.created_at)>=wk;}),wm2=C.study.filter(function(x){return new Date(x.created_at)>=wk;}).reduce(function(s,x){return s+x.minutes;},0);
 var rep=(lang()==="en"?"Weekly report for ":"تقرير أسبوعي لـ ")+(name.split(" ")[0]||"")+"\n"+(lang()==="en"?"Lessons completed: ":"دروس مكتملة: ")+wl+"\n"+(lang()==="en"?"Exams: ":"امتحانات: ")+we.length+(we.length?" ("+we.map(function(x){return pct(x)+"%";}).join(", ")+")":"")+"\n"+(lang()==="en"?"Study minutes: ":"دقائق مذاكرة: ")+wm2+"\n"+(lang()==="en"?"Total lessons done: ":"إجمالي الدروس: ")+C.lessons.length;
 qc.appendChild(h("pre",{text:rep}));var qm=h("p");qc.appendChild(btn("نسخ التقرير",function(){try{navigator.clipboard.writeText(rep).then(function(){msg(qm,"تم النسخ");});}catch(e){}}));qc.appendChild(qm);
 db.from("parent_links").select("token,active").eq("user_id",uid).eq("active",true).limit(1).then(function(r){var d=(r.data||[])[0];if(d){var a=h("a",{href:"parent.html?t="+d.token,text:t("رابط ولي الأمر (للقراءة فقط)")});a.style.color="var(--brand-500)";qc.appendChild(a);}else qc.appendChild(h("p",{text:t("مفيش رابط متفعل. المدرس بيفعله.")}));});
 // 11) next lesson
 var nc=card("🧭 الدرس اللي بعده ليك");box.appendChild(nc);var nl=h("div");nc.appendChild(nl);
 db.rpc("my_exam_mistakes").then(function(r){var wrong={};(r.data||[]).forEach(function(x){if(x.lesson_id)wrong[x.lesson_id]=(wrong[x.lesson_id]||0)+1;});var dn={};C.prog.forEach(function(x){dn[x.lesson_id]=1;});
  var rest=C.lessons.filter(function(l){return !dn[l.id];}).sort(function(a,b){return(wrong[b.id]||0)-(wrong[a.id]||0)||(a.unit||99)-(b.unit||99);}).slice(0,3);
  if(!rest.length){nl.textContent=t("خلصت كل الدروس المتاحة 👏");return;}
  rest.forEach(function(l){var p=h("p");var a=h("a",{href:"course.html#l-"+l.id,text:l.title});a.style.color="var(--brand-500)";p.appendChild(a);if(wrong[l.id])p.appendChild(document.createTextNode(" ("+t("غلطات فيه: ")+wrong[l.id]+")"));nl.appendChild(p);});});
 // 12) my flashcards
 var fc=card("🃏 بطاقاتي");box.appendChild(fc);var ff=inp("الوجه الأمامي"),fb=inp("الوجه الخلفي"),fl=sel(),fm=h("p"),fr=h("div");opt(fl,"",t("اربطها بدرس (اختياري)"));C.lessons.forEach(function(l){opt(fl,l.id,l.title);});ff.maxLength=200;fb.maxLength=400;fc.appendChild(ff);fc.appendChild(fb);fc.appendChild(fl);
 fc.appendChild(btn("إضافة",function(){if(!ff.value.trim()||!fb.value.trim())return;var o={front:ff.value.trim(),back:fb.value.trim()};if(fl.value)o.lesson_id=fl.value;db.from("my_cards").insert(o).then(function(r){if(r.error)msg(fm,r.error.message,1);else{ff.value="";fb.value="";msg(fm,"تم الحفظ");}});}));
 fc.appendChild(btn("مراجعة النهارده",function(){fr.textContent="";var td=new Date().toISOString().slice(0,10);db.from("my_cards").select("id,front,back,box").lte("due_on",td).limit(30).then(function(r){var d=shuffle(r.data||[]),i=0;
  function nx(){fr.textContent="";if(i>=d.length){fr.textContent=t("مفيش بطاقات مستحقة النهارده 🎉");return;}var c=d[i],open=false;var f=h("div",{text:c.front});f.style.cssText="padding:14px;background:var(--navy-800);border-radius:10px;cursor:pointer;margin:6px 0";f.addEventListener("click",function(){if(open)return;open=true;f.textContent=c.front+" = "+c.back;var days=[1,2,4,8,16];
   fr.appendChild(btn("عرفتها",function(){var b=Math.min(5,c.box+1);db.from("my_cards").update({box:b,due_on:new Date(Date.now()+days[b-1]*864e5).toISOString().slice(0,10)}).eq("id",c.id).then(function(){i++;nx();});}));fr.appendChild(btn("لسه",function(){db.from("my_cards").update({box:1,due_on:new Date(Date.now()+864e5).toISOString().slice(0,10)}).eq("id",c.id).then(function(){i++;nx();});}));});
   fr.appendChild(h("small",{text:(i+1)+"/"+d.length+" — "+t("اضغط لتشوف")}));fr.appendChild(f);}
  nx();});}));fc.appendChild(fm);fc.appendChild(fr);
 // 13+14) unit review and print
 var uc=card("📝 مراجعة الوحدة في صفحة");box.appendChild(uc);var us2=sel(),ub=h("div");opt(us2,"",t("اختار وحدة"));for(var k=1;k<=6;k++)opt(us2,String(k),t("وحدة ")+k);uc.appendChild(us2);uc.appendChild(ub);
 var unitData=null;
 us2.addEventListener("change",function(){ub.textContent="";unitData=null;if(!us2.value)return;var un=Number(us2.value),ls=C.lessons.filter(function(l){return l.unit===un;});
  Promise.all([db.from("vocab_words").select("word,meaning").eq("unit",un).limit(200),ls.length?db.from("lesson_tips").select("lesson_id,body").in("lesson_id",ls.map(function(l){return l.id;})):Promise.resolve({data:[]})]).then(function(a){
   var V=a[0].data||[],T=a[1].data||[];unitData={ls:ls,V:V,T:T,un:un};
   ub.appendChild(h("strong",{text:t("الدروس")}));ls.forEach(function(l){ub.appendChild(h("p",{text:"• "+l.title}));});
   ub.appendChild(h("strong",{text:t("المفردات")}));V.forEach(function(w){ub.appendChild(h("div",{text:w.word+" = "+w.meaning}));});
   if(T.length){ub.appendChild(h("strong",{text:t("ملاحظات")}));T.forEach(function(x){ub.appendChild(h("p",{text:"💡 "+x.body}));});}
   ub.appendChild(btn("طباعة / حفظ PDF",function(){printWin("Unit "+un,function(P){P("Englirise — "+t("وحدة ")+un,"h1");P(t("الدروس"),"h2");ls.forEach(function(l){P(l.title,"h3");if(l.content){var e=P(l.content.slice(0,3000),"pre");}});P(t("المفردات"),"h2");V.forEach(function(w){P(w.word+" = "+w.meaning);});if(T.length){P(t("ملاحظات"),"h2");T.forEach(function(x){P("• "+x.body);});}});}));});});
 // 15) chart
 var gc=card("📈 تطوري على مدار الشهور");box.appendChild(gc);
 Promise.resolve(db.from("mock_results").select("correct,total,created_at").limit(500)).then(function(r){var all=C.exams.map(function(x){return{p:pct(x),d:x.created_at};}).concat((r.data||[]).map(function(x){return{p:x.total?Math.round(x.correct*100/x.total):0,d:x.created_at};}));var by={};all.forEach(function(x){var k=x.d.slice(0,7);(by[k]=by[k]||[]).push(x.p);});var ks=Object.keys(by).sort();
  if(ks.length<1){gc.appendChild(h("p",{text:t("مفيش بيانات كفاية لسه.")}));return;}var W=300,H=140,ns="http://www.w3.org/2000/svg";var svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 "+W+" "+(H+24));svg.style.cssText="width:100%;max-width:420px;background:#0f1c2b;border-radius:10px";
  var pts=ks.map(function(k,i){var v=Math.round(by[k].reduce(function(s,x){return s+x;},0)/by[k].length);return{k:k,v:v,x:ks.length===1?W/2:20+i*(W-40)/(ks.length-1),y:10+(100-v)*(H-20)/100};});
  var pl=document.createElementNS(ns,"polyline");pl.setAttribute("points",pts.map(function(p){return p.x+","+p.y;}).join(" "));pl.setAttribute("fill","none");pl.setAttribute("stroke","var(--brand-500)");pl.setAttribute("stroke-width","3");svg.appendChild(pl);
  pts.forEach(function(p){var c=document.createElementNS(ns,"circle");c.setAttribute("cx",p.x);c.setAttribute("cy",p.y);c.setAttribute("r","4");c.setAttribute("fill","#4dd0e1");svg.appendChild(c);var tx=document.createElementNS(ns,"text");tx.setAttribute("x",p.x);tx.setAttribute("y",H+12);tx.setAttribute("fill","#8aa");tx.setAttribute("font-size","9");tx.setAttribute("text-anchor","middle");tx.textContent=p.k.slice(2)+" · "+p.v+"%";svg.appendChild(tx);});
  gc.appendChild(h("p",{text:t("متوسط الدرجات %")}));gc.appendChild(svg);});
 // 19) certificates
 var ec=card("🏅 شهادات الوحدات");box.appendChild(ec);var dn2={};C.prog.forEach(function(x){dn2[x.lesson_id]=1;});var got=0;
 for(var un2=1;un2<=6;un2++){(function(un){var ls=C.lessons.filter(function(l){return l.unit===un;});if(!ls.length||!ls.every(function(l){return dn2[l.id];}))return;got++;var p=h("p",{text:"🏅 "+t("وحدة ")+un+" — "+t("ختمت الوحدة")+" "});p.appendChild(btn("شهادة",function(){printWin("Certificate",function(P,d){var c=d.createElement("div");c.className="cert";d.body.appendChild(c);function Q(tx,tg){var e=d.createElement(tg);e.textContent=tx;c.appendChild(e);}Q("Englirise","h1");Q("Certificate of Completion","h2");Q((name||"Student"),"h1");Q("has completed Unit "+un+" ("+(GL[grade]?"Grade level: "+({grade10:"Secondary 1",grade11:"Secondary 2",grade12:"Secondary 3"})[grade]:"")+")","p");Q(new Date().toLocaleDateString("en-GB"),"p");Q("Teacher: Kareem Farrag","p");});}));ec.appendChild(p);})(un2);}
 if(!got)ec.appendChild(h("p",{text:t("كمّل دروس الوحدة عشان تاخد شهادتها.")}));
 // 20) monthly board
 var bc=card("🏆 متصدرين الشهر");box.appendChild(bc);var bl=h("div");bc.appendChild(bl);
 db.rpc("monthly_board").then(function(r){var d=r.data||[];if(r.error){bl.textContent=r.error.message;return;}if(!d.length){bl.textContent=t("مفيش نقاط الشهر ده لسه.");}var med=["🥇","🥈","🥉"],ti=["اللقب: بطل الشهر","اللقب: وصيف الشهر","اللقب: المركز الثالث"];d.forEach(function(x,i){var p=h("p",{text:(med[i]||x.rnk+".")+" "+x.first_name+" — "+x.points+(i<3?" · "+t(ti[i]):"")+(x.is_me?" ⬅":"")});if(x.is_me)p.style.fontWeight="bold";bl.appendChild(p);});bc.appendChild(h("small",{text:t("الجوايز رمزية (ألقاب وشارات) وبتتصفر أول كل شهر.")}));});
 // 17) tickets
 var kc=card("🎫 تذاكر الدعم");box.appendChild(kc);kc.appendChild(h("small",{text:t("التذاكر بين الطالب والمدرس بس.")}));var ks=inp("موضوع التذكرة"),kb=ta("اكتب مشكلتك أو سؤالك",2000),km=h("p"),kl=h("div");ks.maxLength=120;kc.appendChild(ks);kc.appendChild(kb);
 function loadK(){kl.textContent="";db.from("tickets").select("id,subject,status,created_at").order("created_at",{ascending:false}).limit(30).then(function(r){var d=r.data||[];if(!d.length)kl.textContent=t("مفيش تذاكر.");d.forEach(function(x){var w=h("div");w.setAttribute("data-tid",x.id);w.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";var hd=h("p",{text:(x.status==="open"?"🟢 ":"✅ ")+x.subject+" — "+t(x.status==="open"?"مفتوحة":"اتحلت")});hd.style.cursor="pointer";var th=h("div");w.appendChild(hd);w.appendChild(th);var o=false;
   hd.addEventListener("click",function(){o=!o;th.textContent="";if(!o)return;if(window.__egMarkTicketRead)window.__egMarkTicketRead(x.id);db.from("ticket_messages").select("sender,body,created_at").eq("ticket_id",x.id).order("created_at").then(function(m){(m.data||[]).forEach(function(y){th.appendChild(h("p",{text:(y.sender==="teacher"?t("المدرس"):t("أنا"))+": "+(window.__egCleanBody?window.__egCleanBody(y.body):String(y.body||"").replace(/#L:[0-9a-f-]{36}\s*/gi,"").trim())}));});
    if(x.status==="open"){var ri=ta("رد",2000);var rm=h("p");th.appendChild(ri);th.appendChild(btn("رد",function(){if(!ri.value.trim())return;db.from("ticket_messages").insert({ticket_id:x.id,sender:"student",body:ri.value.trim()}).then(function(z){z.error?msg(rm,z.error.message,1):(o=false,hd.click());});}));th.appendChild(rm);}});});
   kl.appendChild(w);});});}
 kc.appendChild(btn("افتح تذكرة",function(){var s=ks.value.trim(),b=kb.value.trim();if(!s||!b)return;db.from("tickets").insert({subject:s}).select("id").single().then(function(r){if(r.error){msg(km,r.error.message,1);return;}db.from("ticket_messages").insert({ticket_id:r.data.id,sender:"student",body:b}).then(function(z){if(z.error){msg(km,z.error.message,1);return;}ks.value="";kb.value="";msg(km,"تم الإرسال");loadK();});});}));kc.appendChild(km);kc.appendChild(kl);loadK();
 }
}
})();

/* ==== js/extras6.js ==== */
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

/* ==== js/ux1.js ==== */
// Englirise: "new version" banner. Shows a small bar when a new version of the site is ready.
(function () {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
  var hadController = !!navigator.serviceWorker.controller;
  var shown = false;
  function en() { return document.documentElement.lang === "en"; }
  function show() {
    if (shown || !document.body) return;
    shown = true;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.setAttribute("role", "status");
    bar.dir = en() ? "ltr" : "rtl";
    var hdr = document.querySelector("header");
    var off = hdr ? Math.round(hdr.getBoundingClientRect().bottom) + 8 : 10;
    bar.style.cssText = "position:fixed;top:" + off + "px;left:50%;transform:translateX(-50%);z-index:99999;max-width:94vw;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;background:var(--navy-900);color:#F2F7FB;border:1px solid var(--brand-500);border-radius:14px;padding:10px 14px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 14px/1.5 Cairo,system-ui,sans-serif";
    var msg = document.createElement("span");
    var inExam = Array.prototype.some.call(document.querySelectorAll(".exam-form"), function (f) { return f.offsetParent !== null; });
    msg.textContent = en() ? "A new version is ready" + (inExam ? " (your exam answers are saved)" : "") : "فيه تحديث جديد للمنصة ✨" + (inExam ? " (إجاباتك محفوظة)" : "");
    var go = document.createElement("button");
    go.type = "button";
    go.textContent = en() ? "Update now" : "حدّث دلوقتي";
    go.style.cssText = "background:var(--brand-500);color:#04121C;border:0;border-radius:10px;padding:7px 14px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
    go.addEventListener("click", function () { location.reload(); });
    var later = document.createElement("button");
    later.type = "button";
    later.textContent = en() ? "Later" : "بعدين";
    later.style.cssText = "background:transparent;color:#9BB0C2;border:0;padding:7px 6px;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer";
    later.addEventListener("click", function () { bar.remove(); });
    bar.append(msg, go, later);
    document.body.appendChild(bar);
  }
  navigator.serviceWorker.addEventListener("controllerchange", function () { if (hadController) show(); });
  navigator.serviceWorker.getRegistration().then(function (reg) {
    if (!reg) return;
    if (reg.waiting && hadController) show();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
  }).catch(function () {});
})();

// Install guide: small "ازاي أثبته؟" link inside the existing install tip (home page only).
(function () {
  function init() {
    var tip = document.getElementById("pwa-tip");
    if (!tip || document.getElementById("pwa-howto")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "pwa-howto";
    b.textContent = "ازاي أثبته؟";
    b.style.cssText = "background:transparent;color:var(--brand-500);border:0;text-decoration:underline;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer;padding:4px 8px";
    b.addEventListener("click", function () {
      if (document.getElementById("pwa-guide")) return;
      var d = document.createElement("div");
      var returnFocus = document.activeElement;
      d.id = "pwa-guide"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "طريقة تثبيت المنصة"); d.tabIndex = -1; d.dir = "rtl";
      d.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px";
      var c = document.createElement("div");
      c.style.cssText = "background:#0B1A28;color:#EAF4FA;border:1px solid var(--brand-500);border-radius:16px;max-width:420px;width:100%;padding:18px;font:500 15px/1.8 Cairo,system-ui,sans-serif";
      var steps = [
        ["📱 أندرويد (Chrome)", "دوس على النقط التلاتة ⋮ فوق، وبعدين «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."],
        ["🍎 آيفون (Safari بس)", "افتح الموقع من Safari، دوس على زرار المشاركة ⬆، وبعدين «إضافة إلى الشاشة الرئيسية»."],
        ["✅ بعد كده", "هتلاقي أيقونة EK على موبايلك وتفتح المنصة زي أي تطبيق."]
      ];
      steps.forEach(function (x) {
        var h = document.createElement("div"); h.style.cssText = "font-weight:800;margin-top:8px"; h.textContent = x[0];
        var t = document.createElement("div"); t.textContent = x[1];
        c.append(h, t);
      });
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "تمام";
      x.style.cssText = "margin-top:14px;background:var(--brand-500);color:#04121C;border:0;border-radius:10px;padding:8px 18px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
      function closeGuide() {
        d.remove();
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
      }
      x.addEventListener("click", closeGuide);
      d.addEventListener("click", function (e) { if (e.target === d) closeGuide(); });
      d.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); closeGuide(); return; }
        if (e.key === "Tab") { e.preventDefault(); x.focus(); }
      });
      c.appendChild(x); d.appendChild(c); document.body.appendChild(d);
      x.focus();
    });
    tip.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Written (essay) answers. Loaded from here so it is present on every page that
   shows the student exams pane; it renders nothing for an account that has no
   written questions, and it never touches the multiple-choice exam. */
(function () {
  if (document.querySelector("script[data-exam-written]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-written.js";
  s.defer = true;
  s.setAttribute("data-exam-written", "1");
  document.head.appendChild(s);
})();

/* Teacher side of the written exam layer: admin-only marking and authoring.
   Same additive pattern - a separate file, no change to any existing code.
   Teacher controls belong inside the grade pages, so this never loads on the
   public home page (it used to render the marking block under the homepage). */
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.querySelector("script[data-exam-marking]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-marking.js";
  s.defer = true;
  s.setAttribute("data-exam-marking", "1");
  document.head.appendChild(s);
})();

// Small site polish: the logout button is a secondary action, not a second primary CTA.
(function () {
  if (document.getElementById("ek-polish-style")) return;
  var st = document.createElement("style");
  st.id = "ek-polish-style";
  st.textContent = "#signout-button{background:transparent!important;color:var(--muted)!important;border:1px solid var(--edge)!important;box-shadow:none!important;font-weight:600!important}#signout-button:hover{color:var(--ink)!important;border-color:var(--cyan)!important;background:transparent!important}";
  document.head.appendChild(st);
})();

// Rank pane: skeleton while loading, a real empty state, and a retry on failure.
(function () {
  var CSS = [
    '.ek-rank-skel{display:flex;flex-direction:column;gap:10px;padding:6px 0 2px}',
    '.ek-rank-skel i{display:block;height:56px;border-radius:14px;background:linear-gradient(90deg,rgba(155,176,194,.10) 0%,rgba(18,200,220,.18) 50%,rgba(155,176,194,.10) 100%);background-size:200% 100%;animation:ekSkel 1.3s ease-in-out infinite}',
    '@keyframes ekSkel{0%{background-position:200% 0}100%{background-position:-200% 0}}',
    '.ek-empty{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:32px 18px;margin:8px auto;max-width:520px;border:1px dashed var(--edge,var(--navy-700));border-radius:18px;background:rgba(155,176,194,.06)}',
    '.ek-empty-ico{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:rgba(18,200,220,.14);color:var(--cyan,var(--brand-500));font-size:24px;line-height:1}',
    '.ek-empty b{font-size:17px;color:var(--ink,#F2F7FB)}',
    '.ek-empty span{color:var(--muted,#9BB0C2);font-size:14px;line-height:1.75;max-width:36ch}',
    '.ek-empty a,.ek-empty button{margin-top:6px;background:var(--cyan,var(--brand-500));color:#04121C;border:0;text-decoration:none;font:800 14px Cairo,system-ui,sans-serif;padding:10px 20px;border-radius:12px;cursor:pointer}',
    '@media (prefers-reduced-motion:reduce){.ek-rank-skel i{animation:none}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('ek-rank-style')) return;
    var s = document.createElement('style'); s.id = 'ek-rank-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function panel() { return document.getElementById('tab-rank'); }
  function build(kind) {
    if (kind === 'load') {
      var sk = document.createElement('div'); sk.className = 'ek-rank-skel';
      sk.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) sk.appendChild(document.createElement('i'));
      return sk;
    }
    var box = document.createElement('div'); box.className = 'ek-empty';
    var ico = document.createElement('div'); ico.className = 'ek-empty-ico';
    ico.textContent = kind === 'empty' ? '\uD83C\uDFC6' : '\u26A0\uFE0F';
    var t = document.createElement('b');
    var d = document.createElement('span');
    if (kind === 'empty') {
      t.textContent = 'الترتيب لسه فاضي';
      d.textContent = 'أول ما تخلص دروس وامتحانات هتظهر هنا نقاطك وترتيبك بين زمايلك.';
    } else {
      t.textContent = 'مش قادرين نحمّل الترتيب';
      d.textContent = 'اتأكد إن النت شغال وجرّب تاني.';
    }
    box.append(ico, t, d);
    if (kind === 'empty') {
      var a = document.createElement('a'); a.href = '#tab-lessons'; a.textContent = 'ابدأ أول درس';
      box.appendChild(a);
    } else {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'جرّب تاني';
      b.addEventListener('click', function () {
        var link = document.querySelector('a[href="#tab-rank"]');
        if (link) link.click(); else location.reload();
      });
      box.appendChild(b);
    }
    return box;
  }
  function scan() {
    var nodes = document.querySelectorAll('p.pane-empty');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i], txt = (el.textContent || '').trim();
      var kind = /جارٍ تحميل الترتيب/.test(txt) ? 'load'
        : /لسه مفيش نتائج/.test(txt) ? 'empty'
        : /تعذر تحميل الترتيب/.test(txt) ? 'error' : '';
      if (!kind) continue;
      el.replaceWith(build(kind));
      return;
    }
  }
  function start() {
    ensureStyle();
    scan();
    var pending = null;
    function schedule() {
      if (pending) return;
      pending = setTimeout(function () { pending = null; scan(); }, 120);
    }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();

// Course tabs: when a section is opened from the tab strip, bring its pane into view.
(function () {
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.ctab') : null;
    if (!btn || !btn.id || btn.id.indexOf('tab-') !== 0) return;
    setTimeout(function () {
      var pane = document.getElementById('pane-' + btn.id.slice(4));
      if (!pane || getComputedStyle(pane).display === 'none') return;
      var hdr = document.querySelector('header');
      var offset = (hdr ? hdr.getBoundingClientRect().height : 0) + 12;
      var top = pane.getBoundingClientRect().top + window.scrollY - offset;
      if (Math.abs(top - window.scrollY) < 40) return;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 140);
  }, true);
})();

// Course header: the one-line subtitle under the course title should describe the
// section that is open, not always the lessons list.
(function () {
  var SUBS = {
    plan: 'خطتك وهدفك الأسبوعي',
    exams: 'امتحاناتك ونتايجها',
    grades: 'درجاتك في كل حاجة سلّمتها',
    assign: 'واجباتك ولفائفك',
    ach: 'إنجازاتك ونقاطك',
    tools: 'أدواتك على المنصة',
    words: 'كلماتك وأخطاؤك',
    rank: 'ترتيبك بين زمايلك',
    groups: 'مجموعاتك',
    extra: 'تدريب وإضافات',
    more: 'حاجات تانية'
  };
  var base = null;
  function captureBase() {
    if (base !== null) return;
    var el = headerSub();
    if (el) base = el.textContent;
  }
  function headerSub() {
    var bars = document.querySelectorAll('.ctabs');
    var bar = null;
    for (var i = 0; i < bars.length; i++) { if (bars[i].offsetParent !== null) { bar = bars[i]; break; } }
    if (!bar) bar = bars[0];
    if (!bar || !bar.parentElement) return null;
    var subs = bar.parentElement.querySelectorAll(':scope > .sub');
    return subs.length ? subs[0] : null;
  }
  function apply(key) {
    var el = headerSub();
    if (!el) return;
    captureBase();
    if (key === 'lessons') { if (base !== null) el.textContent = base; return; }
    if (SUBS[key]) el.textContent = SUBS[key];
  }
  function fromHash() {
    var m = /^#tab-([a-z]+)$/.exec(location.hash || '');
    return m ? m[1] : null;
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.ctab') : null;
    if (!b || !b.id || b.id.indexOf('tab-') !== 0) return;
    var key = b.id.slice(4);
    setTimeout(function () { apply(key); }, 160);
    setTimeout(function () { apply(key); }, 700);
  }, true);
  window.addEventListener('hashchange', function () {
    var k = fromHash();
    if (k) setTimeout(function () { apply(k); }, 300);
  });
  function boot() {
    setTimeout(function () { captureBase(); var k = fromHash(); if (k) apply(k); }, 800);
    setTimeout(captureBase, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

// Course list: on desktop the grade cards become a 3-up grid instead of
// three full-width bars. Only applies to the grade chooser (<=3 rows, each a
// grade name), so unit lists and search results keep their normal layout.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-grades-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-grades-style';
  st.textContent = '@media (min-width:900px){.course-list.ek-grades{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}#app .course-list.ek-grades>a.row{width:auto;min-height:104px;padding:22px 20px;border-radius:16px}#app .course-list.ek-grades>a.row .t{font-size:18px}}';
  (document.head || document.documentElement).appendChild(st);
  function mark() {
    var l = document.querySelector('.course-list');
    if (!l) return;
    var rows = [].filter.call(l.children, function (c) { return c.tagName === 'A'; });
    var ok = rows.length > 0 && rows.length <= 3 && rows.every(function (r) {
      return /\u062b\u0627\u0646\u0648\u064a/.test(r.getAttribute('data-title') || '');
    });
    l.classList.toggle('ek-grades', ok);
  }
  function boot() {
    mark();
    var l = document.querySelector('.course-list');
    if (l && window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(mark, 120); })
        .observe(l, { childList: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
  window.addEventListener('hashchange', function () { setTimeout(mark, 500); });
})();

// Grade lessons: the month cards were 2-up with the summary box taking one
// cell, leaving a hole under it on desktop. Make the summary a full-width
// strip and let the month cards flow 2-3 up depending on the width.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-cu-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-cu-style';
  st.textContent = '@media (min-width:1200px){#app .pane-dyn>.cu-wrap>.cu-wrap{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))!important}#app .pane-dyn>.cu-wrap>.cu-wrap>.cu-sum{grid-column:1/-1}}';
  (document.head || document.documentElement).appendChild(st);
})();

// Lesson page: title, then the video, then the PDF card (it used to sit above
// the title and push the video down), and the homework steps stay inside the card.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-lesson-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-lesson-style';
  st.textContent = '#app .hw-card ol.hw-steps{list-style:none!important;counter-reset:ekhw;margin:10px 0;padding:0}#app .hw-card ol.hw-steps>li{list-style:none!important}#app .hw-card ol.hw-steps>li::marker{content:""}#app .hw-card ol.hw-steps>li{counter-increment:ekhw;position:relative;unicode-bidi:plaintext;text-align:right;margin:0 0 10px;padding:0 34px 0 6px}#app .hw-card ol.hw-steps>li::before{content:counter(ekhw) ".";position:absolute;right:6px;top:0;direction:ltr;font-weight:700;color:var(--cyan,var(--brand-500))}';
  (document.head || document.documentElement).appendChild(st);
  var timer = null;
  function place() {
    if ((location.hash || '').indexOf('#l-') !== 0) return;
    var app = document.getElementById('app');
    var card = document.getElementById('lpdf-card');
    if (!app || !card || card.parentNode !== app) return;
    var tools = document.getElementById('vtools');
    var video = app.querySelector(':scope > iframe.video');
    var anchor = tools && tools.parentNode === app ? tools : video;
    if (!anchor || anchor.parentNode !== app) return;
    if (anchor.nextElementSibling === card) return;
    anchor.insertAdjacentElement('afterend', card);
  }
  function later() { clearTimeout(timer); timer = setTimeout(place, 150); }
  function boot() {
    var app = document.getElementById('app');
    if (app && window.MutationObserver) new MutationObserver(later).observe(app, { childList: true });
    window.addEventListener('hashchange', function () { setTimeout(place, 400); });
    place();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

/* تاب «الترتيب»: منصة تتويج لأول 3 فوق القايمة (js/rank-podium.js).
   بيتحمّل في course.html بس، وبيرجع يسيب التاب زي ما هو لو حصل أي خطأ. */
(function () {
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__rankPodium || document.getElementById('rank-podium-js')) return;
  var s = document.createElement('script');
  s.id = 'rank-podium-js';
  s.src = 'js/rank-podium.js';
  s.defer = true;
  s.onerror = function () { /* الصفحة بتشتغل عادي من غير المنصة */ };
  document.head.appendChild(s);
})();

/* تاب «كورساتي»: كروت الكورسات (js/courses-cards.js) — غلاف مولّد، عدد الدروس،
   نسبة التقدم، وبحث بيفلتر الكروت. بيحمّل نفسه في course.html بس. */
(function () {
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__engCourseCards || document.getElementById('courses-cards-js')) return;
  var s = document.createElement('script');
  s.id = 'courses-cards-js';
  s.src = 'js/courses-cards.js';
  s.defer = true;
  s.onerror = function () { /* القايمة القديمة بتشتغل عادي */ };
  document.head.appendChild(s);
})();

/* ==== js/ux2.js ==== */
// Englirise: student "today" card, quick mistakes review, video speed buttons (course page only).
(function () {
  var app = document.getElementById("app");
  if (!app || typeof db === "undefined") return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function fmt(d) { try { return new Date(d).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return ""; } }
  var building = false;

  function mistakesQuiz(box, rows) {
    var i = 0, right = 0;
    function next() {
      box.textContent = "";
      if (i >= rows.length) {
        box.appendChild(el("p", "best", "خلّصت المراجعة: " + right + " صح من " + rows.length + (right === rows.length ? " 👏" : " . كمّل وهتثبّت")));
        return;
      }
      var m = rows[i];
      box.appendChild(el("p", "qtext", (i + 1) + "/" + rows.length + " . " + m.question));
      var done = false;
      (Array.isArray(m.options) ? m.options : []).forEach(function (opt, idx) {
        var b = el("button", "ctab", String(opt));
        b.type = "button";
        b.style.cssText = "display:block;width:100%;text-align:start;margin:6px 0";
        b.addEventListener("click", function () {
          if (done) return;
          done = true;
          var ok = idx === m.correct_index;
          if (ok) { right++; if (m.id) db.from("mistake_notebook").update({ reviewed: true }).eq("id", m.id).then(function () {}, function () {}); }
          b.textContent = (ok ? "✔ " : "✖ ") + b.textContent;
          b.style.borderColor = ok ? "#2ecc71" : "#e74c3c";
          box.appendChild(el("p", "best", ok ? "صح! 👏" : "الإجابة الصح: " + (m.options[m.correct_index] === undefined ? "" : m.options[m.correct_index])));
          var n = el("button", "ctab", i + 1 >= rows.length ? "إنهاء" : "السؤال اللي بعده");
          n.type = "button";
          n.addEventListener("click", function () { i++; next(); });
          box.appendChild(n);
        });
        box.appendChild(b);
      });
    }
    next();
  }

  // Kareem, Dec 9 2026: the courses landing page carries the grade cards only. The
  // "today" card lives inside the grade view instead, so it is built only on the tabbed
  // course page (.ctabs) and never on the landing list (.course-list).
  function inGradeView() { return !!app.querySelector(".ctabs"); }

  async function buildToday() {
    if (building || document.getElementById("ux-today")) return;
    if (typeof isAdmin !== "undefined" && isAdmin) return;
    if (!inGradeView()) return;
    building = true;
    try {
      var now = Date.now(), soon = now + 3 * 86400000;
      var res = await Promise.all([
        db.from("exam_results").select("score,total,created_at,exam_id").order("created_at", { ascending: false }).limit(50),
        db.from("exams").select("id,title,opens_at,closes_at").eq("published", true).limit(50),
        db.from("assignments").select("id,title,due_at").eq("published", true).not("due_at", "is", null).limit(50),
        db.from("lessons").select("id,title,position,course_id").eq("published", true).order("position").limit(200),
        db.from("lesson_progress").select("lesson_id"),
        db.from("mistake_notebook").select("id,question,options,correct_index").eq("reviewed", false).order("created_at", { ascending: false }).limit(8)
      ]);
      if (!inGradeView() || document.getElementById("ux-today")) return;
      var results = (res[0].data || []), exams = (res[1].data || []), asg = (res[2].data || []);
      var lessons = (res[3].data || []), prog = new Set((res[4].data || []).map(function (x) { return x.lesson_id; }));
      var mistakes = (res[5].data || []).filter(function (m) { return Array.isArray(m.options) && m.correct_index !== null && m.correct_index !== undefined; });
      var lines = [];
      var nextL = lessons.filter(function (l) { return !prog.has(l.id); })[0];
      if (nextL) { var a = el("a", "", "📘 الدرس الجاي: " + nextL.title); a.href = "#l-" + nextL.id; a.style.color = "var(--accent)"; lines.push(a); }
      if (results.length) { var r = results[0]; var pct = r.total ? Math.round(r.score * 100 / r.total) : 0; /* «4 من 25» بيتقلب لـ«25 من 4» لو الأرقام اتكتبت كسلسلة واحدة في سياق
           عربي. بنعزل الزوج الرقمي في bdi باتجاه عربي عشان يفضل زي ما هو. */
        var line = el("span", "", "📝 آخر نتيجة: ");
        var pair = el("bdi", "", r.score + " من " + r.total);
        pair.style.unicodeBidi = "isolate";
        line.appendChild(pair);
        line.appendChild(document.createTextNode(" (" + pct + "%)"));
        lines.push(line); }
      var doneEx = new Set(results.map(function (x) { return x.exam_id; }));
      exams.forEach(function (e) {
        if (doneEx.has(e.id) || !e.closes_at) return;
        var c = Date.parse(e.closes_at), o = e.opens_at ? Date.parse(e.opens_at) : 0;
        if (c > now && c < soon && o <= now) lines.push(el("span", "", "⏰ امتحان «" + e.title + "» بيقفل " + fmt(e.closes_at)));
      });
      asg.forEach(function (x) {
        var d = Date.parse(x.due_at);
        if (d > now - 86400000 && d < soon) lines.push(el("span", "", "📚 واجب «" + x.title + "» ميعاده " + fmt(x.due_at)));
      });
      if (!lines.length && !mistakes.length) return;
      var card = el("section", "resume-note");
      card.id = "ux-today";
      card.setAttribute("role", "status");
      card.style.cssText = "margin:0 0 16px";
      card.appendChild(el("b", "", "النهاردة ✨"));
      lines.slice(0, 5).forEach(function (n) { var p = el("div"); p.appendChild(n); card.appendChild(p); });
      if (mistakes.length) {
        var qbox = el("div");
        var btn = el("button", "ctab", "راجع غلطاتك (" + mistakes.length + ") ✍️");
        btn.type = "button";
        btn.addEventListener("click", function () { btn.hidden = true; mistakesQuiz(qbox, mistakes); });
        card.appendChild(btn); card.appendChild(qbox);
      }
      var anchor = app.querySelector(".sub");
      if (anchor && anchor.parentNode === app) anchor.insertAdjacentElement("afterend", card); else app.insertBefore(card, app.firstChild);
    } catch (e) {} finally { building = false; }
  }


  // Unit practice card. course.html puts it at the top of the lessons tab, for the course's own grade.
  window.EngPractice = function (grade) {
    var card = el("section", "resume-note");
    card.id = "ux-practice";
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "تدريب على الوحدة 🎯"));
    card.appendChild(el("span", "best", "أسئلة سريعة من دروس الوحدة. مش بتتحسب عليك ومفيش درجات."));
    var row = el("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    var sel = el("select", "course-filter"); sel.setAttribute("aria-label", "اختار الوحدة");
    for (var u = 1; u <= 6; u++) { var o = el("option", "", "الوحدة " + u); o.value = String(u); sel.appendChild(o); }
    var go = el("button", "btn", "ابدأ التدريب"); go.type = "button";
    row.appendChild(sel); row.appendChild(go); card.appendChild(row);
    var qbox = el("div"); card.appendChild(qbox);
    go.addEventListener("click", async function () {
      go.disabled = true; qbox.textContent = "";
      var r = await db.rpc("practice_unit_questions", { p_grade: grade, p_unit: Number(sel.value) });
      go.disabled = false;
      var rows = (r && !r.error && Array.isArray(r.data)) ? r.data.filter(function (m) { return Array.isArray(m.options); }) : [];
      if (r && r.error) { qbox.appendChild(el("p", "best", "التدريب مش متاح دلوقتي، جرّب بعد شوية.")); return; }
      if (!rows.length) { qbox.appendChild(el("p", "best", "لسه مفيش أسئلة تدريب للوحدة دي. قريبًا إن شاء الله ✨")); return; }
      rows.forEach(function (m) { m.id = null; });
      mistakesQuiz(qbox, rows);
    });
    return card;
  };

  // Speed buttons already exist in course.html (.vt-b). Here: remember the chosen speed + weak-connection tip.
  function speedMemory() {
    var f = app.querySelector("iframe.video");
    var btns = [].slice.call(app.querySelectorAll("#vtools .vt-b")).filter(function (b) { return /^[0-9.]+x$/.test(b.textContent.trim()); });
    if (!f || !btns.length || f.dataset.ux2) return;
    f.dataset.ux2 = "1";
    btns.forEach(function (b) { b.addEventListener("click", function () { try { localStorage.setItem("ytrate", String(parseFloat(b.textContent))); } catch (e) {} }); });
    var saved = 1; try { saved = Number(localStorage.getItem("ytrate")) || 1; } catch (e) {}
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$|3g/.test(c.effectiveType || ""))) {
      var tip = el("p", "best", "النت ضعيف؟ دوس ⚙ جوه الفيديو واختار جودة 360p عشان يشتغل من غير تقطيع.");
      f.insertAdjacentElement("afterend", tip);
    }
    var tries = 0, iv = setInterval(function () { try { if (window.__ytp && window.__ytp.setPlaybackRate) { window.__ytp.setPlaybackRate(saved); clearInterval(iv); return; } } catch (e) {} if (++tries > 20) clearInterval(iv); }, 800);
  }

  // course.html's show() repaints #app on every view switch, which used to wipe the card.
  // Hold the live node and put the same node back after the repaint: the same node, not a
  // clone, so an open quiz and its click handlers survive. The same hook drops the landing's
  // course search box before the browser paints it, because the search belongs inside the
  // grade view, which already has its own lesson search. Admins keep it on the all-grades
  // list, where it filters real courses.
  function hookShow() {
    var orig = window.show;
    if (typeof orig !== "function" || orig.__ux2repaint) return;
    function show2() {
      var card = document.getElementById("ux-today");
      var out = orig.apply(this, arguments);
      try {
        if (card && inGradeView()) {
          var a = app.querySelector(".sub");
          if (a && a.parentNode === app) a.insertAdjacentElement("afterend", card); else app.insertBefore(card, app.firstChild);
        }
        var adm = (typeof isAdmin !== "undefined" && isAdmin);
        if (!adm && app.querySelector(".course-list")) {
          var box = app.querySelector(".course-search");
          if (box) box.remove();
        }
      } catch (e) {}
      return out;
    }
    show2.__ux2repaint = "1";
    window.show = show2;
  }
  hookShow();

  new MutationObserver(function () { buildToday(); speedMemory(); }).observe(app, { childList: true, subtree: false });
  buildToday(); speedMemory();
})();
