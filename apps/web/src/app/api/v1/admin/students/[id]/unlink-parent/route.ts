import { NextRequest } from "next/server";

import {
  requireApiAdmin,
  createSupabaseForUser,
} from "@/app/api/v1/helpers/api-auth";
import { ok, err, dbErr, notFound, unauthorized } from "@/app/api/v1/helpers/response";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const ctx = await requireApiAdmin(request);
  if (!ctx) return unauthorized();

  const { id: studentId } = await params;

  let body: { link_id?: string };
  try {
    body = await request.json();
  } catch {
    return err("Invalid JSON body");
  }

  const linkId = (body.link_id ?? "").trim();
  if (!linkId) return err("link_id is required.");

  // The link must belong to the student in the URL — not just to the mosque —
  // and "unlinked" is only reported when a row was actually removed.
  const supabase = await createSupabaseForUser(request);
  const { data, error } = await supabase
    .from("parent_student_links")
    .delete()
    .eq("id", linkId)
    .eq("student_profile_id", studentId)
    .eq("mosque_id", ctx.mosqueId)
    .select("id");
  if (error) return dbErr(error.message);
  if (!data || data.length === 0) return notFound("Link not found for this student.");

  return ok({ unlinked: true });
}
