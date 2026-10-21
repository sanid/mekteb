import { NextRequest } from "next/server";
import { z } from "zod";

import {
  createSupabaseAdmin,
  createSupabaseForUser,
  requireApiTeacher,
} from "@/app/api/v1/helpers/api-auth";
import { forbidden, ok, unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { isTeacherOfGroup } from "@/app/api/v1/helpers/teacher-group";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { handOverGroupCore, loadSubstitutionPanel } from "@/lib/substitutions";

type Params = { params: Promise<{ id: string }> };

/**
 * The "hand over this group" panel: current and upcoming substitutes, and
 * the colleagues it could go to. `canHandOver` is false for a substitute.
 */
export async function GET(request: NextRequest, { params }: Params) {
  const ctx = await requireApiTeacher(request);
  if (!ctx) return unauthorized();
  const { id: groupId } = await params;

  if (!(await isTeacherOfGroup(createSupabaseForUser(request), ctx.teacherProfileId, groupId))) {
    return forbidden("Not authorized for this group");
  }
  return ok(await loadSubstitutionPanel(createSupabaseAdmin(), ctx, groupId));
}

const postSchema = z.object({
  teacher_profile_id: z.string().trim().default(""),
  from: z.string().trim().default(""),
  until: z.string().trim().default(""),
  note: z.string().nullable().optional(),
});

/** Hands the group to a colleague for a date range (regular teachers only). */
export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await requireApiTeacher(request);
  if (!ctx) return unauthorized();
  const { id: groupId } = await params;

  const parsed = await parseJson(request, postSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  return serviceResponse(
    await handOverGroupCore(createSupabaseAdmin(), ctx, groupId, {
      substituteId: body.teacher_profile_id,
      from: body.from,
      until: body.until,
      note: body.note ?? null,
    }),
    { status: 201 },
  );
}
