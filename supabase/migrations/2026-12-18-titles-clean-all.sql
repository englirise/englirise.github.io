-- شيل لافتات «(نموذج)» و«(محتوى تجريبي)» من كل أسماء الدروس والامتحانات في الصفوف التلاتة
begin;
update public.lessons set title = replace(replace(title,' (نموذج)',''),' (محتوى تجريبي)','')
 where title like '%(نموذج)%' or title like '%(محتوى تجريبي)%';
update public.exams set title = replace(replace(title,' (نموذج)',''),' (محتوى تجريبي)','')
 where title like '%(نموذج)%' or title like '%(محتوى تجريبي)%';
commit;
