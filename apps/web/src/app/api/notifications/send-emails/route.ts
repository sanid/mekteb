import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/cron-auth";
import { log } from "@/lib/logger";
import { resend, EMAIL_FROM } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { notificationText } from "@/lib/notification-text";
import { resolveLocale, translatorFor } from "@/lib/notification-locale";
import { notificationEmailHtml } from "@/emails/notification-email";

/**
 * Sends the email copy of in-app notifications (Vercel cron, see vercel.json;
 * Vercel calls with GET, POST stays for manual runs).
 *
 * Each run drains everything pending within the window, in batches sent
 * through Resend's batch API — one request per batch keeps well under the
 * provider's per-second limit. Text comes from `notificationText`, the
 * renderer the inbox and push use, in the recipient's own language.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Resend's batch endpoint takes up to 100 emails per request. */
const BATCH_SIZE = 100;
/** Stop starting new batches well before the function's 300 s limit. */
const TIME_BUDGET_MS = 240_000;
/**
 * Only recent rows. A notification that could not be delivered for two days
 * is stale, and a first run after an outage must not mail months of history.
 */
const EMAIL_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
const APP_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

type Admin = ReturnType<typeof createAdminClient>;

type Row = {
  id: string;
  mosque_id: string;
  recipient_profile_id: string;
  subject: string | null;
  body: string;
  created_at: string;
  template_key: string | null;
  template_params: Record<string, unknown> | null;
  source_message_id: string | null;
  source_announcement_id: string | null;
};

/** Which button the email gets — the same split the inbox uses for icons. */
function ctaKey(row: Row): string {
  if (row.source_message_id || row.template_key === "message.new") return "ctaMessage";
  if (row.source_announcement_id) return "ctaAnnouncement";
  const key = row.template_key ?? "";
  if (key.startsWith("homework.") || key === "reminder.homework") return "ctaHomework";
  if (key.startsWith("attendance.") || key.startsWith("absence.")) return "ctaAttendance";
  if (key.startsWith("exam.") || key.startsWith("written_test.") || key === "reminder.exam") return "ctaExam";
  return "ctaDefault";
}

/** Every auth user's email, read once per run (the admin API pages by 1000). */
async function loadEmails(admin: Admin): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const PER_PAGE = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error || !data) {
      if (error) log.error("[send-emails] listUsers failed", { error: error.message });
      break;
    }
    for (const u of data.users) if (u.email) map.set(u.id, u.email);
    if (data.users.length < PER_PAGE) break;
  }
  return map;
}

/**
 * The language to write in: what the user chose on the web
 * (`profiles.locale`), else their phone's language (newest device token),
 * else the mosque's language.
 */
async function loadLocales(admin: Admin, rows: Row[]) {
  const userIds = [...new Set(rows.map((r) => r.recipient_profile_id))];
  const mosqueIds = [...new Set(rows.map((r) => r.mosque_id))];
  const [{ data: profiles }, { data: devices }, { data: mosques }] = await Promise.all([
    admin.from("profiles").select("id, locale").in("id", userIds),
    admin
      .from("device_tokens")
      .select("user_id, locale, last_seen_at")
      .in("user_id", userIds)
      .order("last_seen_at", { ascending: false, nullsFirst: false }),
    admin.from("mosques").select("id, name, locale").in("id", mosqueIds),
  ]);

  const profileLocale = new Map((profiles ?? []).map((p) => [p.id, p.locale]));
  const deviceLocale = new Map<string, string | null>();
  for (const d of devices ?? []) {
    if (!deviceLocale.has(d.user_id) && d.locale) deviceLocale.set(d.user_id, d.locale);
  }
  const mosque = new Map((mosques ?? []).map((m) => [m.id, m]));

  return {
    localeFor: (row: Row) =>
      resolveLocale(
        profileLocale.get(row.recipient_profile_id),
        deviceLocale.get(row.recipient_profile_id),
        mosque.get(row.mosque_id)?.locale,
      ),
    mosqueName: (row: Row) => mosque.get(row.mosque_id)?.name ?? "Mekteb",
  };
}

async function markRows(admin: Admin, ids: string[], fields: { email_sent_at?: string; error: string | null }) {
  if (ids.length === 0) return;
  await admin
    .from("notification_queue")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .in("id", ids);
}

