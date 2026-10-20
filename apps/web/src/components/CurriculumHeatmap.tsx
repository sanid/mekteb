import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/routing";
import { ActionForm } from "@/components/ActionForm";
import { cn } from "@/lib/utils";
import { setLessonCompleted } from "@/lib/curriculum-actions";
import type { CurriculumGrid } from "@/lib/curriculum-progress";

/**
 * Students × lessons of one topic. Cells are green when completed, amber when
 * the group has homework on the lesson, grey otherwise. With `editable`,
 * clicking a cell ticks the lesson on or off for that student. Scrolls
 * horizontally inside its own box on narrow screens.
 */
export async function CurriculumHeatmap({
  grid,
  students,
  topicHref,
  editable,
}: {
  grid: CurriculumGrid;
  students: { id: string; name: string }[];
  /** Link for a topic chip, e.g. `/teacher/groups/x?tab=curriculum&topic=` + id. */
  topicHref: (topicId: string) => string;
  editable: boolean;
}) {
  const t = await getTranslations("Teacher");

  return (
    <section className="space-y-3">
      {grid.topics.length > 1 ? (
        <div className="flex flex-wrap gap-1.5">
          {grid.topics.map((tp) => (
            <Link
              key={tp.id}
              href={topicHref(tp.id)}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                tp.id === grid.topicId ? "border-accent bg-accent-subtle text-accent" : "border-card-border hover:border-accent/40",
              )}
            >
              {tp.title}
            </Link>
          ))}
        </div>
      ) : null}

      {grid.lessons.length === 0 || students.length === 0 ? (
        <p className="text-sm text-muted">{t("curriculumEmpty")}</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-card-border bg-card">
            <table className="text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-muted">{t("curriculumStudent")}</th>
                  {grid.lessons.map((l, i) => (
                    <th key={l.id} title={l.title} className="px-1 py-2 text-center font-medium text-muted">
                      <span className="block w-7 truncate tabular-nums">{i + 1}</span>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-medium text-muted">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {students.map((s) => {
                  const done = grid.lessons.filter((l) => grid.completed.has(`${s.id}:${l.id}`)).length;
                  return (
                    <tr key={s.id}>
                      <th scope="row" className="sticky left-0 z-10 max-w-40 truncate bg-card px-3 py-1.5 text-left font-medium">{s.name}</th>
                      {grid.lessons.map((l) => {
                        const isDone = grid.completed.has(`${s.id}:${l.id}`);
                        const started = grid.inProgress.has(l.id);
                        const cls = cn(
                          "block h-7 w-7 rounded-md transition-opacity",
                          isDone ? "bg-success" : started ? "bg-warning/50" : "bg-card-border",
                          editable && "hover:opacity-70",
                        );
                        const label = `${s.name} · ${l.title}: ${isDone ? t("curriculumDone") : started ? t("curriculumStarted") : t("curriculumNotStarted")}`;
                        return (
                          <td key={l.id} className="px-1 py-1.5">
                            {editable ? (
                              <ActionForm action={setLessonCompleted.bind(null, s.id, l.id, !isDone)} successMessage={t("curriculumSaved")}>
                                <button type="submit" title={label} aria-label={label} className={cls} />
                              </ActionForm>
                            ) : (
                              <span title={label} aria-label={label} className={cls} />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-1.5 text-right tabular-nums text-muted">
                        {Math.round((done / grid.lessons.length) * 100)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ol className="grid grid-cols-1 gap-x-6 gap-y-0.5 text-xs text-muted sm:grid-cols-2">
            {grid.lessons.map((l, i) => (
              <li key={l.id} className="truncate"><span className="tabular-nums">{i + 1}.</span> {l.title}</li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-success" />{t("curriculumDone")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-warning/50" />{t("curriculumStarted")}</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-card-border" />{t("curriculumNotStarted")}</span>
            {editable ? <span>{t("curriculumEditHint")}</span> : null}
          </div>
        </>
      )}
    </section>
  );
}
