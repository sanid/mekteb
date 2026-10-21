import { NextRequest } from "next/server";
import { z } from "zod";

import { createSupabaseForUser, requireApiMember } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { setLessonCompletedCore } from "@/lib/curriculum-progress";

const putSchema = z.object({ completed: z.boolean() });

/**
 * Marks a lesson completed (or not) for a student. Teachers of the
 * student's groups and admins may (RLS); anyone else gets permission_denied.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; lessonId: string }> },
) {
  const member = await requireApiMember(request);
  if (!member) return unauthorized();
  const { id: studentId, lessonId } = await params;

  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;

  return serviceResponse(
    await setLessonCompletedCore(createSupabaseForUser(request), member.userId, studentId, lessonId, parsed.data.completed),
  );
}
