import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { requireParent } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { renderDiploma } from "@/lib/diploma-render";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; sessionId: string }> };

/**
 * A parent downloads their child's diploma — once the examiner has issued it
 * (`diploma_generated_at`). Authorisation is checked with the parent's own
 * session; the PDF is then rendered with the service role because the
 * examiner's and teacher's names are not readable to parents under RLS.
 */
export async function GET(_req: Request, { params }: RouteParams) {
  const { id: studentId, sessionId } = await params;
  const ctx = await requireParent();
  const supabase = await createClient();

  const [{ data: link }, { data: session }] = await Promise.all([
    supabase
      .from("parent_student_links")
      .select("id")
      .eq("parent_profile_id", ctx.parentProfileId)
      .eq("student_profile_id", studentId)
      .maybeSingle(),
    supabase
      .from("exam_sessions")
      .select("id, student_profile_id, status, diploma_generated_at")
      .eq("id", sessionId)
      .maybeSingle(),
  ]);
  if (!link || !session || session.student_profile_id !== studentId || session.status !== "passed" || !session.diploma_generated_at) {
    notFound();
  }

  const rendered = await renderDiploma(createAdminClient(), {
    sessionId,
    mosqueId: ctx.mosqueId,
    locale: await getLocale(),
    variant: "fancy",
    t: await getTranslations("Diploma"),
  });
  if (!rendered) notFound();

  const safeName = rendered.studentName.replace(/[^\w-]+/g, "_");
  return new Response(new Blob([new Uint8Array(rendered.buffer)], { type: "application/pdf" }), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="diploma-${safeName}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
