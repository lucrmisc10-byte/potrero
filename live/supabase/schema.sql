-- The shared league's storage. Nobody reads or writes it directly except the edge function; only tonight's instructions
-- can be read by everybody, because every phone needs them to show the same match.
create table if not exists public.docs (id text primary key, v int not null default 1, data jsonb not null);
create table if not exists public.orders (n bigint generated always as identity primary key, match text not null, q jsonb not null, who uuid not null, at timestamptz not null default now());
create index if not exists orders_match on public.orders (match, n);
alter table public.docs enable row level security;
alter table public.orders enable row level security;
revoke all on public.docs, public.orders from anon, authenticated;
grant select (n, match, q) on public.orders to anon, authenticated;
grant all on public.docs, public.orders to service_role;
drop policy if exists "everybody sees the instructions" on public.orders;
create policy "everybody sees the instructions" on public.orders for select to anon, authenticated using (true);

-- writes several documents at once, or none if somebody else has changed one of them in the meantime
create or replace function public.commit_docs(w jsonb) returns boolean language plpgsql security invoker set search_path = '' as $$
declare x jsonb; k int;
begin
  for x in select value from jsonb_array_elements(w) order by value->>'id' loop
    if coalesce(x->'data','null'::jsonb) = 'null'::jsonb then delete from public.docs where id = x->>'id' and v = (x->>'v')::int;
    elsif (x->>'v')::int = 0 then insert into public.docs (id, data) values (x->>'id', x->'data') on conflict do nothing;
    else update public.docs set data = x->'data', v = v + 1 where id = x->>'id' and v = (x->>'v')::int; end if;
    get diagnostics k = row_count;
    if k = 0 then raise exception 'changed' using errcode = '40001'; end if;
  end loop;
  return true;
exception when serialization_failure or deadlock_detected then return false;
end $$;
revoke all on function public.commit_docs(jsonb) from public, anon, authenticated;
grant execute on function public.commit_docs(jsonb) to service_role;

-- The letterbox: what people would change and what they found broken. Only the league's function writes here, and only the
-- owner of the project reads it: select at, name, kind, text from feedback order by n desc;
create table if not exists public.feedback (n bigint generated always as identity primary key, at timestamptz not null default now(), who uuid not null, name text not null default '', kind text not null default 'other', text text not null check (length(text) between 1 and 1500), info jsonb not null default '{}');
create index if not exists feedback_who on public.feedback (who, at);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant all on public.feedback to service_role;
