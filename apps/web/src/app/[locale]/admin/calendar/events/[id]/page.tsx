import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarHeart, Trash2 } from "lucide-react";

import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { PageHeader } from "@/components/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { listCard } from "@/components/ui/surfaces";

import { addVolunteerSlot, deleteVolunteerSlot } from "./actions";

export default async function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAdmin();
  const locale = await getLocale();
  const t = await getTranslations("Calendar");
  const tAdmin = await getTranslations("Admin");
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("calendar_events")
    .select("id, title, description, date, start_time, end_time, location, rsvp_enabled, visibility")
    .eq("id", id)
    .eq("mosque_id", ctx.mosqueId)
    .maybeSingle();
  if (!event) notFound();

  const [{ data: rsvps }, { data: slots }] = await Promise.all([
    supabase.from("event_rsvps").select("profile_id, response, guests, note").eq("event_id", id),
    supabase
      .from("event_volunteer_slots")
      .select("id, title, capacity, event_volunteer_signups(profile_id)")
      .eq("event_id", id)
      .order("sort_order"),
  ]);

  const people = new Set<string>([
    ...(rsvps ?? []).map((r) => r.profile_id),
    ...(slots ?? []).flatMap((s) => ((s.event_volunteer_signups as { profile_id: string }[] | null) ?? []).map((v) => v.profile_id)),
  ]);
  const { data: profiles } = people.size
    ? await supabase.from("profiles").select("id, full_name, display_name").in("id", [...people])
    : { data: [] as { id: string; full_name: string | null; display_name: string | null }[] };
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.display_name ?? p.full_name ?? "—"]));

  const byResponse = (r: string) => (rsvps ?? []).filter((x) => x.response === r);
  const headcount = byResponse("yes").reduce((n, r) => n + 1 + r.guests, 0);

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        icon={<CalendarHeart className="h-5 w-5" />}
        title={event.title}
        description={`${formatDate(event.date, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${event.start_time.slice(0, 5)}–${event.end_time.slice(0, 5)}${event.location ? ` · ${event.location}` : ""}`}
        breadcrumbs={[
          { href: "/admin", label: tAdmin("overview") },
          { href: "/admin/calendar", label: tAdmin("calendar") },
          { label: event.title },
        ]}
      />

      {event.rsvp_enabled ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight">{t("rsvpTitle")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t("rsvpHeadcount"), value: headcount },
              { label: t("rsvp_yes"), value: byResponse("yes").length },
              { label: t("rsvp_maybe"), value: byResponse("maybe").length },
              { label: t("rsvp_no"), value: byResponse("no").length },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-card-border bg-card px-4 py-3">
                <div className="text-xs font-medium text-muted">{k.label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{k.value}</div>
              </div>
            ))}
          </div>
          {(rsvps ?? []).length > 0 ? (
            <ul className={listCard}>
              {(rsvps ?? []).map((r) => (
                <li key={r.profile_id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium">{nameOf.get(r.profile_id) ?? "—"}</span>
                    {r.guests > 0 ? <span className="text-muted"> +{r.guests}</span> : null}
                    {r.note ? <div className="text-xs text-muted">{r.note}</div> : null}
                  </div>
                  <span className="shrink-0 text-xs font-semibold">{t(`rsvp_${r.response}`)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{t("rsvpNone")}</p>
          )}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold tracking-tight">{t("volunteerTitle")}</h2>
        {(slots ?? []).length > 0 ? (
          <ul className={listCard}>
            {(slots ?? []).map((s) => {
              const signups = (s.event_volunteer_signups as { profile_id: string }[] | null) ?? [];
              return (
                <li key={s.id} className="flex items-start justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{s.title}</div>
                    <div className="text-xs text-muted">{t("volunteerTaken", { taken: signups.length, capacity: s.capacity })}</div>
                    {signups.length > 0 ? (
                      <div className="mt-1 text-xs">{signups.map((v) => nameOf.get(v.profile_id) ?? "—").join(", ")}</div>
                    ) : null}
                  </div>
                  <ActionForm action={deleteVolunteerSlot.bind(null, s.id)} successMessage={t("volunteerSlotDeleted")}>
                    <button type="submit" aria-label={tAdmin("delete")} className="rounded-lg border border-card-border p-1.5 text-muted hover:border-danger hover:text-danger-fg">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        ) : null}
        <ActionForm
          action={addVolunteerSlot.bind(null, id)}
          successMessage={t("volunteerSlotAdded")}
          className="flex flex-wrap items-end gap-2 rounded-xl border border-card-border bg-card p-4"
        >
          <label className="block min-w-0 flex-1 text-xs">
            <span className="text-muted">{t("volunteerSlotTitle")}</span>
            <input name="title" required maxLength={120} className="mt-1 w-full rounded-lg border border-card-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block text-xs">
            <span className="text-muted">{t("volunteerSlotCapacity")}</span>
            <input name="capacity" type="number" min={1} max={500} defaultValue={2} className="mt-1 w-24 rounded-lg border border-card-border bg-background px-3 py-2 text-sm" />
          </label>
          <button type="submit" className={buttonVariants({ size: "sm" })}>{t("volunteerSlotAdd")}</button>
        </ActionForm>
      </section>
    </div>
  );
}
