-- Run once in Supabase SQL Editor (Free Tier) to store MarginSeed waitlist leads
create table if not exists public.waitlist_signups (
  email text primary key,
  gmv_tier text not null default 'unknown',
  top_pain text not null default 'unknown',
  source text not null default 'web_landing',
  country text not null default 'unknown',
  created_at timestamptz not null default now()
);

alter table public.waitlist_signups enable row level security;

-- Only service_role (Cloudflare Pages Function) writes/reads waitlist leads; public anon cannot scrape emails
create policy "Service role full access"
  on public.waitlist_signups
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
