-- pgTAP: group capacity and waitlist invariants.
--
-- Run with: supabase test db

BEGIN;
SELECT plan(5);

CREATE TEMP TABLE _gc AS
  SELECT
    m.id AS mosque_id,
    (SELECT id FROM public.groups WHERE mosque_id = m.id AND name = 'Group A') AS group_a,
    (SELECT count(*)::int FROM public.group_enrollments ge
       JOIN public.groups g ON g.id = ge.group_id
      WHERE g.mosque_id = m.id AND g.name = 'Group A' AND ge.is_active) AS active_now
  FROM public.mosques m WHERE m.slug = 'dev-mosque';

-- Exactly full.
UPDATE public.groups SET capacity = (SELECT active_now FROM _gc) WHERE id = (SELECT group_a FROM _gc);

INSERT INTO public.student_profiles (id, mosque_id, full_name)
SELECT 'c0000001-0000-0000-0000-000000000001', mosque_id, 'Capacity Test' FROM _gc;

SELECT throws_ok(
  $$INSERT INTO public.group_enrollments (mosque_id, group_id, student_profile_id)
    SELECT mosque_id, group_a, 'c0000001-0000-0000-0000-000000000001' FROM _gc$$,
  '23514',
  'group_full',
  'enrolling into a full group fails with group_full'
);

UPDATE public.groups SET capacity = (SELECT active_now + 1 FROM _gc) WHERE id = (SELECT group_a FROM _gc);

SELECT lives_ok(
  $$INSERT INTO public.group_enrollments (mosque_id, group_id, student_profile_id)
    SELECT mosque_id, group_a, 'c0000001-0000-0000-0000-000000000001' FROM _gc$$,
  'enrolling with a free seat works'
);

UPDATE public.groups SET capacity = NULL WHERE id = (SELECT group_a FROM _gc);

SELECT lives_ok(
  $$UPDATE public.group_enrollments SET is_active = is_active
    WHERE student_profile_id = 'c0000001-0000-0000-0000-000000000001'$$,
  'updating an existing active enrolment is not blocked'
);

-- Waitlist group must be in the same mosque.
INSERT INTO public.mosques (id, name, slug) VALUES ('c0000002-0000-0000-0000-000000000001', 'Other', 'cap-other');
INSERT INTO public.groups (id, mosque_id, name) VALUES ('c0000003-0000-0000-0000-000000000001', 'c0000002-0000-0000-0000-000000000001', 'Foreign');

SELECT throws_ok(
  $$INSERT INTO public.enrollment_requests (mosque_id, parent_name, parent_email, child_name, waitlist_group_id)
    SELECT mosque_id, 'P', 'p@example.com', 'C', 'c0000003-0000-0000-0000-000000000001' FROM _gc$$,
  NULL,
  'waitlist group from another mosque is rejected'
);

SELECT lives_ok(
  $$INSERT INTO public.enrollment_requests (mosque_id, parent_name, parent_email, child_name, waitlist_group_id)
    SELECT mosque_id, 'P', 'p@example.com', 'C', group_a FROM _gc$$,
  'waitlisting for an own group works'
);

SELECT * FROM finish();
ROLLBACK;
