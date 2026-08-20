-- Paste into the Supabase SQL editor after any policy/schema change.
-- Read-only sanity checks; each block says what to expect.

-- 1) Public tables WITHOUT row level security. EXPECT: zero rows.
select c.relname as table_missing_rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and not c.relrowsecurity;

-- 2) All policies on public + storage. EXPECT: members_all on each domain
--    table, members_read on profiles/activity, self_update on profiles,
--    six bucket policies on storage.objects, two on realtime.messages
--    (realtime policies won't show here — see check 5).
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 3) Realtime publication membership. EXPECT: activity, files, goals, notes,
--    projects, tasks, voice_notes.
select tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
order by tablename;

-- 4) Replica identity. EXPECT: 'f' (full) for tasks, notes, files,
--    voice_notes, goals; 'd' (default) elsewhere.
select c.relname, c.relreplident
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 5) Realtime channel policies. EXPECT: members_can_read, members_can_write.
select polname, polcmd
from pg_policy p
join pg_class c on c.oid = p.polrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'realtime' and c.relname = 'messages';

-- 6) Buckets. EXPECT: files (50MB) and voice-notes (25MB), both public = false.
select id, public, file_size_limit
from storage.buckets
order by id;
