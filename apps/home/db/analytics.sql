begin;

create table if not exists public.trendkit_analytics_events (
  id uuid primary key,
  created_at timestamptz not null default now(),
  session_hash text not null check (session_hash ~ '^[a-f0-9]{64}$'),
  slug text not null check (length(slug) between 1 and 64),
  action text not null check (action in ('view','complete','download','copy','print','open_external')),
  screen text not null check (screen in ('small','large')),
  referrer text not null default '' check (length(referrer) <= 128)
);
create index if not exists trendkit_analytics_created on public.trendkit_analytics_events(created_at desc);
create index if not exists trendkit_analytics_session_created on public.trendkit_analytics_events(session_hash, created_at desc);
create table if not exists public.trendkit_analytics_daily (
  day date not null, slug text not null, action text not null, screen text not null,
  count bigint not null default 0, primary key(day,slug,action,screen)
);
create table if not exists public.trendkit_analytics_sessions (
  day date not null, session_hash text not null, first_seen timestamptz not null default now(),
  primary key(day,session_hash)
);
create table if not exists public.trendkit_analytics_sources (
  day date not null, host text not null, count bigint not null default 0, primary key(day,host)
);
alter table public.trendkit_analytics_events enable row level security;
alter table public.trendkit_analytics_daily enable row level security;
alter table public.trendkit_analytics_sessions enable row level security;
alter table public.trendkit_analytics_sources enable row level security;
revoke all on public.trendkit_analytics_events, public.trendkit_analytics_daily,
  public.trendkit_analytics_sessions, public.trendkit_analytics_sources from public, anon, authenticated;

create or replace function public.trendkit_track_v1(event_id uuid, event_session text, event_slug text,
  event_action text, event_screen text, event_referrer text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; inserted uuid; requests integer;
begin
  if event_id is null or event_session is null or event_slug is null or event_action is null or event_screen is null or event_referrer is null
    or event_session !~ '^[a-f0-9]{64}$' or event_slug !~ '^[a-z0-9-]{1,64}$'
    or event_action not in ('view','complete','download','copy','print','open_external')
    or event_screen not in ('small','large') or length(event_referrer) > 128
    or (event_referrer <> '' and event_referrer !~ '^[a-z0-9.-]+$') then
    raise exception 'invalid event';
  end if;
  -- Serialize a session's rate check; duplicate retries never increment counters.
  perform pg_advisory_xact_lock(hashtextextended(event_session,0));
  select count(*) into requests from (select 1 from public.trendkit_analytics_events
    where session_hash=event_session and created_at > now()-interval '1 minute' limit 90) as bounded;
  if requests >= 90 then return jsonb_build_object('accepted',false); end if;
  insert into public.trendkit_analytics_events(id,session_hash,slug,action,screen,referrer)
    values(event_id,event_session,event_slug,event_action,event_screen,event_referrer)
    on conflict do nothing returning id into inserted;
  if inserted is null then return jsonb_build_object('accepted',false); end if;
  insert into public.trendkit_analytics_daily(day,slug,action,screen,count) values(today,event_slug,event_action,event_screen,1)
    on conflict(day,slug,action,screen) do update set count=trendkit_analytics_daily.count+1;
  if event_action='view' then
    insert into public.trendkit_analytics_sessions(day,session_hash) values(today,event_session) on conflict do nothing;
    insert into public.trendkit_analytics_sources(day,host,count) values(today,event_referrer,1)
      on conflict(day,host) do update set count=trendkit_analytics_sources.count+1;
  end if;
  -- Bounded maintenance: never read or delete an unbounded log batch.
  delete from public.trendkit_analytics_events where id in
    (select id from public.trendkit_analytics_events where created_at < now()-interval '31 days' order by created_at limit 100);
  delete from public.trendkit_analytics_sessions where (day,session_hash) in
    (select day,session_hash from public.trendkit_analytics_sessions where day < today-31 limit 100);
  delete from public.trendkit_analytics_daily where (day,slug,action,screen) in
    (select day,slug,action,screen from public.trendkit_analytics_daily where day < today-365 limit 100);
  delete from public.trendkit_analytics_sources where (day,host) in
    (select day,host from public.trendkit_analytics_sources where day < today-365 limit 100);
  return jsonb_build_object('accepted',true);
end $$;

create or replace function public.trendkit_stats_v1(range_days integer default 7) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; start_day date;
begin
  if range_days is null or range_days not in (7,14,30) then raise exception 'invalid range'; end if;
  start_day := today-range_days+1;
  return jsonb_build_object(
    'generatedAt',now(),'since',(select min(day) from public.trendkit_analytics_daily),'days',range_days,
    'totals',(select jsonb_build_object(
      'views',coalesce(sum(count) filter(where action='view'),0),
      'complete',coalesce(sum(count) filter(where action='complete'),0),
      'download',coalesce(sum(count) filter(where action='download'),0),
      'copy',coalesce(sum(count) filter(where action='copy'),0),
      'print',coalesce(sum(count) filter(where action='print'),0),
      'external',coalesce(sum(count) filter(where action='open_external'),0),
      'sessions',(select count(*) from public.trendkit_analytics_sessions where day between start_day and today))
      from public.trendkit_analytics_daily where day between start_day and today),
    'daily',(select coalesce(jsonb_agg(to_jsonb(d) order by d.day),'[]'::jsonb) from (
      select s.day::date::text as day, coalesce(sum(a.count) filter(where a.action='view'),0) as views,
        coalesce(sum(a.count) filter(where a.action='complete'),0) as complete,
        coalesce(sum(a.count) filter(where a.action='download'),0) as download
      from generate_series(start_day,today,interval '1 day') as s(day)
      left join public.trendkit_analytics_daily a on a.day=s.day::date group by s.day) d),
    'tools',(select coalesce(jsonb_agg(to_jsonb(t) order by t.views desc,t.slug),'[]'::jsonb) from (
      select slug,coalesce(sum(count) filter(where action='view'),0) as views,
        coalesce(sum(count) filter(where action='complete'),0) as complete,
        coalesce(sum(count) filter(where action='download'),0) as download,
        coalesce(sum(count) filter(where action='copy'),0) as copy,
        coalesce(sum(count) filter(where action='print'),0) as print,
        coalesce(sum(count) filter(where action='open_external'),0) as external
      from public.trendkit_analytics_daily where day between start_day and today and slug not in ('home','catalog')
      group by slug order by views desc,slug limit 100) t),
    'screens',(select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) from (
      select screen,sum(count) as count from public.trendkit_analytics_daily
      where day between start_day and today and action='view' group by screen) s),
    'sources',(select coalesce(jsonb_agg(to_jsonb(r) order by r.count desc),'[]'::jsonb) from (
      select host,sum(count) as count from public.trendkit_analytics_sources where day between start_day and today
      group by host order by count desc,host limit 20) r),
    'recent',(select coalesce(jsonb_agg(to_jsonb(e) order by e.at desc),'[]'::jsonb) from (
      select created_at as at,slug,action,screen,referrer from public.trendkit_analytics_events
      where created_at >= (start_day::timestamp at time zone 'Asia/Seoul') order by created_at desc limit 100) e)
  );
end $$;
revoke all on function public.trendkit_track_v1(uuid,text,text,text,text,text) from public,anon,authenticated;
revoke all on function public.trendkit_stats_v1(integer) from public,anon,authenticated;
grant execute on function public.trendkit_track_v1(uuid,text,text,text,text,text) to service_role;
grant execute on function public.trendkit_stats_v1(integer) to service_role;
notify pgrst,'reload schema';
commit;
