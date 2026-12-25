-- Optional Supabase Postgres backing tables for RitualDev Subscriptions & CEO Telemetry
-- Run this in Supabase SQL Editor (Project udgiyoakgxremqeviwng) if you want durable SQL
-- mirroring alongside Cloudflare LICENSES_KV.

create table if not exists public.ritual_subscriptions (
  license_id text primary key,
  payment_id text not null,
  subscription_id text default '',
  customer_email text not null,
  github_username text,
  org_id text default 'default-org',
  plan text not null,
  tier text not null,
  product_id text,
  seats integer not null default 1,
  amount_usd numeric(10, 2) not null default 0,
  billing_type text not null default 'recurring',
  currency text not null default 'USD',
  status text not null default 'active',
  delivered boolean not null default false,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoke_reason text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_ritual_subscriptions_email
  on public.ritual_subscriptions (lower(customer_email));

create index if not exists idx_ritual_subscriptions_github
  on public.ritual_subscriptions (lower(github_username));

create index if not exists idx_ritual_subscriptions_status
  on public.ritual_subscriptions (status, updated_at desc);

create table if not exists public.ritual_telemetry_events (
  event_id text primary key,
  event_type text not null,
  category text not null,
  actor text not null default 'system',
  status text not null default 'ok',
  summary text not null,
  tier text,
  payment_id text,
  country text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ritual_telemetry_created_at
  on public.ritual_telemetry_events (created_at desc);

create index if not exists idx_ritual_telemetry_category
  on public.ritual_telemetry_events (category, created_at desc);

alter table public.ritual_subscriptions enable row level security;
alter table public.ritual_telemetry_events enable row level security;

-- Customers signed in with verified email can read only their own subscription rows.
drop policy if exists "Customers read own subscriptions" on public.ritual_subscriptions;
create policy "Customers read own subscriptions"
  on public.ritual_subscriptions
  for select
  to authenticated
  using (
    lower(customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
