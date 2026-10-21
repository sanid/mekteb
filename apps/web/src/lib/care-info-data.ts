import type { SupabaseClient } from "@supabase/supabase-js";

import { writeAuditLog } from "@/lib/audit";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

export type EmergencyContact = { name: string; relation: string; phone: string };

export type CareInfo = {
  emergency_contacts: EmergencyContact[];
  allergies: string | null;
  medical_notes: string | null;
  photo_consent: boolean | null;
  photo_consent_set_at: string | null;
};

export async function getCareInfo(
  supabase: SupabaseClient<Database>,
  studentId: string,
): Promise<CareInfo | null> {
  const { data } = await supabase
    .from("student_care_info")
    .select("emergency_contacts, allergies, medical_notes, photo_consent, photo_consent_set_at")
    .eq("student_profile_id", studentId)
    .maybeSingle();
  if (!data) return null;
  return { ...data, emergency_contacts: (data.emergency_contacts as EmergencyContact[] | null) ?? [] };
}

/**
 * Health flags for the attendance list: student id → "Allergies: … · notes".
 * Only students with allergies or medical notes appear.
 */
export async function careFlagsFor(
  supabase: SupabaseClient<Database>,
  studentIds: string[],
): Promise<Record<string, string>> {
  if (studentIds.length === 0) return {};
  const { data } = await supabase
    .from("student_care_info")
    .select("student_profile_id, allergies, medical_notes")
    .in("student_profile_id", studentIds);
  const flags: Record<string, string> = {};
  for (const r of data ?? []) {
    const text = [r.allergies, r.medical_notes].filter(Boolean).join(" · ");
    if (text) flags[r.student_profile_id] = text;
  }
  return flags;
}

export type CareInfoInput = {
  emergency_contacts: { name?: string | null; relation?: string | null; phone?: string | null }[];
  allergies?: string | null;
  medical_notes?: string | null;
  /** `true` / `false`, or `null` for "not answered yet". */
  photo_consent: boolean | null;
};

/** Trims and caps the input to what the table accepts; at most three contacts. */
export function normaliseCareInfo(input: CareInfoInput) {
  const contacts = (input.emergency_contacts ?? [])
    .slice(0, 3)
    .map((c) => ({
      name: (c.name ?? "").trim().slice(0, 100),
      relation: (c.relation ?? "").trim().slice(0, 50),
      phone: (c.phone ?? "").trim().slice(0, 40),
    }))
    .filter((c) => c.name || c.phone);
  return {
    emergency_contacts: contacts,
    allergies: (input.allergies ?? "").trim().slice(0, 500) || null,
    medical_notes: (input.medical_notes ?? "").trim().slice(0, 1000) || null,
    photo_consent: input.photo_consent,
  };
}

/**
 * Saves a student's care info. Who may write is decided by RLS on
 * `student_care_info` (the student's parents and admins). The audit entry
 * records that care info changed, never its content.
 */
export async function saveCareInfoCore(
  supabase: SupabaseClient<Database>,
  userId: string,
  studentId: string,
  input: CareInfoInput,
): Promise<ServiceResult> {
  const { data: student } = await supabase
    .from("student_profiles")
    .select("mosque_id")
    .eq("id", studentId)
    .maybeSingle();
  if (!student) return fail("student_not_found");

  const info = normaliseCareInfo(input);
  const { error } = await supabase.from("student_care_info").upsert(
    { mosque_id: student.mosque_id, student_profile_id: studentId, ...info, updated_by: userId },
    { onConflict: "student_profile_id" },
  );
  if (error) return failDb(error.message);

  await writeAuditLog({
    mosqueId: student.mosque_id,
    actorUserId: userId,
    action: "student.care_info_saved",
    targetTable: "student_care_info",
    targetId: studentId,
    metadata: { photo_consent: info.photo_consent, contacts: info.emergency_contacts.length },
  });
  return succeed();
}
