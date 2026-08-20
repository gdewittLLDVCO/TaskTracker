/**
 * Dev helper: prints a one-time magic sign-in link for a seeded user without
 * sending email (bypasses SMTP rate limits during development).
 *
 * Run:  npx tsx scripts/dev-login.ts grant   (or: josh, or a full email)
 * Open the printed link in the browser you want signed in.
 */
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");

const who = process.argv[2] ?? "grant";
const email =
  who === "grant"
    ? process.env.SEED_GRANT_EMAIL
    : who === "josh"
      ? process.env.SEED_JOSH_EMAIL
      : who;

if (!email || !email.includes("@")) {
  console.error("Usage: npx tsx scripts/dev-login.ts [grant|josh|email]");
  process.exit(1);
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// No top-level await: tsx treats this file as CJS (package.json has no
// "type": "module"), and the CJS transform rejects TLA at parse time.
async function main() {
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: email!,
    options: { redirectTo: `${siteUrl}/auth/confirm` },
  });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }

  // Build a link through our own /auth/confirm so the session lands on this
  // app (the raw action_link works too, but round-trips through Supabase).
  const tokenHash = data.properties.hashed_token;
  console.log(`\nSign-in link for ${email}:\n`);
  console.log(
    `${siteUrl}/auth/confirm?token_hash=${tokenHash}&type=magiclink&next=/\n`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
