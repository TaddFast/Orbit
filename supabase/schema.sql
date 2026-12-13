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
