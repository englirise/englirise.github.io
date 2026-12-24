# كائنات اتشالت من سوبابيز — ٢٤ ديسمبر ٢٠٢٦

اتشالت بعد مراجعة استخدام كامل (مفيش أي إشارة ليها في كود الموقع، ولا في أي
policy أو trigger أو default أو check أو دالة تانية أو view).

## اللي اتشال

**جداول (٢)**
- `public.push_log` — 0 صفوف، مفيش أي كود بيقرا أو بيكتب فيها.
- `public.weekly_goals` — 0 صفوف، نفس الحكاية.

**دوال (١١)**
- `consume_student_recovery_attempt`
- `course_top3`
- `has_grade`
- `lookup_student_for_recovery`
- `my_certificates`
- `my_diagnostic`
- `my_group_id`
- `parent_progress`
- `read_bundle_dbg`
- `record_exam_answers`
- `renew_course_access`

## اللي ماتلمسش
- عيلة `admin_*` السبعة (إدارة الحسابات) — متسابة بقرار من كريم.
- `library_books` / `library_units` / `library_words` — ميزة المكتبة (مقفولة، فيها بيانات).
- `is_subscriber` — مستخدمة في 2 policy.

## الرجوع (لو احتجت)
قبل الحذف اتعمل جدول نسخة احتياطية جوه نفس القاعدة اسمه
`public._schema_backup_20261224` فيه ١٧ صف: تعريف الدوال الـ11 + الجدولين +
الـpolicies والـindexes بتوعهم.

الجدول عليه RLS وممنوع عن anon/authenticated، فمقروء من SQL editor بس:

```sql
select kind, name, ddl from public._schema_backup_20261224 order by kind, name;
```

وللرجوع: نفّذ عمود `ddl` بالترتيب (function / table / index / policy).
