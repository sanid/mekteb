import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { primaryRole, requireUser } from "@/lib/auth";

/**
 * Role-neutral link target for notification emails: the email cannot know
 * which portal the reader uses, so it links here and this forwards to their
 * own inbox. Signed-out readers go through /login first (requireUser).
 */
const INBOX: Record<string, string> = {
  mosque_admin: "admin/notifications",
  teacher: "teacher/notifications",
  examiner: "examiner/notifications",
  parent: "parent/notifications",
  student: "student/notifications",
  platform_owner: "platform-admin",
};

export default async function NotificationsRedirectPage() {
  const user = await requireUser();
  const locale = await getLocale();
  if (user.mustRotatePassword) redirect(`/${locale}/change-password`);
  const role = await primaryRole(user.userId);
  redirect(`/${locale}/${INBOX[role] ?? "no-access"}`);
}
