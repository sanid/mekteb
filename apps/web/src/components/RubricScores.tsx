import { cn } from "@/lib/utils";

const LEVEL_CLASS: Record<number, string> = {
  1: "bg-warning-subtle text-warning-fg",
  2: "bg-info-subtle text-info-fg",
  3: "bg-success-subtle text-success-fg",
};

/** A teacher's rubric scores for one homework, as read-only chips. */
export function RubricScores({
  rubric,
  scores,
  comment,
  levelLabels,
}: {
  rubric: string[];
  scores: number[];
  comment: string | null;
  /** Labels for levels 1, 2, 3. */
  levelLabels: [string, string, string];
}) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1.5">
        {rubric.map((criterion, i) => {
          const level = scores[i] ?? 0;
          return (
            <span key={i} className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", LEVEL_CLASS[level] ?? "bg-card-border text-muted")}>
              {criterion}: {levelLabels[level - 1] ?? "—"}
            </span>
          );
        })}
      </div>
      {comment ? <p className="text-xs italic text-muted">{comment}</p> : null}
    </div>
  );
}
