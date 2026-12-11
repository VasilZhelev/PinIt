-- Run once in Supabase SQL Editor after schema.sql: live updates for the outages page.
alter publication supabase_realtime add table outages;
