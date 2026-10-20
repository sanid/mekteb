import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";

import { requireAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";

/** Supabase caps a select at 1000 rows; exports page through everything. */
const PAGE = 1000;

async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

const DATASETS = ["students", "attendance", "homework", "exams"] as const;
type Dataset = (typeof DATASETS)[number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Spreadsheet exports for admins: one CSV per dataset, UTF-8 with BOM so
 * Excel opens it directly. Dates stay ISO (YYYY-MM-DD) so spreadsheets sort
 * and filter them as dates in any locale. Reads through the admin's own
 * session, so RLS scopes everything to their mosque.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset } = await params;
  if (!(DATASETS as readonly string[]).includes(dataset)) return new NextResponse("Not found", { status: 404 });
  const ctx = await requireAdmin();
  const supabase = await createClient();
  const t = await getTranslations("Admin");
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");

  let rows: unknown[][];
  switch (dataset as Dataset) {
    case "students": {
      const data = await fetchAll((a, b) =>
        supabase
          .from("student_profiles")
          .select("full_name, username, date_of_birth, created_at, group_enrollments(is_active, groups(name)), parent_student_links(parent_profiles(relation, profiles(full_name, phone)))")
          .eq("mosque_id", ctx.mosqueId)
          .order("full_name")
          .range(a, b),
      );
      rows = [
        [t("csvName"), t("csvUsername"), t("csvDateOfBirth"), t("csvGroups"), t("csvParents"), t("csvPhones"), t("csvCreated")],
        ...data.map((s) => {
          const groups = (s.group_enrollments as { is_active: boolean; groups: { name: string } | null }[] | null) ?? [];
          const parents = ((s.parent_student_links as { parent_profiles: { relation: string | null; profiles: { full_name: string | null; phone: string | null } | null } | null }[] | null) ?? [])
            .map((l) => l.parent_profiles)
            .filter((p): p is NonNullable<typeof p> => p !== null);
          return [
            s.full_name,
            s.username ?? "",
            s.date_of_birth ?? "",
            groups.filter((g) => g.is_active).map((g) => g.groups?.name).filter(Boolean).join(", "),
            parents.map((p) => p.profiles?.full_name ?? "").filter(Boolean).join(", "),
            parents.map((p) => p.profiles?.phone ?? "").filter(Boolean).join(", "),
            s.created_at.slice(0, 10),
          ];
        }),
      ];
      break;
    }
    case "attendance": {
      const data = await fetchAll((a, b) => {
        let q = supabase
          .from("attendance_records")
          .select("status, note, student_profiles(full_name), attendance_sessions!inner(session_date, groups(name))")
          .eq("mosque_id", ctx.mosqueId);
        if (from && ISO_DATE.test(from)) q = q.gte("attendance_sessions.session_date", from);
        if (to && ISO_DATE.test(to)) q = q.lte("attendance_sessions.session_date", to);
        return q.order("created_at", { ascending: false }).range(a, b);
      });
      rows = [
        [t("csvDate"), t("csvGroup"), t("csvStudent"), t("csvStatus"), t("csvNote")],
        ...data
          .map((r) => {
            const session = r.attendance_sessions as { session_date: string; groups: { name: string } | null } | null;
            return [
              session?.session_date ?? "",
              session?.groups?.name ?? "",
              (r.student_profiles as { full_name: string } | null)?.full_name ?? "",
              t(r.status),
              r.note ?? "",
            ];
          })
          .sort((x, y) => String(y[0]).localeCompare(String(x[0]))),
      ];
      break;
    }
    case "homework": {
      const data = await fetchAll((a, b) =>
        supabase
          .from("homework_assignments")
          .select("title, due_date, audience, is_published, created_at, groups(name), homework_submissions(id)")
          .eq("mosque_id", ctx.mosqueId)
          .order("created_at", { ascending: false })
          .range(a, b),
      );
      rows = [
        [t("csvTitle"), t("csvGroup"), t("csvDueDate"), t("csvPublished"), t("csvAcknowledged"), t("csvCreated")],
        ...data.map((h) => [
          h.title,
          (h.groups as { name: string } | null)?.name ?? "",
          h.due_date ?? "",
          h.is_published ? "✓" : "",
          ((h.homework_submissions as { id: string }[] | null) ?? []).length,
          h.created_at.slice(0, 10),
        ]),
      ];
      break;
    }
    case "exams": {
      const data = await fetchAll((a, b) =>
        supabase
          .from("exam_sessions")
          .select("exam_date, status, summary, student_profiles(full_name), groups!exam_sessions_from_group_id_fkey(name)")
          .eq("mosque_id", ctx.mosqueId)
          .order("exam_date", { ascending: false })
          .range(a, b),
      );
      rows = [
        [t("csvDate"), t("csvStudent"), t("csvGroup"), t("csvStatus"), t("csvSummary")],
        ...data.map((e) => [
          e.exam_date ?? "",
          (e.student_profiles as { full_name: string } | null)?.full_name ?? "",
          (e.groups as { name: string } | null)?.name ?? "",
          e.status,
          e.summary ?? "",
        ]),
      ];
      break;
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mekteb-${dataset}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
