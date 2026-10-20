import { getTranslations } from "next-intl/server";

import { EventsListPage } from "@/components/events/EventPages";

export default async function StudentEventsPage() {
  const t = await getTranslations("Student");
  return (
    <EventsListPage
      portal={{ basePath: "/student/events", overviewHref: "/student", overviewLabel: t("overview"), canVolunteer: false }}
    />
  );
}
