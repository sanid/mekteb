-- pgTAP: lesson completion access for teachers, parents and students.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(4);

CREATE TEMP TABLE _lc AS
  SELECT
    m.id AS mosque_id,
    (SELECT id FROM public.lessons WHERE mosque_id = m.id ORDER BY sort_order LIMIT 1) AS lesson_id,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Amina Demirović') AS amina
  FROM public.mosques m WHERE m.slug = 'dev-mosque';
GRANT SELECT ON _lc TO authenticated;

DELETE FROM public.lesson_completions WHERE student_profile_id IN (SELECT layla FROM _lc UNION SELECT amina FROM _lc);

-- Teacher of Group A (Layla)
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.lesson_completions (mosque_id, student_profile_id, lesson_id)
    SELECT mosque_id, layla, lesson_id FROM _lc$$,
  'teacher: records a completion for a student in their group'
);

SELECT throws_ok(
  $$INSERT INTO public.lesson_completions (mosque_id, student_profile_id, lesson_id)
    SELECT mosque_id, amina, lesson_id FROM _lc$$,
  NULL,
  'teacher: cannot record for a student outside their groups'
);

RESET ROLE;

INSERT INTO public.lesson_completions (mosque_id, student_profile_id, lesson_id)
SELECT mosque_id, amina, lesson_id FROM _lc;

-- Parent of Amina
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.lesson_completions WHERE student_profile_id = (SELECT amina FROM _lc)),
  1,
  'parent: reads their child''s completions'
);

SELECT is(
  (SELECT count(*)::int FROM public.lesson_completions WHERE student_profile_id = (SELECT layla FROM _lc)),
  0,
  'parent: cannot read other children''s completions'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
