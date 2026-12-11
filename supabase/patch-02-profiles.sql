-- Run once in Supabase → SQL Editor. Profiles with roles (citizen | admin).
-- A profile row is created automatically for every new auth user, always as 'citizen'.
-- Only the server (service role) can promote a user to 'admin' after checking the municipality code.

create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  role        text not null default 'citizen' check (role in ('citizen', 'admin')),
  created_at  timestamptz not null default now()
);

alter table profiles enable row level security;

drop policy if exists "read own profile" on profiles;
create policy "read own profile" on profiles for select to authenticated using (id = auth.uid());
-- No insert/update/delete policies: clients cannot change roles.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill users that already exist.
insert into profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
