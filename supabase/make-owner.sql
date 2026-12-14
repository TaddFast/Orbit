-- Run AFTER you have claimed your username in the app. Change the name if needed.
insert into public.owners select uid from public.usernames where name = 'taddfast' on conflict do nothing;
