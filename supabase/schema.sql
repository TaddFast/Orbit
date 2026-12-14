-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.

create table if not exists public.docs (
  path        text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

alter table public.docs enable row level security;

-- Everyone who has signed in can read and write. Orbit itself decides who may
-- edit what inside a server (owner, moderators), exactly as before.
drop policy if exists "signed in users read"   on public.docs;
drop policy if exists "signed in users insert" on public.docs;
drop policy if exists "signed in users update" on public.docs;
drop policy if exists "signed in users delete" on public.docs;
create policy "signed in users read"   on public.docs for select to authenticated using (true);
create policy "signed in users insert" on public.docs for insert to authenticated with check (true);
create policy "signed in users update" on public.docs for update to authenticated using (true) with check (true);
create policy "signed in users delete" on public.docs for delete to authenticated using (true);

-- Deep merge, so two people editing the same document at once don't overwrite each other.
create or replace function public.jsonb_deep_merge(a jsonb, b jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb;
begin
  if jsonb_typeof(a) = 'object' and jsonb_typeof(b) = 'object' then
    out := a;
    for k in select jsonb_object_keys(b) loop
      if out ? k then
        out := jsonb_set(out, array[k], public.jsonb_deep_merge(out -> k, b -> k));
      else
        out := jsonb_set(out, array[k], b -> k);
      end if;
    end loop;
    return out;
  end if;
  return b;
end $$;

create or replace function public.update_doc(p text, v jsonb)
returns jsonb language plpgsql as $$
declare merged jsonb;
begin
  update public.docs
     set data = public.jsonb_deep_merge(data, v), updated_at = now()
   where path = p
  returning data into merged;
  if not found then
    raise exception 'doc_missing';
  end if;
  return merged;
end $$;

grant execute on function public.update_doc(text, jsonb) to authenticated;

-- Live updates (new messages appear instantly).
alter publication supabase_realtime add table public.docs;

-- ===== 1.0.3: usernames, owners and grants =====
-- A username is claimed once and can never be changed, deleted or reused.
create table if not exists public.usernames (
  name text primary key check (name ~ '^[a-z0-9_.]{3,20}$'),
  uid  uuid not null unique default auth.uid()
);
create table if not exists public.owners (uid uuid primary key);
create table if not exists public.grants (
  uid    uuid primary key,
  level  int not null default 0,
  items  text[] not null default '{}',
  badges text[] not null default '{}'
);
alter table public.usernames enable row level security;
alter table public.owners    enable row level security;
alter table public.grants    enable row level security;

drop policy if exists "read" on public.usernames;
drop policy if exists "claim own" on public.usernames;
create policy "read" on public.usernames for select to authenticated using (true);
create policy "claim own" on public.usernames for insert to authenticated with check (uid = auth.uid());

drop policy if exists "read" on public.owners;
create policy "read" on public.owners for select to authenticated using (true);
-- no write policy: owners can only be added here in the SQL editor

drop policy if exists "read" on public.grants;
drop policy if exists "owners add" on public.grants;
drop policy if exists "owners edit" on public.grants;
create policy "read" on public.grants for select to authenticated using (true);
create policy "owners add" on public.grants for insert to authenticated
  with check (exists (select 1 from public.owners o where o.uid = auth.uid()));
create policy "owners edit" on public.grants for update to authenticated
  using (exists (select 1 from public.owners o where o.uid = auth.uid()))
  with check (exists (select 1 from public.owners o where o.uid = auth.uid()));
