/**
 * Which of a user's mosques a request acts in.
 *
 * A person can hold memberships in several mosques (a teacher in two, a
 * parent whose children attend different ones). Every guard used to take
 * the first row of an unordered query, so the mosque was effectively random
 * and ignored both the subdomain and the mosque the user had switched to.
 *
 * Order of preference:
 *  1. `required` — the subdomain's mosque ({slug}.mekteb.de). Authoritative:
 *     without a membership there, there is no match (the caller sends the
 *     user to /no-access rather than silently showing another mosque).
 *  2. `preferred` — the active-mosque cookie (web) or `X-Mosque-Id` (API).
 *  3. The first row — callers order by `created_at`, so the oldest
 *     membership, which is stable across requests.
 */
export function chooseMosque<T extends { mosque_id: string }>(
  rows: readonly T[],
  prefs: { required?: string | null; preferred?: string | null } = {},
): T | null {
  if (prefs.required) return rows.find((r) => r.mosque_id === prefs.required) ?? null;
  if (prefs.preferred) {
    const match = rows.find((r) => r.mosque_id === prefs.preferred);
    if (match) return match;
  }
  return rows[0] ?? null;
}

/** Distinct mosques in row order, for a mosque switcher. */
export function mosqueOptions(
  rows: readonly { mosque_id: string; mosques: unknown }[],
): { id: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const r of rows) {
    if (!seen.has(r.mosque_id)) {
      seen.set(r.mosque_id, (r.mosques as { name: string } | null)?.name ?? "Mosque");
    }
  }
  return [...seen].map(([id, name]) => ({ id, name }));
}
