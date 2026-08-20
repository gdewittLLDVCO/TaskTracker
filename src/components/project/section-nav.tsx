"use client";

import { useScrollSpy } from "@/hooks/use-scroll-spy";

const SECTIONS = [
  { id: "checklist", label: "Checklist" },
  { id: "notes", label: "Notes" },
  { id: "files", label: "Files" },
  { id: "voice", label: "Voice" },
];

const SECTION_IDS = SECTIONS.map((s) => s.id);

export function SectionNav() {
  const active = useScrollSpy(SECTION_IDS);

  return (
    <nav className="sticky top-14 z-30 -mx-4 mt-4 border-b border-border bg-background/90 px-4 backdrop-blur">
      <div className="flex gap-1 overflow-x-auto py-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById(s.id)
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className={`rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
              active === s.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            {s.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
