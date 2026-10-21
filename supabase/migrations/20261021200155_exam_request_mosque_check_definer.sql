-- The mosque consistency check on exam_requests looked up the student,
-- group and requesting teacher with the caller's permissions. An examiner
-- accepting a request cannot see every one of those rows under RLS, so a
-- lookup came back NULL and the check rejected valid requests with
-- "mosque_id must match student, group, and teacher mosques".
--
-- It only reads mosque_id of the rows the request points at, so running it
-- as the owner exposes nothing to the caller.
CREATE OR REPLACE FUNCTION app.check_exam_request_mosque()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  student_mosque uuid;
  group_mosque uuid;
  teacher_mosque uuid;
BEGIN
  SELECT mosque_id INTO student_mosque FROM public.student_profiles WHERE id = NEW.student_profile_id;
  SELECT mosque_id INTO group_mosque FROM public.groups WHERE id = NEW.group_id;
  SELECT mosque_id INTO teacher_mosque FROM public.teacher_profiles WHERE id = NEW.requested_by;
  IF student_mosque IS DISTINCT FROM NEW.mosque_id
     OR group_mosque IS DISTINCT FROM NEW.mosque_id
     OR teacher_mosque IS DISTINCT FROM NEW.mosque_id THEN
    RAISE EXCEPTION 'exam_requests: mosque_id must match student, group, and teacher mosques';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app.check_exam_request_mosque() FROM PUBLIC;
