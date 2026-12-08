create table if not exists public.stellardo_store (
  id text primary key,
  revision bigint not null default 0,
  payload jsonb not null
);

alter table public.stellardo_store enable row level security;
revoke all on public.stellardo_store from public, anon, authenticated;
grant select, insert, update, delete on public.stellardo_store to service_role;

insert into public.stellardo_store (id, payload) values
  ('accounts', '{"users": [], "sessions": []}'::jsonb),
  ('games', '{}'::jsonb)
on conflict (id) do nothing;

create table if not exists public.stellardo_attempts (
  id text primary key,
  window_start bigint not null,
  attempts integer not null
);

alter table public.stellardo_attempts enable row level security;
revoke all on public.stellardo_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.stellardo_attempts to service_role;

create or replace function public.stellardo_take_attempt(attempt_key text, maximum integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  window_id bigint := floor(extract(epoch from clock_timestamp()) / 300);
  total integer;
begin
  delete from public.stellardo_attempts where window_start < window_id - 2;
  insert into public.stellardo_attempts as attempts_log (id, window_start, attempts)
  values (attempt_key, window_id, 1)
  on conflict (id) do update set
    attempts = case when attempts_log.window_start = window_id then attempts_log.attempts + 1 else 1 end,
    window_start = window_id
  returning attempts_log.attempts into total;
  return total <= maximum;
end;
$$;

revoke execute on function public.stellardo_take_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.stellardo_take_attempt(text, integer) to service_role;

create or replace function public.stellardo_bootstrap(digest text, initial_payload jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.stellardo_store where id = 'bootstrap' and payload->>'digest' = digest;
  if not found then return false; end if;

  update public.stellardo_store set revision = revision + 1, payload = initial_payload
  where id = 'accounts' and revision = 0 and jsonb_array_length(payload->'users') = 0;
  if not found then raise exception 'Stellardo already initialized'; end if;
  return true;
end;
$$;

revoke execute on function public.stellardo_bootstrap(text, jsonb) from public, anon, authenticated;
grant execute on function public.stellardo_bootstrap(text, jsonb) to service_role;
