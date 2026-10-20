-- pgTAP: event RSVPs and volunteer sign-ups.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(9);

INSERT INTO public.calendar_events (id, mosque_id, title, date, visibility, rsvp_enabled, announce)
SELECT 'e0000001-0000-0000-0000-000000000001', id, 'Iftar', current_date + 10, 'all', true, true
FROM public.mosques WHERE slug = 'dev-mosque';

INSERT INTO public.calendar_events (id, mosque_id, title, date, visibility, rsvp_enabled)
SELECT 'e0000001-0000-0000-0000-000000000002', id, 'Staff meeting', current_date + 10, 'teacher', true
FROM public.mosques WHERE slug = 'dev-mosque';

INSERT INTO public.event_volunteer_slots (id, mosque_id, event_id, title, capacity)
SELECT 'e0000002-0000-0000-0000-000000000001', id, 'e0000001-0000-0000-0000-000000000001', 'Set up tables', 1
FROM public.mosques WHERE slug = 'dev-mosque';

SELECT ok(
  (SELECT count(*) FROM public.notification_queue
    WHERE template_key = 'event.new'
      AND recipient_profile_id = '00000000-0000-0000-0000-000000000003') = 1,
  'announced event notifies a parent'
);

-- Parent
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.event_rsvps (mosque_id, event_id, response, guests)
    SELECT mosque_id, id, 'yes', 2 FROM public.calendar_events WHERE id = 'e0000001-0000-0000-0000-000000000001'$$,
  'parent: RSVPs to a visible event'
);

SELECT is(
  (SELECT count(*)::int FROM public.calendar_events WHERE id = 'e0000001-0000-0000-0000-000000000002'),
  0,
  'parent: does not see a teachers-only event'
);

SELECT throws_ok(
  $$INSERT INTO public.event_rsvps (mosque_id, event_id, response)
    SELECT m.id, 'e0000001-0000-0000-0000-000000000002', 'yes' FROM public.mosques m WHERE m.slug = 'dev-mosque'$$,
  NULL,
  'parent: cannot RSVP to an event they cannot see'
);

SELECT lives_ok(
  $$INSERT INTO public.event_volunteer_signups (mosque_id, slot_id)
    SELECT mosque_id, id FROM public.event_volunteer_slots WHERE id = 'e0000002-0000-0000-0000-000000000001'$$,
  'parent: signs up for a volunteer slot'
);

SELECT is(
  (SELECT taken FROM public.event_volunteer_counts('e0000001-0000-0000-0000-000000000001')),
  1,
  'counts are visible through event_volunteer_counts'
);

RESET ROLE;

-- Teacher
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT throws_ok(
  $$INSERT INTO public.event_volunteer_signups (mosque_id, slot_id)
    SELECT mosque_id, id FROM public.event_volunteer_slots WHERE id = 'e0000002-0000-0000-0000-000000000001'$$,
  '23514',
  'slot_full',
  'a full slot refuses more sign-ups'
);

SELECT is(
  (SELECT count(*)::int FROM public.event_rsvps WHERE event_id = 'e0000001-0000-0000-0000-000000000001'),
  0,
  'teacher: does not see other people''s RSVPs'
);

RESET ROLE;

-- Admin
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.event_rsvps WHERE event_id = 'e0000001-0000-0000-0000-000000000001'),
  1,
  'admin: sees all RSVPs'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
