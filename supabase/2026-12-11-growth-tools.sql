-- Katalog Koçu, Paylaşım Stüdyosu, İşletme Check-up ve ziyaret takibi (2026-12-11).
-- Supabase SQL Editor'da bir kez çalıştır. Tekrar çalıştırmak zararsızdır.

-- 1) Ürünler: öne çıkarma, kampanya fiyatı ve kategori içi sıra -------------
alter table public.services_or_items
  add column if not exists is_featured boolean not null default false,
  add column if not exists sale_price  numeric(10, 2),
  add column if not exists sort_order  int not null default 0;

-- 2) Randevular: ne zaman onaylandı (Check-up'taki "onay hızı" için) ---------
alter table public.appointments
  add column if not exists confirmed_at timestamptz;

create or replace function public.set_appointment_confirmed_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'confirmed' and new.confirmed_at is null
     and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    new.confirmed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_confirmed_at on public.appointments;
create trigger appointments_confirmed_at
  before insert or update of status on public.appointments
  for each row execute function public.set_appointment_confirmed_at();

-- 3) İşletme: randevusuz mod ve paylaşım tonu --------------------------------
alter table public.businesses
  add column if not exists booking_enabled boolean not null default true,
  add column if not exists social_tone     text;

-- 4) Sayfa olayları: ziyaret ve aksiyonlar (isimsiz sayım, kişisel veri yok) --
create table if not exists public.page_events (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind        text not null check (kind in ('visit', 'whatsapp', 'directions', 'instagram', 'share', 'booking_open')),
  source      text check (source is null or char_length(source) <= 32),
  created_at  timestamptz not null default now()
);

create index if not exists page_events_business_idx on public.page_events (business_id, created_at);

alter table public.page_events enable row level security;

drop policy if exists "Anyone can log a page event" on public.page_events;
create policy "Anyone can log a page event"
  on public.page_events for insert
  with check (exists (select 1 from public.businesses b where b.id = page_events.business_id));

drop policy if exists "Owners can view their own page events" on public.page_events;
create policy "Owners can view their own page events"
  on public.page_events for select
  using (
    exists (
      select 1 from public.businesses b
      where b.id = page_events.business_id and b.owner_id = auth.uid()
    )
  );

grant select, insert on public.page_events to anon, authenticated;

-- 5) Paylaşım Stüdyosu geçmişi (aylık sınır da buradan sayılır) ---------------
create table if not exists public.social_posts (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  topic       text not null,
  answers     jsonb not null default '{}'::jsonb,
  variants    jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists social_posts_business_idx on public.social_posts (business_id, created_at desc);

alter table public.social_posts enable row level security;

-- Silme izni yok: geçmiş, aylık üretim sınırını saymak için de kullanılıyor.
drop policy if exists "Owners can read their social posts" on public.social_posts;
create policy "Owners can read their social posts"
  on public.social_posts for select
  using (exists (select 1 from public.businesses b where b.id = social_posts.business_id and b.owner_id = auth.uid()));

drop policy if exists "Owners can add social posts" on public.social_posts;
create policy "Owners can add social posts"
  on public.social_posts for insert
  with check (exists (select 1 from public.businesses b where b.id = social_posts.business_id and b.owner_id = auth.uid()));

grant select, insert on public.social_posts to authenticated;

-- 7) Sayım fonksiyonları ---------------------------------------------------------
-- Satırları tek tek çekmek yerine veritabanında gruplayıp sayar; yoğun bir
-- kafede ayda binlerce ziyaret olabilir ve API tek seferde en fazla 1000 satır
-- döndürür. security invoker: RLS geçerli, herkes sadece kendi işletmesini görür.
create or replace function public.page_event_counts(p_business_id uuid, p_from timestamptz, p_to timestamptz)
returns table (day date, hour int, kind text, source text, n bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select (created_at at time zone 'Europe/Istanbul')::date,
         extract(hour from created_at at time zone 'Europe/Istanbul')::int,
         kind,
         coalesce(source, ''),
         count(*)
  from public.page_events
  where business_id = p_business_id and created_at >= p_from and created_at < p_to
  group by 1, 2, 3, 4;
$$;

grant execute on function public.page_event_counts(uuid, timestamptz, timestamptz) to authenticated;

create or replace function public.content_view_counts(p_business_id uuid, p_from timestamptz, p_to timestamptz)
returns table (target_type text, target_id uuid, n bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select target_type, target_id, count(*)
  from public.content_views
  where business_id = p_business_id and viewed_at >= p_from and viewed_at < p_to
  group by 1, 2;
$$;

grant execute on function public.content_view_counts(uuid, timestamptz, timestamptz) to authenticated;

-- 6) Check-up sonuçları --------------------------------------------------------
alter table public.business_insights
  add column if not exists checkup              jsonb,
  add column if not exists checkup_generated_at timestamptz;

notify pgrst, 'reload schema';
