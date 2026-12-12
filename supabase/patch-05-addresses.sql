-- Run once in Supabase → SQL Editor, after patch-02-profiles.sql.
-- Saved addresses per profile: the power/water tab watches these and notifies on outages.
create table if not exists addresses (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  municipality_id text not null references municipalities(id),
  label           text not null default 'Дом',
  street          text,
  neighborhood    text not null,
  lat             double precision,
  lng             double precision,
  created_at      timestamptz not null default now()
);
create index if not exists addresses_user_idx on addresses (user_id);

alter table addresses enable row level security;
drop policy if exists "read own addresses" on addresses;
create policy "read own addresses" on addresses for select to authenticated using (user_id = auth.uid());
-- Writes go through server actions (service role).

-- Live updates for outages (also in patch-01; safe to skip if already added).
do $$ begin
  alter publication supabase_realtime add table outages;
exception when duplicate_object then null; end $$;
