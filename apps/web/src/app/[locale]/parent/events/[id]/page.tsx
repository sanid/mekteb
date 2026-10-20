import { getTranslations } from "next-intl/server";

import { EventDetailPage } from "@/components/events/EventPages";

export default async function ParentEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("Parent");
  return (
    <EventDetailPage
      eventId={id}
      portal={{ basePath: "/parent/events", overviewHref: "/parent", overviewLabel: t("overview"), canVolunteer: true }}
    />
  );
}
