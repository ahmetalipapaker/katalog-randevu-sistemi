-- =========================================================================
-- Multi-Tenant Micro-SaaS: Digital Catalog & Automated Appointment System
-- Initial schema for Supabase (PostgreSQL + RLS)
-- =========================================================================

create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- RLS policies only filter WHICH rows a role can see/touch; the role still
-- needs the underlying Postgres table grant to attempt the operation at
-- all. Tables created via the SQL Editor don't automatically inherit the
-- anon/authenticated grants the dashboard's table UI sets up, so grant them
-- explicitly (RLS still applies on top of this).
grant usage on schema public to anon, authenticated;

-- =========================================================================
-- 1. businesses
-- =========================================================================
create table public.businesses (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references auth.users(id) on delete cascade,
  slug             text not null unique,
  name             text not null,
  logo_url         text,
  cover_image_url  text,
  theme_color      text, -- hex color, e.g. '#3b82f6'; null = default theme
  background_color text, -- hex color for the public page background; null = default
  about_text       text,
  instagram_url    text,
  whatsapp_number  text,
  font_family      text, -- 'inter' | 'playfair' | 'caveat' | 'poppins'; null = default
  button_style     text, -- 'rounded' | 'pill' | 'square'; null = default
  section_order    jsonb, -- [{"id":"about","visible":true},{"id":"social","visible":true}]; null = default order, both visible
  category         text, -- cosmetic label only, e.g. 'Kuaför / Berber', 'Diş Kliniği', 'Restoran'; doesn't affect behavior
  catalog_label    text, -- overrides the default "Hizmetler"/"Menü" heading; null = use the business_type default
  booking_cta_label text, -- overrides the default "Randevu Al"/"Masa Ayırt" button text; null = use the business_type default
  business_type    text not null check (business_type in ('cafe', 'barber')),
  plan             text not null default 'deneme' check (plan in ('deneme', 'temel', 'pro')), -- set manually until billing is wired up
  trial_ends_at    timestamptz not null default (now() + interval '7 days'),
  customer_ai_enabled boolean not null default false, -- owner opt-in; updateBusiness() rejects turning this on outside the pro plan
  is_test_account  boolean not null default false, -- set by redeem_promo_code() on an 'admin' code redemption; exempts this business from trial expiry
  working_hours    jsonb, -- {"mon": {"open": "09:00", "close": "19:00"}, ..., "sun": null}; null day = closed, null column = 09:00–19:00 every day (lib/working-hours.ts)
  created_at       timestamptz not null default now()
);

create index businesses_owner_id_idx on public.businesses (owner_id);
create index businesses_slug_idx on public.businesses (slug);

alter table public.businesses enable row level security;

-- Public catalog page needs to resolve a business by slug with no auth.
create policy "Public can view businesses"
  on public.businesses for select
  using (true);

create policy "Owners can insert their own business"
  on public.businesses for insert
  with check (owner_id = auth.uid());

create policy "Owners can update their own business"
  on public.businesses for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "Owners can delete their own business"
  on public.businesses for delete
  using (owner_id = auth.uid());

-- The update policy above is row-level, so without this an owner could set
-- their own plan / trial / test flag straight through the REST API. Changes
-- from signed-in users are ignored; redeem_promo_code() (SECURITY DEFINER)
-- and the dashboard/service_role still write these normally.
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

create trigger protect_business_billing_fields
  before insert or update on public.businesses
  for each row execute function public.protect_business_billing_fields();

-- =========================================================================
-- 2. categories
-- =========================================================================
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null,
  image_url   text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create index categories_business_id_idx on public.categories (business_id);

alter table public.categories enable row level security;

create policy "Public can view categories"
  on public.categories for select
  using (true);

create policy "Owners can manage their own categories"
  on public.categories for all
  using (
    exists (
      select 1 from public.businesses b
      where b.id = categories.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = categories.business_id and b.owner_id = auth.uid()
    )
  );

