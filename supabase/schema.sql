-- PinIt schema. Run once in Supabase SQL Editor (new project).
create extension if not exists postgis;

-- ── Municipalities & config ──────────────────────────────
create table if not exists municipalities (
  id          text primary key,              -- 'dobrich'
  name        text not null,
  center_lat  double precision not null,
  center_lng  double precision not null,
  config      jsonb not null default '{}'    -- mirror of config/municipalities/<id>.json
);

create table if not exists departments (
  id              text not null,
  municipality_id text not null references municipalities(id) on delete cascade,
  name            text not null,
  external        boolean not null default false,
  primary key (municipality_id, id)
);

create table if not exists categories (
  id              text not null,
  municipality_id text not null references municipalities(id) on delete cascade,
  name            text not null,
  department_id   text not null,
  sla_days        int  not null default 7,
  icon            text,
  sort            int  not null default 0,
  primary key (municipality_id, id),
  foreign key (municipality_id, department_id) references departments(municipality_id, id)
);

-- ── Signals ──────────────────────────────────────────────
create table if not exists signals (
  id                  uuid primary key default gen_random_uuid(),
  municipality_id     text not null references municipalities(id),
  category_id         text not null,
  description         text,
  photo_url           text,
  after_photo_url     text,
  lat                 double precision not null,
  lng                 double precision not null,
  location            geography(Point, 4326),
  neighborhood        text,
  severity            int  not null default 2 check (severity between 1 and 3),
  near_sensitive      boolean not null default false,
  source              text not null default 'citizen' check (source in ('citizen','camera')),
  status              text not null default 'new'
                      check (status in ('new','accepted','in_progress','fixed','confirmed','reopened')),
  staff_reply         text,
  reporter_token      text,
  confirmations_count int  not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  fixed_at            timestamptz,
  foreign key (municipality_id, category_id) references categories(municipality_id, id)
);
create index if not exists signals_location_idx on signals using gist (location);
create index if not exists signals_muni_status_idx on signals (municipality_id, status);

-- Fill location from lat/lng, keep updated_at fresh, require after-photo for 'fixed'
create or replace function signals_before_write() returns trigger language plpgsql as $$
begin
  new.location := st_setsrid(st_makepoint(new.lng, new.lat), 4326)::geography;
  new.updated_at := now();
  if new.status = 'fixed' and (new.after_photo_url is null or new.after_photo_url = '') then
    raise exception 'after_photo_url is required to mark a signal as fixed';
  end if;
  if new.status = 'fixed' and (tg_op = 'INSERT' or old.status is distinct from 'fixed') then
    new.fixed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists trg_signals_before_write on signals;
create trigger trg_signals_before_write before insert or update on signals
  for each row execute function signals_before_write();

-- ── Confirmations (+1) ───────────────────────────────────
create table if not exists confirmations (
  id             uuid primary key default gen_random_uuid(),
  signal_id      uuid not null references signals(id) on delete cascade,
  reporter_token text not null,
  created_at     timestamptz not null default now(),
  unique (signal_id, reporter_token)
);

create or replace function confirmations_after_insert() returns trigger language plpgsql security definer as $$
begin
  update signals set confirmations_count = confirmations_count + 1 where id = new.signal_id;
  return new;
end $$;
drop trigger if exists trg_confirmations_after_insert on confirmations;
create trigger trg_confirmations_after_insert after insert on confirmations
  for each row execute function confirmations_after_insert();

-- ── Status history ───────────────────────────────────────
create table if not exists status_history (
  id          uuid primary key default gen_random_uuid(),
  signal_id   uuid not null references signals(id) on delete cascade,
  from_status text,
  to_status   text not null,
  note        text,
  photo_url   text,
  created_at  timestamptz not null default now()
);

create or replace function signals_log_status() returns trigger language plpgsql security definer as $$
begin
  if tg_op = 'INSERT' then
    insert into status_history(signal_id, from_status, to_status) values (new.id, null, new.status);
  elsif new.status is distinct from old.status then
    insert into status_history(signal_id, from_status, to_status, note, photo_url)
    values (new.id, old.status, new.status, new.staff_reply,
            case when new.status = 'fixed' then new.after_photo_url end);
  end if;
  return new;
end $$;
drop trigger if exists trg_signals_log_status on signals;
create trigger trg_signals_log_status after insert or update on signals
  for each row execute function signals_log_status();

