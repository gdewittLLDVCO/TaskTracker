# Operations

Small reference for the things you'll wonder about in six months.

## Renaming the app

"Longleaf Tracker" is a working title. To rename:

1. `APP_NAME` / `APP_SHORT_NAME` in `src/lib/config.ts` (header, manifest, metadata).
2. Vercel project name (optional, cosmetic) and the domain if one is attached.
3. Supabase: Authentication → Email Templates mention the app name if you customized them.
4. The OneDrive pointer folder's README + `Launch ... .bat` label.
5. If installed as a PWA, remove + re-add to home screen to pick up the new name/icon.

## Adding or renaming a pipeline phase

1. New migration: swap the CHECK constraint on `projects.phase`
   (`alter table projects drop constraint projects_phase_check; alter table projects add constraint ... check (phase in (...));`),
   plus an `update projects set phase = 'new' where phase = 'old'` if renaming.
2. Update `PHASES` in `src/lib/constants.ts` (slug + label, in pipeline order).

## Task statuses

Same recipe as phases: CHECK constraint on `tasks.status` + `TASK_STATUSES` in
`src/lib/constants.ts`.

## Where transcription costs accrue

Voice-note transcription calls OpenAI from the server route with `OPENAI_API_KEY`.
Cost ≈ **$0.006/minute** of audio (whisper-1) — 100 minutes ≈ $0.60/month. Usage:
platform.openai.com → Usage. To cut cost ~50%, switch `TRANSCRIPTION_MODEL` in
`src/lib/constants.ts` to `gpt-4o-mini-transcribe`.

## Free-tier gotchas

- **Supabase free projects pause after ~7 days without traffic.** Unpause from the
  dashboard. Daily use prevents it; a weekly keep-alive GitHub Action is the belt.
- **Free tier has no database backups.** A weekly `pg_dump` action (or upgrading to
  Supabase Pro, $25/mo, which includes daily backups) is the mitigation. Storage
  > 1 GB (photos + audio add up) is the likeliest reason to upgrade.
- **Vercel Hobby prohibits commercial use.** An internal business tool technically
  belongs on Pro ($20/mo). Decide deliberately.
- **Supabase built-in SMTP** sends only a couple of emails/hour — custom SMTP
  (Resend) is configured for real use; `scripts/dev-login.ts` bypasses email
  entirely for development.

## Offboarding a teammate

**Don't delete their user** — authorship foreign keys intentionally block deleting
anyone who has created content (the Supabase dashboard will show an FK violation
if you try). Instead: Authentication → Users → **Ban** the user. Their profile and
history stay intact; every login path stops working immediately.

## Key rotation

If a key leaks: Supabase → Project Settings → API → rotate; OpenAI → revoke + new
key. Update `.env.local` and Vercel env vars, redeploy. The `SEED_*` passwords are
only initial passwords — rotate by changing passwords in-app.
