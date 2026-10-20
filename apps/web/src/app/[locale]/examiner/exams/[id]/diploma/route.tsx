import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { requireExaminer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { DiplomaVariant } from "@/lib/diploma-pdf";
import { DIPLOMA_VARIANTS, renderDiploma } from "@/lib/diploma-render";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string; locale: string }> };

export async function GET(req: Request, { params }: RouteParams) {
  const { id: sessionId } = await params;
  const ctx = await requireExaminer();
  const locale = await getLocale();
  const t = await getTranslations("Diploma");
  const supabase = await createClient();

  const url = new URL(req.url);
  const designParam = url.searchParams.get("design") as DiplomaVariant | null;
  const variant: DiplomaVariant =
    designParam && DIPLOMA_VARIANTS.includes(designParam) ? designParam : "fancy";

  const rendered = await renderDiploma(supabase, { sessionId, mosqueId: ctx.mosqueId, locale, variant, t });
  if (!rendered) notFound();
  const safeName = rendered.studentName.replace(/[^\w-]+/g, "_");
  const buffer = rendered.buffer;

  if (!rendered.diplomaGeneratedAt) {
    await supabase
      .from("exam_sessions")
      .update({ diploma_generated_at: new Date().toISOString() })
      .eq("id", sessionId);
  }

  return new Response(new Blob([new Uint8Array(buffer)], { type: "application/pdf" }), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="diploma-${safeName}-${variant}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
