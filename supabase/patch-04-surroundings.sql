-- Run once in Supabase → SQL Editor. Extra photos of an obstacle's surroundings + AI verdict on passing it.
alter table signals add column if not exists extra_photos text[] not null default '{}'; -- up to 3 photos around the obstacle
alter table signals add column if not exists passability  jsonb;                         -- AI: can pedestrians / wheelchairs / cars pass safely?
notify pgrst, 'reload schema';
