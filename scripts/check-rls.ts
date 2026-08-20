/**
 * Runtime RLS proof: an unauthenticated (anon-key) client must see nothing and
 * write nothing. Catches "RLS enabled but policy accidentally USING (true)"
 * style failures that static checks miss.
 *
 * A control probe with the service-role key first proves the database is
 * reachable and actually contains rows — otherwise "anon sees 0 rows" proves
 * nothing (empty/paused/misconfigured projects would false-pass).
 *
 * Run:  npx tsx scripts/check-rls.ts
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = createClient<Database>(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

let failures = 0;

function check(label: string, ok: boolean, detail?: string) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function isRlsDenial(error: { code?: string; message?: string } | null) {
  return (
    !!error &&
    (error.code === "42501" || /row-level security/i.test(error.message ?? ""))
  );
}

async function main() {
  // ── control probe: DB reachable + seeded (service role bypasses RLS) ──────
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    console.error(
      "SUPABASE_SERVICE_ROLE_KEY missing — the control probe needs it.",
    );
    process.exit(1);
  }
  const admin = createClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { count: projectCount, error: controlError } = await admin
    .from("projects")
    .select("id", { count: "exact", head: true });
  check(
    "control: service role sees seeded projects",
    !controlError && (projectCount ?? 0) > 0,
    controlError
      ? controlError.message
      : `${projectCount ?? 0} projects (run npm run seed first if 0)`,
  );
  if (failures) {
    console.log("\nControl probe failed — the checks below would be meaningless.");
    process.exit(1);
  }

  // ── anon reads: must return HTTP 200 with ZERO rows (no error) ────────────
  // An error here means the probe itself is broken (bad key/URL/paused
  // project), which must FAIL loudly, not pass silently.
  const tables = [
    "profiles",
    "projects",
    "goals",
    "tasks",
    "notes",
    "voice_notes",
    "folders",
    "files",
    "activity",
  ] as const;

  for (const table of tables) {
    const { data, error } = await anon.from(table).select("*").limit(5);
    check(
      `anon reads 0 rows from ${table}`,
      !error && (data ?? []).length === 0,
      error ? `unexpected error: ${error.message}` : `${data?.length ?? 0} rows`,
    );
  }

  // ── anon write: must be denied BY RLS specifically ────────────────────────
  // Insert references a real project so the only thing that can block it is
  // row-level security (a bogus FK would error 23503 even with RLS wide open).
  const { data: anyProject } = await admin
    .from("projects")
    .select("id, created_by")
    .limit(1)
    .single();
  const { error: insertError } = await anon.from("tasks").insert({
    project_id: anyProject!.id,
    title: "rls-probe (should never exist)",
    created_by: anyProject!.created_by,
  });
  check(
    "anon insert into tasks denied by RLS",
    isRlsDenial(insertError),
    insertError
      ? `${insertError.code ?? "?"}: ${insertError.message}`
      : "insert SUCCEEDED — RLS is open!",
  );

  // ── anon storage: bucket contents must be invisible ───────────────────────
  const { data: storageList, error: storageError } = await anon.storage
    .from("files")
    .list();
  check(
    "anon cannot list 'files' bucket contents",
    !!storageError || (storageList ?? []).length === 0,
    storageError ? storageError.message : `${storageList?.length ?? 0} objects`,
  );

  console.log(
    failures ? `\n${failures} check(s) FAILED` : "\nAll RLS checks passed.",
  );
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
