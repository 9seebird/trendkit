-- Run in the same Supabase SQL editor as db/queue.sql. Server RPC only.
create table if not exists public.trendkit_meetings (
 code text primary key, host_hash text not null, title text not null,
 options jsonb not null, chosen text, closed boolean not null default false,
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '30 days'
);
create index if not exists trendkit_meetings_expiry on public.trendkit_meetings(expires_at);
create table if not exists public.trendkit_meeting_votes (
 room text references public.trendkit_meetings(code) on delete cascade,
 actor_hash text not null, name text not null, slots jsonb not null,
 updated_at timestamptz not null default now(), primary key(room,actor_hash)
);
alter table public.trendkit_meetings enable row level security;
alter table public.trendkit_meeting_votes enable row level security;
revoke all on public.trendkit_meetings, public.trendkit_meeting_votes from public, anon, authenticated;

create or replace function public.trendkit_availability_v1(operation text, room_code text, actor_hash text default null, host_hash text default null, room_title text default null, room_options jsonb default null, voter_name text default null, vote_slots jsonb default null, chosen_slot text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.trendkit_meetings%rowtype; count_votes integer;
begin
 if room_code !~ '^[a-f0-9]{20}$' or operation not in ('create','read','vote','withdraw','finalize','reopen') then return jsonb_build_object('error','invalid'); end if;
 if operation='create' then
  if actor_hash is null or actor_hash !~ '^[a-f0-9]{64}$' or room_title is null or length(trim(room_title)) not between 1 and 80 or jsonb_typeof(room_options) is distinct from 'array' then return jsonb_build_object('error','invalid');end if;
  if jsonb_array_length(room_options) not between 1 and 336 then return jsonb_build_object('error','invalid');end if;
  insert into public.trendkit_meetings(code,host_hash,title,options) values(room_code,actor_hash,trim(room_title),room_options) on conflict do nothing;
 end if;
 select * into r from public.trendkit_meetings where code=room_code for update;
 if not found or r.expires_at<now() then return jsonb_build_object('error','missing');end if;
 if operation='create' and r.host_hash is distinct from actor_hash then return jsonb_build_object('error','forbidden');end if;
 if operation in ('finalize','reopen') then
  if r.host_hash is distinct from host_hash then return jsonb_build_object('error','forbidden');end if;
  if operation='finalize' then
   if chosen_slot is null or not (r.options @> jsonb_build_array(chosen_slot)) then return jsonb_build_object('error','invalid');end if;
   update public.trendkit_meetings set chosen=chosen_slot,closed=true where code=room_code;
  else update public.trendkit_meetings set chosen=null,closed=false where code=room_code;end if;
 end if;
 if operation in ('vote','withdraw') then
  if actor_hash is null or actor_hash !~ '^[a-f0-9]{64}$' then return jsonb_build_object('error','invalid');end if;
  if r.closed then return jsonb_build_object('error','closed');end if;
  if operation='withdraw' then delete from public.trendkit_meeting_votes v where v.room=room_code and v.actor_hash=trendkit_availability_v1.actor_hash;
  else
   if voter_name is null or length(trim(voter_name)) not between 1 and 40 or jsonb_typeof(vote_slots) is distinct from 'array' then return jsonb_build_object('error','invalid');end if;
   if jsonb_array_length(vote_slots)>336 or not(r.options @> vote_slots) then return jsonb_build_object('error','invalid');end if;
   select count(*) into count_votes from public.trendkit_meeting_votes v where v.room=room_code;
   if count_votes>=100 and not exists(select 1 from public.trendkit_meeting_votes v where v.room=room_code and v.actor_hash=trendkit_availability_v1.actor_hash) then return jsonb_build_object('error','full');end if;
   insert into public.trendkit_meeting_votes as v(room,actor_hash,name,slots) values(room_code,actor_hash,trim(voter_name),vote_slots)
    on conflict on constraint trendkit_meeting_votes_pkey do update set name=excluded.name,slots=excluded.slots,updated_at=now();
  end if;
 end if;
 select * into r from public.trendkit_meetings where code=room_code;
 return jsonb_build_object('code',r.code,'title',r.title,'options',r.options,'chosen',r.chosen,'closed',r.closed,'expiresAt',r.expires_at,'manager',r.host_hash=host_hash or operation='create',
 'votes',coalesce((select jsonb_agg(jsonb_build_object('name',v.name,'slots',v.slots,'mine',v.actor_hash=trendkit_availability_v1.actor_hash) order by v.updated_at) from public.trendkit_meeting_votes v where v.room=room_code),'[]'::jsonb));
end; $$;
revoke all on function public.trendkit_availability_v1(text,text,text,text,text,jsonb,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.trendkit_availability_v1(text,text,text,text,text,jsonb,text,jsonb,text) to service_role;
notify pgrst, 'reload schema';
