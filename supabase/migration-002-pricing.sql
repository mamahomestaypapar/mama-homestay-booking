-- =========================================================
-- Migration 002: Harga, tarikh khas, customer & komisen
-- Selamat dijalankan lebih sekali (idempotent)
-- =========================================================

-- ---------- Setting harga (boleh diubah dalam tab Harga) ----------
create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

insert into public.app_settings (key, value) values (
  'pricing',
  '{
    "weekday": 350,
    "weekend": 370,
    "paxThreshold": 15,
    "paxFee": 10,
    "bookingFee": 100,
    "min3to9": 320,
    "min10plus": 280,
    "commissionFull": 7,
    "commissionReduced": 5
  }'::jsonb
) on conflict (key) do nothing;

-- ---------- Tarikh khas (cuti sekolah, perayaan) ----------
create table if not exists public.special_dates (
  id          bigint generated always as identity primary key,
  name        text not null,
  start_date  date not null,
  end_date    date not null,
  price       numeric(10, 2) not null default 370,
  created_at  timestamptz not null default now(),
  constraint special_dates_range check (end_date >= start_date)
);

create index if not exists special_dates_range_idx on public.special_dates (start_date, end_date);

-- Isi awal (hanya jika jadual masih kosong). Sabah = Kumpulan B.
insert into public.special_dates (name, start_date, end_date, price)
select * from (values
  ('Cuti Akhir Persekolahan 2026 & Krismas', date '2026-12-05', date '2027-01-03', 370),
  ('Cuti Penggal 1 & Hari Raya Aidilfitri', date '2027-03-06', date '2027-03-14', 370),
  ('Hari Raya Aidiladha', date '2027-05-16', date '2027-05-17', 370),
  ('Cuti Pertengahan Tahun & Kaamatan', date '2027-05-22', date '2027-06-06', 370),
  ('Cuti Penggal 2', date '2027-08-28', date '2027-09-05', 370),
  ('Cuti Akhir Persekolahan 2027 & Krismas', date '2027-12-04', date '2027-12-31', 370)
) as v(name, start_date, end_date, price)
where not exists (select 1 from public.special_dates);

-- ---------- Customer ----------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text not null unique,   -- disimpan dalam format 60xxxxxxxxx
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Lajur baharu dalam booking ----------
alter table public.bookings
  add column if not exists customer_id       uuid references public.customers (id) on delete set null,
  add column if not exists system_price      numeric(10, 2),
  add column if not exists min_price         numeric(10, 2),
  add column if not exists pax_charge        numeric(10, 2),
  add column if not exists price_breakdown   jsonb,
  add column if not exists commission_rate   numeric(5, 2),
  add column if not exists commission_amount numeric(10, 2);

create index if not exists bookings_customer_idx on public.bookings (customer_id);

-- Pindahkan customer dari booking sedia ada
insert into public.customers (name, phone)
select distinct on (p) customer_name, p
from (
  select customer_name,
         case when regexp_replace(customer_phone, '\D', '', 'g') like '0%'
              then '6' || regexp_replace(customer_phone, '\D', '', 'g')
              else regexp_replace(customer_phone, '\D', '', 'g') end as p,
         created_at
  from public.bookings
) s
where p <> ''
order by p, created_at desc
on conflict (phone) do nothing;

update public.bookings b
set customer_id = c.id
from public.customers c
where b.customer_id is null
  and c.phone = case when regexp_replace(b.customer_phone, '\D', '', 'g') like '0%'
                     then '6' || regexp_replace(b.customer_phone, '\D', '', 'g')
                     else regexp_replace(b.customer_phone, '\D', '', 'g') end;

-- ---------- Keselamatan ----------
alter table public.app_settings  enable row level security;
alter table public.special_dates enable row level security;
alter table public.customers     enable row level security;

-- Semak
select 'settings' as jadual, count(*) from public.app_settings
union all select 'special_dates', count(*) from public.special_dates
union all select 'customers', count(*) from public.customers;
