import { messages } from "@mekteb/i18n";

import type { ServiceErrorCode, ServiceResult } from "@/lib/service-result";
import { dbErr, err, ok } from "@/app/api/v1/helpers/response";

const ENGLISH_ERRORS = messages.en.Errors as Record<string, string>;

/** English text for a service error code — the `/api/v1` contract. */
export function apiErrorMessage(code: ServiceErrorCode): string {
  if (code === "student_limit_reached") return "The student limit for your plan has been reached.";
  return ENGLISH_ERRORS[code] ?? "Request failed.";
}

function statusFor(code: ServiceErrorCode): number {
  if (code.startsWith("not_authorised") || code === "not_allowed") return 403;
  if (code.endsWith("_not_found") || code === "request_not_found_or_processed") return 404;
  return 400;
}

/** A failure response for `code`, with the status the code implies. */
export function apiError(code: ServiceErrorCode) {
  return err(apiErrorMessage(code), statusFor(code), code);
}

/**
 * Renders a `ServiceResult` in the `/api/v1` envelope. The `code` matches a
 * key of the shared `Errors` catalogue, so a client can show it in the
 * user's language.
 */
export function serviceResponse<T>(
  result: ServiceResult<T>,
  options: { status?: number; context?: string } = {},
) {
  if (result.ok) return ok(result.data ?? null, options.status ?? 200);
  if ("dbError" in result) return dbErr(result.dbError);
  return apiError(result.code);
}
