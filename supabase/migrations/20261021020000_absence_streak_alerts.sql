-- Consecutive-absence alerts.
--
-- When a student is marked absent in the same group N sessions in a row, the
-- group's teachers and the student's parents get one `attendance.streak`
-- notification. N is per mosque (`mosques.absence_alert_threshold`, default
-- 3; 0 switches alerts off).
--
-- * Only unexcused absences count. Excused sessions (e.g. a parent's absence
--   report) and sessions without a record for the student are skipped: they
--   neither extend nor break the streak.
-- * The alert fires once, when the streak reaches exactly N, so the 4th, 5th…
--   absence in a row does not re-notify. A present/late session resets it.

alter table public.mosques
  add column if not exists absence_alert_threshold integer not null default 3
    check (absence_alert_threshold between 0 and 20);

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'notification_type' and e.enumlabel = 'absence_streak'
  ) then
    alter type app.notification_type add value 'absence_streak';
  end if;
end $$;

-- Length of the student's current run of unexcused absences in the group,
-- counted back from (and including) the given session date.
create or replace function app.absence_streak(p_student uuid, p_group uuid, p_until date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_status app.attendance_status;
  v_count  integer := 0;
begin
  for v_status in
    select r.status
    from public.attendance_records r
    join public.attendance_sessions s on s.id = r.session_id
    where s.group_id = p_group
      and s.session_date <= p_until
      and r.student_profile_id = p_student
      and r.status <> 'excused'
    order by s.session_date desc
  loop
    exit when v_status <> 'absent';
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function app.absence_streak(uuid, uuid, date) from public;

create or replace function app.notify_absence_streak()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_threshold    integer;
  v_group_id     uuid;
  v_group_name   text;
  v_session_date date;
  v_student_name text;
  v_recipient    record;
begin
  if new.status <> 'absent' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'absent' then
    return new;
  end if;

  select absence_alert_threshold into v_threshold from public.mosques where id = new.mosque_id;
  if coalesce(v_threshold, 0) = 0 then
    return new;
  end if;

  select s.group_id, s.session_date, g.name
    into v_group_id, v_session_date, v_group_name
  from public.attendance_sessions s
  join public.groups g on g.id = s.group_id
  where s.id = new.session_id;

  -- Only the newest session counts as "reaching" the streak; back-filling an
  -- old session never alerts about a streak that is long over.
  if exists (
    select 1
    from public.attendance_records r
    join public.attendance_sessions s on s.id = r.session_id
    where s.group_id = v_group_id
      and r.student_profile_id = new.student_profile_id
      and s.session_date > v_session_date
  ) then
    return new;
  end if;

  if app.absence_streak(new.student_profile_id, v_group_id, v_session_date) <> v_threshold then
    return new;
  end if;

  select full_name into v_student_name from public.student_profiles where id = new.student_profile_id;

  for v_recipient in
    select tp.profile_id
    from public.teacher_group_links tgl
    join public.teacher_profiles tp on tp.id = tgl.teacher_profile_id and tp.is_active
    where tgl.group_id = v_group_id and tgl.is_active
    union
    select pp.profile_id
    from public.parent_student_links psl
    join public.parent_profiles pp on pp.id = psl.parent_profile_id
    where psl.student_profile_id = new.student_profile_id
      and psl.mosque_id = new.mosque_id
  loop
    if not app.notification_enabled(new.mosque_id, v_recipient.profile_id, 'absence_streak') then
      continue;
    end if;

    insert into public.notification_queue (
      mosque_id, recipient_profile_id, channel, subject, body, status, is_read,
      template_key, template_params
    ) values (
      new.mosque_id, v_recipient.profile_id, 'email',
      coalesce(v_student_name, 'A student') || ' missed ' || v_threshold || ' lessons in a row',
      coalesce(v_student_name, 'A student') || ' has been absent from '
        || coalesce(v_group_name, 'class') || ' ' || v_threshold
        || ' times in a row (last on ' || v_session_date::text || ').',
      'sent', false,
      'attendance.streak',
      jsonb_build_object(
        'student', v_student_name,
        'group', v_group_name,
        'count', v_threshold,
        'date', v_session_date
      )
    );
  end loop;

  return new;
end;
$$;

revoke all on function app.notify_absence_streak() from public;
grant execute on function app.notify_absence_streak() to service_role;

create trigger trg_notify_absence_streak
after insert or update of status on public.attendance_records
for each row execute function app.notify_absence_streak();
