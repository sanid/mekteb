-- pgTAP: homework templates and rubric scores.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(7);

CREATE TEMP TABLE _hr AS
  SELECT
    m.id AS mosque_id,
    (SELECT id FROM public.groups WHERE mosque_id = m.id AND name = 'Group A') AS group_a,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla
  FROM public.mosques m WHERE m.slug = 'dev-mosque';
GRANT SELECT ON _hr TO authenticated;

INSERT INTO public.homework_assignments (id, mosque_id, group_id, title, audience, is_published, rubric)
SELECT 'ab100000-0000-0000-0000-000000000001', mosque_id, group_a, 'Recite Al-Fatiha', 'group', true, ARRAY['Tajweed', 'Fluency']
FROM _hr;

-- Teacher of Group A
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.homework_templates (mosque_id, title, rubric, created_by)
    SELECT mosque_id, 'Recitation', ARRAY['Tajweed'], '00000000-0000-0000-0000-000000000002' FROM _hr$$,
  'teacher: saves a template'
);

SELECT lives_ok(
  $$INSERT INTO public.homework_rubric_scores (mosque_id, homework_id, student_profile_id, scores)
    SELECT mosque_id, 'ab100000-0000-0000-0000-000000000001', layla, ARRAY[3, 2]::smallint[] FROM _hr$$,
  'teacher: scores a student of their group'
);

SELECT throws_ok(
  $$UPDATE public.homework_rubric_scores SET scores = ARRAY[3]::smallint[]
    WHERE homework_id = 'ab100000-0000-0000-0000-000000000001'$$,
  NULL,
  'scores must match the rubric length'
);

SELECT throws_ok(
  $$UPDATE public.homework_rubric_scores SET scores = ARRAY[4, 1]::smallint[]
    WHERE homework_id = 'ab100000-0000-0000-0000-000000000001'$$,
  NULL,
  'scores must be 1–3'
);

RESET ROLE;

-- Other teacher (not in Group A)
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.homework_templates WHERE title = 'Recitation'),
  1,
  'other staff: can use the shared template'
);

UPDATE public.homework_templates SET title = 'Hijacked' WHERE title = 'Recitation';

SELECT is(
  (SELECT count(*)::int FROM public.homework_templates WHERE title = 'Hijacked'),
  0,
  'other staff: cannot edit someone else''s template'
);

RESET ROLE;

-- Parent (of Amina, not Layla)
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.homework_rubric_scores),
  0,
  'parent: does not see other children''s scores'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
