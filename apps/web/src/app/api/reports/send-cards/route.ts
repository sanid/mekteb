import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/cron-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendReportCardsForMosque, type SendSummary } from "@/lib/report-card";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Leave room under maxDuration for the batch in flight. */
const TIME_BUDGET_MS = 240_000;

/**
 * Quarterly report cards (Vercel cron, see vercel.json). Vercel cron calls
 * with GET; POST stays for manual runs.
 */
export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  // Only mosques that have the annual-report feature enabled receive cards.
  const { data: enabled } = await admin
    .from("mosque_plugins")
    .select("mosque_id")
    .eq("plugin_id", "annual_report")
    .eq("is_active", true);

  const mosqueIds = [...new Set((enabled ?? []).map((r) => r.mosque_id))];
  if (mosqueIds.length === 0) {
    return NextResponse.json({ mosques: 0 });
  }

  const { data: mosques } = await admin
    .from("mosques")
    .select("id, locale, school_year_start")
    .in("id", mosqueIds)
    .eq("is_active", true);

  // Batches of 100 per mosque until every student is handled or time runs
  // out. It used to send one batch per quarter, so in a mosque with more than
  // 100 students the rest never got a card. vercel.json runs this daily for
  // the first week of each quarter; report_card_sends makes later runs
  // continue where an earlier one stopped instead of sending twice.
  const startedAt = Date.now();
  const totals: SendSummary = { processed: 0, emailed: 0, skipped: 0, failed: 0 };
  let finished = true;
  for (const m of mosques ?? []) {
    const since = m.school_year_start ?? new Date().toISOString().slice(0, 10);
    const handled = new Set<string>();
    for (;;) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        finished = false;
        break;
      }
      const summary = await sendReportCardsForMosque(m.id, since, m.locale ?? "de", { limit: 100, handled });
      totals.processed += summary.processed;
      totals.emailed += summary.emailed;
      totals.skipped += summary.skipped;
      totals.failed += summary.failed;
      if (summary.processed === 0) break;
    }
    if (!finished) break;
  }

  return NextResponse.json({ mosques: (mosques ?? []).length, ...totals, finished });
}

export const GET = POST;
