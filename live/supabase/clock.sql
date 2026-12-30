-- Every minute: if a kick-off or a final whistle is due, call the league. 21:00 in Buenos Aires is 00:00 UTC.
-- Replace PROJECT with the project's reference.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('league-clock', '* * * * *', $$
  select net.http_post(url := 'https://PROJECT.supabase.co/functions/v1/league', body := '{"action":"tick","args":{"chain":80}}'::jsonb, timeout_milliseconds := 20000)
  from public.docs where id = 'world' and (extract(epoch from now()) * 1000)::bigint >= case when data->>'state' = 'live' then (data->>'ko')::numeric + 612000 else (data->>'next')::numeric end
$$);
select cron.schedule('league-tidy', '30 6 * * *', $$ delete from public.orders where at < now() - interval '3 days' $$);
