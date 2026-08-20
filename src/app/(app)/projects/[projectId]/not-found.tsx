import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ProjectNotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="text-center">
        <p className="font-serif text-lg text-primary">Project not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been deleted, or the link is wrong.
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/">Back to projects</Link>
        </Button>
      </div>
    </main>
  );
}
