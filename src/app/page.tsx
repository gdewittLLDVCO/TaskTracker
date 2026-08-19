import { APP_NAME } from "@/lib/config";

// Phase 0 placeholder — replaced by the dashboard in Phase 3.
export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="rounded-xl bg-card p-10 text-center shadow-card">
        <p className="font-serif text-xl font-bold uppercase tracking-[2.5px] text-primary">
          Longleaf
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{APP_NAME}</p>
        <p className="mt-6 text-sm text-muted-foreground">
          Scaffold is up. Supabase wiring is next.
        </p>
      </div>
    </main>
  );
}
