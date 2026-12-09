-- İşletme adresi ve Google Maps linki (2026-12-09).
-- Supabase SQL Editor'da bir kez çalıştır.
--
-- address: müşteri sayfasında görünen açık adres.
-- maps_url: Google Maps "Paylaş" linki. Yol Tarifi butonu konumu buradan alır.
alter table public.businesses
  add column if not exists address  text,
  add column if not exists maps_url text;

notify pgrst, 'reload schema';
