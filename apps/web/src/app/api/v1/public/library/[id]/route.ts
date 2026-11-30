import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { dbErr, notFound } from "@/app/api/v1/helpers/response";
import { parseQuery } from "@/app/api/v1/helpers/validate";
import { routing } from "@/i18n/routing";
import { getPublicLibraryLesson, PUBLIC_CACHE } from "@/lib/public-curriculum";

const querySchema = z.object({
  locale: z.enum(routing.locales).optional(),
});

/**
 * One Ilmihal lesson for readers without an account. `id` is the lesson's
 * source key (e.g. `ilmihal:abdest`). Same body format as
 * GET /student/lessons/{id}; images point at /lessons/ilmihal/ on this host.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const parsed = parseQuery(request, querySchema);
  if (!parsed.ok) return parsed.response;
  const locale = parsed.data.locale ?? "de";

  let lesson;
  try {
    lesson = await getPublicLibraryLesson(decodeURIComponent(id), locale);
  } catch (e) {
    return dbErr(e instanceof Error ? e.message : undefined, 500);
  }
  if (!lesson) return notFound("Lesson not found.");

  return NextResponse.json({ ok: true, data: lesson }, { headers: { "Cache-Control": PUBLIC_CACHE } });
}
