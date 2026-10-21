"use server";

import { getTranslations } from "next-intl/server";

import { studentLimitReached } from "@/lib/student-limit-data";

// Returns a translated error string if the mosque has hit its plan's student limit,
// or null if adding another student is allowed.
export async function checkStudentLimit(mosqueId: string): Promise<string | null> {
  if (!(await studentLimitReached(mosqueId))) return null;
  const t = await getTranslations("Admin");
  return t("studentLimitReached");
}
