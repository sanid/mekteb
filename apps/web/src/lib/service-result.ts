import type { ErrorCode } from "@/lib/action-errors";

/**
 * Outcome of a domain operation shared by a server action and an `/api/v1`
 * route.
 *
 * The two callers render failures differently — actions translate into the
 * request locale, the API reports English text plus a stable `code` — so a
 * service never produces a message itself. It returns either an `ErrorCode`
 * from the `Errors` catalogue or the raw database message, and each caller's
 * adapter turns that into its own shape (`toActionResult` in
 * `lib/service-action.ts`, `serviceResponse` in `api/v1/helpers/service.ts`).
 *
 * This is what keeps the web portal and the native app enforcing the same
 * rules: the validation lives here once, not in each caller.
 */
export type ServiceErrorCode = ErrorCode | "student_limit_reached";

export type ServiceResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: ServiceErrorCode }
  | { ok: false; dbError: string };

export function succeed(): { ok: true; data: undefined };
export function succeed<T>(data: T): { ok: true; data: T };
export function succeed<T>(data?: T) {
  return { ok: true as const, data };
}

export function fail(code: ServiceErrorCode): { ok: false; code: ServiceErrorCode } {
  return { ok: false, code };
}

export function failDb(message: string | undefined): { ok: false; dbError: string } {
  return { ok: false, dbError: message ?? "" };
}
