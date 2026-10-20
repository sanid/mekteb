"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { dbActionErr, type ActionResult } from "@/lib/action-result";
import { actionError } from "@/lib/action-errors";
import { createClient } from "@/lib/supabase/server";

/**
 * Saves a student's care info (emergency contacts, allergies, medical notes,
 * photo consent). Shared by the parent and admin pages; who may write is
 * decided by RLS on `student_care_info` (the student's parents and admins).
 */
export async function saveCareInfo(studentId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("student_profiles")
    .select("mosque_id")
    .eq("id", studentId)
    .maybeSingle();
  if (!student) return await actionError("student_not_found");

  const contacts = [0, 1, 2]
    .map((i) => ({
      name: String(formData.get(`contact_name_${i}`) ?? "").trim().slice(0, 100),
      relation: String(formData.get(`contact_relation_${i}`) ?? "").trim().slice(0, 50),
      phone: String(formData.get(`contact_phone_${i}`) ?? "").trim().slice(0, 40),
    }))
    .filter((c) => c.name || c.phone);
  const consentRaw = String(formData.get("photo_consent") ?? "");
  const photo_consent = consentRaw === "yes" ? true : consentRaw === "no" ? false : null;

  const { error } = await supabase.from("student_care_info").upsert(
    {
      mosque_id: student.mosque_id,
      student_profile_id: studentId,
      emergency_contacts: contacts,
      allergies: String(formData.get("allergies") ?? "").trim().slice(0, 500) || null,
      medical_notes: String(formData.get("medical_notes") ?? "").trim().slice(0, 1000) || null,
      photo_consent,
      updated_by: user.userId,
    },
    { onConflict: "student_profile_id" },
  );
  if (error) return await dbActionErr(error.message, "saveCareInfo");

  // The audit entry records that care info changed, never its content.
  await writeAuditLog({
    mosqueId: student.mosque_id,
    actorUserId: user.userId,
    action: "student.care_info_saved",
    targetTable: "student_care_info",
    targetId: studentId,
    metadata: { photo_consent, contacts: contacts.length },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}
