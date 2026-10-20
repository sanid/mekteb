import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarHeart, MapPin, Clock, Users } from "lucide-react";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { Link } from "@/i18n/routing";
import { ActionForm } from "@/components/ActionForm";
import { PageHeader } from "@/components/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { listCard } from "@/components/ui/surfaces";
import { rsvpToEvent, toggleVolunteer } from "@/lib/event-actions";

type Portal = { basePath: string; overviewHref: string; overviewLabel: string; canVolunteer: boolean };

const RSVP_BADGE: Record<string, string> = {
  yes: "bg-success-subtle text-success-fg",
  maybe: "bg-warning-subtle text-warning-fg",
  no: "bg-card-border text-muted",
};

/** Upcoming events the viewer can see (RLS decides), with their own RSVP. */
export async function EventsListPage({ portal }: { portal: Portal }) {
  const user = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations("Calendar");
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: events }, { data: rsvps }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, title, date, start_time, end_time, location, rsvp_enabled")
      .gte("date", today)
      .order("date")
      .order("start_time")
      .limit(50),
    supabase.from("event_rsvps").select("event_id, response").eq("profile_id", user.userId),
  ]);
  const myRsvp = new Map((rsvps ?? []).map((r) => [r.event_id, r.response]));

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        icon={<CalendarHeart className="h-5 w-5" />}
        title={t("eventsTitle")}
        description={t("eventsDesc")}
        breadcrumbs={[{ href: portal.overviewHref, label: portal.overviewLabel }, { label: t("eventsTitle") }]}
      />
      {(events ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed border-card-border py-12 text-center text-sm text-muted">{t("eventsEmpty")}</p>
      ) : (
        <ul className={listCard}>
          {(events ?? []).map((e) => {
            const r = myRsvp.get(e.id);
            return (
              <li key={e.id}>
                <Link href={`${portal.basePath}/${e.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-accent-subtle/40">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{e.title}</div>
                    <div className="text-xs text-muted">
                      {formatDate(e.date, locale, { weekday: "short", day: "numeric", month: "short" })} · {e.start_time.slice(0, 5)}
                      {e.location ? ` · ${e.location}` : ""}
                    </div>
                  </div>
                  {r ? (
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${RSVP_BADGE[r]}`}>{t(`rsvp_${r}`)}</span>
                  ) : e.rsvp_enabled ? (
                    <span className="shrink-0 text-xs font-semibold text-accent">{t("rsvpOpen")}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** One event: details, the viewer's RSVP and volunteer tasks. */
export async function EventDetailPage({ eventId, portal }: { eventId: string; portal: Portal }) {
  const user = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations("Calendar");
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("calendar_events")
    .select("id, title, description, date, start_time, end_time, location, rsvp_enabled")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) notFound();

  const [{ data: rsvp }, { data: slots }, { data: mySignups }, { data: counts }] = await Promise.all([
    supabase.from("event_rsvps").select("response, guests, note").eq("event_id", eventId).eq("profile_id", user.userId).maybeSingle(),
    supabase.from("event_volunteer_slots").select("id, title, capacity").eq("event_id", eventId).order("sort_order"),
    supabase.from("event_volunteer_signups").select("slot_id").eq("profile_id", user.userId),
    supabase.rpc("event_volunteer_counts", { p_event_id: eventId }),
  ]);
  const mine = new Set((mySignups ?? []).map((s) => s.slot_id));
  const taken = new Map((counts ?? []).map((c: { slot_id: string; taken: number }) => [c.slot_id, c.taken]));
  const isPast = event.date < new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        icon={<CalendarHeart className="h-5 w-5" />}
        title={event.title}
        breadcrumbs={[
          { href: portal.overviewHref, label: portal.overviewLabel },
          { href: portal.basePath, label: t("eventsTitle") },
          { label: event.title },
        ]}
      />

      <section className="space-y-2 rounded-xl border border-card-border bg-card p-4 text-sm">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted" />
          {formatDate(event.date, locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {event.start_time.slice(0, 5)}–{event.end_time.slice(0, 5)}
        </div>
        {event.location ? (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted" />
            {event.location}
          </div>
        ) : null}
        {event.description ? <p className="whitespace-pre-wrap pt-2 text-muted">{event.description}</p> : null}
      </section>

      {event.rsvp_enabled && !isPast ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight">{t("rsvpTitle")}</h2>
          <ActionForm
            action={rsvpToEvent.bind(null, eventId)}
            successMessage={t("rsvpSaved")}
            resetOnSuccess={false}
            className="space-y-3 rounded-xl border border-card-border bg-card p-4"
          >
            <div className="flex flex-wrap gap-3">
              {(["yes", "maybe", "no"] as const).map((r) => (
                <label key={r} className="flex items-center gap-1.5 text-sm font-medium">
                  <input type="radio" name="response" value={r} defaultChecked={(rsvp?.response ?? "yes") === r} className="accent-accent" />
                  {t(`rsvp_${r}`)}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-muted" />
              <span>{t("rsvpGuests")}</span>
              <input
                type="number"
                name="guests"
                min={0}
                max={20}
                defaultValue={rsvp?.guests ?? 0}
                className="w-20 rounded-lg border border-card-border bg-background px-2 py-1"
              />
            </label>
            <input
              type="text"
              name="note"
              maxLength={300}
              defaultValue={rsvp?.note ?? ""}
              placeholder={t("rsvpNotePlaceholder")}
              className="w-full rounded-lg border border-card-border bg-background px-3 py-2 text-sm"
            />
            <button type="submit" className={buttonVariants({ size: "sm" })}>
              {rsvp ? t("rsvpUpdate") : t("rsvpSubmit")}
            </button>
          </ActionForm>
        </section>
      ) : null}

      {portal.canVolunteer && (slots ?? []).length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight">{t("volunteerTitle")}</h2>
          <ul className={listCard}>
            {(slots ?? []).map((s) => {
              const used = taken.get(s.id) ?? 0;
              const joined = mine.has(s.id);
              const full = used >= s.capacity;
              return (
                <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{s.title}</div>
                    <div className="text-xs text-muted">{t("volunteerTaken", { taken: used, capacity: s.capacity })}</div>
                  </div>
                  {isPast ? null : joined ? (
                    <ActionForm action={toggleVolunteer.bind(null, s.id, false)} successMessage={t("volunteerLeft")}>
                      <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{t("volunteerLeave")}</button>
                    </ActionForm>
                  ) : full ? (
                    <span className="text-xs text-muted">{t("volunteerFull")}</span>
                  ) : (
                    <ActionForm action={toggleVolunteer.bind(null, s.id, true)} successMessage={t("volunteerJoined")}>
                      <button type="submit" className={buttonVariants({ size: "sm" })}>{t("volunteerJoin")}</button>
                    </ActionForm>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
