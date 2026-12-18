-- شيل لافتات «(نموذج)» و«(محتوى تجريبي)» من أسماء دروس وامتحانات تالتة ثانوي
begin;
update public.lessons set title = replace(replace(title,' (نموذج)',''),' (محتوى تجريبي)','')
 where course_id='344ff810-8e1c-464a-9155-a4577c1310ba';
update public.exams set title = replace(replace(title,' (نموذج)',''),' (محتوى تجريبي)','')
 where grade='grade12';
commit;
