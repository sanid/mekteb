import { timingSafeEqual } from "node:crypto";

import { log } from "@/lib/logger";

/**
 * Bearer-secret check shared by every scheduled route.
 *
 * Vercel cron sends `Authorization: Bearer <CRON_SECRET>` with a GET request,
 * so each cron route must export GET (see vercel.json). `extraSecrets` lets a
 * route also accept another caller's secret — the push sender takes the
 * database webhook's.
 *
 * The comparison is constant-time so response timing says nothing about how
 * much of a guessed secret was right.
 */
export function isCronAuthorized(
  request: Request,
  extraSecrets: (string | undefined)[] = [],
): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) log.error("[cron] CRON_SECRET not set — rejecting cron requests");

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const token = Buffer.from(header.slice("Bearer ".length));

  return [cronSecret, ...extraSecrets].some((secret) => {
    if (!secret) return false;
    const expected = Buffer.from(secret);
    return expected.length === token.length && timingSafeEqual(expected, token);
  });
}
