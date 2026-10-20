-- Day-before reminders and the weekly parent digest.
--
-- Both are SQL functions the app's cron calls with the service role. Each is
-- idempotent: a rerun (or two cron invocations) never sends twice, because
-- every notification carries the id it is about and is skipped when the
-- recipient already has one for it.
--
-- * `send_due_reminders()` — the day before: homework due tomorrow (to
--   students with a login and parents, unless already acknowledged) and
--   confirmed exams tomorrow (student and parents).
-- * `send_weekly_digest()` — once per ISO week, one message per parent and
--   child: attendance of the past 7 days, homework due in the next 7, new
--   teacher notes. Nothing is sent for a quiet week.

do $$
begin
  if not exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                 where t.typname = 'notification_type' and e.enumlabel = 'reminder') then
    alter type app.notification_type add value 'reminder';
  end if;
  if not exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                 where t.typname = 'notification_type' and e.enumlabel = 'weekly_digest') then
    alter type app.notification_type add value 'weekly_digest';
  end if;
end $$;

create index if not exists notification_queue_template_recipient_idx
  on public.notification_queue (template_key, recipient_profile_id);

-- Recipients for one student: the student (if they have a login) and their parents.
create or replace function app.student_and_parents(p_student uuid)
returns table (profile_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select sp.profile_id from public.student_profiles sp
  where sp.id = p_student and sp.profile_id is not null and sp.is_active
  union
  select pp.profile_id
  from public.parent_student_links psl
  join public.parent_profiles pp on pp.id = psl.parent_profile_id and pp.is_active
  where psl.student_profile_id = p_student;
$$;

revoke all on function app.student_and_parents(uuid) from public;

create or replace function public.send_due_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sent integer := 0;
  r record;
begin
  -- Homework due tomorrow, per student it applies to and is not yet acknowledged.
  for r in
    select h.id as homework_id, h.mosque_id, h.title, h.due_date, g.name as group_name, s.student_id, sp.full_name as student_name, rp.profile_id
    from public.homework_assignments h
    join public.groups g on g.id = h.group_id
    cross join lateral (
      select ge.student_profile_id as student_id
      from public.group_enrollments ge
      where h.audience = 'group' and ge.group_id = h.group_id and ge.is_active
      union
      select ht.student_profile_id
      from public.homework_targets ht
      where h.audience = 'individual' and ht.homework_id = h.id
    ) s
    join public.student_profiles sp on sp.id = s.student_id
    cross join lateral app.student_and_parents(s.student_id) rp
    where h.is_published
      and h.due_date = current_date + 1
      and not exists (
        select 1 from public.homework_submissions hs
        where hs.homework_id = h.id and hs.student_profile_id = s.student_id
      )
  loop
    if not app.notification_enabled(r.mosque_id, r.profile_id, 'reminder') then continue; end if;
    if exists (
      select 1 from public.notification_queue n
      where n.template_key = 'reminder.homework' and n.recipient_profile_id = r.profile_id
        and n.template_params->>'homeworkId' = r.homework_id::text
        and n.template_params->>'studentId' = r.student_id::text
    ) then continue; end if;

    insert into public.notification_queue (mosque_id, recipient_profile_id, channel, subject, body, status, is_read, template_key, template_params)
    values (
      r.mosque_id, r.profile_id, 'email',
      'Homework due tomorrow: ' || r.title,
      coalesce(r.student_name, 'Your homework') || ': "' || r.title || '" in ' || coalesce(r.group_name, 'class') || ' is due tomorrow.',
      'sent', false, 'reminder.homework',
      jsonb_build_object('homeworkId', r.homework_id, 'studentId', r.student_id, 'student', r.student_name,
                         'title', r.title, 'group', r.group_name, 'dueDate', r.due_date)
    );
    v_sent := v_sent + 1;
  end loop;

  -- Confirmed exams tomorrow.
  for r in
    select es.id as exam_id, es.mosque_id, es.exam_date, sp.id as student_id, sp.full_name as student_name, rp.profile_id
    from public.exam_sessions es
    join public.student_profiles sp on sp.id = es.student_profile_id
    cross join lateral app.student_and_parents(es.student_profile_id) rp
    where es.schedule_status = 'confirmed'
      and es.status not in ('passed', 'failed', 'cancelled')
      and es.exam_date = current_date + 1
  loop
    if not app.notification_enabled(r.mosque_id, r.profile_id, 'reminder') then continue; end if;
    if exists (
      select 1 from public.notification_queue n
      where n.template_key = 'reminder.exam' and n.recipient_profile_id = r.profile_id
        and n.template_params->>'examId' = r.exam_id::text
    ) then continue; end if;

    insert into public.notification_queue (mosque_id, recipient_profile_id, channel, subject, body, status, is_read, template_key, template_params)
    values (
      r.mosque_id, r.profile_id, 'email',
      'Exam tomorrow',
      coalesce(r.student_name, 'Your') || ' exam is tomorrow (' || r.exam_date::text || ').',
      'sent', false, 'reminder.exam',
      jsonb_build_object('examId', r.exam_id, 'student', r.student_name, 'date', r.exam_date)
    );
    v_sent := v_sent + 1;
  end loop;

  return v_sent;
end;
$$;

create or replace function public.send_weekly_digest()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week text := to_char(current_date, 'IYYY-"W"IW');
  v_sent integer := 0;
  r record;
begin
  for r in
    select
      psl.mosque_id, pp.profile_id, sp.id as student_id, sp.full_name as student_name,
      (select count(*) from public.attendance_records ar join public.attendance_sessions s on s.id = ar.session_id
        where ar.student_profile_id = sp.id and s.session_date > current_date - 7 and s.session_date <= current_date
          and ar.status in ('present', 'late'))::int as attended,
      (select count(*) from public.attendance_records ar join public.attendance_sessions s on s.id = ar.session_id
        where ar.student_profile_id = sp.id and s.session_date > current_date - 7 and s.session_date <= current_date
          and ar.status = 'absent')::int as absent,
      (select count(*) from public.homework_assignments h
        where h.is_published and h.due_date > current_date and h.due_date <= current_date + 7
          and ((h.audience = 'group' and exists (select 1 from public.group_enrollments ge
                                                 where ge.group_id = h.group_id and ge.student_profile_id = sp.id and ge.is_active))
               or (h.audience = 'individual' and exists (select 1 from public.homework_targets ht
                                                         where ht.homework_id = h.id and ht.student_profile_id = sp.id)))
          and not exists (select 1 from public.homework_submissions hs where hs.homework_id = h.id and hs.student_profile_id = sp.id)
      )::int as homework_due,
      ((select count(*) from public.progress_notes pn
         where pn.student_profile_id = sp.id and pn.visible_to_parents and pn.created_at > now() - interval '7 days')
       + (select count(*) from public.teacher_weekly_notes wn
           where wn.is_published and wn.created_at > now() - interval '7 days'
             and exists (select 1 from public.group_enrollments ge
                         where ge.group_id = wn.group_id and ge.student_profile_id = sp.id and ge.is_active)))::int as notes
    from public.parent_student_links psl
    join public.parent_profiles pp on pp.id = psl.parent_profile_id and pp.is_active
    join public.student_profiles sp on sp.id = psl.student_profile_id and sp.is_active
  loop
    if r.attended + r.absent + r.homework_due + r.notes = 0 then continue; end if;
    if not app.notification_enabled(r.mosque_id, r.profile_id, 'weekly_digest') then continue; end if;
    if exists (
      select 1 from public.notification_queue n
      where n.template_key = 'digest.weekly' and n.recipient_profile_id = r.profile_id
        and n.template_params->>'studentId' = r.student_id::text
        and n.template_params->>'week' = v_week
    ) then continue; end if;

    insert into public.notification_queue (mosque_id, recipient_profile_id, channel, subject, body, status, is_read, template_key, template_params)
    values (
      r.mosque_id, r.profile_id, 'email',
      'Weekly summary: ' || coalesce(r.student_name, 'your child'),
      'Last 7 days: attended ' || r.attended || ', absent ' || r.absent
        || '. Homework due this week: ' || r.homework_due || '. New teacher notes: ' || r.notes || '.',
      'sent', false, 'digest.weekly',
      jsonb_build_object('studentId', r.student_id, 'student', r.student_name, 'week', v_week,
                         'attended', r.attended, 'absent', r.absent, 'homeworkDue', r.homework_due, 'notes', r.notes)
    );
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

revoke all on function public.send_due_reminders() from public, anon, authenticated;
revoke all on function public.send_weekly_digest() from public, anon, authenticated;
grant execute on function public.send_due_reminders() to service_role;
grant execute on function public.send_weekly_digest() to service_role;
