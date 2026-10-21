import type { SupabaseClient } from "@supabase/supabase-js";

import { writeAuditLog } from "@/lib/audit";
import { fail, failDb, succeed, type ServiceResult } from "@/lib/service-result";
import type { Database } from "@/lib/supabase/types";

/**
 * Mosque events with RSVPs and volunteer sign-ups, shared by every portal's
 * event pages, the admin calendar and `/api/v1/events`. Visibility and
 * permissions are enforced by RLS on the event tables (an event the user
 * cannot see cannot be answered); this module shapes input and output.
 */

type Client = SupabaseClient<Database>;
type AdminCtx = { userId: string; mosqueId: string };

export type RsvpResponse = "yes" | "no" | "maybe";

export type EventSummary = {
  id: string;
  title: string;
  date: string;
  start_time: string;
  end_time: string;
  location: string | null;
  rsvp_enabled: boolean;
  /** The caller's own answer, if any. */
  my_response: RsvpResponse | null;
};

/** Upcoming events the caller can see, soonest first. */
export async function listUpcomingEvents(supabase: Client, userId: string, today = new Date().toISOString().slice(0, 10)): Promise<EventSummary[]> {
  const [{ data: events }, { data: rsvps }] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("id, title, date, start_time, end_time, location, rsvp_enabled")
      .gte("date", today)
      .order("date")
      .order("start_time")
      .limit(100),
    supabase.from("event_rsvps").select("event_id, response").eq("profile_id", userId),
  ]);
  const mine = new Map((rsvps ?? []).map((r) => [r.event_id, r.response as RsvpResponse]));
  return (events ?? []).map((e) => ({ ...e, my_response: mine.get(e.id) ?? null }));
}

export type EventDetail = {
  event: {
    id: string;
    title: string;
    description: string | null;
    date: string;
    start_time: string;
    end_time: string;
    location: string | null;
    rsvp_enabled: boolean;
  };
  rsvp: { response: RsvpResponse; guests: number; note: string | null } | null;
  slots: { id: string; title: string; capacity: number; taken: number; joined: boolean }[];
};

export async function loadEventDetail(supabase: Client, userId: string, eventId: string): Promise<EventDetail | null> {
  const { data: event } = await supabase
    .from("calendar_events")
    .select("id, title, description, date, start_time, end_time, location, rsvp_enabled")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return null;

  const [{ data: rsvp }, { data: slots }, { data: mySignups }, { data: counts }] = await Promise.all([
    supabase.from("event_rsvps").select("response, guests, note").eq("event_id", eventId).eq("profile_id", userId).maybeSingle(),
    supabase.from("event_volunteer_slots").select("id, title, capacity").eq("event_id", eventId).order("sort_order"),
    supabase.from("event_volunteer_signups").select("slot_id").eq("profile_id", userId),
    supabase.rpc("event_volunteer_counts", { p_event_id: eventId }),
  ]);
  const joined = new Set((mySignups ?? []).map((s) => s.slot_id));
  const taken = new Map((counts ?? []).map((c) => [c.slot_id, c.taken]));
  return {
    event,
    rsvp: rsvp ? { ...rsvp, response: rsvp.response as RsvpResponse } : null,
    slots: (slots ?? []).map((s) => ({ ...s, taken: taken.get(s.id) ?? 0, joined: joined.has(s.id) })),
  };
}

export type RsvpInput = { response: string; guests?: number | null; note?: string | null };

/** Valid response, 0–20 guests (none when declining), note up to 300 chars. */
export function normaliseRsvp(input: RsvpInput): { response: RsvpResponse; guests: number; note: string | null } | null {
  const r = input.response;
  if (r !== "yes" && r !== "no" && r !== "maybe") return null;
  const guests = r === "no" ? 0 : Math.min(20, Math.max(0, Math.trunc(Number(input.guests ?? 0)) || 0));
  return { response: r, guests, note: (input.note ?? "").trim().slice(0, 300) || null };
}

