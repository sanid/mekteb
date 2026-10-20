-- pgTAP: read-only group channel. Students and parents can read but never
-- write; only the group's teachers (and admins) post.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(8);

-- Give Layla (Group A) a login for this transaction.
DO $$
BEGIN
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  VALUES ('cc110000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated',
          'authenticated', 'layla-channel@students.test', '', now(), '{}', '{}', now(), now(), '', '', '', '');
  UPDATE public.student_profiles SET profile_id = 'cc110000-0000-0000-0000-000000000001' WHERE full_name = 'Layla Begić';
END $$;

CREATE TEMP TABLE _gc AS
  SELECT m.id AS mosque_id, (SELECT id FROM public.groups WHERE mosque_id = m.id AND name = 'Group A') AS group_a
  FROM public.mosques m WHERE m.slug = 'dev-mosque';
GRANT SELECT ON _gc TO authenticated;

-- Teacher of Group A posts.
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}';

SELECT lives_ok(
  $$INSERT INTO public.group_channel_posts (id, mosque_id, group_id, body)
    SELECT 'cc220000-0000-0000-0000-000000000001', mosque_id, group_a, 'Bring your Quran tomorrow' FROM _gc$$,
  'teacher: posts in their group'
);

RESET ROLE;

SELECT ok(
  (SELECT count(*) FROM public.notification_queue
    WHERE template_key = 'group.post' AND recipient_profile_id = 'cc110000-0000-0000-0000-000000000001') = 1,
  'the group''s student is notified'
);

-- Student
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"cc110000-0000-0000-0000-000000000001","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.group_channel_posts WHERE id = 'cc220000-0000-0000-0000-000000000001'),
  1,
  'student: reads their group''s channel'
);

SELECT throws_ok(
  $$INSERT INTO public.group_channel_posts (mosque_id, group_id, body)
    SELECT mosque_id, group_a, 'hi' FROM _gc$$,
  NULL,
  'student: cannot post'
);

UPDATE public.group_channel_posts SET body = 'changed' WHERE id = 'cc220000-0000-0000-0000-000000000001';
SELECT is(
  (SELECT body FROM public.group_channel_posts WHERE id = 'cc220000-0000-0000-0000-000000000001'),
  'Bring your Quran tomorrow',
  'student: cannot edit a post'
);

SELECT lives_ok(
  $$INSERT INTO public.group_channel_reads (profile_id, group_id, mosque_id)
    SELECT 'cc110000-0000-0000-0000-000000000001', group_a, mosque_id FROM _gc$$,
  'student: records their own read marker'
);

RESET ROLE;

-- Parent of Amina (not in Group A)
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" TO '{"sub":"00000000-0000-0000-0000-000000000003","role":"authenticated"}';

SELECT is(
  (SELECT count(*)::int FROM public.group_channel_posts WHERE id = 'cc220000-0000-0000-0000-000000000001'),
  0,
  'parent of a child in another group: cannot read'
);

SELECT throws_ok(
  $$INSERT INTO public.group_channel_posts (mosque_id, group_id, body)
    SELECT mosque_id, group_a, 'hi' FROM _gc$$,
  NULL,
  'parent: cannot post'
);

RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