-- ── Outages ──────────────────────────────────────────────
create table if not exists outages (
  id              uuid primary key default gen_random_uuid(),
  municipality_id text not null references municipalities(id),
  type            text not null check (type in ('power','water')),
  neighborhoods   text[] not null default '{}',
  description     text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  planned         boolean not null default true,
  source          text,                         -- 'manual' | 'import' | 'auto'
  created_at      timestamptz not null default now()
);

create table if not exists outage_reports (
  id              uuid primary key default gen_random_uuid(),
  municipality_id text not null references municipalities(id),
  type            text not null check (type in ('power','water')),
  neighborhood    text not null,
  lat             double precision,
  lng             double precision,
  reporter_token  text not null,
  created_at      timestamptz not null default now()
);

-- Neighborhoods with ≥ p_min reports in the last p_minutes and no active outage
create or replace function outage_alerts(p_muni text, p_minutes int default 15, p_min int default 5)
returns table (type text, neighborhood text, reports bigint, last_at timestamptz)
language sql stable as $$
  select r.type, r.neighborhood, count(distinct r.reporter_token), max(r.created_at)
  from outage_reports r
  where r.municipality_id = p_muni
    and r.created_at > now() - make_interval(mins => p_minutes)
    and not exists (
      select 1 from outages o
      where o.municipality_id = p_muni and o.type = r.type
        and r.neighborhood = any(o.neighborhoods)
        and o.starts_at <= now() and (o.ends_at is null or o.ends_at >= now()))
  group by r.type, r.neighborhood
  having count(distinct r.reporter_token) >= p_min;
$$;

-- ── Duplicate search ─────────────────────────────────────
create or replace function nearby_signals(p_lat double precision, p_lng double precision,
                                          p_category text, p_muni text, p_radius int default 50)
returns setof signals language sql stable as $$
  select s.* from signals s
  where s.municipality_id = p_muni
    and s.category_id = p_category
    and s.status not in ('confirmed')
    and st_dwithin(s.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p_radius)
  order by st_distance(s.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography)
  limit 3;
$$;

-- ── Ranked view (priority + deadline) ────────────────────
create or replace view signals_ranked as
select s.*,
       c.name          as category_name,
       c.department_id as department_id,
       d.name          as department_name,
       s.created_at + make_interval(days => c.sla_days) as deadline,
       (s.status in ('new','accepted','in_progress','reopened')
          and now() > s.created_at + make_interval(days => c.sla_days)) as overdue,
       round(((1 + s.confirmations_count)
         * s.severity
         * (case when s.near_sensitive then 1.5 else 1 end)
         * (1 + extract(epoch from (now() - s.created_at)) / 86400.0 / 7))::numeric, 2) as priority
from signals s
join categories  c on c.municipality_id = s.municipality_id and c.id = s.category_id
join departments d on d.municipality_id = c.municipality_id and d.id = c.department_id;

-- ── Row Level Security ───────────────────────────────────
-- Citizens (anon) may read everything public and create reports/+1.
-- Staff changes go through server actions using the service role key (bypasses RLS).
alter table municipalities  enable row level security;
alter table departments     enable row level security;
alter table categories      enable row level security;
alter table signals         enable row level security;
alter table confirmations   enable row level security;
alter table status_history  enable row level security;
alter table outages         enable row level security;
alter table outage_reports  enable row level security;

create policy "public read" on municipalities for select using (true);
create policy "public read" on departments    for select using (true);
create policy "public read" on categories     for select using (true);
create policy "public read" on signals        for select using (true);
create policy "public read" on confirmations  for select using (true);
create policy "public read" on status_history for select using (true);
create policy "public read" on outages        for select using (true);
create policy "public read" on outage_reports for select using (true);

create policy "anon create signal" on signals for insert to anon, authenticated
  with check (source = 'citizen' and status = 'new');
create policy "anon confirm" on confirmations for insert to anon, authenticated with check (true);
create policy "anon outage report" on outage_reports for insert to anon, authenticated with check (true);
-- Citizen fix confirmation/rejection: do it in a server action (service role) after checking reporter_token.

-- ── Storage bucket for photos ────────────────────────────
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
on conflict (id) do nothing;
create policy "anon upload photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'photos');

-- ── Realtime ─────────────────────────────────────────────
alter publication supabase_realtime add table signals;
alter publication supabase_realtime add table outage_reports;
