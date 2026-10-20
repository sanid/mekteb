import { getLocale, getTranslations } from "next-intl/server";
import { Users } from "lucide-react";

import { Link } from "@/i18n/routing";
import { requireTeacher } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { listCard } from "@/components/ui/surfaces";
import { formatDate } from "@/lib/format";

export default async function TeacherGroupsPage() {
  const ctx = await requireTeacher();
  const t = await getTranslations("Teacher");
  const supabase = await createClient();

  const { data: links } = await supabase
    .from("teacher_group_links")
    .select("group_id, substitute_from, substitute_until, groups(id, name, description)")
    .eq("teacher_profile_id", ctx.teacherProfileId)
    .eq("is_active", true);

  const locale = await getLocale();
  const today = new Date().toISOString().slice(0, 10);
  const groups = (links ?? [])
    // Substitutions only while they are in force.
    .filter((l) => !l.substitute_until || (l.substitute_from! <= today && today <= l.substitute_until))
    .map((l) => {
      const g = l.groups as { id: string; name: string; description: string | null } | null;
      return g ? { ...g, substituteUntil: l.substitute_until } : null;
    })
    .filter((g): g is NonNullable<typeof g> => g !== null);

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        icon={<Users className="h-5 w-5" />}
        title={t("myGroups")}
        breadcrumbs={[
          { href: "/teacher", label: t("overview") },
          { label: t("myGroups") },
        ]}
      />
      <ul className={listCard}>
        {groups.map((g) => (
          <li key={g.id}>
            <Link
              href={`/teacher/groups/${g.id}`}
              className="block p-4 transition-colors hover:bg-accent-subtle"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{g.name}</span>
                {g.substituteUntil ? (
                  <span className="rounded-full bg-info-subtle px-2 py-0.5 text-xs font-semibold text-info-fg">
                    {t("substituteUntil", { date: formatDate(g.substituteUntil, locale, { day: "numeric", month: "short" }) })}
                  </span>
                ) : null}
              </div>
              {g.description ? (
                <div className="text-sm text-muted">
                  {g.description}
                </div>
              ) : null}
            </Link>
          </li>
        ))}
        {groups.length === 0 ? (
          <li className="p-4 text-sm text-muted">
            {t("noGroupsAssigned")}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
