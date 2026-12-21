-- FraudShield Main Storage Schema for Supabase (PostgreSQL)
-- Paste and run this once in: Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.users (
  id text primary key,
  email text unique not null,
  full_name text not null,
  password_hash text,
  avatar_url text,
  provider text not null default 'email',
  role text not null default 'user',
  created_at timestamptz not null default now()
);

create table if not exists public.scam_checks (
  id text primary key,
  input_text text not null,
  selected_type text,
  risk_score integer not null,
  risk_level text not null,
  scam_category text not null,
  summary text not null,
  warning_signs jsonb not null default '[]'::jsonb,
  recommended_actions jsonb not null default '[]'::jsonb,
  confidence_level text not null,
  disclaimer text not null,
  sources jsonb not null default '[]'::jsonb,
  has_image boolean not null default false,
  image_url text,
  drive_file_id text,
  extracted_text text,
  visual_indicators jsonb not null default '[]'::jsonb,
  decisiveness_factor text,
  user_email text,
  domain_checks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.scam_reports (
  id text primary key,
  reported_message text not null,
  category text,
  country text,
  user_email text,
  image_url text,
  drive_file_id text,
  upvotes integer not null default 0,
  status text not null default 'verified',
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id text primary key,
  scam_check_id text not null references public.scam_checks(id) on delete cascade,
  user_rating integer not null check (user_rating in (0, 1)),
  user_comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id text primary key,
  name text not null,
  email text not null,
  topic text not null,
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists idx_scam_checks_created_at on public.scam_checks (created_at desc);
create index if not exists idx_scam_checks_user_email on public.scam_checks (user_email, created_at desc);
create index if not exists idx_scam_reports_created_at on public.scam_reports (created_at desc);
create index if not exists idx_scam_reports_category on public.scam_reports (category);
create index if not exists idx_feedback_scam_check_id on public.feedback (scam_check_id);
create index if not exists idx_contact_messages_created_at on public.contact_messages (created_at desc);

-- Lock down direct Data API access; FraudShield server API routes use SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY
alter table public.users enable row level security;
alter table public.scam_checks enable row level security;
alter table public.scam_reports enable row level security;
alter table public.feedback enable row level security;
alter table public.contact_messages enable row level security;

-- Optional starter scam reports (safe to re-run)
insert into public.scam_reports (id, reported_message, category, country, user_email, upvotes)
values
  ('rep-1', 'URGENT: Your parcel #US940011883 has been suspended due to incomplete address. Please pay $1.99 redelivery fee at http://usps-redelivery-tracking-secure.com within 24 hours.', 'Phishing', 'United States', 'ci***@gmail.com', 12),
  ('rep-2', 'Congratulations! You have been selected for the $25,000 international scholarship. To claim your award, please send a $300 registration fee via Western Union.', 'Fake scholarship', 'Kenya', 'st***@yahoo.com', 18),
  ('rep-3', 'HIRING: Remote Data Entry Clerk. Earn $500/day. Purchase mandatory starter kit for $150 refundable on first paycheck. WhatsApp: +1-555-0198.', 'Fake job', 'United Kingdom', 'ap***@outlook.com', 15),
  ('rep-4', 'AI automated crypto algorithm yields 300% weekly returns with zero risk. Send 0.05 BTC to VIP tier bot: @crypto_guru_wealth_bot.', 'Fake investment', 'Canada', 'in***@gmail.com', 9)
on conflict (id) do nothing;

create table if not exists public.social_account_snapshots (
  id text primary key,
  platform text not null check (platform in ('tiktok', 'instagram', 'youtube')),
  handle text not null,
  stable_id text,
  display_name text,
  account_status text not null default 'active',
  verified boolean not null default false,
  followers_text text,
  bio text,
  avatar_url text,
  change_count integer not null default 0,
  change_history jsonb not null default '[]'::jsonb,
  check_count integer not null default 1,
  first_seen_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  unique (platform, handle)
);

create index if not exists idx_social_snapshots_stable_id on public.social_account_snapshots (platform, stable_id);
create index if not exists idx_social_snapshots_last_checked on public.social_account_snapshots (last_checked_at desc);
alter table public.social_account_snapshots enable row level security;

create table if not exists public.api_keys (
  id text primary key,
  user_email text not null,
  organization text not null,
  name text not null,
  key_prefix text not null,
  key_hash text unique not null,
  plan text not null default 'sandbox',
  monthly_quota integer not null default 1000,
  calls_used integer not null default 0,
  is_active boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.api_audit_logs (
  id text primary key,
  api_key_id text references public.api_keys(id) on delete set null,
  user_email text,
  organization text not null,
  channel text not null default 'api',
  decision text not null,
  risk_score integer not null,
  reason_codes jsonb not null default '[]'::jsonb,
  pii_types jsonb not null default '[]'::jsonb,
  redacted_preview text not null,
  latency_ms integer not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_keys_user_email on public.api_keys (user_email, created_at desc);
create index if not exists idx_api_audit_logs_api_key_id on public.api_audit_logs (api_key_id);
create index if not exists idx_api_audit_logs_user_email on public.api_audit_logs (user_email, created_at desc);
alter table public.api_keys enable row level security;
alter table public.api_audit_logs enable row level security;
