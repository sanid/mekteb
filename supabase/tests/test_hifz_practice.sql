-- pgTAP: Quran practice log.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(5);

-- Give Amina a login for this transaction (seeded students have none).
DO $$
DECLARE
  v_user uuid := 'aa110000-0000-0000-0000-000000000001';
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  VALUES (v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'amina-practice@students.test', '', now(), '{}', '{}', now(), now(), '', '', '', '');
  UPDATE public.student_profiles SET profile_id = v_user WHERE full_name = 'Amina Demirović';
END $$;

CREATE TEMP TABLE _pr AS
  SELECT id AS amina, mosque_id FROM public.student_profiles WHERE full_name = 'Amina Demirović';
GRANT SELECT ON _pr TO authenticated;
DELETE FROM public.quran_practice_log WHERE student_profile_id = (SELECT amina FROM _pr);

SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"aa110000-0000-0000-0000-000000000001","role":"authenticated"}';

INSERT INTO public.quran_saved_ayahs (user_id, surah_number, ayah_number, surah_name, arabic_text)
VALUES ('aa110000-0000-0000-0000-000000000001', 1, 1, 'Al-Fatiha', 'x');

SELECT is(
  (SELECT source FROM public.quran_practice_log WHERE student_profile_id = (SELECT amina FROM _pr)),
  'saved_ayah',
  'saving an ayah logs today''s practice'
);

SELECT lives_ok(
  $$INSERT INTO public.quran_practice_log (mosque_id, student_profile_id, practiced_on)
    SELECT mosque_id, amina, current_date - 1 FROM _pr$$,
  'student: logs yesterday'
);

SELECT throws_ok(
  $$INSERT INTO public.quran_practice_log (mosque_id, student_profile_id, practiced_on)
    SELECT mosque_id, amina, current_date - 5 FROM _pr$$,
  NULL,
  'student: cannot back-fill older days'
);

SELECT is(
  (SELECT next_review_on FROM public.quran_saved_ayahs WHERE user_id = 'aa110000-0000-0000-0000-000000000001'),
  current_date + 1,
  'a new bookmark is due for revision tomorrow'
);

RESET ROLE;

-- Parent of Amina
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.quran_practice_log WHERE student_profile_id = (SELECT amina FROM _pr)),
  2,
  'parent: sees their child''s practice days'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
