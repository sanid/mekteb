-- pgTAP: consecutive-absence alerts (attendance.streak).
--
-- Layla (Group A, taught by the dev teacher) is marked absent on consecutive
-- sessions; the alert fires once at the mosque's threshold (3), excused
-- sessions are skipped, and a threshold of 0 disables it.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(5);

CREATE TEMP TABLE _st AS
  SELECT
    (SELECT id FROM public.mosques WHERE slug = 'dev-mosque') AS mosque_id,
    (SELECT id FROM public.groups g WHERE g.name = 'Group A'
       AND g.mosque_id = (SELECT id FROM public.mosques WHERE slug = 'dev-mosque')) AS group_id,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla;

-- Start from a clean slate for Layla in Group A.
DELETE FROM public.attendance_records r USING public.attendance_sessions s, _st
 WHERE s.id = r.session_id AND s.group_id = _st.group_id AND r.student_profile_id = _st.layla;
UPDATE public.mosques SET absence_alert_threshold = 3 WHERE id = (SELECT mosque_id FROM _st);

CREATE FUNCTION pg_temp.mark(d integer, st text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_session uuid;
BEGIN
  INSERT INTO public.attendance_sessions (mosque_id, group_id, session_date)
  SELECT mosque_id, group_id, date '2030-01-01' + d FROM _st
  ON CONFLICT (group_id, session_date) DO UPDATE SET notes = excluded.notes
  RETURNING id INTO v_session;
  INSERT INTO public.attendance_records (mosque_id, session_id, student_profile_id, status)
  SELECT mosque_id, v_session, layla, st::app.attendance_status FROM _st
  ON CONFLICT (session_id, student_profile_id) DO UPDATE SET status = excluded.status;
END $$;

CREATE FUNCTION pg_temp.alerts() RETURNS integer LANGUAGE sql AS $$
  SELECT count(*)::int FROM public.notification_queue
  WHERE template_key = 'attendance.streak'
    AND recipient_profile_id = '00000000-0000-0000-0000-000000000002'
    AND template_params->>'date' >= '2030-01-01';
$$;

SELECT pg_temp.mark(0, 'absent');
SELECT pg_temp.mark(1, 'absent');
SELECT is(pg_temp.alerts(), 0, 'two absences in a row: no alert yet');

SELECT pg_temp.mark(2, 'excused');
SELECT pg_temp.mark(3, 'absent');
SELECT is(pg_temp.alerts(), 1, 'third unexcused absence alerts the teacher (excused skipped)');

SELECT pg_temp.mark(4, 'absent');
SELECT is(pg_temp.alerts(), 1, 'fourth absence in a row does not alert again');

SELECT pg_temp.mark(5, 'present');
SELECT pg_temp.mark(6, 'absent');
SELECT pg_temp.mark(7, 'absent');
SELECT pg_temp.mark(8, 'absent');
SELECT is(pg_temp.alerts(), 2, 'a new streak after attending alerts again');

UPDATE public.mosques SET absence_alert_threshold = 0 WHERE id = (SELECT mosque_id FROM _st);
SELECT pg_temp.mark(9, 'present');
SELECT pg_temp.mark(10, 'absent');
SELECT pg_temp.mark(11, 'absent');
SELECT pg_temp.mark(12, 'absent');
SELECT is(pg_temp.alerts(), 2, 'threshold 0 disables alerts');

SELECT * FROM finish();
ROLLBACK;