async function sendBatch(admin: Admin, rows: Row[], emails: Map<string, string>) {
  // Only active members get email — deactivated accounts don't.
  const recipientIds = [...new Set(rows.map((r) => r.recipient_profile_id))];
  const { data: members } = await admin
    .from("memberships")
    .select("user_id")
    .in("user_id", recipientIds)
    .eq("is_active", true);
  const active = new Set((members ?? []).map((m) => m.user_id));

  const deliverable: Row[] = [];
  const skipped: string[] = [];
  for (const row of rows) {
    if (active.has(row.recipient_profile_id) && emails.has(row.recipient_profile_id)) {
      deliverable.push(row);
    } else {
      skipped.push(row.id);
    }
  }
  // Inactive or no address: settle the row so it never re-enters the queue.
  const now = new Date().toISOString();
  await markRows(admin, skipped, { email_sent_at: now, error: "no_active_email" });
  if (deliverable.length === 0) return { sent: 0, failed: 0, skipped: skipped.length };

  const { localeFor, mosqueName } = await loadLocales(admin, deliverable);

  const payload = deliverable.map((row) => {
    const locale = localeFor(row);
    const tn = translatorFor(locale, "Notifications");
    const te = translatorFor(locale, "Emails");
    const { subject, body } = notificationText(row, tn, locale, tn("noSubject"));
    return {
      from: EMAIL_FROM,
      to: emails.get(row.recipient_profile_id)!,
      subject,
      html: notificationEmailHtml({
        lang: locale,
        title: subject,
        body,
        ctaLabel: te(ctaKey(row)),
        // Resolves to the reader's own portal (app/[locale]/notifications).
        url: `${APP_URL}/${locale}/notifications`,
        footerLines: [te("footerSentFor", { mosque: mosqueName(row) }), te("footerManage")],
      }),
      tags: [
        { name: "notification_id", value: row.id },
        { name: "mosque_id", value: row.mosque_id },
      ],
    };
  });

  // Same rows → same key, so a retried request after a timeout is not sent twice.
  const idempotencyKey = `notifications/${createHash("sha256")
    .update(deliverable.map((r) => r.id).join(","))
    .digest("hex")}`;

  const { data, error } = await resend.batch.send(payload, {
    batchValidation: "permissive",
    idempotencyKey,
  });

  if (error) {
    // The whole request failed (provider down, rate limit): leave every row
    // pending for the next run and record why.
    log.warn("[send-emails] batch failed", { error: error.message, count: deliverable.length });
    await markRows(admin, deliverable.map((r) => r.id), { error: error.message });
    return { sent: 0, failed: deliverable.length, skipped: skipped.length, aborted: true };
  }

  // Permissive mode: per-email validation errors come back by index; the
  // rest were accepted.
  const failedAt = new Map((data?.errors ?? []).map((e) => [e.index, e.message]));
  const sentIds = deliverable.filter((_, i) => !failedAt.has(i)).map((r) => r.id);
  await markRows(admin, sentIds, { email_sent_at: new Date().toISOString(), error: null });
  for (const [index, message] of failedAt) {
    // A rejected address will not get better: settle it rather than retry.
    await markRows(admin, [deliverable[index].id], {
      email_sent_at: new Date().toISOString(),
      error: message.slice(0, 500),
    });
  }
  return { sent: sentIds.length, failed: failedAt.size, skipped: skipped.length };
}

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const startedAt = Date.now();
  const since = new Date(startedAt - EMAIL_WINDOW_MS).toISOString();

  let emails: Map<string, string> | null = null;
  // Keyset on id: rows that fail stay pending, and paging past them keeps one
  // bad batch from being fetched again and again within a run.
  let afterId: string | null = null;
  const totals = { sent: 0, failed: 0, skipped: 0, batches: 0 };
  let more = false;

  while (Date.now() - startedAt < TIME_BUDGET_MS) {
    let query = admin
      .from("notification_queue")
      .select(
        "id, mosque_id, recipient_profile_id, subject, body, created_at, template_key, template_params, source_message_id, source_announcement_id",
      )
      .eq("channel", "email")
      .eq("status", "sent")
      .is("email_sent_at", null)
      .gt("created_at", since)
      .order("id", { ascending: true })
      .limit(BATCH_SIZE);
    if (afterId) query = query.gt("id", afterId);

    const { data, error } = await query;
    if (error) {
      log.error("[send-emails] fetch failed", { error: error.message });
      return NextResponse.json({ error: "fetch failed", ...totals }, { status: 500 });
    }
    const rows = (data ?? []) as Row[];
    if (rows.length === 0) {
      more = false;
      break;
    }

    emails ??= await loadEmails(admin);
    const result = await sendBatch(admin, rows, emails);
    totals.sent += result.sent;
    totals.failed += result.failed;
    totals.skipped += result.skipped;
    totals.batches++;
    afterId = rows[rows.length - 1].id;
    more = rows.length === BATCH_SIZE;

    // The provider refused the whole request: stop, the next run retries.
    if ("aborted" in result && result.aborted) break;
    if (!more) break;
  }

  return NextResponse.json({ ...totals, remaining: more ? "more" : "none" });
}

export const GET = POST;
