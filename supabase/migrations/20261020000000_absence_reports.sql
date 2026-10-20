-- Parent absence reports.
--
-- A parent tells the mosque in advance (or shortly after) that their child
-- will miss class: "Amina is sick today", optionally for a range of days.
--
-- * The report covers the child, not one group — it applies to every group
--   the child attends on those days.
-- * Attendance follows the report: a record marked `absent` on a covered day
--   is stored as `excused` instead (BEFORE trigger on attendance_records), and
--   records already marked `absent` when the report arrives are switched too.
--   Because the stored status is never `absent`, the parent does not get the
--   "your child was absent" notification for an absence they reported.
-- * The child's active teachers get an `absence.reported` notification.
--
-- Parents may report from 7 days back (a forgotten sick note) up to any
-- future date, for at most 60 days at once, and withdraw a report until its
-- last day has passed. Admins can withdraw any report in their mosque.

-- ---------------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------------

create table public.absence_reports (
  id                 uuid        primary key default gen_random_uuid(),
  mosque_id          uuid        not null references public.mosques(id) on delete cascade,
  student_profile_id uuid        not null references public.student_profiles(id) on delete cascade,
  start_date         date        not null,
  end_date           date        not null,
  reason             text        check (reason is null or char_length(reason) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid        references auth.users(id) on delete set null default auth.uid(),
  updated_by         uuid        references auth.users(id) on delete set null,
  constraint absence_reports_range_check
    check (end_date >= start_date and end_date - start_date <= 60)
);

create index absence_reports_mosque_id_idx
  on public.absence_reports (mosque_id);
create index absence_reports_student_range_idx
  on public.absence_reports (student_profile_id, start_date, end_date);

create trigger set_updated_at
before update on public.absence_reports
for each row execute function app.set_updated_at();

-- Invariant: the student belongs to the report's mosque.
create or replace function app.check_absence_report_mosque()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  student_mosque uuid;
begin
  select mosque_id into student_mosque from public.student_profiles where id = new.student_profile_id;
  if student_mosque is distinct from new.mosque_id then
    raise exception 'absence_reports: student must belong to the same mosque';
  end if;
  return new;
end;
$$;

revoke all on function app.check_absence_report_mosque() from public;

create trigger absence_reports_mosque_check
before insert or update on public.absence_reports
for each row execute function app.check_absence_report_mosque();

-- ---------------------------------------------------------------------------
-- 2. RLS
-- ---------------------------------------------------------------------------

alter table public.absence_reports enable row level security;

create policy absence_reports_select
  on public.absence_reports for select
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or app.teacher_has_student(student_profile_id)
    or app.parent_has_student(student_profile_id)
  );

-- Parents report for their own children only, as themselves, within the
-- window described above. Staff do not file reports — they mark attendance.
create policy absence_reports_insert
  on public.absence_reports for insert
  to authenticated
  with check (
    app.parent_has_student(student_profile_id)
    and created_by = auth.uid()
    and start_date >= current_date - 7
  );

create policy absence_reports_delete
  on public.absence_reports for delete
  to authenticated
  using (
    app.is_platform_owner()
    or app.has_role(mosque_id, 'mosque_admin')
    or (
      app.parent_has_student(student_profile_id)
      and created_by = auth.uid()
      and end_date >= current_date
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Attendance follows the report
-- ---------------------------------------------------------------------------

-- Whether a reported absence covers this student on this day.
create or replace function app.has_absence_report(p_student uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.absence_reports r
    where r.student_profile_id = p_student
      and p_date between r.start_date and r.end_date
  );
$$;

revoke all on function app.has_absence_report(uuid, date) from public;
grant execute on function app.has_absence_report(uuid, date) to authenticated, service_role;

-- `absent` on a reported day is stored as `excused`.
create or replace function app.excuse_reported_absence()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session_date date;
begin
  if new.status <> 'absent' then
    return new;
  end if;
  select session_date into v_session_date from public.attendance_sessions where id = new.session_id;
  if v_session_date is not null and app.has_absence_report(new.student_profile_id, v_session_date) then
    new.status := 'excused';
  end if;
  return new;
end;
$$;

revoke all on function app.excuse_reported_absence() from public;

-- Named to sort before trg_notify_attendance_absent (AFTER triggers run after
-- all BEFORE triggers anyway; the name is only for readability in \d).
create trigger attendance_records_excuse_reported
before insert or update of status on public.attendance_records
for each row execute function app.excuse_reported_absence();

-- A report filed after the teacher already marked the child absent.
create or replace function app.apply_absence_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.attendance_records ar
     set status = 'excused',
         updated_by = new.created_by
    from public.attendance_sessions s
   where s.id = ar.session_id
     and ar.student_profile_id = new.student_profile_id
     and ar.status = 'absent'
     and s.session_date between new.start_date and new.end_date;
  return new;
end;
$$;

revoke all on function app.apply_absence_report() from public;

create trigger absence_reports_apply
after insert on public.absence_reports
for each row execute function app.apply_absence_report();

-- ---------------------------------------------------------------------------
-- 4. Teacher notification
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'notification_type' and e.enumlabel = 'absence_reported'
  ) then
    alter type app.notification_type add value 'absence_reported';
  end if;
end $$;

create or replace function app.notify_absence_reported()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student_name text;
  v_recipient    record;
begin
  select full_name into v_student_name from public.student_profiles where id = new.student_profile_id;

  for v_recipient in
    select distinct tp.profile_id
    from public.group_enrollments ge
    join public.teacher_group_links tgl on tgl.group_id = ge.group_id and tgl.is_active
    join public.teacher_profiles tp on tp.id = tgl.teacher_profile_id and tp.is_active
    where ge.student_profile_id = new.student_profile_id
      and ge.is_active
      and ge.mosque_id = new.mosque_id
  loop
    if not app.notification_enabled(new.mosque_id, v_recipient.profile_id, 'absence_reported') then
      continue;
    end if;

    insert into public.notification_queue (
      mosque_id, recipient_profile_id, channel, subject, body, status, is_read,
      template_key, template_params
    ) values (
      new.mosque_id, v_recipient.profile_id, 'email',
      coalesce(v_student_name, 'A student') || ' will be absent',
      coalesce(v_student_name, 'A student') || ' was reported absent from '
        || new.start_date::text
        || case when new.end_date <> new.start_date then ' to ' || new.end_date::text else '' end
        || '.'
        || case when new.reason is not null and new.reason <> '' then ' Reason: ' || new.reason else '' end,
      'sent', false,
      'absence.reported',
      jsonb_build_object(
        'student', v_student_name,
        'startDate', new.start_date,
        'endDate', new.end_date,
        'reason', new.reason
      )
    );
  end loop;

  return new;
end;
$$;

revoke all on function app.notify_absence_reported() from public;

create trigger trg_notify_absence_reported
after insert on public.absence_reports
for each row execute function app.notify_absence_reported();

grant execute on function app.notify_absence_reported() to service_role;

-- ---------------------------------------------------------------------------
-- 5. Grants (default privileges from 20260805000100 cover this; spelled out
--    so the table's access does not hinge on that migration's ordering)
-- ---------------------------------------------------------------------------

grant select, insert, delete on public.absence_reports to authenticated;
grant all on public.absence_reports to service_role;
