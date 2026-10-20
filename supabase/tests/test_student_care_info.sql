-- pgTAP: student_care_info access (special-category health data).
--
-- Run with: supabase test db

BEGIN;
SELECT plan(7);

CREATE TEMP TABLE _ci AS
  SELECT
    (SELECT id FROM public.mosques WHERE slug = 'dev-mosque') AS mosque_id,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Amina Demirović') AS amina,
    (SELECT id FROM public.student_profiles WHERE full_name = 'Layla Begić') AS layla;
GRANT SELECT ON _ci TO authenticated;

-- Parent of Amina
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.student_care_info (mosque_id, student_profile_id, allergies, photo_consent, emergency_contacts)
    SELECT mosque_id, amina, 'Peanuts', true, '[{"name":"Aunt","relation":"aunt","phone":"123"}]' FROM _ci$$,
  'parent: saves care info for their child'
);

SELECT is(
  (SELECT photo_consent_set_by::text FROM public.student_care_info WHERE student_profile_id = (SELECT amina FROM _ci)),
  '00000000-0000-0000-0000-000000000003',
  'photo consent is stamped with who set it'
);

SELECT throws_ok(
  $$INSERT INTO public.student_care_info (mosque_id, student_profile_id, allergies)
    SELECT mosque_id, layla, 'x' FROM _ci$$,
  NULL,
  'parent: cannot write care info for another child'
);

RESET ROLE;

-- Admin writes Layla's (Group A, taught by the dev teacher).
INSERT INTO public.student_care_info (mosque_id, student_profile_id, medical_notes)
SELECT mosque_id, layla, 'Asthma inhaler in bag' FROM _ci;

-- Teacher of Group A
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.student_care_info WHERE student_profile_id = (SELECT layla FROM _ci)),
  1,
  'teacher: reads care info of a student in their group'
);

SELECT is(
  (SELECT count(*)::int FROM public.student_care_info WHERE student_profile_id = (SELECT amina FROM _ci)),
  0,
  'teacher: cannot read care info of a student outside their groups'
);

UPDATE public.student_care_info SET medical_notes = 'changed' WHERE student_profile_id = (SELECT layla FROM _ci);

RESET ROLE;

SELECT is(
  (SELECT medical_notes FROM public.student_care_info WHERE student_profile_id = (SELECT layla FROM _ci)),
  'Asthma inhaler in bag',
  'teacher: cannot change care info'
);

-- Other teacher (00..04) without Layla
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000004","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.student_care_info),
  0,
  'unrelated teacher: sees no care info'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
