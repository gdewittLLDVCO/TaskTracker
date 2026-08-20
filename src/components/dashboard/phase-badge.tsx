import { phaseLabel, type Phase } from "@/lib/constants";

const PHASE_DOT: Record<Phase, string> = {
  prospect: "#8A8378",
  due_diligence: "#4A6B7A",
  entitlement_permitting: "#8A6F3C",
  under_construction: "#B8975A",
  marketing_sales: "#7A8C73",
  closing: "#55684D",
  closed: "#3A3632",
};

export function PhaseBadge({ phase }: { phase: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: PHASE_DOT[phase as Phase] ?? "#8A8378" }}
      />
      {phaseLabel(phase)}
    </span>
  );
}
