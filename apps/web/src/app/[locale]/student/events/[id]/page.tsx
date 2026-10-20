import { getTranslations } from "next-intl/server";

import { EventDetailPage } from "@/components/events/EventPages";

export default async function StudentEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations("Student");
  return (
    <EventDetailPage
      eventId={id}
      portal={{ basePath: "/student/events", overviewHref: "/student", overviewLabel: t("overview"), canVolunteer: false }}
    />
  );
}
