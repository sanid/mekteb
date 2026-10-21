import { NextRequest } from "next/server";
import { z } from "zod";

import {
  createSupabaseForUser,
  requireApiAdmin,
  requireApiMember,
  requireApiParent,
} from "@/app/api/v1/helpers/api-auth";
import { notFound, ok, unauthorized } from "@/app/api/v1/helpers/response";
import { serviceResponse } from "@/app/api/v1/helpers/service";
import { parseJson } from "@/app/api/v1/helpers/validate";
import { getCareInfo, saveCareInfoCore } from "@/lib/care-info-data";

type Params = { params: Promise<{ id: string }> };

/** Admins, and parents linked to the student, may edit. Teachers read. */
async function canEdit(request: NextRequest, studentId: string): Promise<boolean> {
  if (await requireApiAdmin(request)) return true;
  const parent = await requireApiParent(request);
  if (!parent) return false;
  const { data } = await createSupabaseForUser(request)
    .from("parent_student_links")
    .select("id")
    .eq("parent_profile_id", parent.parentProfileId)
    .eq("student_profile_id", studentId)
    .maybeSingle();
  return Boolean(data);
}

/**
 * A student's emergency contacts, allergies, medical notes and photo
 * consent. Visible to the student's parents, teachers and admins (RLS);
 * `info` is null until someone has filled it in.
 */
export async function GET(request: NextRequest, { params }: Params) {
  if (!(await requireApiMember(request))) return unauthorized();
  const { id: studentId } = await params;
  const supabase = createSupabaseForUser(request);

  const { data: student } = await supabase.from("student_profiles").select("id").eq("id", studentId).maybeSingle();
  if (!student) return notFound("Student not found");

  const [info, editable] = await Promise.all([getCareInfo(supabase, studentId), canEdit(request, studentId)]);
  return ok({ info, canEdit: editable });
}

const putSchema = z.object({
  emergency_contacts: z
    .array(z.object({ name: z.string().nullable().optional(), relation: z.string().nullable().optional(), phone: z.string().nullable().optional() }))
    .max(3)
    .default([]),
  allergies: z.string().nullable().optional(),
  medical_notes: z.string().nullable().optional(),
  photo_consent: z.boolean().nullable().default(null),
});

export async function PUT(request: NextRequest, { params }: Params) {
  const user = await requireApiMember(request);
  if (!user) return unauthorized();
  const { id: studentId } = await params;

  const parsed = await parseJson(request, putSchema);
  if (!parsed.ok) return parsed.response;

  return serviceResponse(await saveCareInfoCore(createSupabaseForUser(request), user.userId, studentId, parsed.data));
}
