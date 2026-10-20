import { getTranslations } from "next-intl/server";

import { EventsListPage } from "@/components/events/EventPages";

export default async function ParentEventsPage() {
  const t = await getTranslations("Parent");
  return (
    <EventsListPage
      portal={{ basePath: "/parent/events", overviewHref: "/parent", overviewLabel: t("overview"), canVolunteer: true }}
    />
  );
}
