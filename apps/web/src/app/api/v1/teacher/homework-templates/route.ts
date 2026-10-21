import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin, requireApiTeacher } from "@/app/api/v1/helpers/api-auth";
import { ok, unauthorized } from "@/app/api/v1/helpers/response";
import { listHomeworkTemplates } from "@/lib/homework-rubrics";

/**
 * The mosque's homework templates (shared between its teachers), by title.
 * Starting new homework from one copies title, text, lesson and rubric.
 */
export async function GET(request: NextRequest) {
  const ctx = (await requireApiTeacher(request)) ?? (await requireApiAdmin(request));
  if (!ctx) return unauthorized();
  return ok(await listHomeworkTemplates(createSupabaseForUser(request), ctx.mosqueId));
}
