# Longleaf Tracker

Internal deal tracker for Longleaf Development — shared project checklists, deal
files, live notes, and voice updates for a two-person team. Mobile-first, invite-only.

**Stack:** Next.js (App Router, TypeScript) on Vercel · Supabase (Postgres, Auth,
Storage, Realtime) · Tailwind CSS + shadcn/ui · OpenAI Whisper for voice transcription.

> The app name is a working title. To rename it, edit `APP_NAME` in
> [`src/lib/config.ts`](src/lib/config.ts) — the manifest, header, and metadata all read from it.

## Local setup

```bash
npm install
copy .env.example .env.local   # then fill in every value (see comments in the file)
npm run dev                    # http://localhost:3000
```

Without a filled `.env.local` the app throws a "Supabase env vars missing" error on
purpose — there is no offline mode.

## Supabase (one-time project setup)

1. Create a project at [supabase.com](https://supabase.com/dashboard) (free tier, region `us-east-1`
   — closest to Charleston/Miami). Save the database password.
2. Copy the Project URL and anon key (Project Settings → API) and the
   `service_role` key into `.env.local`.
3. **Disable signups:** Authentication → Sign In / Up → turn OFF "Allow new users
   to sign up". This app is invite-only; users are created by the seed script or
   by admin invite.
4. **Auth URLs:** Authentication → URL Configuration → set Site URL to the
   production URL; add `http://localhost:3000/**` and the Vercel preview wildcard
   to Additional Redirect URLs.
5. **Email OTP codes:** Authentication → Email Templates → "Magic Link": make the
   body include the 6-digit `{{ .Token }}` code (keep the `{{ .ConfirmationURL }}`
   link too — desktop uses it). The login page's "Email me a code" flow depends on
   `{{ .Token }}` being in the email.
6. **Custom SMTP (do this early):** Supabase's built-in email allows only a couple
   of messages per hour. Create a free [Resend](https://resend.com) account and plug
   it into Authentication → SMTP Settings.

## Database: migrations + seed

Schema lives in [`supabase/migrations/`](supabase/migrations/) and is the only way schema changes happen
(the dashboard SQL editor is for reading, not writing).

```bash
npx supabase login                      # one-time, opens browser
npx supabase link --project-ref <ref>   # <ref> from the project's dashboard URL
npx supabase db push                    # apply all pending migrations
npm run seed                            # users + the 2151 SC 61 project (idempotent)
npx tsx scripts/check-rls.ts            # prove anon users can read/write nothing
```

After any schema change, regenerate types:

```bash
npx supabase gen types typescript --linked > src/lib/database.types.ts
```

Dev sign-in without email (bypasses SMTP limits):

```bash
npx tsx scripts/dev-login.ts grant   # prints a one-time sign-in link
```

## Deploy (Vercel)

1. Push this repo to GitHub and import it in Vercel (framework auto-detects).
2. Add env vars in Vercel → Settings → Environment Variables:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `NEXT_PUBLIC_SITE_URL` (the production URL), `SUPABASE_SERVICE_ROLE_KEY`,
   `OPENAI_API_KEY`. **Never** add the `SEED_*` vars to Vercel.
3. Push to `main` = production deploy. Every PR gets a preview URL.

## Inviting a future teammate

No migration needed:

1. Supabase Dashboard → Authentication → Users → "Invite user" (their email).
2. They open the invite email, set a password, and immediately see everything —
   a profile row is auto-created and all access policies key off membership.
3. Optionally set their display name/role:
   `update profiles set full_name = '...', role = 'associate' where id = '<their id>';`

## Scripts

| Command | What |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` | CI checks |
| `npm run seed` | Seed users + the 2151 SC 61 project (idempotent, local only) |
| `npm run icons` | Regenerate PWA icons from `public/brand/mark.svg` |
| `npx tsx scripts/check-rls.ts` | RLS smoke test |
| `npx tsx scripts/dev-login.ts <who>` | Print a one-time sign-in link |

See [`docs/OPERATIONS.md`](docs/OPERATIONS.md) for renaming the app, adding phases, costs, and backups.
