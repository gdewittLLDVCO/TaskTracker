-- Storage buckets + policies, realtime publication, replica identity, and
-- private-channel authorization. All in migrations so environments can't drift.

-- ── buckets (private) ────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('files', 'files', false, 52428800),        -- 50 MB per object
  ('voice-notes', 'voice-notes', false, 26214400)  -- 25 MB, matches Whisper's cap
on conflict (id) do nothing;

-- ── storage.objects policies ─────────────────────────────────────────────────
-- Objects are immutable (replace = delete + insert), so no UPDATE policy.
create policy files_members_select on storage.objects
  for select to authenticated
  using (bucket_id = 'files' and (select public.is_workspace_member()));

create policy files_members_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'files' and (select public.is_workspace_member()));

create policy files_members_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'files' and (select public.is_workspace_member()));

create policy voice_members_select on storage.objects
  for select to authenticated
  using (bucket_id = 'voice-notes' and (select public.is_workspace_member()));

create policy voice_members_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voice-notes' and (select public.is_workspace_member()));

create policy voice_members_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice-notes' and (select public.is_workspace_member()));

-- ── realtime ─────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.tasks,
  public.notes,
  public.files,
  public.voice_notes,
  public.goals,
  public.projects,
  public.activity;

-- Project pages subscribe with filter project_id=eq.X. Under default replica
-- identity, DELETE events carry only the PK and would be dropped by that
-- filter — FULL makes old-row columns available so deletes propagate.
alter table public.tasks replica identity full;
alter table public.notes replica identity full;
alter table public.files replica identity full;
alter table public.voice_notes replica identity full;
alter table public.goals replica identity full;

-- ── private broadcast/presence channels (notes presence) ────────────────────
create policy members_can_read on realtime.messages
  for select to authenticated
  using ((select public.is_workspace_member()));

create policy members_can_write on realtime.messages
  for insert to authenticated
  with check ((select public.is_workspace_member()));
