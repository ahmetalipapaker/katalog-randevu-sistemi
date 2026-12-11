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
