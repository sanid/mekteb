import type { ReactNode } from "react";

import { badgeVariants } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * One pill for every status in the app, so a status reads the same on every
 * screen. Before this, each page kept its own status → colour map, and they
 * had drifted: "in progress" was amber on some exam screens and blue on
 * others, and "cancelled" used raw grays on some and a theme token on others.
 *
 * Classes come from `badgeVariants` (components/ui/badge) rather than the
 * `<Badge>` component, which is built on a client hook — this renders in
 * server components too.
 */
export type Tone = "success" | "warning" | "danger" | "info" | "accent" | "neutral";

export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={cn(badgeVariants({ variant: tone }), "h-auto px-2.5", className)}>{children}</span>;
}

const lookup =
  (map: Record<string, Tone>, fallback: Tone) =>
  (status: string | null | undefined): Tone =>
    (status && map[status]) || fallback;

/** exam_sessions.status (plus request states shown in the same lists). */
export const examStatusTone = lookup(
  {
    passed: "success",
    failed: "danger",
    in_progress: "warning",
    scheduled: "accent",
    accepted: "accent",
    proposed: "info",
    pending: "neutral",
    cancelled: "neutral",
  },
  "info",
);

/** attendance_records.status */
export const attendanceStatusTone = lookup(
  { present: "success", late: "warning", absent: "danger", excused: "info" },
  "neutral",
);

/** mosque_subscriptions.status */
export const subscriptionStatusTone = lookup(
  {
    active: "success",
    trialing: "info",
    past_due: "warning",
    suspended: "warning",
    canceled: "danger",
  },
  "neutral",
);

/** otp_issues.status */
export const otpStatusTone = lookup(
  { pending: "warning", activated: "success", expired: "neutral", revoked: "danger" },
  "neutral",
);

/** enrollment_requests.status */
export const enrollmentStatusTone = lookup(
  { pending: "warning", approved: "success", rejected: "danger" },
  "neutral",
);
