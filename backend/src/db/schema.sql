-- Postgres schema (Supabase or any Postgres 14+). Applied automatically at startup; idempotent.
-- Issues and reports keep their full API shape (docs/API_CONTRACT.md) in `data jsonb`, so the API
-- returns exactly what was stored. The plain columns next to it exist for filtering, sorting and
-- reading the tables in the Supabase table editor.

create table if not exists issues (
  id             text primary key,
  category       text not null,
  status         text not null,
  severity       smallint not null,
  report_count   integer not null,
  priority_score smallint not null,
  lat            double precision not null,
  lng            double precision not null,
  title          text not null,
  created_at     timestamptz not null,
  updated_at     timestamptz not null,
  data           jsonb not null
);
create index if not exists issues_status_category_idx on issues (status, category);

create table if not exists reports (
  id          text primary key,
  issue_id    text references issues (id) on delete set null,
  reporter_id text not null,
  verdict     text not null,
  category    text not null,
  created_at  timestamptz not null,
  data        jsonb not null
);
create index if not exists reports_issue_idx on reports (issue_id);
create index if not exists reports_reporter_idx on reports (reporter_id, created_at desc);
create index if not exists reports_created_idx on reports (created_at desc);

create table if not exists users (
  id            text primary key,
  email         text not null unique,
  display_name  text not null,
  role          text not null check (role in ('citizen', 'staff', 'admin')),
  password_hash text not null,
  created_at    timestamptz not null
);

-- Bearer tokens are never stored, only their SHA-256.
create table if not exists sessions (
  token_hash text primary key,
  user_id    text not null references users (id) on delete cascade,
  created_at timestamptz not null,
  expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists push_tokens (
  expo_push_token text primary key,
  reporter_id     text not null,
  updated_at      timestamptz not null
);
create index if not exists push_tokens_reporter_idx on push_tokens (reporter_id);

-- Citizens log in by phone (no email, no password); staff/admins by email + password. In-place
-- migration for databases created before phone login (idempotent).
alter table users alter column email drop not null;
alter table users alter column password_hash drop not null;
alter table users add column if not exists phone text;
create unique index if not exists users_phone_idx on users (phone);
update users set email = null where email = '';

-- "Ben de gördüm": a citizen confirms an issue without a photo. One row per issue and reporter.
create table if not exists confirmations (
  issue_id    text not null references issues (id) on delete cascade,
  reporter_id text not null,
  created_at  timestamptz not null default now(),
  primary key (issue_id, reporter_id)
);
create index if not exists confirmations_reporter_idx on confirmations (reporter_id);

-- Supabase exposes every table in `public` through its auto-generated REST API. RLS with no policies
-- closes that door; the backend connects as the table owner, which bypasses RLS.
alter table issues      enable row level security;
alter table reports     enable row level security;
alter table users       enable row level security;
alter table sessions    enable row level security;
alter table push_tokens enable row level security;
alter table confirmations enable row level security;

-- Data migration: the `graffiti` category was removed; graffiti now counts as damaged municipal
-- property. Idempotent (matches nothing once done).
update issues
   set category = 'public_property',
       title = case when title = 'Grafiti' then 'Hasarlı kent mobilyası' else title end,
       data = jsonb_set(jsonb_set(data, '{category}', '"public_property"'), '{title}',
                        to_jsonb(case when title = 'Grafiti' then 'Hasarlı kent mobilyası' else title end))
 where category = 'graffiti';
update reports
   set category = 'public_property',
       data = jsonb_set(data, '{analysis,category}', '"public_property"')
 where category = 'graffiti';

-- Data migration: drainage label renamed (issue titles are the category label). Idempotent.
update issues
   set title = 'Drenaj / su birikintisi',
       data = jsonb_set(data, '{title}', '"Drenaj / su birikintisi"')
 where title = 'Tıkalı rögar / su birikintisi';

-- Roles: 'coordinator' ("Koordinatör") added. Recreate the check so older databases accept it.
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('citizen', 'staff', 'coordinator', 'admin'));

-- Departments: a staff account with a department is a department account ("birim hesabı").
alter table users add column if not exists department text;

-- Notifications are built from issue activity; only the per-user read state is stored.
create table if not exists notification_reads (
  user_id         text not null references users (id) on delete cascade,
  notification_id text not null,
  read_at         timestamptz not null default now(),
  primary key (user_id, notification_id)
);
alter table notification_reads enable row level security;
