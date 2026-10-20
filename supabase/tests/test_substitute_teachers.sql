-- pgTAP: substitute teachers get group access only inside their range.
--
-- The second seed teacher (00..04) substitutes in Group A, whose students
-- they otherwise cannot see.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(6);

CREATE TEMP TABLE _sub AS
  SELECT
    (SELECT id FROM public.mosques WHERE slug = 'dev-mosque') AS mosque_id,
    (SELECT id FROM public.groups WHERE name = 'Group A'
       AND mosque_id = (SELECT id FROM public.mosques WHERE slug = 'dev-mosque')) AS group_a,
    (SELECT id FROM public.teacher_profiles WHERE profile_id = '00000000-0000-0000-0000-000000000004') AS sub_tp,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla;
GRANT SELECT ON _sub TO authenticated;

CREATE FUNCTION pg_temp.as_sub(sql text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE r boolean;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE sql INTO r;
  EXECUTE 'RESET ROLE';
  RETURN r;
END $$;

SELECT is(
  pg_temp.as_sub($$SELECT app.is_teacher_of_group((SELECT group_a FROM _sub))$$),
  false,
  'before handover: not a teacher of the group'
);

-- Future substitution: not yet in force.
INSERT INTO public.teacher_group_links (mosque_id, teacher_profile_id, group_id, substitute_from, substitute_until, handover_note)
SELECT mosque_id, sub_tp, group_a, current_date + 3, current_date + 10, 'Page 12' FROM _sub;

SELECT is(
  (SELECT is_active FROM public.teacher_group_links WHERE teacher_profile_id = (SELECT sub_tp FROM _sub) AND group_id = (SELECT group_a FROM _sub)),
  false,
  'a future substitution is stored inactive'
);

SELECT is(
  (SELECT count(*)::int FROM public.notification_queue
    WHERE recipient_profile_id = '00000000-0000-0000-0000-000000000004' AND template_key = 'group.substitute'
      AND created_at >= now()),
  1,
  'the substitute is notified'
);

UPDATE public.teacher_group_links SET substitute_from = current_date - 1, substitute_until = current_date + 2
WHERE teacher_profile_id = (SELECT sub_tp FROM _sub) AND group_id = (SELECT group_a FROM _sub);

SELECT is(
  pg_temp.as_sub($$SELECT app.teacher_has_student((SELECT layla FROM _sub))$$),
  true,
  'during the range: sees the group''s students'
);

-- Range over, but the daily refresh has not run yet (is_active still true).
UPDATE public.teacher_group_links SET substitute_from = current_date - 5, substitute_until = current_date - 1, is_active = true
WHERE teacher_profile_id = (SELECT sub_tp FROM _sub) AND group_id = (SELECT group_a FROM _sub);
-- The BEFORE trigger already corrects is_active; force the stale state to test the helpers.
ALTER TABLE public.teacher_group_links DISABLE TRIGGER teacher_group_links_substitution_active;
UPDATE public.teacher_group_links SET is_active = true
WHERE teacher_profile_id = (SELECT sub_tp FROM _sub) AND group_id = (SELECT group_a FROM _sub);
ALTER TABLE public.teacher_group_links ENABLE TRIGGER teacher_group_links_substitution_active;

SELECT is(
  pg_temp.as_sub($$SELECT app.is_teacher_of_group((SELECT group_a FROM _sub))$$),
  false,
  'after the range: no access even before the daily refresh'
);

SELECT is(public.refresh_substitutions(), 1, 'refresh_substitutions deactivates the expired row');

SELECT * FROM finish();
ROLLBACK;
