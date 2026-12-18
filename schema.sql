-- Jalankan seluruh script di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  site_code text unique,
  created_at timestamptz not null default now()
);

alter table public.stores add column if not exists site_code text;
create unique index if not exists stores_site_code_unique on public.stores (site_code) where site_code is not null;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  instruction_date date not null default current_date,
  task_link text,
  monitoring_link text,
  pic text,
  deadline date,
  priority text check (priority in ('Low', 'Medium', 'High', 'Critical')),
  created_at timestamptz not null default now()
);

create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  status text not null default 'Belum dimulai' check (status in ('Belum dimulai', 'Sedang berjalan', 'Selesai', 'Tidak ditagih')),
  updated_at timestamptz not null default now(),
  unique (task_id, store_id)
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  site_code text,
  store_name text not null,
  requester_name text not null,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Disetujui', 'Ditolak')),
  request_link text,
  priority text check (priority in ('Low', 'Medium', 'High', 'Critical')),
  request_detail text not null,
  direction text not null default 'Masuk' check (direction in ('Masuk', 'Diberikan')),
  created_at timestamptz not null default now()
);

-- Kolom tambahan untuk project yang sudah dibuat dengan skema awal.
alter table public.tasks add column if not exists instruction_date date not null default current_date;
alter table public.tasks add column if not exists task_link text;
alter table public.tasks add column if not exists monitoring_link text;
alter table public.tasks add column if not exists pic text;
alter table public.tasks add column if not exists deadline date;
alter table public.tasks add column if not exists priority text;

-- Nama dan kode 15 toko yang diberikan.
update public.stores set name = 'ST EG OL CIPUTAT', site_code = '2065' where name = 'Toko 01';
update public.stores set name = 'ST EG OL CILEDUG', site_code = '2116' where name = 'Toko 02';
update public.stores set name = 'ST EG OL DAAN MOGOT TNG', site_code = '2130' where name = 'Toko 03';
update public.stores set name = 'ST EG PANDEGLANG', site_code = '2176' where name = 'Toko 04';
update public.stores set name = 'ST EG RANGKASBITUNG', site_code = '2189' where name = 'Toko 05';
update public.stores set name = 'ST EG OL BINTARO TANGGERANG', site_code = '2190' where name = 'Toko 06';
update public.stores set name = 'ST EG PAMULANG TANGSEL', site_code = '2204' where name = 'Toko 07';
update public.stores set name = 'ST EG AHMAD YANI CILEGON', site_code = '2233' where name = 'Toko 08';
update public.stores set name = 'ST EG CIPONDOH TANGERANG', site_code = '2236' where name = 'Toko 09';
update public.stores set name = 'ST EG SERANG KOTA', site_code = '2283' where name = 'Toko 10';
update public.stores set name = 'EIGER Store Cisauk Banten', site_code = '2440' where name = 'Toko 11';
update public.stores set name = 'EIGER Store Serang Barat', site_code = '2455' where name = 'Toko 12';
update public.stores set name = 'SH EG TANGERANG CITY', site_code = '5074' where name = 'Toko 13';
update public.stores set name = 'EIGER Showroom Cilegon Center Mall', site_code = '5185' where name = 'Toko 14';
update public.stores set name = 'ST EG SERPONG', site_code = '7002' where name = 'Toko 15';

-- Hapus lima placeholder yang tidak digunakan beserta assignment tugasnya.
delete from public.stores where name in ('Toko 16', 'Toko 17', 'Toko 18', 'Toko 19', 'Toko 20');

insert into public.stores (name, site_code)
values
 ('ST EG OL CIPUTAT','2065'), ('ST EG OL CILEDUG','2116'), ('ST EG OL DAAN MOGOT TNG','2130'),
 ('ST EG PANDEGLANG','2176'), ('ST EG RANGKASBITUNG','2189'), ('ST EG OL BINTARO TANGGERANG','2190'),
 ('ST EG PAMULANG TANGSEL','2204'), ('ST EG AHMAD YANI CILEGON','2233'), ('ST EG CIPONDOH TANGERANG','2236'),
 ('ST EG SERANG KOTA','2283'), ('EIGER Store Cisauk Banten','2440'), ('EIGER Store Serang Barat','2455'),
 ('SH EG TANGERANG CITY','5074'), ('EIGER Showroom Cilegon Center Mall','5185'), ('ST EG SERPONG','7002')
on conflict (name) do update set site_code = excluded.site_code;

alter table public.stores enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.approvals enable row level security;

-- Kebijakan ini membuat aplikasi bisa dipakai dengan anon key tanpa login.
-- Gunakan hanya untuk data yang memang boleh diakses tim melalui URL aplikasi.
drop policy if exists "public prototype stores" on public.stores;
create policy "public prototype stores" on public.stores for all to anon using (true) with check (true);
drop policy if exists "public prototype tasks" on public.tasks;
create policy "public prototype tasks" on public.tasks for all to anon using (true) with check (true);
drop policy if exists "public prototype assignments" on public.task_assignments;
create policy "public prototype assignments" on public.task_assignments for all to anon using (true) with check (true);
drop policy if exists "public prototype approvals" on public.approvals;
create policy "public prototype approvals" on public.approvals for all to anon using (true) with check (true);

grant usage on schema public to anon;
grant select, insert, update, delete on public.stores, public.tasks, public.task_assignments, public.approvals to anon;
