-- لوحة التحكم للمساعدين: كل شاشة مربوطة بمنطقة (can_area)، والقرار على السيرفر مش الواجهة بس.
-- has_area() و can_area() موجودين من قبل (الأدمن بيرجع true دايمًا). هنا بنضيف سياسات
-- على الجداول اللي شاشات المساعد بتقراها/بتكتبها. السياسات permissive فبتتضاف لسياسات
-- الأدمن الموجودة من غير ما تلغيها.
-- المناطق: lessons / exams / homework / students / reports
-- المساعد بيشوف محتوى الصفوف المفعّلة له بس (assistant_grades) لأن can_area بتشترط الاتنين.

-- ============ الدروس ============
drop policy if exists staff_lessons_courses_read on public.courses;
create policy staff_lessons_courses_read on public.courses
  for select to authenticated using (public.can_area('lessons', grade));

drop policy if exists staff_lessons_courses_write on public.courses;
create policy staff_lessons_courses_write on public.courses
  for update to authenticated
  using (public.can_area('lessons', grade))
  with check (public.can_area('lessons', grade));

drop policy if exists staff_lessons_lessons on public.lessons;
create policy staff_lessons_lessons on public.lessons
  for all to authenticated
  using (public.can_area('lessons', (select c.grade from public.courses c where c.id = lessons.course_id)))
  with check (public.can_area('lessons', (select c.grade from public.courses c where c.id = lessons.course_id)));

drop policy if exists staff_lessons_files on public.lesson_files;
create policy staff_lessons_files on public.lesson_files
  for all to authenticated
  using (exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
                 where l.id = lesson_files.lesson_id and public.can_area('lessons', c.grade)))
  with check (exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
                 where l.id = lesson_files.lesson_id and public.can_area('lessons', c.grade)));

drop policy if exists staff_lessons_unit_titles on public.unit_titles;
create policy staff_lessons_unit_titles on public.unit_titles
  for all to authenticated
  using (public.can_area('lessons', grade)) with check (public.can_area('lessons', grade));

drop policy if exists staff_lessons_unit_pages on public.unit_pages;
create policy staff_lessons_unit_pages on public.unit_pages
  for all to authenticated
  using (public.can_area('lessons', grade)) with check (public.can_area('lessons', grade));

drop policy if exists staff_lessons_grammar on public.grammar_ref;
create policy staff_lessons_grammar on public.grammar_ref
  for all to authenticated
  using (public.can_area('lessons', grade)) with check (public.can_area('lessons', grade));

drop policy if exists staff_lessons_writing on public.writing_models;
create policy staff_lessons_writing on public.writing_models
  for all to authenticated
  using (public.can_area('lessons', grade)) with check (public.can_area('lessons', grade));

drop policy if exists staff_lessons_vocab on public.vocab_words;
create policy staff_lessons_vocab on public.vocab_words
  for all to authenticated
  using (public.can_area('lessons', grade)) with check (public.can_area('lessons', grade));

-- الاستماع والمهارات مش مربوطة بصف، فبمنطقة الدروس بس
drop policy if exists staff_lessons_listening on public.listening_clips;
create policy staff_lessons_listening on public.listening_clips
  for all to authenticated using (public.has_area('lessons')) with check (public.has_area('lessons'));

drop policy if exists staff_lessons_listening_q on public.listening_questions;
create policy staff_lessons_listening_q on public.listening_questions
  for all to authenticated using (public.has_area('lessons')) with check (public.has_area('lessons'));

drop policy if exists staff_lessons_skills on public.skill_lessons;
create policy staff_lessons_skills on public.skill_lessons
  for all to authenticated using (public.has_area('lessons')) with check (public.has_area('lessons'));

-- ============ الامتحانات ============
drop policy if exists staff_exams_exams on public.exams;
create policy staff_exams_exams on public.exams
  for all to authenticated
  using (public.can_area('exams', grade)) with check (public.can_area('exams', grade));

drop policy if exists staff_exams_questions on public.exam_questions;
create policy staff_exams_questions on public.exam_questions
  for all to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_questions.exam_id and public.can_area('exams', e.grade)))
  with check (exists (select 1 from public.exams e where e.id = exam_questions.exam_id and public.can_area('exams', e.grade)));

drop policy if exists staff_exams_answers_read on public.exam_answers;
create policy staff_exams_answers_read on public.exam_answers
  for select to authenticated
  using (exists (select 1 from public.exam_questions q join public.exams e on e.id = q.exam_id
                 where q.id = exam_answers.question_id and public.can_area('exams', e.grade)));

-- ============ الطلاب ============
drop policy if exists staff_students_profiles_read on public.profiles;
create policy staff_students_profiles_read on public.profiles
  for select to authenticated using (public.can_area('students', grade));

drop policy if exists staff_students_access_read on public.course_access;
create policy staff_students_access_read on public.course_access
  for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_access.course_id and public.can_area('students', c.grade)));

drop policy if exists staff_students_devices_read on public.student_devices;
create policy staff_students_devices_read on public.student_devices
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = student_devices.user_id and public.can_area('students', p.grade)));

drop policy if exists staff_students_device_requests on public.device_unlock_requests;
create policy staff_students_device_requests on public.device_unlock_requests
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = device_unlock_requests.user_id and public.can_area('students', p.grade)))
  with check (exists (select 1 from public.profiles p where p.id = device_unlock_requests.user_id and public.can_area('students', p.grade)));

-- ============ التقارير ============
drop policy if exists staff_reports_profiles_read on public.profiles;
create policy staff_reports_profiles_read on public.profiles
  for select to authenticated using (public.can_area('reports', grade));

drop policy if exists staff_reports_answers_read on public.exam_answers;
create policy staff_reports_answers_read on public.exam_answers
  for select to authenticated
  using (exists (select 1 from public.exam_questions q join public.exams e on e.id = q.exam_id
                 where q.id = exam_answers.question_id and public.can_area('reports', e.grade)));

drop policy if exists staff_reports_progress_read on public.lesson_progress;
create policy staff_reports_progress_read on public.lesson_progress
  for select to authenticated
  using (exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
                 where l.id = lesson_progress.lesson_id and public.can_area('reports', c.grade)));

drop policy if exists staff_reports_dictation_read on public.lesson_dictation_results;
create policy staff_reports_dictation_read on public.lesson_dictation_results
  for select to authenticated
  using (exists (select 1 from public.lessons l join public.courses c on c.id = l.course_id
                 where l.id = lesson_dictation_results.lesson_id and public.can_area('reports', c.grade)));
