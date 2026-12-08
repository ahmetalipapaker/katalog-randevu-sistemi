-- İşletmeye özel çalışma saatleri (2026-12-08).
-- Supabase SQL Editor'da bir kez çalıştır.
--
-- Boş (null) kalan işletmeler eskisi gibi her gün 09:00–19:00 çalışır.
-- Biçim: {"mon": {"open": "09:00", "close": "23:00"}, ..., "sun": null}
-- (null = o gün kapalı). Uygulama kaydetmeden önce biçimi kontrol eder.
alter table public.businesses
  add column if not exists working_hours jsonb;
