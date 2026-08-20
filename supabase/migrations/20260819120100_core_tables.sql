-- Core domain tables, RLS, and per-project defaults.
-- Enums are text + CHECK so renaming a phase/status later is one constraint swap.

create table public.projects (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  address        text,
  phase          text not null default 'prospect'
                 check (phase in ('prospect', 'due_diligence', 'entitlement_permitting',
                                  'under_construction', 'marketing_sales', 'closing', 'closed')),
  status_summary text,
  created_by     uuid not null references public.profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  title        text not null,
  is_current   boolean not null default false,
  sort_order   int not null default 0,
  completed_at timestamptz,
  created_by   uuid not null references public.profiles (id),
  created_at   timestamptz not null default now()
);

-- At most one current goal per project. Partial unique indexes can't be
-- DEFERRABLE, so switching goals must clear-then-set in one transaction:
-- clients only ever call set_current_goal(), never set is_current directly.
create unique index goals_one_current_per_project
  on public.goals (project_id) where is_current;
create index goals_project_idx on public.goals (project_id, sort_order);

create or replace function public.set_current_goal(p_goal_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_project uuid;
begin
  select project_id into v_project from public.goals where id = p_goal_id;
  if v_project is null then
    raise exception 'goal not found';
  end if;
  -- Serialize per project: without this, two concurrent switches can both
  -- pass the demote step and collide on the partial unique index (23505).
  perform pg_advisory_xact_lock(hashtextextended(v_project::text, 0));
  update public.goals
    set is_current = false
    where project_id = v_project and is_current and id <> p_goal_id;
  update public.goals set is_current = true where id = p_goal_id;
end;
$$;

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  goal_id      uuid references public.goals (id) on delete set null,
  title        text not null,
  status       text not null default 'open'
               check (status in ('open', 'in_progress', 'blocked', 'done')),
  assignee     uuid references public.profiles (id),
  due_date     date,
  notes        text,
  sort_order   int not null default 0,
  created_by   uuid not null references public.profiles (id),
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index tasks_project_idx on public.tasks (project_id, status);
create index tasks_goal_idx on public.tasks (goal_id);

-- Keep completed_at in step with status transitions.
create or replace function public.handle_task_status()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' then
    new.completed_at = now();
  elsif new.status <> 'done' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

create trigger task_status_transition
  before update of status on public.tasks
  for each row execute function public.handle_task_status();

-- One living notes doc per project. `version` is an optimistic-concurrency
-- counter: saves are UPDATE ... WHERE version = expected, so a concurrent save
-- surfaces as 0 rows matched instead of a silent clobber.
create table public.notes (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  content    text not null default '',
  version    int not null default 0,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table public.voice_notes (
  id               uuid primary key default gen_random_uuid(),
  project_id       uuid not null references public.projects (id) on delete cascade,
  author           uuid not null references public.profiles (id),
  audio_path       text,  -- null => live dictation (no audio kept)
  mime_type        text,
  transcript       text,
  duration_seconds numeric(7, 1),  -- measured client-side; webm blobs lack duration metadata
  status           text not null default 'uploaded'
                   check (status in ('uploaded', 'transcribing', 'done', 'failed')),
  error_message    text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index voice_notes_project_idx on public.voice_notes (project_id, created_at desc);

create table public.folders (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name       text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table public.files (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  folder_id    uuid not null references public.folders (id) on delete cascade,
  storage_path text not null unique,
  filename     text not null,
  size_bytes   bigint not null,
  mime_type    text not null,
  uploaded_by  uuid not null references public.profiles (id),
  created_at   timestamptz not null default now()
);

create index files_folder_idx on public.files (folder_id, created_at desc);
create index files_project_idx on public.files (project_id);

-- updated_at maintainers
create trigger set_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();
create trigger set_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();
create trigger set_voice_notes_updated_at
  before update on public.voice_notes
  for each row execute function public.set_updated_at();

-- Uniform workspace RLS: members read/write everything.
alter table public.projects enable row level security;
create policy members_all on public.projects
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.goals enable row level security;
create policy members_all on public.goals
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.tasks enable row level security;
create policy members_all on public.tasks
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.notes enable row level security;
create policy members_all on public.notes
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.voice_notes enable row level security;
create policy members_all on public.voice_notes
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.folders enable row level security;
create policy members_all on public.folders
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

alter table public.files enable row level security;
create policy members_all on public.files
  for all to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

-- Every new project gets the default folder set and its notes doc.
-- (The seed script deliberately relies on this trigger.)
create or replace function public.seed_project_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.folders (project_id, name, sort_order) values
    (new.id, 'Contracts', 1),
    (new.id, 'Permits', 2),
    (new.id, 'Surveys & Site', 3),
    (new.id, 'Financials', 4),
    (new.id, 'Photos', 5),
    (new.id, 'Marketing', 6),
    (new.id, 'Closing', 7);
  insert into public.notes (project_id, updated_by) values (new.id, new.created_by);
  return new;
end;
$$;

create trigger on_project_created
  after insert on public.projects
  for each row execute function public.seed_project_defaults();
