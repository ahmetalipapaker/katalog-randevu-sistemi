-- Telefon bildirimleri (2026-12-09).
-- Supabase SQL Editor'da bir kez çalıştır.
--
-- İşletme sahibi panelde "Bildirimleri aç"a bastığında telefonunun
-- bildirim adresi buraya kaydedilir. Yeni rezervasyon gelince sunucu bu
-- adreslere bildirim gönderir. Bir işletmenin birden fazla cihazı olabilir.
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);

create index if not exists push_subscriptions_business_id_idx
  on public.push_subscriptions (business_id);

alter table public.push_subscriptions enable row level security;

-- Sahip yalnızca kendi işletmesinin cihazlarını görebilir/silebilir.
-- Kayıt ve gönderim sunucuda, sahiplik kontrolünden sonra yapılır.
drop policy if exists "Owners can manage their push subscriptions" on public.push_subscriptions;
create policy "Owners can manage their push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using (
    exists (
      select 1 from public.businesses b
      where b.id = push_subscriptions.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = push_subscriptions.business_id and b.owner_id = auth.uid()
    )
  );

-- Yeni Supabase projeleri yeni tablolara otomatik erişim izni vermiyor.
-- Sunucu (service_role) kayıt ve gönderim için, giriş yapmış sahip
-- (authenticated, RLS ile sınırlı) kendi cihazlarını görmek için.
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

notify pgrst, 'reload schema';
