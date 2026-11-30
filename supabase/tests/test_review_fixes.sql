-- pgTAP: 20261130000000_review_fixes.sql
--
--  * a user edits their own profile, but cannot clear must_rotate_password
--  * profiles.locale only takes the four app languages
--  * assistants are teachers in messaging_contacts
--
-- Run with: supabase test db

BEGIN;
SELECT plan(7);

CREATE TEMP TABLE _rf AS
  SELECT (SELECT id FROM public.mosques WHERE slug = 'dev-mosque') AS mosque_id;
GRANT SELECT ON _rf TO authenticated;

-- Runs `sql` as the given seed user; returns its single result as text.
CREATE FUNCTION pg_temp.as_user(uid text, sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  PERFORM set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', uid), true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  EXECUTE sql INTO r;
  EXECUTE 'RESET ROLE';
  RETURN r;
END $$;

-- ── Profile columns ─────────────────────────────────────────────────────────

SELECT lives_ok(
  $$SELECT pg_temp.as_user('00000000-0000-0000-0000-000000000002',
    $q$WITH u AS (UPDATE public.profiles SET display_name = 'Dev Teacher', locale = 'bs', updated_at = now()
                  WHERE id = auth.uid() RETURNING 1) SELECT count(*)::text FROM u$q$)$$,
  'a user can update their own name and language'
);

SELECT is(
  (SELECT locale FROM public.profiles WHERE id = '00000000-0000-0000-0000-000000000002'),
  'bs',
  'the language is stored'
);

SELECT throws_ok(
  $$SELECT pg_temp.as_user('00000000-0000-0000-0000-000000000002',
    $q$WITH u AS (UPDATE public.profiles SET must_rotate_password = false
                  WHERE id = auth.uid() RETURNING 1) SELECT count(*)::text FROM u$q$)$$,
  '42501',
  NULL,
  'a user cannot clear their own forced password rotation'
);
RESET ROLE;

SELECT throws_ok(
  $$UPDATE public.profiles SET locale = 'fr' WHERE id = '00000000-0000-0000-0000-000000000002'$$,
  '23514',
  NULL,
  'only the four app languages are accepted'
);

-- ── Assistants in messaging contacts ────────────────────────────────────────

-- Make the second seed teacher an assistant (same staff rights as a teacher).
UPDATE public.memberships SET role = 'assistant'
WHERE user_id = '00000000-0000-0000-0000-000000000004' AND role = 'teacher';

SELECT ok(
  pg_temp.as_user('00000000-0000-0000-0000-000000000004',
    $$SELECT count(*)::text FROM public.messaging_contacts((SELECT mosque_id FROM _rf)) WHERE role = 'teacher'$$
  )::int > 0,
  'an assistant sees the other teachers'
);

SELECT ok(
  pg_temp.as_user('00000000-0000-0000-0000-000000000002',
    $$SELECT (count(*) > 0)::text FROM public.messaging_contacts((SELECT mosque_id FROM _rf))
      WHERE profile_id = '00000000-0000-0000-0000-000000000004' AND role = 'teacher'$$
  )::boolean,
  'teachers see the assistant as a colleague'
);

SELECT ok(
  pg_temp.as_user('00000000-0000-0000-0000-000000000001',
    $$SELECT (count(*) > 0)::text FROM public.messaging_contacts((SELECT mosque_id FROM _rf))
      WHERE profile_id = '00000000-0000-0000-0000-000000000004' AND role = 'teacher'$$
  )::boolean,
  'admins see the assistant, listed as a teacher'
);

SELECT * FROM finish();
ROLLBACK;
