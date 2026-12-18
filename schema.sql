-- Jalankan seluruh script di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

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

insert into public.stores (name)
select 'Toko ' || lpad(n::text, 2, '0') from generate_series(1, 20) as n
on conflict (name) do nothing;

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
