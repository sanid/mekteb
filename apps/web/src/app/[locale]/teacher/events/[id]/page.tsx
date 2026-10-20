import { getTranslations } from "next-intl/server";

import { EventDetailPage } from "@/components/events/EventPages";

export default async function TeacherEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("Teacher");
  return (
    <EventDetailPage
      eventId={id}
      portal={{ basePath: "/teacher/events", overviewHref: "/teacher", overviewLabel: t("overview"), canVolunteer: true }}
    />
  );
}
