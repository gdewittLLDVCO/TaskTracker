/** Deal lifecycle phases. DB stores the slug; labels live only here so renames are one-line. */
export const PHASES = [
  { value: "prospect", label: "Prospect" },
  { value: "due_diligence", label: "Due Diligence" },
  { value: "entitlement_permitting", label: "Entitlement / Permitting" },
  { value: "under_construction", label: "Under Construction" },
  { value: "marketing_sales", label: "Marketing / Sales" },
  { value: "closing", label: "Closing" },
  { value: "closed", label: "Closed" },
] as const;

export type Phase = (typeof PHASES)[number]["value"];

export const phaseLabel = (value: string) =>
  PHASES.find((p) => p.value === value)?.label ?? value;

export const TASK_STATUSES = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number]["value"];

/** Informational — the DB trigger `seed_project_defaults()` owns folder creation. */
export const DEFAULT_FOLDERS = [
  "Contracts",
  "Permits",
  "Surveys & Site",
  "Financials",
  "Photos",
  "Marketing",
  "Closing",
] as const;

export const MAX_RECORDING_SECONDS = 300;

/** OpenAI speech-to-text model. `gpt-4o-mini-transcribe` is a cheaper drop-in — see docs/OPERATIONS.md. */
export const TRANSCRIPTION_MODEL = "whisper-1";
