import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiParent } from "@/app/api/v1/helpers/api-auth";
import { requireApiPlugin } from "@/app/api/v1/helpers/plugins";
import { forbidden, okNoStore, unauthorized } from "@/app/api/v1/helpers/response";
import { loadHifzMotivation } from "@/lib/hifz-data";

/**
 * A child's practice streak, badges and revision slice. Bookmarks are
 * private to the student, so `dueReviews` is always empty here.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireApiParent(request);
  if (!ctx) return unauthorized();
  const gate = await requireApiPlugin(request, ctx.mosqueId, "quran_hifz");
  if (gate) return gate;
  const { id: studentId } = await params;
  const supabase = createSupabaseForUser(request);

  const { data: link } = await supabase
    .from("parent_student_links")
    .select("id")
    .eq("parent_profile_id", ctx.parentProfileId)
    .eq("student_profile_id", studentId)
    .maybeSingle();
  if (!link) return forbidden("Not authorized for this student");

  return okNoStore(await loadHifzMotivation(supabase, studentId, { withReviews: false }));
}
