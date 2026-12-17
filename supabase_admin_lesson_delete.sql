-- حذف درس من لوحة التحكم: العدّاد اللي بيتعرض في التأكيد، والحذف نفسه.
-- الاتنين security definer ومحميين بـis_admin()، لأن جداول زي lesson_progress
-- المدرس مش بيقراها من المتصفح (RLS بيسمح للطالب يشوف صفّه بس)، فلو حسبنا من
-- المتصفح هنقول للمدرس "مفيش نشاط طلبة" وده غلط. الحذف بيتمسح الدرس بس،
-- والباقي بيمشي بالـcascade الموجود في الداتابيز (ملفات، كويز، تقدّم، تسميع...).
-- حسابات الطلبة (profiles / auth.users) مش بتتلمس خالص.

create or replace function public.admin_lesson_delete_info(p_lesson uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_title text;
  v jsonb;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select title into v_title from public.lessons where id = p_lesson;
  if v_title is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select jsonb_build_object(
    'ok', true,
    'title', v_title,
    'files', (select count(*) from public.lesson_files where lesson_id = p_lesson),
    'quiz', (select count(*) from public.lesson_quiz_questions where lesson_id = p_lesson),
    'progress', (select count(*) from public.lesson_progress where lesson_id = p_lesson),
    'quiz_results', (select count(*) from public.lesson_quiz_results where lesson_id = p_lesson),
    'dictation', (select count(*) from public.lesson_dictation_results where lesson_id = p_lesson),
    'ratings', (select count(*) from public.lesson_ratings where lesson_id = p_lesson),
    'unlocks', (select count(*) from public.lesson_unlocks where lesson_id = p_lesson),
    'notes', (select count(*) from public.lesson_notes where lesson_id = p_lesson)
  ) into v;
  return v;
end;
$function$;

create or replace function public.admin_delete_lesson(p_lesson uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_title text;
  v_progress integer;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'reason', 'not_admin'); end if;
  select title into v_title from public.lessons where id = p_lesson;
  if v_title is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select count(*) into v_progress from public.lesson_progress where lesson_id = p_lesson;
  delete from public.lessons where id = p_lesson;
  return jsonb_build_object('ok', true, 'title', v_title, 'student_progress_rows', v_progress);
end;
$function$;

revoke all on function public.admin_lesson_delete_info(uuid) from public;
revoke all on function public.admin_delete_lesson(uuid) from public;
grant execute on function public.admin_lesson_delete_info(uuid) to authenticated;
grant execute on function public.admin_delete_lesson(uuid) to authenticated;
