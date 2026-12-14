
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
