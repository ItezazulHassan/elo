-- Run once in the Supabase SQL Editor. Save the returned pairing code privately.
begin;
create schema if not exists road_private;
revoke all on schema road_private from public, anon, authenticated;
create table road_private.dashboard (
  singleton boolean primary key default true check (singleton),
  code_hash bytea not null,
  revision bigint not null default 0,
  snapshot jsonb
);
alter table road_private.dashboard enable row level security;
revoke all on road_private.dashboard from public, anon, authenticated;

-- The public API can only access the single provisioned row via this function.
create function public.road_sync(pair_code text, known_revision bigint, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item road_private.dashboard;
begin
  select * into item from road_private.dashboard
    where code_hash = sha256(convert_to(pair_code, 'UTF8')) for update;
  if not found then raise exception 'Invalid pairing code'; end if;
  if payload is not null then
    if item.revision is distinct from known_revision then
      return jsonb_build_object('conflict',true);
    end if;
    if jsonb_typeof(payload) <> 'object' or payload->>'version' is distinct from '2' then
      raise exception 'Invalid training data';
    end if;
    update road_private.dashboard set snapshot = payload, revision = revision + 1
      where singleton returning * into item;
  elsif known_revision is distinct from item.revision then
    return jsonb_build_object('revision',item.revision,'data',item.snapshot);
  end if;
  return jsonb_build_object('revision',item.revision);
end $$;
revoke all on function public.road_sync(text,bigint,jsonb) from public, authenticated;
grant execute on function public.road_sync(text,bigint,jsonb) to anon;
commit;

-- Run just this last statement again to rotate the code without losing data.
with secret as materialized (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as code
), provision as (
  insert into road_private.dashboard(code_hash)
    select sha256(convert_to(code,'UTF8')) from secret
    on conflict (singleton) do update set code_hash = excluded.code_hash
    returning singleton
)
select code as pairing_code from secret, provision;
