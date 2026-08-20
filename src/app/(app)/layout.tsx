import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/app-header";

// Belt-and-suspenders with src/proxy.ts: the proxy redirects unauthenticated
// requests, and this layout re-checks so a proxy matcher gap can't leak data.
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader profile={profile} />
      <div className="flex flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
        {children}
      </div>
    </div>
  );
}
