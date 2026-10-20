import type { SupabaseClient } from "@supabase/supabase-js";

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
