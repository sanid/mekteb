-- pgTAP: day-before reminders and weekly digest are targeted and idempotent.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(7);

CREATE TEMP TABLE _rd AS
  SELECT m.id AS mosque_id,
         (SELECT id FROM public.groups WHERE mosque_id = m.id AND name = 'Group B (Advanced)') AS group_b,
         (SELECT id FROM public.student_profiles WHERE full_name = 'Amina Demirović') AS amina
  FROM public.mosques m WHERE m.slug = 'dev-mosque';

-- Amina (parent: 00..03) is in Group B. Homework due tomorrow there.
INSERT INTO public.homework_assignments (id, mosque_id, group_id, title, audience, is_published, due_date)
SELECT 'dd100000-0000-0000-0000-000000000001', mosque_id, group_b, 'Reminder HW', 'group', true, current_date + 1 FROM _rd;

CREATE FUNCTION pg_temp.n(key text) RETURNS integer LANGUAGE sql AS $$
  SELECT count(*)::int FROM public.notification_queue
  WHERE template_key = key AND recipient_profile_id = '00000000-0000-0000-0000-000000000003'
    AND created_at >= now();
$$;

SELECT ok(public.send_due_reminders() >= 1, 'send_due_reminders sends something');
SELECT is(pg_temp.n('reminder.homework'), 1, 'the parent gets one homework reminder');

SELECT public.send_due_reminders();
SELECT is(pg_temp.n('reminder.homework'), 1, 'a rerun does not send it again');

-- Acknowledged homework is not reminded.
INSERT INTO public.homework_assignments (id, mosque_id, group_id, title, audience, is_published, due_date)
SELECT 'dd100000-0000-0000-0000-000000000002', mosque_id, group_b, 'Done HW', 'group', true, current_date + 1 FROM _rd;
INSERT INTO public.homework_submissions (mosque_id, homework_id, student_profile_id)
SELECT mosque_id, 'dd100000-0000-0000-0000-000000000002', amina FROM _rd;
SELECT public.send_due_reminders();
SELECT is(
  (SELECT count(*)::int FROM public.notification_queue
    WHERE template_key = 'reminder.homework' AND template_params->>'homeworkId' = 'dd100000-0000-0000-0000-000000000002'),
  0,
  'already acknowledged homework is skipped'
);

-- Weekly digest: Amina has homework due this week, so her parent gets one.
SELECT public.send_weekly_digest();
SELECT is(pg_temp.n('digest.weekly'), 1, 'parent gets a weekly digest for their child');
SELECT public.send_weekly_digest();
SELECT is(pg_temp.n('digest.weekly'), 1, 'only one digest per child and week');

-- Opt-out is respected.
INSERT INTO public.notification_preferences (mosque_id, profile_id, type, enabled)
SELECT mosque_id, '00000000-0000-0000-0000-000000000003', 'reminder', false FROM _rd;
INSERT INTO public.homework_assignments (id, mosque_id, group_id, title, audience, is_published, due_date)
SELECT 'dd100000-0000-0000-0000-000000000003', mosque_id, group_b, 'Opted out HW', 'group', true, current_date + 1 FROM _rd;
SELECT public.send_due_reminders();
SELECT is(pg_temp.n('reminder.homework'), 1, 'no reminder after opting out');

SELECT * FROM finish();
ROLLBACK;
