-- =========================================================
-- Mama Homestay Papar - Schema database
-- Cara guna: Supabase > SQL Editor > New query > paste semua > Run
-- =========================================================

create extension if not exists btree_gist;

-- ---------- Profil pengguna (agent / admin) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  role        text not null default 'agent' check (role in ('agent', 'admin')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Auto cipta profil bila user baru didaftarkan
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil untuk user yang dah wujud sebelum schema ni dijalankan
insert into public.profiles (id, email, full_name)
select id, email, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- ---------- Booking ----------
create table if not exists public.bookings (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid references public.profiles (id) on delete set null,
  check_in         date not null,
  check_out        date not null,
  customer_name    text not null,
  customer_phone   text not null,
  pax              integer not null check (pax > 0),
  cars             integer not null default 0 check (cars >= 0),
  purpose          text,
  remark           text,
  total_price      numeric(10, 2) not null default 0 check (total_price >= 0),
  booking_fee      numeric(10, 2) not null default 0 check (booking_fee >= 0),
  receipt_path     text,
  status           text not null default 'HOLD'
                   check (status in ('HOLD', 'CONFIRMED', 'EXPIRED', 'CANCELLED')),
  hold_expires_at  timestamptz,
  confirmed_at     timestamptz,
  gcal_event_id    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  stay             daterange generated always as (daterange(check_in, check_out, '[)')) stored,
  constraint check_out_after_check_in check (check_out > check_in),
  -- Halang double booking: dua booking aktif tak boleh bertindih malam
  constraint no_double_booking
    exclude using gist (stay with &&) where (status in ('HOLD', 'CONFIRMED'))
);

create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_agent_idx on public.bookings (agent_id);
create index if not exists bookings_check_in_idx on public.bookings (check_in);

-- ---------- Audit log ----------
create table if not exists public.audit_logs (
  id          bigint generated always as identity primary key,
  booking_id  uuid references public.bookings (id) on delete set null,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_booking_idx on public.audit_logs (booking_id);

-- ---------- Keselamatan ----------
-- RLS dihidupkan TANPA policy: browser tak boleh baca/tulis terus.
-- Semua akses melalui server (API) yang guna service role key.
alter table public.profiles   enable row level security;
alter table public.bookings   enable row level security;
alter table public.audit_logs enable row level security;

-- ---------- Storage untuk resit (private) ----------
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;
