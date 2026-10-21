import { getTranslations } from "next-intl/server";

import { actionError } from "@/lib/action-errors";
import { dbActionErr } from "@/lib/action-result";
import type { ServiceResult } from "@/lib/service-result";

/**
 * Renders a `ServiceResult` as a server-action failure in the request
 * locale, or `null` on success so the caller can continue (revalidate,
 * return its own success shape).
 *
 * `context` is logged with unrecognised database errors, never shown.
 */
export async function serviceActionError(
  result: ServiceResult<unknown>,
  context: string,
): Promise<{ error: string; code?: string } | null> {
  if (result.ok) return null;
  if ("dbError" in result) return await dbActionErr(result.dbError, context);
  if (result.code === "student_limit_reached") {
    const t = await getTranslations("Admin");
    return { error: t("studentLimitReached"), code: result.code };
  }
  return await actionError(result.code);
}
