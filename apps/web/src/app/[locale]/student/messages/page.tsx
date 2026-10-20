import { getTranslations } from "next-intl/server";
import { Megaphone } from "lucide-react";

import { requireStudent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { GroupChannel } from "@/components/GroupChannel";
import { PageHeader } from "@/components/PageHeader";

/** Without a previous visit, every post counts as new. */
const FIRST_VISIT = "1970-01-01T00:00:00Z";

/**
 * Students' read-only view of their groups' channels. Opening the page
 * records the visit, so the next visit highlights only newer posts.
 */
export default async function StudentMessagesPage() {
  const ctx = await requireStudent();
  const t = await getTranslations("Messaging");
  const tStudent = await getTranslations("Student");
  const supabase = await createClient();

  const [{ data: enrollments }, { data: reads }] = await Promise.all([
    supabase
      .from("group_enrollments")
      .select("group_id, groups(id, name)")
      .eq("student_profile_id", ctx.studentProfileId)
      .eq("is_active", true),
    supabase.from("group_channel_reads").select("group_id, last_read_at").eq("profile_id", ctx.userId),
  ]);
  const groups = (enrollments ?? [])
    .map((e) => e.groups as { id: string; name: string } | null)
    .filter((g): g is NonNullable<typeof g> => g !== null);
  const lastRead = new Map((reads ?? []).map((r) => [r.group_id, r.last_read_at]));

  // Record this visit after reading the previous markers.
  if (groups.length > 0) {
    await supabase.from("group_channel_reads").upsert(
      groups.map((g) => ({ profile_id: ctx.userId, group_id: g.id, mosque_id: ctx.mosqueId, last_read_at: new Date().toISOString() })),
      { onConflict: "profile_id,group_id" },
    );
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader
        icon={<Megaphone className="h-5 w-5" />}
        title={t("channelTitle")}
        description={t("channelStudentDesc")}
        breadcrumbs={[{ href: "/student", label: tStudent("overview") }, { label: t("channelTitle") }]}
      />
      {groups.length === 0 ? <p className="text-sm text-muted">{t("channelEmpty")}</p> : null}
      {groups.map((g) => (
        <GroupChannel key={g.id} groupId={g.id} viewerId={ctx.userId} canPost={false} title={g.name} since={lastRead.get(g.id) ?? FIRST_VISIT} />
      ))}
    </div>
  );
}
