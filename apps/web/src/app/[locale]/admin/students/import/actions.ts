"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { findAuthUserByEmail } from "@/lib/auth-users";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkStudentLimit } from "@/lib/student-limit";
import { IMPORT_MAX_ROWS, validateRow, type ImportRow } from "@/lib/student-import";
import { createParentAccount } from "../../onboarding";

export type ImportRowResult = {
  line: number;
  studentName: string;
  status: "created" | "skipped";
  /** Machine-readable reasons; the client translates them. */
  notes: string[];
};

export type NewParentCredential = {
  name: string;
  email: string;
  tempPassword: string;
};

export type ImportResult =
  | { ok: true; rows: ImportRowResult[]; credentials: NewParentCredential[] }
  | { error: string };

/**
 * Creates the students from a validated CSV import.
 *
 * Students are created without a login (like "Add student"); groups are
 * matched by name; parents are matched by email to an existing parent in this
 * mosque, or get a new account with a one-time password returned to the
 * admin exactly once. Rows are independent: a bad row is skipped and
 * reported, the rest still go in.
 */
export async function importStudents(rawRows: Array<ImportRow & { line: number }>): Promise<ImportResult> {
  const ctx = await requireAdmin();
  if (!Array.isArray(rawRows) || rawRows.length === 0) return { error: "empty" };
  if (rawRows.length > IMPORT_MAX_ROWS) return { error: "too_many_rows" };

  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: groups } = await supabase
    .from("groups")
    .select("id, name")
    .eq("mosque_id", ctx.mosqueId);
  const groupByName = new Map((groups ?? []).map((g) => [g.name.trim().toLowerCase(), g.id]));

  // parent email → parent_profiles.id, filled as parents are found or created.
  const parentIdByEmail = new Map<string, string | null>();
  const credentials: NewParentCredential[] = [];
  const results: ImportRowResult[] = [];

  for (const raw of rawRows) {
    const row = validateRow(raw, Number(raw.line) || 0);
    const d = row.data;
    if (row.errors.length > 0) {
      results.push({ line: row.line, studentName: d.student_name, status: "skipped", notes: row.errors });
      continue;
    }

    const limitError = await checkStudentLimit(ctx.mosqueId);
    if (limitError) {
      results.push({ line: row.line, studentName: d.student_name, status: "skipped", notes: ["student_limit"] });
      continue;
    }

    const { data: student, error: studentErr } = await supabase
      .from("student_profiles")
      .insert({
        mosque_id: ctx.mosqueId,
        full_name: d.student_name,
        date_of_birth: d.date_of_birth || null,
        created_by: ctx.userId,
        updated_by: ctx.userId,
      })
      .select("id")
      .single();
    if (studentErr || !student) {
      results.push({ line: row.line, studentName: d.student_name, status: "skipped", notes: ["db_error"] });
      continue;
    }
    const notes: string[] = [];

    if (d.group) {
      const groupId = groupByName.get(d.group.toLowerCase());
      if (!groupId) {
        notes.push("group_not_found");
      } else {
        const { error } = await supabase.from("group_enrollments").insert({
          mosque_id: ctx.mosqueId,
          group_id: groupId,
          student_profile_id: student.id,
          created_by: ctx.userId,
          updated_by: ctx.userId,
        });
        if (error) notes.push("enroll_failed");
      }
    }

    if (d.parent_email) {
      let parentId = parentIdByEmail.get(d.parent_email);
      if (parentId === undefined) {
        parentId = await resolveParent(ctx.mosqueId, d, credentials, admin);
        parentIdByEmail.set(d.parent_email, parentId);
      }
      if (!parentId) {
        notes.push("parent_account_conflict");
      } else {
        const { error } = await supabase.from("parent_student_links").insert({
          mosque_id: ctx.mosqueId,
          parent_profile_id: parentId,
          student_profile_id: student.id,
          created_by: ctx.userId,
          updated_by: ctx.userId,
        });
        if (error && error.code !== "23505") notes.push("parent_link_failed");
      }
    }

    results.push({ line: row.line, studentName: d.student_name, status: "created", notes });
  }

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "students.imported",
    targetTable: "student_profiles",
    targetId: null,
    metadata: {
      rows: results.length,
      created: results.filter((r) => r.status === "created").length,
      parents_created: credentials.length,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true, rows: results, credentials };
}

/**
 * The parent profile for this email in the admin's mosque: an existing one,
 * or a new account. Returns null when the address belongs to someone who is
 * not a parent here — the admin has to sort that out by hand rather than the
 * import silently granting an existing account parent access.
 */
async function resolveParent(
  mosqueId: string,
  d: ImportRow,
  credentials: NewParentCredential[],
  admin: ReturnType<typeof createAdminClient>,
): Promise<string | null> {
  const found = await findAuthUserByEmail(admin, d.parent_email);
  if (found.error) return null;

  if (found.user) {
    const { data: existing } = await admin
      .from("parent_profiles")
      .select("id")
      .eq("mosque_id", mosqueId)
      .eq("profile_id", found.user.id)
      .maybeSingle();
    return existing?.id ?? null;
  }

  const form = new FormData();
  form.set("full_name", d.parent_name);
  form.set("email", d.parent_email);
  if (d.parent_phone) form.set("phone", d.parent_phone);
  if (d.parent_relation) form.set("relation", d.parent_relation);
  const created = await createParentAccount(null, form);
  if (!created.ok) return null;

  credentials.push({ name: d.parent_name, email: created.email, tempPassword: created.tempPassword });
  const { data: profile } = await admin
    .from("parent_profiles")
    .select("id")
    .eq("mosque_id", mosqueId)
    .eq("profile_id", created.userId)
    .maybeSingle();
  return profile?.id ?? null;
}
