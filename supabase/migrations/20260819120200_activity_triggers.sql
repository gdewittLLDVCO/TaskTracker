-- Activity feed: written only by SECURITY DEFINER triggers (clients can't
-- forge entries — activity has a SELECT-only policy and no insert path).
-- `summary` is the denormalized human phrase (minus actor name) written at log
-- time, so the feed still reads correctly after targets are deleted.

create table public.activity (
  id          bigint generated always as identity primary key,
  project_id  uuid not null references public.projects (id) on delete cascade,
  actor       uuid references public.profiles (id),  -- null => system
  verb        text not null,
  target_type text not null,
  target_id   uuid,
  summary     text not null,
  created_at  timestamptz not null default now()
);

create index activity_project_idx on public.activity (project_id, created_at desc);
create index activity_created_idx on public.activity (created_at desc);

alter table public.activity enable row level security;
create policy members_read on public.activity
  for select to authenticated
  using ((select public.is_workspace_member()));
-- no insert/update/delete policies on purpose

-- Human label for a status/phase slug: 'under_construction' -> 'under construction'.
create or replace function public.slug_label(p_slug text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(p_slug, '_', ' ');
$$;

-- ── tasks ────────────────────────────────────────────────────────────────────
create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.created_by);
begin
  if tg_op = 'INSERT' then
    insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
    values (new.project_id, v_actor, 'task.created', 'task', new.id,
            'added "' || new.title || '"');
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'done' then
      insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
      values (new.project_id, v_actor, 'task.completed', 'task', new.id,
              'checked off "' || new.title || '"');
    else
      insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
      values (new.project_id, v_actor, 'task.status_changed', 'task', new.id,
              'marked "' || new.title || '" as ' || public.slug_label(new.status));
    end if;
  end if;

  if new.assignee is distinct from old.assignee and new.assignee is not null then
    insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
    values (new.project_id, v_actor, 'task.assigned', 'task', new.id,
            'assigned "' || new.title || '" to ' ||
            coalesce((select p.full_name from public.profiles p where p.id = new.assignee), 'someone'));
  end if;

  return new;
end;
$$;

create trigger task_activity
  after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- ── files ────────────────────────────────────────────────────────────────────
create or replace function public.log_file_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
  values (new.project_id, coalesce(auth.uid(), new.uploaded_by), 'file.uploaded', 'file', new.id,
          'uploaded "' || new.filename || '" to ' ||
          coalesce((select f.name from public.folders f where f.id = new.folder_id), 'a folder'));
  return new;
end;
$$;

create trigger file_activity
  after insert on public.files
  for each row execute function public.log_file_activity();

-- ── goals ────────────────────────────────────────────────────────────────────
create or replace function public.log_goal_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.created_by);
begin
  if new.is_current and not old.is_current then
    insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
    values (new.project_id, v_actor, 'goal.set_current', 'goal', new.id,
            'set the current goal: "' || new.title || '"');
  end if;

  if new.completed_at is not null and old.completed_at is null then
    insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
    values (new.project_id, v_actor, 'goal.completed', 'goal', new.id,
            'reached checkpoint: "' || new.title || '"');
  end if;

  return new;
end;
$$;

create trigger goal_activity
  after update on public.goals
  for each row execute function public.log_goal_activity();

-- ── projects ─────────────────────────────────────────────────────────────────
create or replace function public.log_project_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.phase is distinct from old.phase then
    insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
    values (new.id, coalesce(auth.uid(), new.created_by), 'project.phase_changed', 'project', new.id,
            'moved ' || new.name || ' to ' || public.slug_label(new.phase));
  end if;
  return new;
end;
$$;

create trigger project_activity
  after update on public.projects
  for each row execute function public.log_project_activity();

-- ── voice notes ──────────────────────────────────────────────────────────────
-- Logged once at creation; the later transcribing→done update refreshes the
-- card via Realtime but isn't a second feed event.
create or replace function public.log_voice_note_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duration text := '';
begin
  if new.duration_seconds is not null then
    v_duration := ' (' || floor(new.duration_seconds / 60)::text || ':' ||
                  lpad((floor(new.duration_seconds)::int % 60)::text, 2, '0') || ')';
  end if;
  insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
  values (new.project_id, coalesce(auth.uid(), new.author), 'voice_note.added', 'voice_note', new.id,
          'left a voice note' || v_duration);
  return new;
end;
$$;

create trigger voice_note_activity
  after insert on public.voice_notes
  for each row execute function public.log_voice_note_activity();

-- ── notes ────────────────────────────────────────────────────────────────────
-- Debounced autosave would otherwise spam the feed: skip if the same actor
-- logged a note edit on this project within the last 30 minutes.
create or replace function public.log_note_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.updated_by);
begin
  if exists (
    select 1 from public.activity a
    where a.project_id = new.project_id
      and a.verb = 'note.updated'
      and a.actor is not distinct from v_actor
      and a.created_at > now() - interval '30 minutes'
  ) then
    return new;
  end if;

  insert into public.activity (project_id, actor, verb, target_type, target_id, summary)
  values (new.project_id, v_actor, 'note.updated', 'note', new.id, 'updated the notes');
  return new;
end;
$$;

create trigger note_activity
  after update on public.notes
  for each row
  when (old.content is distinct from new.content)
  execute function public.log_note_activity();
