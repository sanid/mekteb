import type { SupabaseClient } from "@supabase/supabase-js";

import { earnedBadges, nextReviewOn, practiceStreaks, revisionPages, type BadgeKey } from "@/lib/hifz-motivation";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

/**
 * Data for the hifz motivation card (streak, badges, today's revision),
 * shared by the web card and `/api/v1`. The maths lives in
 * `hifz-motivation.ts` as pure functions; this module only loads and writes.
 */

type Client = SupabaseClient<Database>;

/** Today and the start of the window streaks are computed over (~13 months). */
export function practiceWindow(now = Date.now()): { today: string; since: string } {
  return {
    today: new Date(now).toISOString().slice(0, 10),
    since: new Date(now - 400 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  };
}

export type HifzMotivation = {
  streak: { current: number; longest: number };
  practisedToday: boolean;
  pagesMemorized: number;
  badges: BadgeKey[];
  /** Today's slice of memorised pages to go over, if any are memorised. */
  revision: { from: number; to: number } | null;
  /** Bookmarked ayahs due for review — the student's own view only. */
  dueReviews: { id: string; surah_number: number; ayah_number: number; surah_name: string }[];
};

export async function loadHifzMotivation(
  supabase: Client,
  studentProfileId: string,
  options: { withReviews: boolean },
): Promise<HifzMotivation> {
  const { today, since } = practiceWindow();
  const [{ data: log }, { data: hifz }, { data: due }] = await Promise.all([
    supabase.from("quran_practice_log").select("practiced_on").eq("student_profile_id", studentProfileId).gte("practiced_on", since),
    supabase.from("hifz_progress").select("pages_memorized").eq("student_profile_id", studentProfileId),
    options.withReviews
      ? supabase
          .from("quran_saved_ayahs")
          .select("id, surah_number, ayah_number, surah_name")
          .lte("next_review_on", today)
          .order("next_review_on")
          .limit(5)
      : Promise.resolve({ data: [] as HifzMotivation["dueReviews"] }),
  ]);

  const days = (log ?? []).map((l) => l.practiced_on);
  const streak = practiceStreaks(days, today);
  const pagesMemorized = Math.max(0, ...(hifz ?? []).map((h) => h.pages_memorized));
  return {
    streak,
    practisedToday: days.includes(today),
    pagesMemorized,
    badges: earnedBadges(pagesMemorized, streak.longest),
    revision: revisionPages(pagesMemorized, today),
    dueReviews: due ?? [],
  };
}

type StudentCtx = { userId: string; mosqueId: string; studentProfileId: string };

/** "I practised today" — idempotent, one entry per day. */
export async function logPracticeCore(supabase: Client, ctx: StudentCtx, source: "manual" | "review" = "manual"): Promise<ServiceResult> {
  const { error } = await supabase
    .from("quran_practice_log")
    .upsert(
      { mosque_id: ctx.mosqueId, student_profile_id: ctx.studentProfileId, source, created_by: ctx.userId },
      { onConflict: "student_profile_id,practiced_on", ignoreDuplicates: true },
    );
  if (error) return failDb(error.message);
  return succeed();
}

/** Marks a saved ayah as revised: schedules the next review and counts as practice. */
export async function markAyahRevisedCore(
  supabase: Client,
  ctx: StudentCtx,
  savedAyahId: string,
  today = new Date().toISOString().slice(0, 10),
): Promise<ServiceResult<{ nextReviewOn: string }>> {
  const { data: ayah } = await supabase
    .from("quran_saved_ayahs")
    .select("review_count")
    .eq("id", savedAyahId)
    .maybeSingle();
  if (!ayah) return fail("not_allowed");

  const next = nextReviewOn(ayah.review_count + 1, today);
  const { error } = await supabase
    .from("quran_saved_ayahs")
    .update({ review_count: ayah.review_count + 1, next_review_on: next })
    .eq("id", savedAyahId);
  if (error) return failDb(error.message);

  await logPracticeCore(supabase, ctx, "review");
  return succeed({ nextReviewOn: next });
}
