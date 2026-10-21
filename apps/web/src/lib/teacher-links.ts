/**
 * Whether a teacher↔group link currently grants access: regular links
 * always, substitutions only within their date range (inclusive).
 *
 * `is_active` follows the same rule via a trigger and the daily
 * `refresh_substitutions()` job, which can lag by up to a day — so callers
 * check the dates too.
 */
export function linkInForce(
  link: { substitute_from: string | null; substitute_until: string | null } | null,
  today = new Date().toISOString().slice(0, 10),
): boolean {
  if (!link) return false;
  if (!link.substitute_until) return true;
  return link.substitute_from! <= today && today <= link.substitute_until;
}
