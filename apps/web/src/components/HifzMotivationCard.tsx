import { getTranslations } from "next-intl/server";
import { Award, Flame, RotateCcw } from "lucide-react";

import { ActionForm } from "@/components/ActionForm";
import { Link } from "@/i18n/routing";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { loadHifzMotivation } from "@/lib/hifz-data";
import { logPracticeToday, markAyahRevised } from "@/lib/hifz-actions";

/**
 * Practice streak, badges and today's revision for one student. `asStudent`
 * adds the "I practised today" button and the due bookmarks (bookmarks are
 * private to the student, so parents see streak and badges only).
 */
export async function HifzMotivationCard({
  studentProfileId,
  asStudent,
  quranBasePath,
}: {
  studentProfileId: string;
  asStudent: boolean;
  quranBasePath?: string;
}) {
  const t = await getTranslations("Quran");
  const { streak, practisedToday, badges, revision, dueReviews: due } = await loadHifzMotivation(
    await createClient(),
    studentProfileId,
    { withReviews: asStudent },
  );
  const { current, longest } = streak;

  return (
    <section className="space-y-3 rounded-xl border border-card-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-full ${current > 0 ? "bg-warning-subtle text-warning-fg" : "bg-surface text-muted"}`}>
            <Flame className="h-5 w-5" />
          </span>
          <div>
            <div className="text-lg font-semibold tabular-nums">{t("streakDays", { count: current })}</div>
            <div className="text-xs text-muted">{t("streakLongest", { count: longest })}</div>
          </div>
        </div>
        {asStudent ? (
          practisedToday ? (
            <span className="rounded-full bg-success-subtle px-3 py-1 text-xs font-semibold text-success-fg">{t("practisedToday")}</span>
          ) : (
            <ActionForm action={logPracticeToday} successMessage={t("practiceLogged")}>
              <button type="submit" className={buttonVariants({ size: "sm" })}>{t("logPractice")}</button>
            </ActionForm>
          )
        ) : null}
      </div>

      {badges.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <span key={b} className="inline-flex items-center gap-1 rounded-full bg-accent-subtle px-2.5 py-0.5 text-xs font-medium text-accent">
              <Award className="h-3 w-3" />
              {t(`badge_${b}`)}
            </span>
          ))}
        </div>
      ) : null}

      {asStudent && (revision || (due ?? []).length > 0) ? (
        <div className="space-y-2 border-t border-card-border pt-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <RotateCcw className="h-4 w-4 text-muted" />
            {t("reviseToday")}
          </div>
          {revision ? <p className="text-sm text-muted">{t("revisePages", { from: revision.from, to: revision.to })}</p> : null}
          {(due ?? []).length > 0 ? (
            <ul className="space-y-1.5">
              {(due ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link href={`${quranBasePath}/${a.surah_number}#ayah-${a.ayah_number}`} className="text-accent hover:underline">
                    {a.surah_name} {a.surah_number}:{a.ayah_number}
                  </Link>
                  <ActionForm action={markAyahRevised.bind(null, a.id)} successMessage={t("revisedSaved")}>
                    <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("markRevised")}</button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
