-- Sports Foundation Inc: sign-ups + staff CRM
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- Who can do what:
--   visitors (anon key)   -> can INSERT a registration, nothing else (cannot read anything back)
--   signed-in admins      -> read/update/delete registrations, add notes, manage the admin list
--   signed-in non-admins  -> nothing

create extension if not exists pgcrypto;

-- Admin list -------------------------------------------------------------
create table if not exists public.admins (
  email      text primary key check (email = lower(email) and position('@' in email) > 1),
  added_by   text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins read admins" on public.admins;
create policy "admins read admins" on public.admins
  for select to authenticated using (public.is_admin());
drop policy if exists "admins add admins" on public.admins;
create policy "admins add admins" on public.admins
  for insert to authenticated with check (public.is_admin());
drop policy if exists "admins remove other admins" on public.admins;
create policy "admins remove other admins" on public.admins
  for delete to authenticated
  using (public.is_admin() and email <> lower(auth.jwt() ->> 'email'));

-- Registrations ------------------------------------------------------------
create table if not exists public.registrations (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  status           text not null default 'new'
                   check (status in ('new','contacted','enrolled','waitlist','closed')),
  parent_name      text not null check (char_length(parent_name) between 1 and 120),
  relationship     text check (char_length(relationship) <= 60),
  phone            text not null check (char_length(phone) between 7 and 30),
  email            text check (char_length(email) <= 200),
  contact_pref     text check (char_length(contact_pref) <= 30),
  best_time        text check (char_length(best_time) <= 60),
  language         text check (char_length(language) <= 40),
  program          text check (char_length(program) <= 80),
  timing           text check (char_length(timing) <= 80),
  children         jsonb not null default '[]'::jsonb
                   check (jsonb_typeof(children) = 'array' and jsonb_array_length(children) <= 8
                          and pg_column_size(children) < 20000),
  interests        text[] not null default '{}' check (cardinality(interests) <= 12),
  pickup_names     text check (char_length(pickup_names) <= 300),
  emergency_name   text check (char_length(emergency_name) <= 120),
  emergency_phone  text check (char_length(emergency_phone) <= 30),
  emergency_rel    text check (char_length(emergency_rel) <= 60),
  heard_from       text check (char_length(heard_from) <= 80),
  message          text check (char_length(message) <= 2000),
  consent          boolean not null default false check (consent),
  assigned_to      text,
  source           text default 'website'
);
create index if not exists registrations_created_idx on public.registrations (created_at desc);
create index if not exists registrations_status_idx  on public.registrations (status);
alter table public.registrations enable row level security;

-- Visitors may only create a fresh registration; they can never read rows back.
drop policy if exists "public can sign up" on public.registrations;
create policy "public can sign up" on public.registrations
  for insert to anon, authenticated
  with check (status = 'new' and assigned_to is null and consent);
drop policy if exists "admins read registrations" on public.registrations;
create policy "admins read registrations" on public.registrations
  for select to authenticated using (public.is_admin());
drop policy if exists "admins update registrations" on public.registrations;
create policy "admins update registrations" on public.registrations
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins delete registrations" on public.registrations;
create policy "admins delete registrations" on public.registrations
  for delete to authenticated using (public.is_admin());

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists registrations_touch on public.registrations;
create trigger registrations_touch before update on public.registrations
  for each row execute function public.touch_updated_at();

-- Staff notes on a registration -------------------------------------------
create table if not exists public.registration_notes (
  id              uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations(id) on delete cascade,
  author          text not null default lower(coalesce(auth.jwt() ->> 'email', 'unknown')),
  body            text not null check (char_length(body) between 1 and 4000),
  created_at      timestamptz not null default now()
);
create index if not exists notes_reg_idx on public.registration_notes (registration_id, created_at);
alter table public.registration_notes enable row level security;
drop policy if exists "admins manage notes" on public.registration_notes;
create policy "admins manage notes" on public.registration_notes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Table privileges (RLS above still decides which rows) ----------------------
revoke all on public.admins, public.registrations, public.registration_notes from anon, authenticated;
grant insert on public.registrations to anon;
grant select, insert, update, delete on public.registrations to authenticated;
grant select, insert, delete on public.admins to authenticated;
grant select, insert, delete on public.registration_notes to authenticated;
