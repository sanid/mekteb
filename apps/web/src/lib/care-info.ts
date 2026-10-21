"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { saveCareInfoCore } from "@/lib/care-info-data";
import { serviceActionError } from "@/lib/service-action";
import { createClient } from "@/lib/supabase/server";

/**
 * Saves a student's care info (emergency contacts, allergies, medical notes,
 * photo consent). Shared by the parent and admin pages; who may write is
 * decided by RLS on `student_care_info` (the student's parents and admins).
 */
export async function saveCareInfo(studentId: string, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const consentRaw = String(formData.get("photo_consent") ?? "");
  const result = await saveCareInfoCore(await createClient(), user.userId, studentId, {
    emergency_contacts: [0, 1, 2].map((i) => ({
      name: String(formData.get(`contact_name_${i}`) ?? ""),
      relation: String(formData.get(`contact_relation_${i}`) ?? ""),
      phone: String(formData.get(`contact_phone_${i}`) ?? ""),
    })),
    allergies: String(formData.get("allergies") ?? ""),
    medical_notes: String(formData.get("medical_notes") ?? ""),
    photo_consent: consentRaw === "yes" ? true : consentRaw === "no" ? false : null,
  });
  const failure = await serviceActionError(result, "saveCareInfo");
  if (failure) return failure;
  revalidatePath("/", "layout");
  return { ok: true };
}
