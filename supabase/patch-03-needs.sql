-- Run once in Supabase → SQL Editor, after patch-02-profiles.sql.
-- Personal mobility needs for obstacle-avoiding navigation.
alter table profiles add column if not exists needs_text      text;                         -- what the person wrote
alter table profiles add column if not exists needs_summary   text;                         -- short AI summary (Bulgarian)
alter table profiles add column if not exists avoid_categories text[] not null default '{}'; -- signal categories to route around
alter table profiles add column if not exists avoid_all       boolean not null default false; -- route around every reported obstacle
alter table profiles add column if not exists prefer_mode     text check (prefer_mode in ('car', 'foot'));
alter table profiles add column if not exists needs_prompted  boolean not null default false; -- onboarding step seen (saved or skipped)
