import { NextRequest } from "next/server";

import { createSupabaseForUser, requireApiAdmin, requireApiTeacher } from "@/app/api/v1/helpers/api-auth";
import { unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { deleteHomeworkTemplateCore } from "@/lib/homework-rubrics";

/** Deletes a template. Only its author or an admin may (RLS). */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!((await requireApiTeacher(request)) ?? (await requireApiAdmin(request)))) return unauthorized();
  const { id } = await params;
  return serviceResponse(await deleteHomeworkTemplateCore(createSupabaseForUser(request), id));
}
