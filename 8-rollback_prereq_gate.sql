-- Rollback for the grade-12 prerequisite gate turned on 2026-12-09.
-- Sets requires_quiz_pass back to false on the 17 lessons that had it turned on.
-- Lesson 3140aad8-7438-44e6-9aa3-2580e04fa45a (position 1, the earliest) was never changed and is not in this list.
begin;
update public.lessons set requires_quiz_pass = false where id in (
  '165d05c6-dc45-4208-8ea8-58140497e254',
  '728d669e-65fd-4c47-8464-a50aff3a5dff',
  '2afaedeb-d316-4a09-9c73-67bd70d13e3a',
  '33616945-6f6a-4dcd-ab99-55963f53441a',
  'e45d58b0-98f9-4248-b2d7-c52324b45939',
  'ad59ef7e-c35b-462d-8c3b-189215d6369e',
  '43cd1515-de0f-440b-96f6-89935be71aa6',
  '3969f77c-7b4a-470c-8e88-10a3dbe6a23f',
  '6f0d750c-e73a-4593-bf71-f838c102f86c',
  '2e505d8f-3290-4d3a-8c1f-5a92354766b5',
  '362fbfa3-9c7b-4f13-84b8-8bef0d361ace',
  'd5c8a092-0f22-4696-8a97-c0ce56257266',
  'd0e24568-0d0a-4fc6-8103-e207471d5f74',
  '1956f17a-84a8-4af3-bae7-5ea062b16062',
  '89583869-760f-44b3-ae08-b33aedd10f9d',
  'b57a0a03-fa1a-47fe-b771-67b1d07a9fee',
  '0ae29b51-bcac-4632-b5b8-7cf979734f45'
);
commit;