-- =========================================================================
-- 3. services_or_items
-- =========================================================================
create table public.services_or_items (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses(id) on delete cascade,
  category_id      uuid references public.categories(id) on delete set null,
  name             text not null,
  description      text,
  price            numeric(10, 2) not null default 0,
  duration_minutes integer, -- nullable: required for barber services, unused for cafe menu items
  image_url        text,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create index services_business_id_idx on public.services_or_items (business_id);
create index services_category_id_idx on public.services_or_items (category_id);

alter table public.services_or_items enable row level security;

-- Public should only ever see active items on the catalog page.
create policy "Public can view active items"
  on public.services_or_items for select
  using (is_active = true);

-- Owners can see/manage everything, including inactive items, in the dashboard.
create policy "Owners can manage their own items"
  on public.services_or_items for all
  using (
    exists (
      select 1 from public.businesses b
      where b.id = services_or_items.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = services_or_items.business_id and b.owner_id = auth.uid()
    )
  );

-- =========================================================================
-- 3b. staff
-- =========================================================================
-- Optional: a business with zero staff rows behaves exactly as before (one
-- shared resource, overlap checked across the whole business). Once a
-- business adds staff, the booking flow asks which staff member, and
-- overlap is checked per staff member instead (see the trigger below).
create table public.staff (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create index staff_business_id_idx on public.staff (business_id);

alter table public.staff enable row level security;

create policy "Public can view active staff"
  on public.staff for select
  using (is_active = true);

create policy "Owners can manage their own staff"
  on public.staff for all
  using (
    exists (
      select 1 from public.businesses b
      where b.id = staff.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = staff.business_id and b.owner_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.staff to anon, authenticated;

-- =========================================================================
-- 4. appointments
-- =========================================================================
-- Note: added `service_id`, not in the original list, because computing
-- `end_time` from `duration_minutes` requires knowing which service/item
-- was booked. Flagging this addition explicitly per your request.
create table public.appointments (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references public.businesses(id) on delete cascade,
  service_id       uuid references public.services_or_items(id) on delete set null,
  staff_id         uuid references public.staff(id) on delete set null,
  customer_name    text not null,
  customer_phone   text not null,
  appointment_date date not null,
  appointment_time time not null,
  end_time         time, -- computed by trigger below from service duration_minutes
  status           text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at       timestamptz not null default now()
);

create index appointments_business_id_idx on public.appointments (business_id);
create index appointments_business_date_idx on public.appointments (business_id, appointment_date);

-- -------------------------------------------------------------------------
-- Trigger: calculate end_time from the linked service's duration_minutes
-- -------------------------------------------------------------------------
create or replace function public.calculate_appointment_end_time()
returns trigger
language plpgsql
as $$
declare
  v_duration integer;
begin
  select duration_minutes into v_duration
  from public.services_or_items
  where id = new.service_id;

  if v_duration is not null then
    new.end_time := new.appointment_time + (v_duration || ' minutes')::interval;
  elsif new.end_time is null then
    -- fallback for cafe bookings with no duration-bearing service attached
    new.end_time := new.appointment_time + interval '30 minutes';
  end if;

  return new;
end;
$$;

create trigger set_appointment_end_time
  before insert or update on public.appointments
  for each row
  execute function public.calculate_appointment_end_time();

-- -------------------------------------------------------------------------
-- Trigger: prevent overlapping bookings for barber-type businesses
-- (Cafe table bookings are out of scope for overlap checks in this MVP,
-- since a cafe typically has multiple tables/capacity, not a single
-- resource like a barber's chair.)
-- -------------------------------------------------------------------------
create or replace function public.prevent_overlapping_appointments()
returns trigger
language plpgsql
as $$
declare
  v_business_type text;
  v_conflict_count integer;
begin
  select business_type into v_business_type
  from public.businesses
  where id = new.business_id;

  if v_business_type = 'barber' then
    -- `staff_id is not distinct from` handles both cases in one clause: a
    -- business with no staff rows has staff_id null on every appointment,
    -- so they all still share one resource (old behavior, unchanged); once
    -- staff exist, each staff member's calendar is checked independently.
    select count(*) into v_conflict_count
    from public.appointments a
    where a.business_id = new.business_id
      and a.staff_id is not distinct from new.staff_id
      and a.appointment_date = new.appointment_date
      and a.status <> 'cancelled'
      and a.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
      and (new.appointment_time, new.end_time) overlaps (a.appointment_time, a.end_time);

    if v_conflict_count > 0 then
      raise exception 'This time slot overlaps an existing appointment.';
    end if;
  end if;

  return new;
end;
$$;

create trigger check_overlapping_appointments
  before insert or update on public.appointments
  for each row
  execute function public.prevent_overlapping_appointments();

alter table public.appointments enable row level security;

-- Appointments contain customer PII (name, phone) — never publicly readable.
create policy "Owners can view their own appointments"
  on public.appointments for select
  using (
    exists (
      select 1 from public.businesses b
      where b.id = appointments.business_id and b.owner_id = auth.uid()
    )
  );

-- Anyone (including anonymous customers on the public booking page) can
-- create an appointment, but only for an existing business.
create policy "Anyone can book an appointment"
  on public.appointments for insert
  with check (
    exists (select 1 from public.businesses b where b.id = appointments.business_id)
  );

create policy "Owners can update their own appointments"
  on public.appointments for update
  using (
    exists (
      select 1 from public.businesses b
      where b.id = appointments.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = appointments.business_id and b.owner_id = auth.uid()
    )
  );

create policy "Owners can delete their own appointments"
  on public.appointments for delete
  using (
    exists (
      select 1 from public.businesses b
      where b.id = appointments.business_id and b.owner_id = auth.uid()
    )
  );

-- -------------------------------------------------------------------------
-- Public availability view
-- -------------------------------------------------------------------------
-- The public booking page needs to know which time slots are already
-- taken on a given day, but `appointments` RLS intentionally blocks
-- anonymous SELECT (the table holds customer PII). This view exposes only
-- the non-PII columns needed for a slot-availability check. Views run with
-- the view owner's privileges when reading the underlying table (not the
-- invoker's), so as long as it's created by a role that owns `appointments`
-- (e.g. via the Supabase SQL editor), granting SELECT on the view to
-- anon/authenticated safely bypasses the table's RLS for just these columns.
create view public.appointment_availability as
select id, business_id, service_id, staff_id, appointment_date, appointment_time, end_time, status
from public.appointments;

grant select on public.appointment_availability to anon, authenticated;

-- -------------------------------------------------------------------------
-- Customer self-service cancellation
-- -------------------------------------------------------------------------
-- The customer isn't authenticated, so they can't cancel via a normal RLS
-- policy keyed on auth.uid(). Instead, after booking they're given a link
-- containing the appointment's id (a UUID — unguessable in practice,
-- the same "capability link" pattern most booking systems use). This
-- SECURITY DEFINER function is the only thing that link can trigger: it
-- re-validates the 24h cutoff and current status itself, then performs the
-- single allowed update (status -> 'cancelled'). This is deliberately an
-- RPC rather than a broader UPDATE policy so the capability link can only
-- ever do this one safe thing, not edit arbitrary columns.
create or replace function public.cancel_appointment(appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appointment record;
begin
  select * into v_appointment from public.appointments where id = appointment_id;

  if not found then
    raise exception 'Randevu bulunamadı.';
  end if;

  if v_appointment.status = 'cancelled' then
    raise exception 'Bu randevu zaten iptal edilmiş.';
  end if;

  if (v_appointment.appointment_date + v_appointment.appointment_time) <= (now() + interval '24 hours') then
    raise exception 'Randevuya 24 saatten az kaldığı için online iptal edilemez.';
  end if;

  update public.appointments set status = 'cancelled' where id = appointment_id;
end;
$$;

grant execute on function public.cancel_appointment(uuid) to anon, authenticated;

-- -------------------------------------------------------------------------
-- AI catalog assistant: per-business daily message quota
-- -------------------------------------------------------------------------
-- The assistant runs on a single shared Gemini free-tier API key across all
-- tenants, so one business sending unlimited messages could exhaust the
-- quota for everyone. This table + RPC enforces a simple daily cap. RLS is
-- enabled with no policies (default deny) — the row is only ever touched
-- through the SECURITY DEFINER function below, never directly, and the
-- business_id it's called with always comes from the server's own
-- getCurrentBusiness() lookup, never from client input.
create table public.ai_usage (
  business_id   uuid not null references public.businesses(id) on delete cascade,
  usage_date    date not null default current_date,
  message_count int not null default 0,
  primary key (business_id, usage_date)
);

alter table public.ai_usage enable row level security;

create or replace function public.increment_ai_usage(p_business_id uuid, p_daily_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count int;
begin
  -- SECURITY DEFINER bypasses RLS, so this function is the only thing
  -- standing between any authenticated user and any business's quota row —
  -- without this check, anyone could call it (via Supabase's REST RPC
  -- endpoint directly, not just through our server action) with a
  -- different business's id (not a secret) and p_daily_limit=0 to lock
  -- that business out of the assistant for the day.
  if not exists (
    select 1 from public.businesses where id = p_business_id and owner_id = auth.uid()
  ) then
    raise exception 'Bu işletme için yetkiniz yok.';
  end if;

  insert into public.ai_usage (business_id, usage_date, message_count)
  values (p_business_id, current_date, 1)
  on conflict (business_id, usage_date)
  do update set message_count = ai_usage.message_count + 1
  returning message_count into current_count;

  return current_count <= p_daily_limit;
end;
$$;

grant execute on function public.increment_ai_usage(uuid, int) to authenticated;

-- -------------------------------------------------------------------------
-- Customer-facing AI assistant: a separate daily quota pool from the
-- owner's own ai_usage above, since the two have different call volumes
-- and gating (this one is Pro-plan-only, fixed cap regardless of plan).
-- Called by anonymous customers, so there's no owner_id/auth.uid() to
-- check — the function instead verifies the business itself has this
-- feature turned on before it will count anything against its quota.
-- -------------------------------------------------------------------------
create table public.customer_ai_usage (
  business_id   uuid not null references public.businesses(id) on delete cascade,
  usage_date    date not null default current_date,
  message_count int not null default 0,
  primary key (business_id, usage_date)
);

alter table public.customer_ai_usage enable row level security;

create or replace function public.increment_customer_ai_usage(p_business_id uuid, p_daily_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_count int;
  v_enabled boolean;
  v_plan text;
begin
  select customer_ai_enabled, plan into v_enabled, v_plan
  from public.businesses where id = p_business_id;

  if v_enabled is not true or v_plan <> 'pro' then
    raise exception 'Bu özellik bu işletme için aktif değil.';
  end if;

  insert into public.customer_ai_usage (business_id, usage_date, message_count)
  values (p_business_id, current_date, 1)
  on conflict (business_id, usage_date)
  do update set message_count = customer_ai_usage.message_count + 1
  returning message_count into current_count;

  return current_count <= p_daily_limit;
end;
$$;

grant execute on function public.increment_customer_ai_usage(uuid, int) to anon, authenticated;

-- -------------------------------------------------------------------------
-- Redeemable codes: grant a plan when redeemed. Two uses of the same
-- mechanism — 'admin' codes are the owner's own test codes (unlimited,
-- reusable, switch a business between plans for QA without touching SQL),
-- 'promo' codes are future real customer-facing promotions (limited uses,
-- optional expiry, one redemption per business). RLS is enabled with no
-- policies (default deny), matching ai_usage above — codes are only ever
-- read/redeemed through the SECURITY DEFINER function below.
-- -------------------------------------------------------------------------
create table public.promo_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  type        text not null default 'promo' check (type in ('admin', 'promo')),
  grants_plan text not null check (grants_plan in ('deneme', 'temel', 'pro')),
  max_uses    integer, -- null = unlimited; ignored for type = 'admin'
  used_count  integer not null default 0,
  expires_at  timestamptz, -- null = never expires
  active      boolean not null default true,
  note        text, -- internal note, e.g. 'Kasım 2026 lansman promosyonu'
  created_at  timestamptz not null default now()
);

alter table public.promo_codes enable row level security;

-- Tracks which business already redeemed which 'promo'-type code, so a
-- one-per-business promo can't be redeemed twice. 'admin' codes skip this
-- table entirely — the owner needs to switch plans back and forth freely.
create table public.promo_code_redemptions (
  id            uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.promo_codes(id) on delete cascade,
  business_id   uuid not null references public.businesses(id) on delete cascade,
  redeemed_at   timestamptz not null default now(),
  unique (promo_code_id, business_id)
);

alter table public.promo_code_redemptions enable row level security;

create or replace function public.redeem_promo_code(p_business_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_promo record;
begin
  if not exists (
    select 1 from public.businesses where id = p_business_id and owner_id = auth.uid()
  ) then
    raise exception 'Bu işletme için yetkiniz yok.';
  end if;

  select * into v_promo from public.promo_codes where code = upper(trim(p_code));

  if not found or not v_promo.active then
    raise exception 'Kod geçersiz.';
  end if;

  if v_promo.expires_at is not null and v_promo.expires_at < now() then
    raise exception 'Kodun süresi dolmuş.';
  end if;

  if v_promo.type = 'promo' then
    if v_promo.max_uses is not null and v_promo.used_count >= v_promo.max_uses then
      raise exception 'Kod kullanım limitine ulaşmış.';
    end if;

    if exists (
      select 1 from public.promo_code_redemptions
      where promo_code_id = v_promo.id and business_id = p_business_id
    ) then
      raise exception 'Bu kodu zaten kullandınız.';
    end if;

    insert into public.promo_code_redemptions (promo_code_id, business_id)
    values (v_promo.id, p_business_id);

    update public.promo_codes set used_count = used_count + 1 where id = v_promo.id;
  end if;

  -- An 'admin' code marks the business as a test account permanently, so
  -- it never gets trial-expiry-blocked regardless of which plan an admin
  -- code later switches it to (including back to 'deneme' for testing).
  update public.businesses
  set plan = v_promo.grants_plan, is_test_account = (is_test_account or v_promo.type = 'admin')
  where id = p_business_id;

  return v_promo.grants_plan;
end;
$$;

grant execute on function public.redeem_promo_code(uuid, text) to authenticated;

-- Admin codes are not seeded here: this file is public, so any code written
-- in it is usable by anyone. Create them in the SQL editor with a random
-- value instead (see 2026-12-02-lock-plan-and-rotate-admin-codes.sql, step 3).

-- -------------------------------------------------------------------------
-- Base table grants (RLS policies above decide which rows; this decides
-- whether the role may attempt the operation at all)
-- -------------------------------------------------------------------------
grant select, insert, update, delete on public.businesses to anon, authenticated;
grant select, insert, update, delete on public.categories to anon, authenticated;
grant select, insert, update, delete on public.services_or_items to anon, authenticated;
grant select, insert, update, delete on public.appointments to anon, authenticated;

-- -------------------------------------------------------------------------
-- AI tavsiyesi cache: generated at most once per calendar day per business
-- (see lib/data/analytics.ts + the /dashboard/analiz page), so repeated
-- page visits don't each trigger a fresh Gemini call.
-- -------------------------------------------------------------------------
create table public.business_insights (
  business_id    uuid primary key references public.businesses(id) on delete cascade,
  recommendation text not null,
  social_content text, -- Pro-only; null for everyone else, see /dashboard/analiz
  generated_at   timestamptz not null default now()
);

alter table public.business_insights enable row level security;

create policy "Owners can manage their own insights"
  on public.business_insights for all
  using (
    exists (
      select 1 from public.businesses b
      where b.id = business_insights.business_id and b.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.businesses b
      where b.id = business_insights.business_id and b.owner_id = auth.uid()
    )
  );

grant select, insert, update on public.business_insights to authenticated;

-- -------------------------------------------------------------------------
-- Passive browsing signal: a category tile or an item's photo was tapped
-- on the public page. No auth — anyone can log one for a real business,
-- but only the owner can read their own business's rows. Never shown to
-- other customers, only surfaced to the owner in /dashboard/analiz.
-- -------------------------------------------------------------------------
create table public.content_views (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  target_type text not null check (target_type in ('category', 'item')),
  target_id   uuid, -- categories.id or services_or_items.id; null = "Diğer"/uncategorized
  viewed_at   timestamptz not null default now()
);

create index content_views_business_idx on public.content_views (business_id, target_type, target_id);

alter table public.content_views enable row level security;

create policy "Anyone can log a content view"
  on public.content_views for insert
  with check (exists (select 1 from public.businesses b where b.id = content_views.business_id));

create policy "Owners can view their own content views"
  on public.content_views for select
  using (
    exists (
      select 1 from public.businesses b
      where b.id = content_views.business_id and b.owner_id = auth.uid()
    )
  );

grant select, insert on public.content_views to anon, authenticated;

-- -------------------------------------------------------------------------
-- Explicit like/dislike + optional comment on one item. Same
-- anonymous-insert / owner-only-read shape as content_views above.
-- -------------------------------------------------------------------------
create table public.item_reactions (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id     uuid not null references public.services_or_items(id) on delete cascade,
  reaction    text not null check (reaction in ('like', 'dislike')),
  comment     text,
  created_at  timestamptz not null default now()
);

create index item_reactions_business_idx on public.item_reactions (business_id);

alter table public.item_reactions enable row level security;

create policy "Anyone can react to an item"
  on public.item_reactions for insert
  with check (exists (select 1 from public.businesses b where b.id = item_reactions.business_id));

create policy "Owners can view their own item reactions"
  on public.item_reactions for select
  using (
    exists (
      select 1 from public.businesses b
      where b.id = item_reactions.business_id and b.owner_id = auth.uid()
    )
  );

grant select, insert on public.item_reactions to anon, authenticated;

-- Public like counts for the customer page. Same owner-privilege view trick
-- as appointment_availability: exposes only aggregated like counts, never
-- the comments or dislikes, which stay owner-only through the table's RLS.
create view public.item_like_counts as
select item_id, business_id, count(*)::int as like_count
from public.item_reactions
where reaction = 'like'
group by item_id, business_id;

grant select on public.item_like_counts to anon, authenticated;

-- =========================================================================
-- 5. Storage: business-media bucket (logo + cover image uploads)
-- =========================================================================
-- Public bucket: public read is served straight from the public URL and
-- does not go through these policies. Mutations (upload/replace/delete)
-- still go through storage.objects RLS below. Files are stored at
-- `{business_id}/logo.<ext>` / `{business_id}/cover.<ext>`, so ownership is
-- checked by extracting the business_id from the path's first folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-media',
  'business-media',
  true,
  2097152, -- 2 MB
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy "Owners can upload their business media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'business-media'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );

create policy "Owners can replace their business media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'business-media'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );

create policy "Owners can delete their business media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'business-media'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = auth.uid()
    )
  );

-- Telefon bildirimleri: işletme sahibinin cihazları (bkz. 2026-12-09-push-subscriptions.sql).
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);

create index push_subscriptions_business_id_idx on public.push_subscriptions (business_id);

alter table public.push_subscriptions enable row level security;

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
-- İşletme adresi ve Google Maps linki (2026-12-09).
-- Supabase SQL Editor'da bir kez çalıştır.
--
-- address: müşteri sayfasında görünen açık adres.
-- maps_url: Google Maps "Paylaş" linki. Yol Tarifi butonu konumu buradan alır.
alter table public.businesses
  add column if not exists address  text,
  add column if not exists maps_url text;

notify pgrst, 'reload schema';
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

-- =========================================================================
-- Event retention (2026-12-11-event-retention.sql)
-- =========================================================================
-- Keeps the anonymous tracking tables from growing forever.
--
-- page_events (visits and taps) and content_views (photo / category taps)
-- get a row per action, so they are the only tables that grow with traffic
-- rather than with the number of businesses. Analiz looks back at most
-- 90 days and compares with the 90 days before that, so anything older
-- than 200 days is never read. Likes and comments (item_reactions) are
-- kept: they're few and owners may want them.
--
-- Runs every night at 03:15 Istanbul time (00:15 UTC) via pg_cron.
-- Safe to run more than once.

create extension if not exists pg_cron with schema pg_catalog;

-- Lets the content_view_counts RPC and the cleanup find rows by date.
create index if not exists content_views_business_time_idx
  on public.content_views (business_id, viewed_at);

create or replace function public.purge_old_events()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.page_events where created_at < now() - interval '200 days';
  delete from public.content_views where viewed_at < now() - interval '200 days';
$$;

revoke all on function public.purge_old_events() from public, anon, authenticated;

-- cron.schedule with an existing job name replaces that job.
select cron.schedule('purge-old-events', '15 0 * * *', $$select public.purge_old_events()$$);

-- Clean up anything already past the limit right away.
select public.purge_old_events();
