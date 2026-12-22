-- سجل الدخول: الأدمن بس يقدر يشيل سطور منه بدل ما يستنى المسح التلقائي بعد 90 يوم.
-- القراءة كانت أصلاً للأدمن بس (login_events_adm)؛ هنا بنضيف الحذف بنفس الشرط.
-- الطالب مش هيقدر يحذف: مفيش سياسة حذف ليه، والشرط جوه السياسة is_admin().
drop policy if exists "login_events_del" on public.login_events;
create policy "login_events_del" on public.login_events
  for delete to authenticated
  using (public.is_admin());

grant delete on public.login_events to authenticated;