export async function rsvpToEventCore(supabase: Client, userId: string, eventId: string, input: RsvpInput): Promise<ServiceResult> {
  const rsvp = normaliseRsvp(input);
  if (!rsvp) return fail("missing_fields");

  const { data: event } = await supabase.from("calendar_events").select("mosque_id").eq("id", eventId).maybeSingle();
  if (!event) return fail("not_allowed");

  const { error } = await supabase.from("event_rsvps").upsert(
    { mosque_id: event.mosque_id, event_id: eventId, profile_id: userId, ...rsvp, updated_by: userId },
    { onConflict: "event_id,profile_id" },
  );
  if (error) return failDb(error.message);
  return succeed();
}

/** Joins or leaves a volunteer task. Joining twice is a no-op. */
export async function setVolunteerCore(supabase: Client, userId: string, slotId: string, join: boolean): Promise<ServiceResult> {
  if (!join) {
    const { error } = await supabase.from("event_volunteer_signups").delete().eq("slot_id", slotId).eq("profile_id", userId);
    if (error) return failDb(error.message);
    return succeed();
  }
  const { data: slot } = await supabase.from("event_volunteer_slots").select("mosque_id").eq("id", slotId).maybeSingle();
  if (!slot) return fail("not_allowed");
  const { error } = await supabase
    .from("event_volunteer_signups")
    .insert({ mosque_id: slot.mosque_id, slot_id: slotId, profile_id: userId, updated_by: userId });
  if (error && error.code !== "23505") return failDb(error.message);
  return succeed();
}

// ── Admin ─────────────────────────────────────────────────────────────────

export type SlotInput = { title: string; capacity?: number | null };

function normaliseSlot(s: SlotInput) {
  return {
    title: (s.title ?? "").trim().slice(0, 120),
    capacity: Math.min(500, Math.max(1, Math.trunc(Number(s.capacity ?? 1)) || 1)),
  };
}

export type EventInput = {
  title: string;
  description?: string | null;
  date: string;
  start_time: string;
  end_time: string;
  /** `all`, or a comma-separated list of roles such as `teacher,parent`. */
  visibility: string;
  location?: string | null;
  rsvp_enabled?: boolean;
  /** Notify the audience when created. */
  announce?: boolean;
  slots?: SlotInput[];
};

export async function createCalendarEventCore(supabase: Client, ctx: AdminCtx, event: EventInput): Promise<ServiceResult<{ id: string }>> {
  if (!event.title?.trim() || !event.date) return fail("missing_fields");
  const { data: created, error } = await supabase
    .from("calendar_events")
    .insert({
      mosque_id: ctx.mosqueId,
      title: event.title.trim(),
      description: event.description?.trim() || null,
      date: event.date,
      start_time: event.start_time,
      end_time: event.end_time,
      visibility: event.visibility,
      location: event.location?.trim() || null,
      rsvp_enabled: Boolean(event.rsvp_enabled),
      announce: Boolean(event.announce),
      created_by: ctx.userId,
      updated_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error || !created) return failDb(error?.message);

  const slots = (event.slots ?? []).map(normaliseSlot).map((s, i) => ({ ...s, sort_order: i })).filter((s) => s.title);
  if (slots.length > 0) {
    const { error: slotErr } = await supabase.from("event_volunteer_slots").insert(
      slots.map((s) => ({ ...s, mosque_id: ctx.mosqueId, event_id: created.id, created_by: ctx.userId, updated_by: ctx.userId })),
    );
    if (slotErr) return failDb(slotErr.message);
  }

  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "calendar.event_created",
    targetTable: "calendar_events",
    targetId: created.id,
  });
  return succeed({ id: created.id });
}

