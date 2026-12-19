create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.app_role as enum ('superadmin', 'admin', 'client', 'engineer');
create type public.account_status as enum ('pending', 'approved', 'rejected', 'suspended');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 80),
  email text not null unique check (email = lower(btrim(email))),
  mobile text not null default '',
  role public.app_role,
  status public.account_status not null default 'pending',
  is_active boolean not null default true,
  approved_by uuid references public.profiles(user_id) on delete set null,
  approved_at timestamptz,
  rejection_reason text not null default '',
  created_by uuid references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_status_check check (
    (role is null and status in ('pending', 'rejected'))
    or (role is not null and status in ('approved', 'suspended'))
  ),
  constraint profiles_active_status_check check (
    is_active = (status in ('pending', 'approved'))
  )
);

create index profiles_status_role_created_idx
  on public.profiles (status, role, created_at desc);
create index profiles_approved_by_idx on public.profiles (approved_by);
create index profiles_created_by_idx on public.profiles (created_by);

create or replace function private.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles as p
  where p.user_id = (select auth.uid())
    and p.status = 'approved'
    and p.is_active
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_role()) = 'admin'::public.app_role, false)
$$;

create or replace function private.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.current_role()) = 'superadmin'::public.app_role, false)
$$;

revoke all on function private.current_role() from public, anon;
revoke all on function private.is_admin() from public, anon;
revoke all on function private.is_superadmin() from public, anon;
grant execute on function private.current_role() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_superadmin() to authenticated;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.touch_updated_at() from public, anon;
grant execute on function private.touch_updated_at() to authenticated, service_role;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function private.touch_updated_at();

create or replace function private.handle_auth_user_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, full_name, email, mobile, role, status, is_active)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    lower(btrim(coalesce(new.email, ''))),
    coalesce(new.raw_user_meta_data ->> 'mobile', ''),
    null,
    'pending',
    true
  );
  return new;
end;
$$;

revoke all on function private.handle_auth_user_insert() from public, anon, authenticated;
grant execute on function private.handle_auth_user_insert() to supabase_auth_admin;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function private.handle_auth_user_insert();

create or replace function private.handle_auth_user_email_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles
      set email = lower(btrim(coalesce(new.email, '')))
      where user_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.handle_auth_user_email_update() from public, anon, authenticated;
grant execute on function private.handle_auth_user_email_update() to supabase_auth_admin;
create trigger on_auth_user_email_updated_profile
after update of email on auth.users
for each row execute function private.handle_auth_user_email_update();

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
grant update (role, status, is_active, approved_by, approved_at, rejection_reason)
  on public.profiles to authenticated;

create policy profiles_select_own_or_admin
on public.profiles for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
  or (select private.is_superadmin())
);

create policy profiles_admin_approves_pending_users
on public.profiles for update to authenticated
using (
  (select private.is_admin())
  and status = 'pending'
  and role is null
)
with check (
  (select private.is_admin())
  and role in ('client'::public.app_role, 'engineer'::public.app_role)
  and status in ('approved'::public.account_status, 'rejected'::public.account_status)
  and is_active = (status = 'approved')
  and (status <> 'approved' or approved_by = (select auth.uid()))
);

create policy profiles_superadmin_deactivates_admins
on public.profiles for update to authenticated
using (
  (select private.is_superadmin())
  and role = 'admin'::public.app_role
)
with check (
  (select private.is_superadmin())
  and role = 'admin'::public.app_role
  and status in ('approved'::public.account_status, 'suspended'::public.account_status)
  and is_active = (status = 'approved')
);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'profiles'
    )
  then
    execute 'alter publication supabase_realtime add table public.profiles';
  end if;
end;
$$;
