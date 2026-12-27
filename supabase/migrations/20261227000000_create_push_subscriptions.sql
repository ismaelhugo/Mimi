create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  room_code text not null check (room_code ~ '^[0-9]{6}$'),
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_code, endpoint)
);

create index if not exists idx_push_subscriptions_room_code
  on public.push_subscriptions (room_code);

create index if not exists idx_push_subscriptions_updated_at
  on public.push_subscriptions (updated_at);

alter table public.push_subscriptions enable row level security;

-- Acesso apenas via service role na Edge Function push-notify
