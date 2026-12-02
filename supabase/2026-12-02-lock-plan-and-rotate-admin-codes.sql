-- =========================================================================
-- Plan alanlarını kilitle ve sızan KRADMIN kodlarını değiştir (2026-12-02)
--
-- Supabase panelinde SQL Editor'da çalıştır. Her ADIM'ı ayrı ayrı seçip
-- çalıştır; SQL Editor yalnızca son sorgunun sonucunu gösterir.
-- =========================================================================


-- -------------------------------------------------------------------------
-- ADIM 1: Kimler etkilenmiş? (sadece okur, hiçbir şeyi değiştirmez)
--
-- Ödeme sistemi henüz yok, yani "deneme" dışındaki her plan ya bir kodla
-- ya da doğrudan veritabanı isteğiyle alınmıştır. Kendi test hesapların
-- dışında bir işletme görürsen ADIM 4'teki şablonla geri alabilirsin.
-- -------------------------------------------------------------------------
select
  b.name,
  b.slug,
  u.email as sahip_email,
  b.plan,
  b.is_test_account,
  b.trial_ends_at,
  b.created_at
from public.businesses b
join auth.users u on u.id = b.owner_id
where b.plan <> 'deneme'
   or b.is_test_account
   or b.trial_ends_at > b.created_at + interval '8 days'
order by b.created_at;


-- -------------------------------------------------------------------------
-- ADIM 2: plan, is_test_account ve trial_ends_at'i kullanıcılara kapat
--
-- Önceden her işletme sahibi kendi oturumuyla bu sütunları doğrudan
-- değiştirebiliyordu (kod girmeden Pro'ya geçmek, denemeyi uzatmak).
-- Bu tetikleyici, giriş yapmış kullanıcıdan gelen değişiklikleri yok sayar.
-- redeem_promo_code() SECURITY DEFINER olduğu için etkilenmez; Supabase
-- panelinden (postgres / service_role) yapılan değişiklikler de etkilenmez.
-- -------------------------------------------------------------------------
create or replace function public.protect_business_billing_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'deneme';
    new.is_test_account := false;
    new.trial_ends_at := now() + interval '7 days';
  else
    new.plan := old.plan;
    new.is_test_account := old.is_test_account;
    new.trial_ends_at := old.trial_ends_at;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_business_billing_fields on public.businesses;
create trigger protect_business_billing_fields
  before insert or update on public.businesses
  for each row execute function public.protect_business_billing_fields();


-- -------------------------------------------------------------------------
-- ADIM 3: Eski KRADMIN kodlarını kapat, yerine tahmin edilemez kodlar üret
--
-- Sonuçta çıkan 3 kodu şifre yöneticine kaydet. Bu kodları hiçbir dosyaya,
-- koda ya da GitHub'a yazma; kodlar sadece veritabanında durur ve
-- kullanıcılar promo_codes tablosunu okuyamaz.
-- -------------------------------------------------------------------------
update public.promo_codes
set active = false
where code like 'KRADMIN-%';

insert into public.promo_codes (code, type, grants_plan, note)
select
  'ADM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  'admin',
  p.plan,
  'Sahip test kodu - ' || p.plan || ' (KRADMIN yerine, 2026-12-02)'
from (values ('deneme'), ('temel'), ('pro')) as p(plan)
returning code, grants_plan;


-- -------------------------------------------------------------------------
-- ADIM 4 (isteğe bağlı): Kodu izinsiz kullanan bir işletmeyi geri al
--
-- ADIM 1'de tanımadığın bir işletme gördüysen slug'ını yazıp çalıştır.
-- Panelden çalıştırıldığı için ADIM 2'deki kilit buna engel olmaz.
-- -------------------------------------------------------------------------
-- update public.businesses
-- set plan = 'deneme',
--     is_test_account = false,
--     trial_ends_at = least(trial_ends_at, created_at + interval '7 days')
-- where slug = 'buraya-slug-yaz';
