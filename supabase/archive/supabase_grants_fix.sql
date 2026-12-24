-- Table privileges for signed-in users on set 1/2 tables that were missing them. RLS policies still decide rows (admin-only for parent_contacts, exam_attempt_answers, exam_question_explanations; own rows for leaderboard_optout). Never granted to anon.
grant select, insert, update, delete on public.leaderboard_optout, public.parent_contacts, public.exam_question_explanations to authenticated;
grant select on public.exam_attempt_answers to authenticated;
