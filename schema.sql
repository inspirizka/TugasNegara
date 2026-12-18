-- Jalankan seluruh script di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  site_code text unique,
  created_at timestamptz not null default now()
);

alter table public.stores add column if not exists site_code text;
drop index if exists public.stores_site_code_unique;
create unique index stores_site_code_unique on public.stores (site_code);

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

-- Profiles link Supabase Auth users to one store or the SUPERADMIN role.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  site_code text unique references public.stores(site_code),
  role text not null check (role in ('STORE', 'SUPERADMIN')),
  created_at timestamptz not null default now(),
  check ((role = 'SUPERADMIN' and site_code is null) or (role = 'STORE' and site_code is not null))
);
alter table public.profiles enable row level security;

-- Automatically connect Auth accounts after they have been created in the dashboard.
insert into public.profiles (user_id, site_code, role)
select u.id, s.site_code, 'STORE'
from auth.users u
join public.stores s on u.email = 'site-' || s.site_code || '@pantautoko.invalid'
on conflict (user_id) do update set site_code = excluded.site_code, role = excluded.role;

insert into public.profiles (user_id, site_code, role)
select u.id, null, 'SUPERADMIN'
from auth.users u
where lower(u.email) in ('superadmin@pantautoko.invalid', 'rizka.auliarahman1992@gmail.com')
on conflict (user_id) do update set site_code = null, role = 'SUPERADMIN';

-- Remove prototype policies so the old public access is fully revoked.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('stores', 'tasks', 'task_assignments', 'approvals', 'profiles')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

create or replace function public.current_site_code()
returns text language sql stable security definer set search_path = ''
as $$ select p.site_code from public.profiles p where p.user_id = (select auth.uid()) limit 1 $$;

create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.role = 'SUPERADMIN') $$;

revoke all on function public.current_site_code() from public, anon;
revoke all on function public.is_superadmin() from public, anon;
grant execute on function public.current_site_code() to authenticated;
grant execute on function public.is_superadmin() to authenticated;

create policy "profile reads self" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
-- Helicopter view: all signed-in store users may read store names and task statuses.
-- The write policy below still restricts each store to its own assignment.
create policy "authenticated reads all stores" on public.stores for select to authenticated
  using (true);
create policy "authenticated reads all tasks" on public.tasks for select to authenticated
  using (true);
create policy "superadmin creates tasks" on public.tasks for insert to authenticated
  with check ((select public.is_superadmin()));
create policy "authenticated reads task progress" on public.task_assignments for select to authenticated
  using (true);
create policy "superadmin creates assignments" on public.task_assignments for insert to authenticated
  with check ((select public.is_superadmin()));
create policy "updates own assignment or superadmin" on public.task_assignments for update to authenticated
  using ((select public.is_superadmin()) or store_id in (
    select s.id from public.stores s where s.site_code = (select public.current_site_code())
  ))
  with check ((select public.is_superadmin()) or store_id in (
    select s.id from public.stores s where s.site_code = (select public.current_site_code())
  ));
create policy "approvals own or superadmin" on public.approvals for select to authenticated
  using (site_code = (select public.current_site_code()) or (select public.is_superadmin()));
create policy "store requests approval" on public.approvals for insert to authenticated
  with check ((select public.is_superadmin()) or
    (site_code = (select public.current_site_code()) and direction = 'Masuk'));
create policy "superadmin decides approval" on public.approvals for update to authenticated
  using ((select public.is_superadmin())) with check ((select public.is_superadmin()));

-- Remove anonymous access; authenticated users get only the operations above.
revoke all on public.profiles, public.stores, public.tasks, public.task_assignments, public.approvals from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles, public.stores, public.tasks, public.task_assignments, public.approvals to authenticated;
grant insert on public.tasks, public.task_assignments, public.approvals to authenticated;
grant update (status, updated_at) on public.task_assignments to authenticated;
grant update (status, decided_at) on public.approvals to authenticated;

-- Create Auth users in the Supabase Dashboard, then add their mapping in profiles.
-- IDs use site-2065@pantautoko.invalid; SUPERADMIN accepts the app's code or a mapped email.
-- The email rizka.auliarahman1992@gmail.com is mapped to SUPERADMIN when that Auth user exists.
