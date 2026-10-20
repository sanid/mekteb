import { getTranslations } from "next-intl/server";

import { EventsListPage } from "@/components/events/EventPages";

export default async function TeacherEventsPage() {
  const t = await getTranslations("Teacher");
  return (
    <EventsListPage
      portal={{ basePath: "/teacher/events", overviewHref: "/teacher", overviewLabel: t("overview"), canVolunteer: true }}
    />
  );
}
