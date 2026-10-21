import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiStudent } from "@/app/api/v1/helpers/api-auth";
import { requireApiPlugin } from "@/app/api/v1/helpers/plugins";
import { okNoStore, unauthorized } from "@/app/api/v1/helpers/response";
import { loadHifzMotivation } from "@/lib/hifz-data";

/**
 * The student's practice streak, earned badges, today's revision pages and
 * bookmarked ayahs due for review. Badge keys are stable identifiers
 * (`firstPage`, `juz1`, `streak7`, …) labelled by the `Quran.badge_*` strings.
 */
export async function GET(request: NextRequest) {
  const ctx = await requireApiStudent(request);
  if (!ctx) return unauthorized();
  const gate = await requireApiPlugin(request, ctx.mosqueId, "quran_hifz");
  if (gate) return gate;
  return okNoStore(await loadHifzMotivation(createSupabaseForUser(request), ctx.studentProfileId, { withReviews: true }));
}
