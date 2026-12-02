-- Müşteri sayfasında ürün beğeni sayılarını göstermek için (2026-12-02).
-- Supabase SQL Editor'da bir kez çalıştır.
--
-- Sadece ürün başına beğeni SAYISINI açar. Beğenmeme ve yorumlar eskisi
-- gibi sadece işletme sahibine görünür.
create or replace view public.item_like_counts as
select item_id, business_id, count(*)::int as like_count
from public.item_reactions
where reaction = 'like'
group by item_id, business_id;

grant select on public.item_like_counts to anon, authenticated;
