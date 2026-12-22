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
 /* البحث بيقرا كلمات صف الطالب بس بدل كل الصفوف: الجدول كان بينزّل ~82 KB
    لكل 1000 كلمة في كل مرة حد يكتب حرفين. */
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