export async function deleteCalendarEventCore(supabase: Client, ctx: AdminCtx, eventId: string): Promise<ServiceResult> {
  const { error } = await supabase.from("calendar_events").delete().eq("id", eventId).eq("mosque_id", ctx.mosqueId);
  if (error) return failDb(error.message);
  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "calendar.event_deleted",
    targetTable: "calendar_events",
    targetId: eventId,
  });
  return succeed();
}

export async function addVolunteerSlotCore(supabase: Client, ctx: AdminCtx, eventId: string, input: SlotInput): Promise<ServiceResult> {
  const { title, capacity } = normaliseSlot(input);
  if (!title) return fail("title_required");
  const { error } = await supabase.from("event_volunteer_slots").insert({
    mosque_id: ctx.mosqueId,
    event_id: eventId,
    title,
    capacity,
    sort_order: Date.now() % 1_000_000,
    created_by: ctx.userId,
    updated_by: ctx.userId,
  });
  if (error) return failDb(error.message);
  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "event.slot_added",
    targetTable: "event_volunteer_slots",
    targetId: null,
    metadata: { event_id: eventId, title, capacity },
  });
  return succeed();
}

export async function deleteVolunteerSlotCore(supabase: Client, ctx: AdminCtx, slotId: string): Promise<ServiceResult> {
  const { error } = await supabase.from("event_volunteer_slots").delete().eq("id", slotId).eq("mosque_id", ctx.mosqueId);
  if (error) return failDb(error.message);
  await writeAuditLog({
    mosqueId: ctx.mosqueId,
    actorUserId: ctx.userId,
    action: "event.slot_deleted",
    targetTable: "event_volunteer_slots",
    targetId: slotId,
  });
  return succeed();
}

export type EventAttendance = {
  event: EventDetail["event"] & { visibility: string };
  /** Expected people: everyone who said yes plus their guests. */
  headcount: number;
  rsvps: { name: string; response: RsvpResponse; guests: number; note: string | null }[];
  slots: { id: string; title: string; capacity: number; volunteers: string[] }[];
};

/** The admin view of one event: who answered, and who volunteered for what. */
export async function loadEventAttendance(supabase: Client, mosqueId: string, eventId: string): Promise<EventAttendance | null> {
  const { data: event } = await supabase
    .from("calendar_events")
    .select("id, title, description, date, start_time, end_time, location, rsvp_enabled, visibility")
    .eq("id", eventId)
    .eq("mosque_id", mosqueId)
    .maybeSingle();
  if (!event) return null;

  const [{ data: rsvps }, { data: slots }] = await Promise.all([
    supabase.from("event_rsvps").select("profile_id, response, guests, note").eq("event_id", eventId),
    supabase
      .from("event_volunteer_slots")
      .select("id, title, capacity, event_volunteer_signups(profile_id)")
      .eq("event_id", eventId)
      .order("sort_order"),
  ]);
  const signupsOf = (s: { event_volunteer_signups: unknown }) =>
    ((s.event_volunteer_signups as { profile_id: string }[] | null) ?? []).map((v) => v.profile_id);
  const people = new Set<string>([...(rsvps ?? []).map((r) => r.profile_id), ...(slots ?? []).flatMap(signupsOf)]);
  const { data: profiles } = people.size
    ? await supabase.from("profiles").select("id, full_name, display_name").in("id", [...people])
    : { data: [] as { id: string; full_name: string | null; display_name: string | null }[] };
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.display_name ?? p.full_name ?? "—"]));

  return {
    event,
    headcount: (rsvps ?? []).filter((r) => r.response === "yes").reduce((n, r) => n + 1 + r.guests, 0),
    rsvps: (rsvps ?? []).map((r) => ({
      name: nameOf.get(r.profile_id) ?? "—",
      response: r.response as RsvpResponse,
      guests: r.guests,
      note: r.note,
    })),
    slots: (slots ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      capacity: s.capacity,
      volunteers: signupsOf(s).map((id) => nameOf.get(id) ?? "—"),
    })),
  };
}
