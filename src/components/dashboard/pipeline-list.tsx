import { PHASES } from "@/lib/constants";
import {
  ProjectCard,
  type ProjectCardData,
} from "@/components/dashboard/project-card";

export function PipelineList({ cards }: { cards: ProjectCardData[] }) {
  return (
    <div className="space-y-6">
      {PHASES.map((phase) => {
        const inPhase = cards.filter((c) => c.project.phase === phase.value);
        if (inPhase.length === 0) return null;
        return (
          <section key={phase.value}>
            <h2 className="mb-2 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {phase.label}
            </h2>
            <div className="space-y-3">
              {inPhase.map((card) => (
                <ProjectCard key={card.project.id} data={card} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
