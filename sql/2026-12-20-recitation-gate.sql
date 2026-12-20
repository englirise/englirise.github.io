-- بوابة التسميع: نجاح 70٪ في تسميع كلمات الدرس يفتح الدرس اللي بعده (تالتة ثانوي بس)
insert into public.app_settings(key, value)
values ('recitation_pass_pct', '70'::jsonb), ('recitation_gate', '"grade12"'::jsonb)
on conflict (key) do nothing;
select key, value from public.app_settings where key like 'recitation%';
