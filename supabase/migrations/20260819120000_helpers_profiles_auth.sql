-- Helpers, profiles, and automatic profile provisioning for auth users.

-- Generic updated_at maintainer.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  full_name    text not null,
  role         text not null default 'associate'
               check (role in ('principal', 'associate')),
  avatar_color text not null default '#4A6B7A',
  created_at   timestamptz not null default now()
);

-- Workspace membership = "has a profiles row". Signups are disabled, so every
-- auth user is a member by construction. SECURITY DEFINER lets this read
-- profiles from inside profiles' own RLS policies without recursion. Every
-- table policy routes through this one function, so a future multi-workspace
-- change edits only this body. (Declared after the table: SQL-language
-- function bodies are validated at creation time.)
create or replace function public.is_workspace_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid());
$$;

alter table public.profiles enable row level security;

create policy members_read on public.profiles
  for select to authenticated
  using ((select public.is_workspace_member()));

create policy self_update on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Invite-only: provision a profile for every auth user automatically
-- (covers both seed-script createUser and future inviteUserByEmail).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
