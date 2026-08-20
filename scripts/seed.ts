/**
 * Idempotent seed: creates the two users (from SEED_* env vars), the
 * "2151 SC 61" project with its outstanding items, and two example projects
 * in other phases. Folders + notes docs come from the on_project_created
 * trigger — this script checking they exist doubles as a trigger test.
 *
 * Run:  npm run seed   (needs .env.local with SUPABASE_SERVICE_ROLE_KEY + SEED_*)
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

process.loadEnvFile(".env.local");

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SEED_GRANT_EMAIL",
  "SEED_GRANT_PASSWORD",
  "SEED_JOSH_EMAIL",
  "SEED_JOSH_PASSWORD",
] as const;
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing env vars in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

const admin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

async function ensureUser(
  email: string,
  password: string,
  fullName: string,
  role: "principal" | "associate",
  avatarColor: string,
): Promise<string> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listError) throw listError;

  let user = list.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw error;
    user = data.user;
    console.log(`created user ${email}`);
  } else {
    console.log(`user ${email} already exists`);
  }

  // Profile row comes from the on_auth_user_created trigger; set the details.
  const { error: profileError } = await admin
    .from("profiles")
    .update({ full_name: fullName, role, avatar_color: avatarColor })
    .eq("id", user.id);
  if (profileError) throw profileError;

  return user.id;
}

async function ensureProject(
  name: string,
  fields: { phase: string; address?: string; status_summary?: string },
  createdBy: string,
): Promise<string> {
  const { data: existing, error: findError } = await admin
    .from("projects")
    .select("id")
    .eq("name", name)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) {
    console.log(`project "${name}" already exists`);
    return existing.id;
  }

  const { data, error } = await admin
    .from("projects")
    .insert({ name, ...fields, created_by: createdBy })
    .select("id")
    .single();
  if (error) throw error;
  console.log(`created project "${name}"`);
  return data.id;
}

async function ensureCurrentGoal(
  projectId: string,
  title: string,
  createdBy: string,
): Promise<string> {
  const { data: existing, error: findError } = await admin
    .from("goals")
    .select("id")
    .eq("project_id", projectId)
    .eq("title", title)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) return existing.id;

  // Only claim is_current if the project has no current goal — inserting
  // is_current=true blindly violates the partial unique index on re-runs
  // (e.g. the user renamed the seeded goal and set their own current one).
  const { data: current, error: currentError } = await admin
    .from("goals")
    .select("id")
    .eq("project_id", projectId)
    .eq("is_current", true)
    .maybeSingle();
  if (currentError) throw currentError;

  const { data, error } = await admin
    .from("goals")
    .insert({
      project_id: projectId,
      title,
      is_current: !current,
      sort_order: 1,
      created_by: createdBy,
    })
    .select("id")
    .single();
  if (error) throw error;
  console.log(`  goal: "${title}"`);
  return data.id;
}

async function ensureTasks(
  projectId: string,
  goalId: string,
  createdBy: string,
  titles: string[],
) {
  const { count, error: countError } = await admin
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if (countError) throw countError;
  if ((count ?? 0) > 0) {
    console.log("  tasks already present — skipping");
    return;
  }

  const { error } = await admin.from("tasks").insert(
    titles.map((title, i) => ({
      project_id: projectId,
      goal_id: goalId,
      title,
      sort_order: i + 1,
      created_by: createdBy,
    })),
  );
  if (error) throw error;
  console.log(`  ${titles.length} tasks added`);
}

async function verifyDefaults(projectId: string, name: string) {
  const { count } = await admin
    .from("folders")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);
  const { data: note } = await admin
    .from("notes")
    .select("id")
    .eq("project_id", projectId)
    .maybeSingle();
  if ((count ?? 0) < 7 || !note) {
    throw new Error(
      `project "${name}": expected 7 trigger-created folders + a notes doc, got ${count} folders, note=${!!note}`,
    );
  }
  console.log(`  defaults verified (7 folders + notes doc)`);
}

async function main() {
  const grantId = await ensureUser(
    process.env.SEED_GRANT_EMAIL!,
    process.env.SEED_GRANT_PASSWORD!,
    "Grant",
    "associate",
    "#4A6B7A", // coastal blue
  );
  const joshId = await ensureUser(
    process.env.SEED_JOSH_EMAIL!,
    process.env.SEED_JOSH_PASSWORD!,
    "Josh",
    "principal",
    "#B8975A", // gold
  );

  // The real one.
  const sc61 = await ensureProject(
    "2151 SC 61",
    { phase: "closing", status_summary: "Wrapping up final items to close" },
    grantId,
  );
  const sc61Goal = await ensureCurrentGoal(sc61, "Getting to Closing", grantId);
  await ensureTasks(sc61, sc61Goal, grantId, [
    "Septic permits",
    "Electric application",
    "Closing attorney engaged and ready",
    "Grass cut",
    "House (status/detail TBD)",
    "Advertising to get the houses sold",
  ]);
  await verifyDefaults(sc61, "2151 SC 61");

  // Example pipeline filler — rename or delete these in the app.
  const foxfield = await ensureProject(
    "Foxfield Lot 14",
    { phase: "due_diligence", status_summary: "Example project — replace with a real one" },
    joshId,
  );
  const foxfieldGoal = await ensureCurrentGoal(
    foxfield,
    "Complete due diligence",
    joshId,
  );
  await ensureTasks(foxfield, foxfieldGoal, joshId, [
    "Order Phase I environmental",
    "Review title commitment",
    "Confirm sewer availability",
  ]);
  await verifyDefaults(foxfield, "Foxfield Lot 14");

  const sandpiper = await ensureProject(
    "Sandpiper Cottages",
    { phase: "under_construction", status_summary: "Example project — replace with a real one" },
    grantId,
  );
  const sandpiperGoal = await ensureCurrentGoal(
    sandpiper,
    "Dry-in both units",
    grantId,
  );
  await ensureTasks(sandpiper, sandpiperGoal, grantId, [
    "Schedule framing inspection",
    "Order windows & exterior doors",
    "Roofing sub confirmed",
  ]);
  await verifyDefaults(sandpiper, "Sandpiper Cottages");

  console.log("\nSeed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
