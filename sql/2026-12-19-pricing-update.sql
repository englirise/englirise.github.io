-- أسعار الباقات (دي المصدر الوحيد للأرقام: public_pricing بتقرا منها صفحة الأسعار وكروت الكورسات)
-- الشهر 150 · الشهرين 290 · ٣ شهور 400 (باقة جديدة) · الترم 450 · السنة 850
insert into public.pricing_plans (slug, kind, title, subtitle, features, price_text, position, published)
values
 ('month2','plan','الشهر الثاني','', '[]'::jsonb, '150 جنيه', 105, true),
 ('twoMonths','plan','باقة الشهرين','', '[]'::jsonb, '290 جنيه', 110, true),
 ('threeMonths','plan','باقة ٣ شهور','', '[]'::jsonb, '400 جنيه', 115, true)
on conflict (slug) do update set published = true;

update public.pricing_plans set price_text='150 جنيه', updated_at=now() where slug in ('month1','month2');
update public.pricing_plans set price_text='290 جنيه', updated_at=now() where slug='twoMonths';
update public.pricing_plans set price_text='400 جنيه', updated_at=now() where slug='threeMonths';
update public.pricing_plans set price_text='450 جنيه', updated_at=now() where slug in ('term1','term2');
update public.pricing_plans set price_text='850 جنيه', updated_at=now() where slug='year';
update public.pricing_plans set price_text='170 جنيه', updated_at=now() where slug='revision';
update public.pricing_plans set price_text='مجانًا', updated_at=now() where slug='trial';
