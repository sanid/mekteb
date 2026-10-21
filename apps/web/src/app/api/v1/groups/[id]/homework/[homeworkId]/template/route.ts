import { NextRequest } from "next/server";

import { serviceResponse } from "@/app/api/v1/helpers/service";
import { requireGroupStaff } from "@/app/api/v1/helpers/teacher-group";
import { saveHomeworkAsTemplateCore } from "@/lib/homework-rubrics";

/** Saves this homework (title, text, lesson, rubric) as a reusable template. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; homeworkId: string }> },
) {
  const { id: groupId, homeworkId } = await params;
  const guard = await requireGroupStaff(request, groupId);
  if (!guard.ok) return guard.response;
  return serviceResponse(await saveHomeworkAsTemplateCore(guard.ctx.supabase, guard.ctx, groupId, homeworkId), { status: 201 });
}
