create table if not exists users (
  id             uuid primary key default gen_random_uuid(),
  phone_enc      bytea not null,
  phone_hash     bytea not null unique,
  role           text not null default 'member' check (role in ('member','moderator')),
  -- limited: hidden from discovery until a moderator looks at the reports
  status         text not null default 'active' check (status in ('active','limited','banned')),
  underage_until date,
  totp_enc       bytea,
  totp_last_step bigint not null default 0,
  warnings       int not null default 0,
  created_at     timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

create table if not exists profiles (
  user_id        uuid primary key references users on delete cascade,
  name           text not null,
  birth_date     date not null,
  gender         text not null check (gender in ('woman','man')),
  seeking        text not null check (seeking in ('women','men','everyone')),
  intent         text not null check (intent in ('marriage','serious','dating','friendship')),
  city           text not null,
  bio            text not null default '',
  height         int,
  education      text,
  job            text not null default '',
  smoking        text,
  marital        text,
  children       text,
  interests      text[] not null default '{}',
  prompts        jsonb not null default '[]',
  hidden         boolean not null default false,
  incognito      boolean not null default false,
  private_photos boolean not null default false,
  show_active    boolean not null default true,
  read_receipts  boolean not null default true,
  verified_at    timestamptz,
  pref_age_min   int not null default 18,
  pref_age_max   int not null default 99,
  pref_scope     text not null default 'country' check (pref_scope in ('city','near','country')),
  pref_intents   text[] not null default '{}',
  pref_verified  boolean not null default false
);
create index if not exists profiles_discovery on profiles (gender, birth_date) where not hidden;

create table if not exists photos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users on delete cascade,
  position   int not null,
  status     text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists photos_user on photos (user_id, position);
create index if not exists photos_pending on photos (created_at) where status = 'pending';

create table if not exists otps (
  phone_hash bytea primary key,
  code_hash  bytea not null,
  attempts   int not null default 0,
  expires_at timestamptz not null
);
create table if not exists otp_sends (
  phone_hash bytea not null,
  ip_hash    bytea not null,
  at         timestamptz not null default now()
);
create index if not exists otp_sends_at on otp_sends (at);

create table if not exists sessions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references users on delete cascade,
  device         text not null default '',
  access_hash    bytea not null unique,
  access_expires timestamptz not null,
  refresh_hash   bytea not null unique,
  prev_refresh   bytea,
  rotated_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  admin_until    timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists sessions_user on sessions (user_id);
create index if not exists sessions_prev on sessions (prev_refresh);

create table if not exists swipes (
  from_id    uuid not null references users on delete cascade,
  to_id      uuid not null references users on delete cascade,
  kind       text not null check (kind in ('like','pass')),
  note_enc   bytea,
  target     text,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id)
);
create index if not exists swipes_to on swipes (to_id, kind);

create table if not exists matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references users on delete cascade,
  user_b     uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  ended_at   timestamptz,
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index if not exists matches_b on matches (user_b);

create table if not exists messages (
  id         bigint generated always as identity primary key,
  match_id   uuid not null references matches on delete cascade,
  sender_id  uuid not null references users on delete cascade,
  client_id  uuid not null,
  body_enc   bytea not null,
  flags      text[] not null default '{}',
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (sender_id, client_id)
);
create index if not exists messages_match on messages (match_id, id desc);

create table if not exists blocks (
  blocker_id uuid not null references users on delete cascade,
  blocked_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists blocks_blocked on blocks (blocked_id);

-- "Hide me from people I know": only keyed hashes, never the numbers.
create table if not exists phone_blocks (
  user_id    uuid not null references users on delete cascade,
  phone_hash bytea not null,
  hint       text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, phone_hash)
);
create index if not exists phone_blocks_hash on phone_blocks (phone_hash);

create table if not exists banned_phones (
  phone_hash bytea primary key,
  at         timestamptz not null default now()
);

create table if not exists reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references users on delete set null,
  -- The phone hash outlives the account: deleting it does not make a report go away.
  reported_id  uuid references users on delete set null,
  reported_phone bytea not null,
  category     text not null,
  details_enc  bytea not null,
  evidence_enc bytea,
  status       text not null default 'open' check (status in ('open','dismissed','warned','banned')),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create index if not exists reports_open on reports (created_at) where status = 'open';
create index if not exists reports_reported on reports (reported_phone);

create table if not exists verifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references users on delete cascade,
  pose       text not null,
  submitted  boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id       bigint generated always as identity primary key,
  actor_id uuid,
  action   text not null,
  subject  text not null default '',
  at       timestamptz not null default now()
);
