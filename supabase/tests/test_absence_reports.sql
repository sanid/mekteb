-- pgTAP: absence_reports — parent-reported absences.
--
-- Verifies who may file, see and withdraw a report, that attendance marked
-- `absent` on a reported day is stored as `excused` (both when the report
-- comes first and when it comes after), and that the child's teacher is
-- notified.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(11);

-- ---------------------------------------------------------------------------
-- Setup: enrol Amina (the dev parent's child) in Group A, which the dev
-- teacher teaches, and give that group an attendance session yesterday in
-- which Amina was marked absent.
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  v_mosque_id uuid;
  v_amina     uuid;
  v_group_a   uuid;
BEGIN
  SELECT id INTO v_mosque_id FROM public.mosques WHERE slug = 'dev-mosque';
  SELECT id INTO v_amina FROM public.student_profiles WHERE full_name = 'Amina Demirović';
  SELECT id INTO v_group_a FROM public.groups WHERE mosque_id = v_mosque_id AND name = 'Group A';

  -- The seed promotes Amina out of Group A, leaving an inactive row dated
  -- the seed day. On a database seeded today (as in CI) a new enrolment
  -- collides with that row, so reactivate it rather than skip it.
  INSERT INTO public.group_enrollments (mosque_id, group_id, student_profile_id)
  VALUES (v_mosque_id, v_group_a, v_amina)
  ON CONFLICT (group_id, student_profile_id, enrolled_at)
  DO UPDATE SET is_active = true, ended_at = NULL;

  INSERT INTO public.attendance_sessions (id, mosque_id, group_id, session_date)
  VALUES ('ab000001-0000-0000-0000-000000000001', v_mosque_id, v_group_a, current_date - 1);

  INSERT INTO public.attendance_records (mosque_id, session_id, student_profile_id, status)
  VALUES (v_mosque_id, 'ab000001-0000-0000-0000-000000000001', v_amina, 'absent');
END;
$$;

CREATE TEMP TABLE _ar_ids AS
  SELECT
    (SELECT id FROM public.mosques WHERE slug = 'dev-mosque') AS mosque_id,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Amina Demirović') AS amina_id,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla_id;
GRANT SELECT ON _ar_ids TO authenticated;

-- ---------------------------------------------------------------------------
-- 1-3. Parent files reports
-- ---------------------------------------------------------------------------

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO
  '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.absence_reports (id, mosque_id, student_profile_id, start_date, end_date, reason)
    SELECT 'ab000002-0000-0000-0000-000000000001', t.mosque_id, t.amina_id,
           current_date - 1, current_date + 2, 'Sick'
    FROM _ar_ids t$$,
  'parent: reports an absence for their own child'
);

SELECT throws_ok(
  $$INSERT INTO public.absence_reports (mosque_id, student_profile_id, start_date, end_date)
    SELECT t.mosque_id, t.layla_id, current_date, current_date FROM _ar_ids t$$,
  NULL,
  'parent: cannot report for a child they are not linked to'
);

SELECT throws_ok(
  $$INSERT INTO public.absence_reports (mosque_id, student_profile_id, start_date, end_date)
    SELECT t.mosque_id, t.amina_id, current_date - 30, current_date - 30 FROM _ar_ids t$$,
  NULL,
  'parent: cannot report more than 7 days back'
);

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 4-6. Attendance follows the report
-- ---------------------------------------------------------------------------

SELECT is(
  (SELECT status::text FROM public.attendance_records
    WHERE session_id = 'ab000001-0000-0000-0000-000000000001'
      AND student_profile_id = (SELECT amina_id FROM _ar_ids)),
  'excused',
  'existing absent record on a reported day becomes excused'
);

INSERT INTO public.attendance_sessions (id, mosque_id, group_id, session_date)
SELECT 'ab000001-0000-0000-0000-000000000002', t.mosque_id, g.id, current_date + 1
FROM _ar_ids t JOIN public.groups g ON g.mosque_id = t.mosque_id AND g.name = 'Group A';

INSERT INTO public.attendance_records (mosque_id, session_id, student_profile_id, status)
SELECT t.mosque_id, 'ab000001-0000-0000-0000-000000000002', t.amina_id, 'absent' FROM _ar_ids t;

SELECT is(
  (SELECT status::text FROM public.attendance_records
    WHERE session_id = 'ab000001-0000-0000-0000-000000000002'
      AND student_profile_id = (SELECT amina_id FROM _ar_ids)),
  'excused',
  'absent marked on a reported day is stored as excused'
);

UPDATE public.attendance_records SET status = 'present'
WHERE session_id = 'ab000001-0000-0000-0000-000000000002'
  AND student_profile_id = (SELECT amina_id FROM _ar_ids);

SELECT is(
  (SELECT status::text FROM public.attendance_records
    WHERE session_id = 'ab000001-0000-0000-0000-000000000002'
      AND student_profile_id = (SELECT amina_id FROM _ar_ids)),
  'present',
  'present on a reported day is kept (the child came after all)'
);

-- ---------------------------------------------------------------------------
-- 7. Teacher is notified
-- ---------------------------------------------------------------------------

SELECT is(
  (SELECT count(*)::int FROM public.notification_queue
    WHERE recipient_profile_id = '00000000-0000-0000-0000-000000000002'
      AND template_key = 'absence.reported'),
  1,
  'teacher of the child''s group gets an absence.reported notification'
);

-- ---------------------------------------------------------------------------
-- 8-9. Visibility
-- ---------------------------------------------------------------------------

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO
  '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.absence_reports
    WHERE id = 'ab000002-0000-0000-0000-000000000001'),
  1,
  'teacher: sees reports for students in their groups'
);

SELECT throws_ok(
  $$INSERT INTO public.absence_reports (mosque_id, student_profile_id, start_date, end_date)
    SELECT t.mosque_id, t.amina_id, current_date, current_date FROM _ar_ids t$$,
  NULL,
  'teacher: cannot file reports'
);

RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO
  '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.absence_reports
    WHERE id = 'ab000002-0000-0000-0000-000000000001'),
  0,
  'teacher of other groups: does not see the report'
);

RESET ROLE;

-- ---------------------------------------------------------------------------
-- 10. Parent withdraws their report
-- ---------------------------------------------------------------------------

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO
  '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

DELETE FROM public.absence_reports WHERE id = 'ab000002-0000-0000-0000-000000000001';

RESET ROLE;

SELECT is(
  (SELECT count(*)::int FROM public.absence_reports
    WHERE id = 'ab000002-0000-0000-0000-000000000001'),
  0,
  'parent: can withdraw a report that has not ended'
);

DROP TABLE _ar_ids;

SELECT * FROM finish();
ROLLBACK;
