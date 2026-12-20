-- 2026-12-20 · امتحانات الصف للطالب بمواعيدها (بند أ/٣ من قايمة المراجعة)
--
-- المشكلة: سياسة القراءة على public.exams بتشترط opens_at <= now()، فالطالب
-- مش شايف الامتحانات اللي لسه هتفتح — لا في تاب الامتحانات ولا في عدّاد كارت
-- الشهر ولا نقط شريط الأسبوع. قبل ٣ يناير ٢٠٢٧ تالتة ثانوي كانت شايفة صفر.
--
-- الحل: دالة قراءة واحدة (SECURITY DEFINER) بترجّع بيانات الامتحان ومواعيده
-- بس — مفيش أي أسئلة ولا مفاتيح إجابة. مفيش أي تغيير على سياسات الجداول،
-- والتسليم نفسه لسه محمي بـtrigger enforce_exam_window_before_result اللي
-- بيرفض أي نتيجة قبل opens_at.
--
-- p_grade: الأدمن/المساعد يقدر يطلب صف معيّن؛ الطالب بياخد صفه هو بس.

create or replace function public.my_grade_exams(p_grade text default null)
returns table (
  id uuid,
  title text,
  description text,
  duration_minutes integer,
  opens_at timestamptz,
  closes_at timestamptz,
  open_now boolean,
  closed boolean,
  allowed boolean,
  unit integer,
  ord bigint
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with me as (
    select p.grade::text as grade from public.profiles p where p.id = auth.uid()
  ), want as (
    select coalesce(nullif(btrim(coalesce(p_grade, '')), ''), (select grade from me)) as g
  )
  select
    e.id,
    e.title,
    coalesce(e.description, '') as description,
    e.duration_minutes,
    e.opens_at,
    e.closes_at,
    ((e.opens_at is null or e.opens_at <= now())
      and (e.closes_at is null or e.closes_at > now())) as open_now,
    (e.closes_at is not null and e.closes_at <= now()) as closed,
    public.has_exam_subscription(e.id) as allowed,
    e.bank_unit as unit,
    e.position as ord
  from public.exams e
  cross join want w
  where e.published = true
    and w.g is not null
    and e.grade = w.g
    and (public.is_admin() or w.g = (select grade from me))
  order by e.opens_at nulls first, e.position desc;
$$;

revoke all on function public.my_grade_exams(text) from public, anon;
grant execute on function public.my_grade_exams(text) to authenticated;
